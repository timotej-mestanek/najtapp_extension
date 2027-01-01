export function waitForElement(
  selector: string,
  callback: (element: HTMLElement) => void,
): () => void {
  let active = true
  let observer: MutationObserver | null = null

  const findElement = (): boolean => {
    if (!active) {
      return false
    }

    const element = document.querySelector<HTMLElement>(selector)
    if (!element) {
      return false
    }

    observer?.disconnect()
    callback(element)
    return true
  }

  if (!findElement()) {
    observer = new MutationObserver(() => {
      findElement()
    })
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    })
  }

  return () => {
    active = false
    observer?.disconnect()
  }
}

export function observeStreamGame(
  callback: (gameName: string | null) => void,
): () => void {
  const selector = '[data-a-target="stream-game-link"]'
  let active = true
  let cancelWait: (() => void) | null = null
  let gameObserver: MutationObserver | null = null
  let parentObserver: MutationObserver | null = null
  let lastGameName: string | null = null
  let hasInitialGame = false

  const stopObserving = () => {
    gameObserver?.disconnect()
    parentObserver?.disconnect()
    gameObserver = null
    parentObserver = null
  }

  const watchForGame = () => {
    if (!active) {
      return
    }

    cancelWait = waitForElement(selector, (element) => {
      cancelWait = null

      const publishGameName = () => {
        const gameName =
          element.textContent?.replace(/\s+/g, ' ').trim() || null
        if (!hasInitialGame) {
          hasInitialGame = true
          lastGameName = gameName
          callback(gameName)
          return
        }
        if (gameName !== lastGameName) {
          lastGameName = gameName
          callback(gameName)
        }
      }

      publishGameName()
      gameObserver = new MutationObserver(publishGameName)
      gameObserver.observe(element, {
        attributes: true,
        attributeFilter: ['href'],
        childList: true,
        characterData: true,
        subtree: true,
      })

      const parent = element.parentElement
      if (parent) {
        parentObserver = new MutationObserver(() => {
          if (!element.isConnected && active) {
            stopObserving()
            if (lastGameName !== null) {
              lastGameName = null
              callback(null)
            }
            watchForGame()
          }
        })
        parentObserver.observe(parent, { childList: true })
      }
    })

    if (!hasInitialGame) {
      hasInitialGame = true
      lastGameName = null
      callback(null)
    }
  }

  watchForGame()

  return () => {
    active = false
    cancelWait?.()
    stopObserving()
  }
}

const nextTick = () => new Promise<void>((r) => setTimeout(r, 0))

export function getTextBeforeCaret(element: HTMLElement): string | null {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    const caret = element.selectionStart
    return element.value.slice(0, caret ?? element.value.length)
  }

  const selection = document.getSelection()
  if (
    !selection ||
    !selection.isCollapsed ||
    selection.rangeCount === 0 ||
    !selection.anchorNode ||
    !element.contains(selection.anchorNode)
  ) {
    return null
  }

  const range = document.createRange()
  range.selectNodeContents(element)
  range.setEnd(selection.anchorNode, selection.anchorOffset)
  return range.toString()
}

interface TextBoundary {
  node: Text
  offset: number
}

function findTextBoundary(root: HTMLElement, offset: number): TextBoundary | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let remaining = offset
  let node = walker.nextNode()

  while (node) {
    const textNode = node as Text
    if (remaining <= textNode.length) {
      return { node: textNode, offset: remaining }
    }

    remaining -= textNode.length
    node = walker.nextNode()
  }

  return null
}

export async function replaceTextBeforeCaret(
  element: HTMLElement,
  token: string,
  replacement: string,
): Promise<boolean> {
  const textBeforeCaret = getTextBeforeCaret(element)
  if (!textBeforeCaret?.endsWith(token)) {
    return false
  }

  const startOffset = textBeforeCaret.length - token.length
  const endOffset = textBeforeCaret.length

  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    const caret = element.selectionStart ?? element.value.length
    element.setRangeText(replacement, caret - token.length, caret, 'end')
    element.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'insertText',
        data: replacement,
      }),
    )
    return true
  }

  const start = findTextBoundary(element, startOffset)
  const end = findTextBoundary(element, endOffset)
  const selection = window.getSelection()
  if (!start || !end || !selection) return false

  element.focus()

  const range = document.createRange()
  range.setStart(start.node, start.offset)
  range.setEnd(end.node, end.offset)
  selection.removeAllRanges()
  selection.addRange(range)

  // Nechat Slate zpracovat selectionchange, jinak vloží na špatné místo
  await nextTick()

  const beforeInput = new InputEvent('beforeinput', {
    bubbles: true,
    cancelable: true,
    inputType: 'insertText',
    data: replacement,
  })
  if (!element.dispatchEvent(beforeInput)) return true // Slate to zpracoval sám

  if (document.execCommand('insertText', false, replacement)) return true


  range.deleteContents()
  const textNode = document.createTextNode(replacement)
  range.insertNode(textNode)
  range.setStartAfter(textNode)
  range.collapse(true)
  selection.removeAllRanges()
  selection.addRange(range)
  element.dispatchEvent(
    new InputEvent('input', {
      bubbles: true,
      inputType: 'insertText',
      data: replacement,
    }),
  )
  return true
}

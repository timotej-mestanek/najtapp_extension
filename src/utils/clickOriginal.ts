import { waitForElement } from '../lib/dom'
import { SEL } from '../lib/twitch/selectors'

type ClickModifiers = {
  ctrlKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
  metaKey?: boolean
  button?: number
}

const REPLY_SELECTOR = '[aria-label*="odpovedz používateľovi"]'

function findReactProps(
  element: HTMLElement,
): Record<string, any> | null {
  const propNames = Object.getOwnPropertyNames(element)
  const key = propNames.find((name) => name.startsWith('__reactProps$'))
  if (!key) return null
  return (element as any)[key] ?? null
}

function findReactHandler(
  element: HTMLElement,
  handlerName: string,
): ((e: any) => void) | null {
  let current: HTMLElement | null = element
  while (current) {
    const props = findReactProps(current)
    if (props && typeof props[handlerName] === 'function') {
      return props[handlerName]
    }
    current = current.parentElement
  }
  return null
}

function buildSyntheticEvent(target: HTMLElement, e?: ClickModifiers) {
  const nativeEvent = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window,
    ctrlKey: e?.ctrlKey,
    shiftKey: e?.shiftKey,
    altKey: e?.altKey,
    metaKey: e?.metaKey,
    button: e?.button ?? 0,
  })

  return {
    nativeEvent,
    currentTarget: target,
    target,
    type: 'click',
    bubbles: true,
    cancelable: true,
    defaultPrevented: false,
    eventPhase: 3,
    isTrusted: false,
    timeStamp: Date.now(),
    preventDefault: () => {},
    stopPropagation: () => {},
    isDefaultPrevented: () => false,
    isPropagationStopped: () => false,
    persist: () => {},
    ctrlKey: e?.ctrlKey ?? false,
    shiftKey: e?.shiftKey ?? false,
    altKey: e?.altKey ?? false,
    metaKey: e?.metaKey ?? false,
    button: e?.button ?? 0,
    buttons: 0,
    clientX: 0,
    clientY: 0,
    pageX: 0,
    pageY: 0,
    screenX: 0,
    screenY: 0,
  }
}

function performClick(target: HTMLElement, e?: ClickModifiers): void {
  const reactHandler = findReactHandler(target, 'onClick')
  if (reactHandler) {
    try {
      reactHandler(buildSyntheticEvent(target, e))
      return
    } catch (err) {
      console.warn('[replay] React onClick selhal, zkouším dispatchEvent:', err)
    }
  }

  const wasHidden = target.offsetParent === null
  const originalDisplay = target.style.display
  try {
    if (wasHidden) target.style.display = ''
    target.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        ctrlKey: e?.ctrlKey,
        shiftKey: e?.shiftKey,
        altKey: e?.altKey,
        metaKey: e?.metaKey,
        button: e?.button ?? 0,
      }),
    )
  } finally {
    if (wasHidden) target.style.display = originalDisplay
  }
}

function triggerHover(target: HTMLElement): void {
  const opts = { bubbles: true, cancelable: true, composed: true, view: window }
  target.dispatchEvent(new PointerEvent('pointerover', opts))
  target.dispatchEvent(new PointerEvent('pointerenter', { ...opts, bubbles: false }))
  target.dispatchEvent(new MouseEvent('mouseover', opts))
  target.dispatchEvent(new MouseEvent('mouseenter', { ...opts, bubbles: false }))
}

export function clickOriginal(
  originalChildren: HTMLElement[],
  selector: string,
  e?: ClickModifiers,
): void {
  const messageRoot = originalChildren[0]?.closest<HTMLElement>(SEL.messageId)
  const isReply = selector === SEL.replyButton || selector.includes('reply') || selector.includes('odpovedz')

  // 1) Zkus najít target přímo v originalChildren nebo messageRoot
  const directTarget = originalChildren
    .flatMap((child) => [child, ...child.querySelectorAll<HTMLElement>(selector)])
    .find((el) => el.matches(selector))
    ?? messageRoot
      ?.querySelectorAll<HTMLElement>(selector)
      ?.[Symbol.iterator]
    ?? undefined

  const direct =
    directTarget && !(directTarget as HTMLElement).closest('.mr-message-host')
      ? (directTarget as HTMLElement)
      : messageRoot
        ? Array.from(messageRoot.querySelectorAll<HTMLElement>(selector))
            .find((el) => !el.closest('.mr-message-host'))
        : undefined

  if (direct) {
    performClick(direct, e)
    return
  }

  // 2) Reply – vyžaduje hover, aby se button vyrenderoval
  const messageId = messageRoot?.getAttribute('data-message-id')
  if (!isReply || !messageId || !messageRoot) {
    console.warn('[replay] element not found:', selector)
    return
  }

  // Hover na zprávu, aby React vyrenderoval reply button
  const hoverTarget =
    originalChildren[0]?.closest<HTMLElement>(SEL.message) ?? messageRoot
  triggerHover(hoverTarget)

  const replySelector = `[data-message-id="${CSS.escape(messageId)}"] ${REPLY_SELECTOR}`

  waitForElement(replySelector, (replyButton) => {
    if (replyButton.closest('.mr-message-host')) return
    performClick(replyButton, e)
  })
}
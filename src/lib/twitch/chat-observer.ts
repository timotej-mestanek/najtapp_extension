import { initializeMessageRenderer, mountMessage } from './messageRenderer'
import { parseMessage } from './parseMessage'
import { SEL } from './selectors'

const PROCESSED_ATTRIBUTE = 'data-mr-processed'
const TARGET_CHANNEL = 'n4jtik'

function isTargetChannel(): boolean {
  return window.location.pathname.split('/')[1]?.toLowerCase() === TARGET_CHANNEL
}

export function startChatObserver(): () => void {
  console.log('[MR] startChatObserver called');
  initializeMessageRenderer()
  const pendingAdd = new Set<Element>()
  const pendingRemove = new Set<Element>()
  const disposers = new WeakMap<Element, () => void>()

  let container: Element | null = null
  let flushFrame: number | null = null
  let watchFrame: number | null = null
  let active = true
  let missingContainerLogged = false
  let targetChannel = isTargetChannel()

  const queueMessages = (node: Node, target: Set<Element>) => {
    if (!(node instanceof Element)) {
      return
    }

    if (node.matches(SEL.message)) {
      target.add(node)
      return
    }

    node.querySelectorAll(SEL.message).forEach((message) => target.add(message))
  }

  const runDisposers = (message: Element) => {
    disposers.get(message)?.()
    disposers.delete(message)
    message.removeAttribute(PROCESSED_ATTRIBUTE)
  }

  const flush = () => {
    flushFrame = null

    for (const message of pendingRemove) {
      if (targetChannel && isTargetChannel() && container?.contains(message)) {
        continue
      }
      runDisposers(message)
    }
    pendingRemove.clear()

    for (const message of pendingAdd) {
      if (
        !targetChannel ||
        !isTargetChannel() ||
        !(message instanceof HTMLElement) ||
        message.hasAttribute(PROCESSED_ATTRIBUTE) ||
        !container?.contains(message)
      ) {
        continue
      }

      message.setAttribute(PROCESSED_ATTRIBUTE, '')
      const data = parseMessage(message)
      console.log('[MR] parsed chat message', data)
      disposers.set(message, mountMessage(message, data))
    }
    pendingAdd.clear()
  }

  const scheduleFlush = () => {
    if (flushFrame === null) {
      flushFrame = requestAnimationFrame(flush)
    }
  }

  const collectRecords = (records: MutationRecord[]) => {
    for (const record of records) {
      if (targetChannel && isTargetChannel()) {
        record.addedNodes.forEach((node) => queueMessages(node, pendingAdd))
      }
      record.removedNodes.forEach((node) => queueMessages(node, pendingRemove))
    }
  }

  const processRecords = (records: MutationRecord[]) => {
    collectRecords(records)
    scheduleFlush()
  }

  const observer = new MutationObserver(processRecords)

  const syncTargetChannel = () => {
    const isTarget = isTargetChannel()
    if (isTarget === targetChannel) {
      return
    }

    targetChannel = isTarget
    pendingAdd.clear()
    if (container) {
      queueMessages(container, targetChannel ? pendingAdd : pendingRemove)
      scheduleFlush()
    }
  }

  const attach = (nextContainer: Element | null) => {
    if (nextContainer === container) {
      return
    }

    if (container) {
      collectRecords(observer.takeRecords())
      queueMessages(container, pendingRemove)
      pendingAdd.clear()
      observer.disconnect()
      scheduleFlush()
    }

    container = nextContainer
    if (container) {
      missingContainerLogged = false
      console.log(
        '[MR] chat container attached',
        container.querySelectorAll(SEL.message).length,
        'existing messages',
      )
      observer.observe(container, { childList: true, subtree: true })
      if (targetChannel) {
        queueMessages(container, pendingAdd)
      }
      scheduleFlush()
    }
  }

  const watchContainer = () => {
    if (!active) {
      return
    }

    syncTargetChannel()
    const nextContainer = document.querySelector(SEL.chatContainer)
    if (!nextContainer && !container && !missingContainerLogged) {
      console.warn('[MR] chat container not found', SEL.chatContainer)
      missingContainerLogged = true
    }
    attach(nextContainer)
    watchFrame = requestAnimationFrame(watchContainer)
  }

  watchFrame = requestAnimationFrame(watchContainer)

  return () => {
    active = false
    if (watchFrame !== null) {
      cancelAnimationFrame(watchFrame)
    }
    if (flushFrame !== null) {
      cancelAnimationFrame(flushFrame)
    }

    collectRecords(observer.takeRecords())
    observer.disconnect()
    if (container) {
      queueMessages(container, pendingRemove)
    }
    for (const message of pendingRemove) {
      runDisposers(message)
    }
    pendingRemove.clear()
    pendingAdd.clear()
  }
}

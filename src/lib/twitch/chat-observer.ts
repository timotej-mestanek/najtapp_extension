import { initializeMessageRenderer, mountMessage } from './messageRenderer'
import { parseMessage } from './parseMessage'
import { SEL } from './selectors'
import { waitForElement } from '../dom'

const PROCESSED_ATTRIBUTE = 'data-mr-processed'
const TARGET_CHANNEL = 'n4jtik'

function isTargetChannel(): boolean {
  return window.location.pathname.split('/')[1]?.toLowerCase() === TARGET_CHANNEL
}

export function startChatObserver(): () => void {
  initializeMessageRenderer()
  const pendingAdd = new Set<Element>()
  const pendingRemove = new Set<Element>()
  const disposers = new WeakMap<Element, () => void>()

  let container: Element | null = null
  let flushFrame: number | null = null
  let cancelWait: (() => void) | null = null
  let active = true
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
  let containerParentObserver: MutationObserver | null = null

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
      containerParentObserver?.disconnect()
      containerParentObserver = null
      scheduleFlush()
    }

    container = nextContainer
    if (container) {
      observer.observe(container, { childList: true, subtree: true })
      const currentContainer = container
      const parent = currentContainer.parentElement
      if (parent) {
        containerParentObserver = new MutationObserver(() => {
          if (container === currentContainer && !currentContainer.isConnected) {
            attach(null)
            waitForContainer()
          }
        })
        containerParentObserver.observe(parent, { childList: true })
      }
      if (targetChannel) {
        queueMessages(container, pendingAdd)
      }
      scheduleFlush()
    }
  }

  const waitForContainer = () => {
    if (!active || !targetChannel || container || cancelWait) {
      return
    }

    let foundContainer = false
    const cancel = waitForElement(SEL.chatContainer, (element) => {
      foundContainer = true
      cancelWait = null
      attach(element)
    })
    if (!foundContainer) {
      cancelWait = cancel
    }
  }

  const handleNavigation = () => {
    syncTargetChannel()
    if (!targetChannel) {
      cancelWait?.()
      cancelWait = null
      return
    }

    if (container && !container.isConnected) {
      attach(null)
    }
    waitForContainer()
  }

  const handleClick = () => {
    queueMicrotask(handleNavigation)
  }

  window.addEventListener('popstate', handleNavigation)
  window.addEventListener('hashchange', handleNavigation)
  window.addEventListener('click', handleClick, true)
  waitForContainer()

  return () => {
    active = false
    window.removeEventListener('popstate', handleNavigation)
    window.removeEventListener('hashchange', handleNavigation)
    window.removeEventListener('click', handleClick, true)
    cancelWait?.()
    cancelWait = null
    if (flushFrame !== null) {
      cancelAnimationFrame(flushFrame)
    }

    collectRecords(observer.takeRecords())
    observer.disconnect()
    containerParentObserver?.disconnect()
    containerParentObserver = null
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

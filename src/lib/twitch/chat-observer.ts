import { createContext, type MessageContext } from './message'
import { SEL } from './selectors'

export type Processor = (ctx: MessageContext) => void | (() => void)

const PROCESSED_ATTRIBUTE = 'data-mr-processed'

export function startChatObserver(processors: Processor[]): () => void {
  const pendingAdd = new Set<Element>()
  const pendingRemove = new Set<Element>()
  const disposers = new WeakMap<Element, (() => void)[]>()

  let container: Element | null = null
  let flushFrame: number | null = null
  let watchFrame: number | null = null
  let active = true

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
    const cleanupFunctions = disposers.get(message)
    if (cleanupFunctions) {
      cleanupFunctions.forEach((dispose) => dispose())
      disposers.delete(message)
    }
    message.removeAttribute(PROCESSED_ATTRIBUTE)
  }

  const flush = () => {
    flushFrame = null

    for (const message of pendingRemove) {
      runDisposers(message)
    }
    pendingRemove.clear()

    for (const message of pendingAdd) {
      if (
        !(message instanceof HTMLElement) ||
        message.hasAttribute(PROCESSED_ATTRIBUTE) ||
        !container?.contains(message)
      ) {
        continue
      }

      message.setAttribute(PROCESSED_ATTRIBUTE, '')
      const context = createContext(message)
      const cleanupFunctions: (() => void)[] = []

      for (const processor of processors) {
        const dispose = processor(context)
        if (dispose) {
          cleanupFunctions.push(dispose)
        }
      }

      if (cleanupFunctions.length > 0) {
        disposers.set(message, cleanupFunctions)
      }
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
      record.addedNodes.forEach((node) => queueMessages(node, pendingAdd))
      record.removedNodes.forEach((node) => queueMessages(node, pendingRemove))
    }
  }

  const processRecords = (records: MutationRecord[]) => {
    collectRecords(records)
    scheduleFlush()
  }

  const observer = new MutationObserver(processRecords)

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
      observer.observe(container, { childList: true, subtree: true })
      queueMessages(container, pendingAdd)
      scheduleFlush()
    }
  }

  const watchContainer = () => {
    if (!active) {
      return
    }

    attach(document.querySelector(SEL.chatContainer))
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

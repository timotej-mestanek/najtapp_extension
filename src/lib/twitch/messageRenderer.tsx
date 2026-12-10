import { createRoot, type Root } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Chat } from '../../components/chat/Chat'
import ChatRoot from '../../components/chat/ChatRoot'
import {
  getCompetitionMessageEvent,
  type CompetitionPopup,
  type MessageData,
} from './parseMessage'

interface MountedMessage {
  host: HTMLElement
  data: MessageData
  animateOnMount: boolean
  activateMessageRender: (compact: boolean) => void
  deactivateMessageRender: () => void
}

const MESSAGE_LAYOUT_PROPERTIES = [
  'height',
  'min-height',
  'max-height',
  'overflow-x',
  'overflow-y',
  'width',
  'box-sizing',
  'padding',
] as const

const messages = new Map<string, MountedMessage>()
const seenMessageIds = new Set<string>()
const seenMessageOrder: string[] = []
const MAX_SEEN_MESSAGES = 500
const COMPETITION_QUESTION_DURATION_MS = 30_000
const COMPETITION_WIN_DURATION_MS = 3_000
let root: Root | null = null
let renderScheduled = false
let initialScrollPending = true
let initialScrollResetScheduled = false
let competitionPopup: CompetitionPopup | null = null
let competitionPopupTimer: ReturnType<typeof setTimeout> | null = null
let competitionPopupVersion = 0

function getUniqueMessageId(id: string): string {
  if (!messages.has(id)) {
    return id
  }

  let suffix = 2
  while (messages.has(`${id}-${suffix}`)) {
    suffix += 1
  }
  return `${id}-${suffix}`
}

function claimEntryAnimation(id: string): boolean {
  if (seenMessageIds.has(id)) {
    return false
  }

  seenMessageIds.add(id)
  seenMessageOrder.push(id)
  if (seenMessageOrder.length > MAX_SEEN_MESSAGES) {
    const oldestId = seenMessageOrder.shift()
    if (oldestId) {
      seenMessageIds.delete(oldestId)
    }
  }
  return true
}

function updateCompetitionQuestion(data: MessageData): void {
  const event = getCompetitionMessageEvent(data)
  if (!event) {
    return
  }

  competitionPopupVersion += 1
  if (competitionPopupTimer) {
    clearTimeout(competitionPopupTimer)
    competitionPopupTimer = null
  }

  if (event.type === 'close') {
    competitionPopup = null
    return
  }

  competitionPopup = event
  const version = competitionPopupVersion
  const duration =
    event.type === 'win'
      ? COMPETITION_WIN_DURATION_MS
      : COMPETITION_QUESTION_DURATION_MS
  competitionPopupTimer = setTimeout(() => {
    if (version !== competitionPopupVersion) {
      return
    }

    competitionPopup = null
    competitionPopupTimer = null
    forceRender()
  }, duration)
}

function findScrollableAncestor(element: HTMLElement): HTMLElement | null {
  let ancestor = element.parentElement

  while (ancestor && ancestor !== document.body) {
    const overflowY = getComputedStyle(ancestor).overflowY
    if (
      (overflowY === 'auto' ||
        overflowY === 'scroll' ||
        overflowY === 'overlay' ||
        overflowY === 'hidden') &&
      ancestor.scrollHeight > ancestor.clientHeight
    ) {
      return ancestor
    }
    ancestor = ancestor.parentElement
  }

  return null
}

function getOverlayContentHeight(host: HTMLElement, article: HTMLElement): number {
  let height = article.offsetHeight

  for (const node of host.querySelectorAll('*')) {
    if (!(node instanceof HTMLElement)) {
      continue
    }

    const element = node
    if (getComputedStyle(element).position !== 'absolute') {
      continue
    }

    let top = 0
    let ancestor: HTMLElement | null = element
    while (ancestor && ancestor !== article) {
      top += ancestor.offsetTop
      ancestor =
        ancestor.offsetParent instanceof HTMLElement
          ? ancestor.offsetParent
          : null
    }

    if (ancestor === article) {
      height = Math.max(height, top + element.offsetHeight)
    }
  }

  return height
}

function ensureRoot(): void {
  if (root) {
    return
  }

  const rootElement = document.createElement('div')
  rootElement.id = 'mr-chat-root'
  rootElement.style.display = 'none'
  document.body.append(rootElement)
  root = createRoot(rootElement)
}

function forceRender(): void {
  if (!root || renderScheduled) {
    return
  }

  renderScheduled = true
  queueMicrotask(() => {
    renderScheduled = false
    if (!root) {
      return
    }

    flushSync(() => {
      root?.render(
        <ChatRoot competitionPopup={competitionPopup}>
          <Chat
            messages={Array.from(messages.entries()).map(([id, entry]) => ({
              id,
              ...entry,
            }))}
          />
        </ChatRoot>,
      )
    })
  })
}

export function initializeMessageRenderer(): void {
  ensureRoot()
  forceRender()
}

export function mountMessage(
  wrapperEl: HTMLElement,
  data: MessageData,
): () => void {
  const scrollContainer = findScrollableAncestor(wrapperEl)
  let forceInitialScroll = initialScrollPending
  if (initialScrollPending && !initialScrollResetScheduled) {
    initialScrollResetScheduled = true
    requestAnimationFrame(() => {
      initialScrollPending = false
    })
  }
  const originalLayout = MESSAGE_LAYOUT_PROPERTIES.map((property) => ({
    property,
    value: wrapperEl.style.getPropertyValue(property),
    priority: wrapperEl.style.getPropertyPriority(property),
  }))
  const originalChildren = Array.from(wrapperEl.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  )
  const originalDisplays = originalChildren.map((child) => child.style.display)

  const host = document.createElement('div')
  host.className = 'mr-message-host'
  host.style.display = 'none'
  host.style.width = '100%'
  host.style.maxWidth = '100%'
  host.style.flex = '1 1 100%'
  host.style.boxSizing = 'border-box'
  host.style.minWidth = '0'
  wrapperEl.append(host)

  let messageRenderActive = false
  const activateMessageRender = (compact: boolean) => {
    if (messageRenderActive) {
      return
    }
    messageRenderActive = true
    wrapperEl.style.setProperty('height', 'auto', 'important')
    wrapperEl.style.setProperty('min-height', '0', 'important')
    wrapperEl.style.setProperty('max-height', 'none', 'important')
    wrapperEl.style.setProperty('overflow-x', 'visible', 'important')
    wrapperEl.style.setProperty('overflow-y', 'visible', 'important')
    wrapperEl.style.setProperty('width', '100%', 'important')
    wrapperEl.style.setProperty('box-sizing', 'border-box', 'important')
    if (compact) {
      wrapperEl.style.setProperty('padding', '0', 'important')
    }
    originalChildren.forEach((child) => {
      child.style.display = 'none'
    })
    host.style.display = 'block'
  }
  const deactivateMessageRender = () => {
    if (!messageRenderActive) {
      return
    }
    messageRenderActive = false
    host.style.display = 'none'
    originalChildren.forEach((child, index) => {
      child.style.display = originalDisplays[index] ?? ''
    })
    for (const { property, value, priority } of originalLayout) {
      if (value) {
        wrapperEl.style.setProperty(property, value, priority)
      } else {
        wrapperEl.style.removeProperty(property)
      }
    }
  }

  let overlayArticle: HTMLElement | null = null
  const observedOverlayElements = new WeakSet<Element>()
  const syncMessageHeight = () => {
    const article = host.querySelector<HTMLElement>('[data-mr-overlay-root]')
    if (!article) {
      return
    }

    if (overlayArticle !== article) {
      overlayArticle = article
      resizeObserver.observe(article)
    }

    for (const node of host.querySelectorAll('*')) {
      if (!(node instanceof HTMLElement)) {
        continue
      }

      const element = node
      if (
        getComputedStyle(element).position === 'absolute' &&
        !observedOverlayElements.has(element)
      ) {
        observedOverlayElements.add(element)
        resizeObserver.observe(element)
      }
    }

    const measuredHeight = getOverlayContentHeight(host, article)
    if (measuredHeight <= 0) {
      return
    }

    const height = `${measuredHeight}px`
    if (host.style.minHeight !== height) {
      host.style.minHeight = height
    }
    if (wrapperEl.style.getPropertyValue('height') !== height) {
      wrapperEl.style.setProperty('height', height, 'important')
    }

    if (scrollContainer) {
      const distanceFromBottom =
        scrollContainer.scrollHeight -
        scrollContainer.clientHeight -
        scrollContainer.scrollTop
      const nearBottom =
        distanceFromBottom <= wrapperEl.getBoundingClientRect().height + 24

      if (forceInitialScroll || nearBottom) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
        forceInitialScroll = false
      }
    }
  }
  const resizeObserver = new ResizeObserver(syncMessageHeight)
  const mutationObserver = new MutationObserver(syncMessageHeight)
  mutationObserver.observe(host, { childList: true, subtree: true })
  syncMessageHeight()

  const messageId = getUniqueMessageId(data.id)
  ensureRoot()
  messages.set(messageId, {
    host,
    data,
    animateOnMount: claimEntryAnimation(messageId),
    activateMessageRender,
    deactivateMessageRender,
  })
  updateCompetitionQuestion(data)
  forceRender()

  let disposed = false
  return () => {
    if (disposed) {
      return
    }
    disposed = true

    if (messages.get(messageId)?.host === host) {
      messages.delete(messageId)
    }
    deactivateMessageRender()
    mutationObserver.disconnect()
    resizeObserver.disconnect()
    host.remove()
    forceRender()
  }
}

export function refreshAll(): void {
  forceRender()
}

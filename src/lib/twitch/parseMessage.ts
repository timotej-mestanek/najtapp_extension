import { SEL } from './selectors'

export type TextFragment =
  | { type: 'text'; text: string }
  | { type: 'emote'; code: string; url: string }
  | { type: 'mention'; username: string }
  | { type: 'link'; url: string; text: string }

export interface MessageBadge {
  id: string
  url: string
  title: string
}

export interface MessageData {
  id: string
  username: string
  usernameColor: string | null
  badges: MessageBadge[]
  timestamp: string | null
  fragments: TextFragment[]
  rawText: string
}

export type CompetitionPopup =
  | { type: 'question'; text: string }
  | { type: 'win'; text: string }

export type CompetitionMessageEvent = CompetitionPopup | { type: 'close' }

const COMPETITION_USERNAME = 'n4jtik'
const QUESTION_TRIGGER = '🎮'
const WIN_TRIGGER = '🏆'
const CLOSE_TRIGGER = '⌛'

function messageContainsTrigger(data: MessageData, trigger: string): boolean {
  return (
    data.rawText.includes(trigger) ||
    data.fragments.some(
      (fragment) =>
        fragment.type === 'emote' && fragment.code.includes(trigger),
    )
  )
}

export function getCompetitionMessageEvent(
  data: MessageData,
): CompetitionMessageEvent | null {
  if (data.username.toLowerCase() !== COMPETITION_USERNAME) {
    return null
  }

  if (messageContainsTrigger(data, WIN_TRIGGER)) {
    return {
      type: 'win',
      text: data.rawText.replace(/🏆\uFE0F?/u, '').trim(),
    }
  }

  if (messageContainsTrigger(data, CLOSE_TRIGGER)) {
    return { type: 'close' }
  }

  if (messageContainsTrigger(data, QUESTION_TRIGGER)) {
    return { type: 'question', text: data.rawText }
  }

  return null
}

function hashMessage(value: string): string {
  let hash = 2166136261
  for (const character of value) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  }
  return `text-${(hash >>> 0).toString(36)}`
}

function getMentionUsername(anchor: HTMLAnchorElement): string | null {
  const href = anchor.getAttribute('href')
  if (!href) {
    return null
  }

  const isTwitchHost =
    anchor.hostname === 'www.twitch.tv' || anchor.hostname === 'twitch.tv'
  const isRelativePath = href.startsWith('/') && !href.startsWith('//')
  if (!isTwitchHost && !isRelativePath) {
    return null
  }

  return anchor.pathname.match(/^\/([a-zA-Z0-9_]+)\/?$/)?.[1] ?? null
}

function appendText(fragments: TextFragment[], text: string): void {
  if (!text) {
    return
  }

  const previous = fragments.at(-1)
  if (previous?.type === 'text') {
    previous.text += text
  } else {
    fragments.push({ type: 'text', text })
  }
}

function parseBody(body: HTMLElement | null): TextFragment[] {
  if (!body) {
    return []
  }

  const fragments: TextFragment[] = []

  const visit = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      appendText(fragments, node.textContent ?? '')
      return
    }

    if (!(node instanceof Element)) {
      return
    }

    if (node.tagName === 'IMG') {
      const image = node as HTMLImageElement
      if (
        image.classList.contains('chat-image') ||
        image.classList.contains('chat-line__message--emote') ||
        image.closest(SEL.emoteLink)
      ) {
        fragments.push({ type: 'emote', code: image.alt, url: image.src })
      }
      return
    }

    if (node.matches(SEL.emoteLink)) {
      node.childNodes.forEach(visit)
      return
    }

    if (node.matches(SEL.link)) {
      const anchor = node as HTMLAnchorElement
      const username = getMentionUsername(anchor)
      if (username) {
        fragments.push({ type: 'mention', username })
      } else {
        const href = anchor.getAttribute('href')
        if (href) {
          fragments.push({
            type: 'link',
            url: anchor.href,
            text: anchor.textContent ?? '',
          })
        } else {
          node.childNodes.forEach(visit)
        }
      }
      return
    }

    node.childNodes.forEach(visit)
  }

  body.childNodes.forEach(visit)
  return fragments
}

export function parseMessage(el: HTMLElement): MessageData {
  const usernameElement = el.querySelector<HTMLElement>(SEL.username)
  const username = usernameElement?.textContent?.trim() ?? ''
  const body = el.querySelector<HTMLElement>(SEL.messageBody)
  const rawText = body?.textContent?.trim() ?? ''
  const ownId = el.getAttribute('data-message-id')
  const ancestorId = el.parentElement
    ?.closest(SEL.messageId)
    ?.getAttribute('data-message-id')

  const badges = Array.from(
    el.querySelectorAll<HTMLImageElement>(SEL.badge),
  )
    .map((image): MessageBadge | null => {
      const title = image.alt
      const source = image.currentSrc || image.getAttribute('src')
      const id =
        title ||
        image.getAttribute('data-badge') ||
        image.getAttribute('data-badge-id') ||
        image.getAttribute('data-a-target') ||
        image.getAttribute('data-test-selector') ||
        source ||
        ''

      if (!id || !source) {
        return null
      }

      return { id, url: image.src, title }
    })
    .filter((badge): badge is MessageBadge => badge !== null)

  return {
    id: ownId || ancestorId || hashMessage(`${username}\0${rawText}`),
    username,
    usernameColor: usernameElement?.style.color || null,
    badges,
    timestamp:
      el.querySelector<HTMLElement>(SEL.timestamp)?.textContent?.trim() || null,
    fragments: parseBody(body),
    rawText,
  }
}

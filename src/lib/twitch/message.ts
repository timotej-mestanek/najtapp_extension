import { getMessageId, SEL } from './selectors'

export interface MessageContext {
  el: HTMLElement
  id: string
  body: HTMLElement | null
  username: string | null
}

export function createContext(el: HTMLElement): MessageContext {
  const username = el.querySelector<HTMLElement>(SEL.username)?.textContent?.trim()

  return {
    el,
    id: getMessageId(el) ?? '',
    body: el.querySelector<HTMLElement>(SEL.messageBody),
    username: username || null,
  }
}

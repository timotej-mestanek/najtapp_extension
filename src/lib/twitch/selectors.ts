export const SEL = {
  chatContainer: '.chat-scrollable-area__message-container',
  message: '[data-a-target="chat-line-message"]',
  messageBody: '.chat-line__message-body',
  username: '[data-a-target="chat-message-username"]',
  textFragment: '.text-fragment',
} as const

export function getMessageId(el: Element): string | null {
  const messageId = el.getAttribute('data-message-id')
  if (messageId) {
    return messageId
  }

  let hash = 2166136261
  for (const character of el.textContent ?? '') {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  }

  return `text-${(hash >>> 0).toString(36)}`
}

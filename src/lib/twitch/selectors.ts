export const SEL = {
  chatContainer: '[data-test-selector="chat-scrollable-area__message-container"]',
  chatInput:
    '[data-a-target="chat-input"][contenteditable], textarea[data-a-target="chat-input"], input[data-a-target="chat-input"], [data-a-target="chat-input"] [contenteditable], [data-a-target="chat-input"] textarea',
  message: '[data-a-target="chat-line-message"]',
  messageBody:
    '[data-a-target="chat-line-message-body"], .chat-line__message-body',
  username: '[data-a-target="chat-message-username"]',
  replyButton: [
    '[data-a-target*="reply" i]',
    '[data-test-selector*="reply" i]',
    '[data-testid*="reply" i]',
    'button[aria-label*="reply" i]',
    'button[title*="reply" i]',
    'button[aria-label^="Kliknutím odpovedz používateľovi" i]',
    'button[title^="Kliknutím odpovedz používateľovi" i]',
    'button[aria-label^="Kliknutím odpověz uživateli" i]',
    'button[title^="Kliknutím odpověz uživateli" i]',
  ].join(', '),
  timestamp: '[data-a-target="chat-timestamp"]',
  badges:
    '[data-a-target="chat-badges"], [data-test-selector="chat-badges"], [data-a-target="chat-line-message-badges"], [data-test-selector="chat-line-message-badges"], .chat-line__message--badges',
  badge:
    '[data-a-target="chat-badges"] img, [data-test-selector="chat-badges"] img, [data-a-target="chat-line-message-badges"] img, [data-test-selector="chat-line-message-badges"] img, .chat-line__message--badges img, img[data-a-target="chat-badge"], img[data-test-selector="chat-badge"], img.chat-badge, .chat-badge img, [data-a-target="chat-badge"] img, [data-test-selector="chat-badge"] img',
  link: 'a',
  emoteLink: 'a[data-a-target="emote-name"]',
  messageId: '[data-message-id]',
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

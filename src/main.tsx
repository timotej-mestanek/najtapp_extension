import { startChatObserver } from './lib/twitch/chat-observer'
import { imageRenderer } from './lib/twitch/processors/image-renderer'
import { messageOverlay } from './lib/twitch/processors/message-overlay'

startChatObserver([
  imageRenderer((_name) => null),
  messageOverlay((context) => context.username === 'test'),
])

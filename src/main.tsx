import { startChatObserver } from './lib/twitch/chat-observer'
import { startBottomPanels } from './lib/twitch/bottomPanels'

console.log("[MR] main.tsx loaded");
startChatObserver()
startBottomPanels()

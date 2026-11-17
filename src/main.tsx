import { startChatObserver } from './lib/twitch/chat-observer'
import { startBottomPanels } from './lib/twitch/bottomPanels'
import { startCurrentLoginLogger } from './lib/twitch/currentUser'

console.log("[MR] main.tsx loaded");
startChatObserver()
startBottomPanels()
startCurrentLoginLogger()

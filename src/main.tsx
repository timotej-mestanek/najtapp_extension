import { startChatObserver } from './lib/twitch/chat-observer'

// TODO: when custom emotes land:
// 1. lift useEmotesData to a tiny React anchor component
// 2. on mapData change, call refreshAll() from messageRenderer
// 3. pass an emote resolver into ChatMessage via a context or prop
console.log("[MR] main.tsx loaded");
startChatObserver()

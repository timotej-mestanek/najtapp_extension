import { startChatObserver } from './lib/twitch/chat-observer'
import { startBottomPanels } from './lib/twitch/bottomPanels'
import { startCurrentLoginLogger } from './lib/twitch/currentUser'
import { installKeyboardCapture } from './lib/keyboard'
import { installNativeAutocompleteHider } from './lib/twitch/nativeAutocomplete'

console.log("[MR] main.tsx loaded");

installKeyboardCapture()
installNativeAutocompleteHider()

startChatObserver()
startBottomPanels()
startCurrentLoginLogger()

import { startChatObserver } from './lib/twitch/chat-observer'
import { startBottomPanels } from './lib/twitch/bottomPanels'
import { startCurrentLoginLogger } from './lib/twitch/currentUser'
import { installKeyboardCapture } from './lib/keyboard'
import { installNativeAutocompleteHider } from './lib/twitch/nativeAutocomplete'
import { startUpdateNotifier } from './lib/update-notifier'

installKeyboardCapture()
installNativeAutocompleteHider()

startChatObserver()
startBottomPanels()
startCurrentLoginLogger()
startUpdateNotifier()

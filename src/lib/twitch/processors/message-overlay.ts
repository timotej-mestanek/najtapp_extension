import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import MessageOverlay from '../../../components/MessageOverlay'
import type { MessageContext } from '../message'
import type { Processor } from '../chat-observer'

export function messageOverlay(
  shouldRender: (ctx: MessageContext) => boolean,
): Processor {
  return (ctx) => {
    if (!shouldRender(ctx)) {
      return
    }

    const host = document.createElement('div')
    host.className = 'mr-message-overlay'
    ctx.el.append(host)

    const root = createRoot(host)
    root.render(createElement(MessageOverlay, { ctx }))

    return () => {
      root.unmount()
      host.remove()
    }
  }
}

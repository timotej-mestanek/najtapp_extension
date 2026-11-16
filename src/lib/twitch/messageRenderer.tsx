import { createRoot, type Root } from 'react-dom/client'
import { createPortal } from 'react-dom'
import ChatMessage from '../../components/ChatMessage'
import ChatRoot from '../../components/ChatRoot'
import type { MessageData } from './parseMessage'

interface MountedMessage {
  host: HTMLElement
  data: MessageData
}

const messages = new Map<string, MountedMessage>()
let root: Root | null = null

function ensureRoot(): void {
  if (root) {
    return
  }

  const rootElement = document.createElement('div')
  rootElement.id = 'mr-chat-root'
  rootElement.style.display = 'none'
  document.body.append(rootElement)
  root = createRoot(rootElement)
}

function forceRender(): void {
  if (!root) {
    return
  }

  const portals = Array.from(messages.entries()).map(([id, { host, data }]) =>
    createPortal(<ChatMessage data={data} />, host, id),
  )

  root.render(<ChatRoot>{portals}</ChatRoot>)
}

export function mountMessage(
  wrapperEl: HTMLElement,
  data: MessageData,
): () => void {
  const originalChildren = Array.from(wrapperEl.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  )
  const originalDisplays = originalChildren.map((child) => child.style.display)
  originalChildren.forEach((child) => {
    child.style.display = 'none'
  })

  const host = document.createElement('div')
  host.className = 'mr-message-host'
  wrapperEl.append(host)

  ensureRoot()
  messages.set(data.id, { host, data })
  forceRender()

  let disposed = false
  return () => {
    if (disposed) {
      return
    }
    disposed = true

    if (messages.get(data.id)?.host === host) {
      messages.delete(data.id)
    }
    host.remove()
    originalChildren.forEach((child, index) => {
      child.style.display = originalDisplays[index] ?? ''
    })
    forceRender()
  }
}

export function refreshAll(): void {
  forceRender()
}

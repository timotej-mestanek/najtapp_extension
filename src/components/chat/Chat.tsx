import { memo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useOverlaysData } from '../../hooks/useOverlaysData'
import type { OverlayConfig } from '../../overlay'
import {
  getCompetitionMessageEvent,
  type MessageData,
} from '../../lib/twitch/parseMessage'
import ChatMessage from './ChatMessage'
import { MessageOverlay } from '../overlays/ChatOverlay'

export interface ChatEntry {
  id: string
  host: HTMLElement
  data: MessageData
  originalChildren: HTMLElement[]
  animateOnMount: boolean
  activateMessageRender: () => void
  deactivateMessageRender: () => void
}

interface ChatMessagePortalProps extends ChatEntry {
  overlayConfig: OverlayConfig
  level: number
}

interface ChatProps {
  messages: ChatEntry[]
}

const ChatMessagePortal = memo(function ChatMessagePortal({
  id,
  host,
  data,
  originalChildren,
  animateOnMount,
  overlayConfig,
  level,
  activateMessageRender,
  deactivateMessageRender,
}: ChatMessagePortalProps) {
  useEffect(() => {
    activateMessageRender()
    return deactivateMessageRender
  }, [activateMessageRender, deactivateMessageRender])

  return createPortal(
    <MessageOverlay
      overlayConfig={overlayConfig}
      level={level}
      animateOnMount={animateOnMount}
    >
      <ChatMessage data={data} originalChildren={originalChildren} />
    </MessageOverlay>,
    host,
    id,
  )
})

export function Chat({ messages }: ChatProps) {
  const { overlaysMapData, overlaysMetaData } = useOverlaysData()

  const renderedMessages = messages
    .filter(({ data }) => getCompetitionMessageEvent(data) === null)
    .flatMap((entry) => {
      const { data } = entry
      const mappedOverlay = overlaysMapData?.[data.username.toLowerCase()] ?? null
      const overlayMatch = mappedOverlay?.match(/^(.*)_lvl(\d+)$/)
      const overlayKey = overlayMatch?.[1] ?? mappedOverlay
      const overlayConfig: OverlayConfig | null = overlayKey
        ? overlaysMetaData?.[overlayKey] ?? null
        : null
      if (!overlayConfig) {
        return []
      }

      return [
        <ChatMessagePortal
          key={entry.id}
          {...entry}
          overlayConfig={overlayConfig}
          level={overlayMatch ? Number(overlayMatch[2]) : 1}
        />,
      ]
    })

  return <>{renderedMessages}</>
}

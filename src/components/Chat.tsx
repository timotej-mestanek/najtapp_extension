import { memo } from 'react'
import { createPortal } from 'react-dom'
import { useOverlaysData } from '../hooks/useOverlaysData'
import type { OverlayConfig } from '../overlay'
import {
  getCompetitionMessageEvent,
  type MessageData,
} from '../lib/twitch/parseMessage'
import  ChatMessage  from './ChatMessage'
import { MessageOverlay } from './ChatOverlay'

export interface ChatEntry {
  id: string
  host: HTMLElement
  data: MessageData
  animateOnMount: boolean
}

interface ChatMessagePortalProps extends ChatEntry {
  overlayConfig: OverlayConfig | null
  level: number
}

interface ChatProps {
  messages: ChatEntry[]
}

const ChatMessagePortal = memo(function ChatMessagePortal({
  id,
  host,
  data,
  animateOnMount,
  overlayConfig,
  level,
}: ChatMessagePortalProps) {
  return createPortal(
    <MessageOverlay
      overlayConfig={overlayConfig}
      level={level}
      animateOnMount={animateOnMount}
    >
      <ChatMessage data={data} />
    </MessageOverlay>,
    host,
    id,
  )
})

export function Chat({ messages }: ChatProps) {
  const { overlaysMapData, overlaysMetaData } = useOverlaysData()

  const renderedMessages = messages
    .filter(({ data }) => getCompetitionMessageEvent(data) === null)
    .map(({ id, host, data, animateOnMount }) => {
      const mappedOverlay = overlaysMapData?.[data.username.toLowerCase()] ?? null
      const overlayMatch = mappedOverlay?.match(/^(.*)_lvl(\d+)$/)
      const overlayKey = overlayMatch?.[1] ?? mappedOverlay
      const overlayLevel = overlayMatch ? Number(overlayMatch[2]) : 1
      const overlayConfig: OverlayConfig | null = overlayKey
        ? overlaysMetaData?.[overlayKey] ?? null
        : null

      return (
        <ChatMessagePortal
          key={id}
          id={id}
          host={host}
          data={data}
          animateOnMount={animateOnMount}
          overlayConfig={overlayConfig}
          level={overlayLevel}
        />
      )
    })

  return <>{renderedMessages}</>
}

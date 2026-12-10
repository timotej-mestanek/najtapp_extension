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
  animateOnMount: boolean
  activateMessageRender: (compact: boolean) => void
  deactivateMessageRender: () => void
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
  activateMessageRender,
  deactivateMessageRender,
}: ChatMessagePortalProps) {
  useEffect(() => {
    activateMessageRender(!overlayConfig)
    return deactivateMessageRender
  }, [activateMessageRender, deactivateMessageRender, overlayConfig])

  return createPortal(
    overlayConfig ? (
      <MessageOverlay
        overlayConfig={overlayConfig}
        level={level}
        animateOnMount={animateOnMount}
      >
        <ChatMessage data={data} />
      </MessageOverlay>
    ) : (
      <ChatMessage data={data} variant="default" />
    ),
    host,
    id,
  )
})

export function Chat({ messages }: ChatProps) {
  const { overlaysMapData, overlaysMetaData } = useOverlaysData()

  const renderedMessages = messages
    .filter(({ data }) => getCompetitionMessageEvent(data) === null)
    .map((entry) => {
      const {
        id,
        host,
        data,
        animateOnMount,
        activateMessageRender,
        deactivateMessageRender,
      } = entry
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
          activateMessageRender={activateMessageRender}
          deactivateMessageRender={deactivateMessageRender}
        />
      )
    })

  return <>{renderedMessages}</>
}

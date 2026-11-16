import { Fragment, memo, type ReactNode } from 'react'
import type { MessageData, TextFragment } from '../lib/twitch/parseMessage'

export interface ChatMessageProps {
  data: MessageData
  className?: string
  children?: ReactNode
}

function renderFragment(fragment: TextFragment, index: number) {
  switch (fragment.type) {
    case 'text':
      return <Fragment key={index}>{fragment.text}</Fragment>
    case 'emote':
      return (
        <img
          key={index}
          className="mr-emote"
          src={fragment.url}
          alt={fragment.code}
          style={{ height: 28, verticalAlign: 'middle' }}
        />
      )
    case 'mention':
      return (
        <span key={index} className="mr-mention">
          @{fragment.username}
        </span>
      )
    case 'link':
      return (
        <a
          key={index}
          className="mr-link"
          href={fragment.url}
          target="_blank"
          rel="noreferrer noopener"
        >
          {fragment.text}
        </a>
      )
  }
}

function ChatMessage({ data, className, children }: ChatMessageProps) {
  const containerClassName = ['mr-chat-message', className]
    .filter(Boolean)
    .join(' ')

  console.log('[ChatMessage] render', data)

  return (
    <div className={containerClassName}>
      {data.badges.length > 0 && (
        <span className="mr-chat-message-badges">
          {data.badges.map((badge, index) => (
            <img
              key={`${badge.id}-${index}`}
              src={badge.url}
              alt={badge.title}
              title={badge.title}
            />
          ))}
        </span>
      )}
      <header className="mr-chat-message-header">
        {data.timestamp && <time>{data.timestamp}</time>}
        <span style={data.usernameColor ? { color: data.usernameColor } : undefined}>
          {data.username}
        </span>
      </header>
      <div className="mr-chat-message-body">
        {data.fragments.map(renderFragment)}
      </div>
      {children}
    </div>
  )
}

export default memo(ChatMessage)

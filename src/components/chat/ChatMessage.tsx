import { Fragment, memo, type ReactNode } from 'react'
import type { MessageData, TextFragment } from '../../lib/twitch/parseMessage'
import { useEmoteResolver } from '../../lib/emotes/EmoteContext'
import { SEL } from '../../lib/twitch/selectors'
import { getCurrentLoginFromCookie } from '../../lib/twitch/currentUser'
import { clickOriginal } from '../../utils/clickOriginal'
import styles from './ChatMessage.module.css'

const SELECTOR_NICKNAME = SEL.username

export interface ChatMessageProps {
  data: MessageData
  originalChildren: HTMLElement[]
  className?: string
  children?: ReactNode
}

function renderFragment(
  fragment: TextFragment,
  index: number,
  username: string,
  resolver: ReturnType<typeof useEmoteResolver>,
) {
  switch (fragment.type) {
    case 'text': {
      const parts = fragment.text.split(resolver.getRegexFor(username))
      return parts.map((part, partIndex) => {
        const key = `${index}-${partIndex}`
        if (!part) {
          return null
        }
        if (partIndex % 2 === 1) {
          return (
            <img
              key={key}
              className={styles.emote}
              src={resolver.getEmoteUrl(username, part) ?? ''}
              alt={part}
            />
          )
        }
        return <Fragment key={key}>{part}</Fragment>
      })
    }
    case 'emote':
      return (
        <img
          key={index}
          className={styles.emote}
          src={fragment.url}
          alt={fragment.code}
        />
      )
    case 'mention':
      return (
        <span key={index} className={styles.mention}>
          @{fragment.username}
        </span>
      )
    case 'link':
      return (
        <a
          key={index}
          className={styles.link}
          href={fragment.url}
          target="_blank"
          rel="noreferrer noopener"
        >
          {fragment.text}
        </a>
      )
  }
}

function ChatMessage({
  data,
  originalChildren,
  className,
  children,
}: ChatMessageProps) {
  const resolver = useEmoteResolver()
  const isOwnMessage =
    data.username.toLowerCase() ===
    getCurrentLoginFromCookie()?.toLowerCase()
  const containerClassName = [styles.message, className]
    .filter(Boolean)
    .join(' ')
  const username = (
    <button
      type="button"
      className={styles.username}
      style={data.usernameColor ? { color: data.usernameColor } : undefined}
      onClick={(event) =>
        clickOriginal(originalChildren, SELECTOR_NICKNAME, event)
      }
    >
      {data.username}
    </button>
  )
  const badges = data.badges.length > 0 && (
    <span className={styles.badges}>
      {data.badges.map((badge, index) => (
        <img
          key={`${badge.id}-${index}`}
          className={styles.badge}
          src={badge.url}
          alt={badge.title}
          title={badge.title}
        />
      ))}
    </span>
  )

  return (
    <div className={containerClassName}>
      <header className={styles.header}>
        {data.timestamp && (
          <time className={styles.timestamp}>{data.timestamp}</time>
        )}
        {username}
        {data.badges.length > 0 && (
          <span className={styles.separator} aria-hidden="true" />
        )}
        {badges}
        {!isOwnMessage && (
          <button
            type="button"
            className={styles.replyButton}
            aria-label="Odpovědět"
            title="Odpovědět"
            onClick={(event) =>
              clickOriginal(originalChildren, SEL.replyButton, event)
            }
          >
            Reply
          </button>
        )}
      </header>
      <div className={styles.body} key={resolver.version}>
        {data.fragments.map((fragment, index) =>
          renderFragment(fragment, index, data.username, resolver),
        )}
      </div>
      {children}
    </div>
  )
}

export default memo(ChatMessage)

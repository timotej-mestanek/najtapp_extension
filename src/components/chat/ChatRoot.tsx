import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useEmotesData } from '../../hooks/useEmotesData'
import type { ParsedUser } from '../../types'
import { EmoteContext, type EmoteResolver } from '../../lib/emotes/EmoteContext'
import { waitForElement } from '../../lib/dom'
import type { CompetitionPopup as CompetitionPopupState } from '../../lib/twitch/parseMessage'
import { SEL } from '../../lib/twitch/selectors'
import { EmoteAutocomplete } from './EmoteAutocomplete'
import popupStyles from './CompetitionQuestionPopup.module.css'
import { motion } from 'framer-motion'

interface ChatInputMount {
  input: HTMLElement
  mount: HTMLElement
}

interface RegexCache {
  users: ParsedUser[]
  regexes: Map<string, RegExp>
}

interface PopupPosition {
  left: number
  top: number
  width: number
}

interface CompetitionQuestionPopupProps {
  input: HTMLElement
  popup: CompetitionPopupState
}

function CompetitionQuestionPopup({
  input,
  popup,
}: CompetitionQuestionPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<PopupPosition>({
    left: 8,
    top: 8,
    width: 240,
  })

  useEffect(() => {
    const updatePosition = () => {
      const container =
        input.closest<HTMLElement>('form') ?? input.parentElement ?? input
      const rect = container.getBoundingClientRect()
      const width = Math.min(
        Math.max(rect.width, input.getBoundingClientRect().width),
        Math.max(0, window.innerWidth - 16),
      )
      const height = Math.min(
        popupRef.current?.getBoundingClientRect().height ?? 96,
        Math.max(0, window.innerHeight - 16),
      )
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
      const above = rect.top - height - 8
      const top =
        above >= 8
          ? above
          : Math.min(rect.bottom + 8, window.innerHeight - height - 8)

      setPosition({ left, top: Math.max(8, top), width })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    const resizeObserver = new ResizeObserver(updatePosition)
    if (popupRef.current) {
      resizeObserver.observe(popupRef.current)
    }

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      resizeObserver.disconnect()
    }
  }, [input, popup])

  return (
    <div
      ref={popupRef}
      className={popupStyles.popup}
      role="status"
      aria-live="assertive"
      style={{
        left: position.left,
        top: position.top,
        width: position.width,
      }}
    >
      <motion.div
        key={`${popup.type}-${popup.text}`}
        initial={
          popup.type === 'win'
            ? { opacity: 0, scale: 0.82, y: 14, rotate: -2 }
            : { opacity: 0, y: 8 }
        }
        animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
        transition={
          popup.type === 'win'
            ? { type: 'spring', stiffness: 360, damping: 20 }
            : { duration: 0.2, ease: 'easeOut' }
        }
      >
        {popup.type === 'win' ? (
          <div className={popupStyles.win}>
            <strong className={popupStyles.winTitle}>🎉 Gratulujeme!</strong>
            {popup.text && <div className={popupStyles.winText}>{popup.text}</div>}
          </div>
        ) : (
          popup.text
        )}
      </motion.div>
    </div>
  )
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface ChatRootProps {
  children?: ReactNode
  competitionPopup: CompetitionPopupState | null
}

export default function ChatRoot({
  children,
  competitionPopup,
}: ChatRootProps) {
  const { users, isLoading, error } = useEmotesData()
  const [version, setVersion] = useState(0)
  const [chatInputMount, setChatInputMount] = useState<ChatInputMount | null>(
    null,
  )
  const versionUsers = useRef(users)
  const regexCache = useRef<RegexCache>({ users, regexes: new Map() })

  if (regexCache.current.users !== users) {
    regexCache.current = { users, regexes: new Map() }
  }

  useEffect(() => {
    if (versionUsers.current !== users) {
      versionUsers.current = users
      setVersion((currentVersion) => currentVersion + 1)
    }
  }, [users])

  useEffect(() => {
    let active = true
    let cancelWait: (() => void) | null = null
    let observer: MutationObserver | null = null
    let mounted: ChatInputMount | null = null

    const waitForChatInput = () => {
      if (!active || cancelWait || mounted) {
        return
      }

      let foundInput = false
      const cancel = waitForElement(SEL.chatInput, (input) => {
        foundInput = true
        cancelWait = null
        if (!active) {
          return
        }

        const mount = document.createElement('div')
        mount.dataset.mrEmoteAutocomplete = ''
        document.body.append(mount)
        mounted = { input, mount }
        setChatInputMount(mounted)

        observer = new MutationObserver((records) => {
          if (!mounted) {
            return
          }

          const wasRemoved = records.some((record) =>
            Array.from(record.removedNodes).some(
              (node) =>
                node === mounted?.input ||
                node === mounted?.mount ||
                (node instanceof Element &&
                  (node.contains(mounted?.input ?? null) ||
                    node.contains(mounted?.mount ?? null))),
            ),
          )
          if (
            !wasRemoved ||
            (mounted.input.isConnected && mounted.mount.isConnected)
          ) {
            return
          }

          observer?.disconnect()
          observer = null
          const previous = mounted
          mounted = null
          previous.mount.remove()
          setChatInputMount((current) =>
            current?.mount === previous.mount ? null : current,
          )
          waitForChatInput()
        })
        if (input.parentElement) {
          observer.observe(input.parentElement, {
            childList: true,
            subtree: true,
          })
          if (input.parentElement.parentElement) {
            observer.observe(input.parentElement.parentElement, {
              childList: true,
            })
          }
        }
        if (document.body) {
          observer.observe(document.body, { childList: true })
        }
      })

      if (!foundInput) {
        cancelWait = cancel
      }
    }

    waitForChatInput()
    return () => {
      active = false
      cancelWait?.()
      observer?.disconnect()
      mounted?.mount.remove()
    }
  }, [])

  const resolver = useMemo<EmoteResolver>(() => {
    const findUser = (username: string) =>
      users.find(
        (user) => user.username.toLowerCase() === username.toLowerCase(),
      )

    return {
      getRegexFor(username) {
        const key = username.toLowerCase()
        const cached = regexCache.current.regexes.get(key)
        if (cached) {
          return cached
        }

        const codes = Array.from(
          new Set(findUser(username)?.emotes.map((emote) => emote.trigger) ?? []),
        )
          .filter(Boolean)
          .sort((left, right) => right.length - left.length)

        const alternatives = codes.map(escapeRegex).join('|')
        const regex = alternatives
          ? new RegExp(`(?<![\\w-])(?::)?(${alternatives})(?::)?(?![\\w-])`, 'g')
          : new RegExp('(?!)', 'g')

        regexCache.current.regexes.set(key, regex)
        return regex
      },
      getEmoteUrl(username, code) {
        return (
          findUser(username)?.emotes.find((emote) => emote.trigger === code)
            ?.fullImageUrl ?? null
        )
      },
      version,
    }
  }, [users, version])

  return (
    <EmoteContext.Provider value={resolver}>
      {children}
      {chatInputMount &&
        createPortal(
          <>
            <EmoteAutocomplete
              input={chatInputMount.input}
              users={users}
              isLoading={isLoading}
              error={error}
            />
            {competitionPopup !== null && (
              <CompetitionQuestionPopup
                input={chatInputMount.input}
                popup={competitionPopup}
              />
            )}
          </>,
          chatInputMount.mount,
        )}
    </EmoteContext.Provider>
  )
}

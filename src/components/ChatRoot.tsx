import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useEmotesData } from '../hooks/useEmotesData'
import type { ParsedUser } from '../types'
import { EmoteContext, type EmoteResolver } from '../lib/emotes/EmoteContext'
import { waitForElement } from '../lib/dom'
import { SEL } from '../lib/twitch/selectors'
import { EmoteAutocomplete } from './EmoteAutocomplete'

interface ChatInputMount {
  input: HTMLElement
  mount: HTMLElement
}

interface RegexCache {
  users: ParsedUser[]
  regexes: Map<string, RegExp>
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface ChatRootProps {
  children?: ReactNode
}

export default function ChatRoot({ children }: ChatRootProps) {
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
          <EmoteAutocomplete
            input={chatInputMount.input}
            users={users}
            isLoading={isLoading}
            error={error}
          />,
          chatInputMount.mount,
        )}
    </EmoteContext.Provider>
  )
}

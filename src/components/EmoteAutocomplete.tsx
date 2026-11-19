import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getTextBeforeCaret, replaceTextBeforeCaret } from '../lib/dom'
import { getCurrentLoginFromCookie } from '../lib/twitch/currentUser'
import type { ParsedUser } from '../types'
import styles from './EmoteAutocomplete.module.css'
import { getTwitchEmotes } from '../lib/twitch/emotes'
import { setKeyHandler } from '../lib/keyboard'
import { activateNativeHiding } from '../lib/twitch/nativeAutocomplete'


interface ActiveQuery {
  query: string
  token: string
}

interface Position {
  left: number
  top: number
  width: number
}

interface LoginState {
  login: string | null
  error: string | null
}

interface EmoteAutocompleteProps {
  input: HTMLElement
  users: ParsedUser[]
  isLoading: boolean
  error: string | null
}

type Emote = ParsedUser['emotes'][number]

function readLogin(): LoginState {
  try {
    return { login: getCurrentLoginFromCookie(), error: null }
  } catch (error) {
    return {
      login: null,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to read the Twitch login cookie.',
    }
  }
}

function findActiveQuery(input: HTMLElement): ActiveQuery | null {
  const textBeforeCaret = getTextBeforeCaret(input)
  if (textBeforeCaret === null) return null

  const match = /:([^\s:]+)$/.exec(textBeforeCaret)
  if (!match) return null

  return { query: match[1], token: match[0] }
}

export function EmoteAutocomplete({
  input,
  users,
  isLoading,
  error,
}: EmoteAutocompleteProps) {
  const [activeQuery, setActiveQuery] = useState<ActiveQuery | null>(null)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [account, setAccount] = useState(readLogin)
  const [position, setPosition] = useState<Position>({ left: 8, top: 8, width: 240 })
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
  if (!activeQuery) return
  return activateNativeHiding(input)
}, [activeQuery, input])

  
  const emotes = useMemo(
    () =>
      users.find(
        (user) => user.username.toLowerCase() === account.login?.toLowerCase(),
      )?.emotes ?? [],
    [account.login, users],
  )

const matches = useMemo(() => {
  if (!activeQuery) return []
  const query = activeQuery.query.toLowerCase()

  const own = emotes.filter((e) => e.trigger.toLowerCase().includes(query))
  const seen = new Set(own.map((e) => e.trigger))

  const twitch = getTwitchEmotes(input).filter(
    (e) => !seen.has(e.trigger) && e.trigger.toLowerCase().includes(query),
  )

  const all = [...own, ...twitch] as Emote[]
  const rank = (e: Emote) => (e.trigger.toLowerCase().startsWith(query) ? 0 : 1)

  // sort je stabilní, takže pořadí "vaše, pak Twitch" se v rámci skupiny zachová
  return all.sort((a, b) => rank(a) - rank(b)).slice(0, 80)
}, [activeQuery, emotes, input])


  
  const stateRef = useRef({ matches, selectedIndex, activeQuery })
  stateRef.current = { matches, selectedIndex, activeQuery }

  async function selectEmote(emote: Emote) {
    const query = findActiveQuery(input)
    if (!query) return

    if (await replaceTextBeforeCaret(input, query.token, `${emote.trigger} `)) {
      setActiveQuery(null)
    }
  }
  const selectEmoteRef = useRef(selectEmote)
  selectEmoteRef.current = selectEmote

  // Sledování inputu
  useEffect(() => {
    const refresh = (e: Event) => {
      const next = findActiveQuery(input)
      console.log('[MR] refresh', e.type, next, getTextBeforeCaret(input))
      setActiveQuery((prev) => {
        if (prev?.token === next?.token) return prev // žádná změna -> žádný reset
        setSelectedIndex(0)
        return next
      })
      setAccount((prev) => {
        const fresh = readLogin()
        return prev.login === fresh.login && prev.error === fresh.error ? prev : fresh
      })
    }
    const close = () => setActiveQuery(null)

    input.addEventListener('input', refresh)
    input.addEventListener('click', refresh)
    input.addEventListener('focus', refresh)
    input.addEventListener('blur', close)
    document.addEventListener('selectionchange', refresh)
    // keyup záměrně NEPOSLOUCHÁME (resetovalo by to výběr)

    return () => {
      input.removeEventListener('input', refresh)
      input.removeEventListener('click', refresh)
      input.removeEventListener('focus', refresh)
      input.removeEventListener('blur', close)
      document.removeEventListener('selectionchange', refresh)
    }
  }, [input])

  // Klávesy: window + capture => jsme PŘED Twitchem
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { matches, selectedIndex, activeQuery } = stateRef.current
      if (!activeQuery) return
      if (!(event.target instanceof Node) || !input.contains(event.target)) return
      if (event.isComposing) return

      const block = () => {
        event.preventDefault()
        event.stopImmediatePropagation()
      }

      if (event.key === 'Escape') {
        block()
        setActiveQuery(null)
      } else if (matches.length > 0) {
        if (event.key === 'ArrowDown') {
          block()
          setSelectedIndex((i) => (i + 1) % matches.length)
        } else if (event.key === 'ArrowUp') {
          block()
          setSelectedIndex((i) => (i - 1 + matches.length) % matches.length)
        } else if (event.key === 'Enter' || event.key === 'Tab') {
          block()
          const emote = matches[selectedIndex]
          if (emote) void selectEmoteRef.current(emote)
        }
      }
    }

  setKeyHandler(onKeyDown)
  return () => setKeyHandler(null)
  }, [input])

  // Pozice
  useEffect(() => {
    if (!activeQuery) return

    const updatePosition = () => {
      const rect = input.getBoundingClientRect()
      const width = Math.min(
        Math.max(rect.width, 240),
        Math.max(0, window.innerWidth - 16),
      )
      const height = Math.min(260, Math.max(64, matches.length * 44 + 12))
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
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [activeQuery, input, matches.length])

  // Držet vybranou položku ve viewportu
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex, matches])

  if (!activeQuery) return null

  return createPortal(
    <div
      className={styles.popup}
      style={{ left: position.left, top: position.top, width: position.width }}
    >
      {error ? (
        <p className={styles.message}>{error}</p>
      ) : isLoading ? (
        <p className={styles.message}>Loading emotes…</p>
      ) : account.error ? (
        <p className={styles.message}>{account.error}</p>
      ) : !account.login ? (
        <p className={styles.message}>Login cookie not found.</p>
      ) : matches.length === 0 ? (
        <p className={styles.message}>No matching emotes.</p>
      ) : (
        <div
          ref={listRef}
          className={styles.list}
          role="listbox"
          aria-label="Emote suggestions"
        >
          {matches.map((emote, index) => (
            <button
              className={styles.option}
              key={`${emote.id}:${emote.trigger}`}
              type="button"
              role="option"
              aria-selected={index === selectedIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void selectEmote(emote)}
            >
              <img className={styles.image} src={emote.fullImageUrl} alt="" />
              <span className={styles.trigger}>{emote.trigger}</span>
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}
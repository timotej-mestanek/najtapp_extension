import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getTextBeforeCaret, replaceTextBeforeCaret } from '../../lib/dom'
import { getCurrentLoginFromCookie } from '../../lib/twitch/currentUser'
import type { ParsedUser } from '../../types'
import styles from './EmoteAutocomplete.module.css'
import { getTwitchEmotes } from '../../lib/twitch/emotes'
import { setKeyHandler } from '../../lib/keyboard'
import { activateNativeHiding } from '../../lib/twitch/nativeAutocomplete'
import { GamesMenu } from '../games/GamesMenu'
import { ShopMenu } from '../shop/ShopMenu'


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
type MenuTab = 'emotes' | 'favorites' | 'games' | 'shop' | 'settings'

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
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeMenuTab, setActiveMenuTab] = useState<MenuTab>('emotes')
  const [favoriteTriggers, setFavoriteTriggers] = useState<Set<string>>(
    () => new Set(),
  )
  const [showEmoteNames, setShowEmoteNames] = useState(true)
  const [menuMessage, setMenuMessage] = useState('')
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

  const menuEmotes = useMemo(
    () =>
      activeMenuTab === 'favorites'
        ? emotes.filter((emote) => favoriteTriggers.has(emote.trigger))
        : emotes,
    [activeMenuTab, emotes, favoriteTriggers],
  )

  
  const stateRef = useRef({ matches, selectedIndex, activeQuery })
  stateRef.current = { matches, selectedIndex, activeQuery }

  async function selectEmote(emote: Emote) {
    const query = findActiveQuery(input)
    if (!query) return

    if (await replaceTextBeforeCaret(input, query.token, `${emote.trigger} `)) {
      setActiveQuery(null)
    }
  }

  async function insertMenuEmote(emote: Emote) {
    const query = findActiveQuery(input)
    const inserted = await replaceTextBeforeCaret(
      input,
      query?.token ?? '',
      `${emote.trigger} `,
    )
    if (inserted) {
      setMenuMessage('')
      setActiveQuery(null)
      setIsMenuOpen(false)
    } else {
      setMenuMessage('Click the chat input to choose where to insert an emote.')
    }
  }

  function toggleFavorite(trigger: string) {
    setFavoriteTriggers((previous) => {
      const next = new Set(previous)
      if (next.has(trigger)) next.delete(trigger)
      else next.add(trigger)
      return next
    })
  }

  const selectEmoteRef = useRef(selectEmote)
  selectEmoteRef.current = selectEmote

  // Sledování inputu
  useEffect(() => {
    const refresh = () => {
      const next = findActiveQuery(input)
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

  return createPortal(
    <>
      <button
        className={styles.menuToggle}
        type="button"
        aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={isMenuOpen}
        aria-controls="emote-autocomplete-menu"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setIsMenuOpen((open) => !open)}
      >
        <svg
          className={styles.menuIcon}
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path d="m6 15 6-6 6 6" />
        </svg>
      </button>
      <button
        className={`${styles.menuBackdrop} ${isMenuOpen ? styles.menuBackdropOpen : ''}`}
        type="button"
        aria-label="Close menu"
        aria-hidden={!isMenuOpen}
        inert={!isMenuOpen}
        tabIndex={-1}
        onClick={() => setIsMenuOpen(false)}
      />
      <section
        id="emote-autocomplete-menu"
        className={`${styles.menuPanel} ${isMenuOpen ? styles.menuPanelOpen : ''}`}
        aria-hidden={!isMenuOpen}
        inert={!isMenuOpen}
      >
        <div className={styles.menuHeader}>
          <button
            className={styles.menuClose}
            type="button"
            aria-label="Close menu"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setIsMenuOpen(false)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <nav className={styles.menuTabs} aria-label="Menu sections">
          {([
            ['emotes', 'Emotes'],
            ['favorites', `Favorites (${favoriteTriggers.size})`],
            ['games', 'Games'],
            ['shop', 'Shop'],
            ['settings', 'Settings'],
          ] as const).map(([tab, label]) => (
            <button
              key={tab}
              className={styles.menuTab}
              type="button"
              aria-current={activeMenuTab === tab ? 'page' : undefined}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setActiveMenuTab(tab)
                setMenuMessage('')
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div
          className={`${styles.menuContent} ${activeMenuTab === 'games' ? styles.menuContentNoScroll : ''}`}
        >
          <div
            className={styles.gameTabPanel}
            hidden={activeMenuTab !== 'games'}
          >
            <GamesMenu />
          </div>
          {activeMenuTab === 'shop' ? (
            <ShopMenu />
          ) : activeMenuTab === 'settings' ? (
            <div className={styles.settingsPanel}>
              <label className={styles.settingRow}>
                <span>
                  <strong>Show emote names</strong>
                  <small>Display the trigger under each emote.</small>
                </span>
                <input
                  type="checkbox"
                  checked={showEmoteNames}
                  onChange={(event) => setShowEmoteNames(event.target.checked)}
                />
              </label>
              <p className={styles.accountInfo}>
                {account.error ?? (account.login
                  ? `Twitch account: ${account.login} · ${emotes.length} emotes`
                  : 'Log in to Twitch to load your personal emotes.')}
              </p>
            </div>
          ) : activeMenuTab !== 'games' && menuEmotes.length > 0 ? (
            <div className={styles.emoteGrid}>
              {menuEmotes.map((emote) => (
                <div className={styles.emoteCard} key={`${emote.id}:${emote.trigger}`}>
                  <button
                    className={styles.emoteInsert}
                    type="button"
                    title={`Insert ${emote.trigger}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => void insertMenuEmote(emote)}
                  >
                    <img src={emote.fullImageUrl} alt="" loading="lazy" />
                    {showEmoteNames && (
                      <span className={styles.emoteName}>{emote.trigger}</span>
                    )}
                  </button>
                  <button
                    className={styles.favoriteButton}
                    type="button"
                    aria-label={
                      favoriteTriggers.has(emote.trigger)
                        ? `Remove ${emote.trigger} from favorites`
                        : `Add ${emote.trigger} to favorites`
                    }
                    aria-pressed={favoriteTriggers.has(emote.trigger)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => toggleFavorite(emote.trigger)}
                  >
                    {favoriteTriggers.has(emote.trigger) ? '★' : '☆'}
                  </button>
                </div>
              ))}
            </div>
          ) : activeMenuTab !== 'games' ? (
            <p className={styles.menuMessage}>
              {activeMenuTab === 'favorites'
                ? 'No favorites yet. Select the star on an emote to save it here.'
                : error ?? (isLoading
                  ? 'Loading your emotes…'
                  : 'No personal emotes found for this account.')}
            </p>
          ) : null}
          {menuMessage && <p className={styles.menuMessage}>{menuMessage}</p>}
        </div>
      </section>
      {activeQuery && (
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
        </div>
      )}
    </>,
    document.body,
  )
}
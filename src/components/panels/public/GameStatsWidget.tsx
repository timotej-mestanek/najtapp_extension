import { useEffect, useMemo, useState } from 'react'
import { PanelCard } from '../shared/PanelCard'
import styles from './GameStatsWidget.module.css'

type StatValue = string | number | null

interface GameStatsPlayer {
  name: string
  kd: number | null
  stats: Record<string, StatValue>
}

interface Fallback {
  icon: string
  title: string
  detail: string
}

type ParsedSnapshot =
  | { status: 'fallback'; fallback: Fallback }
  | { status: 'ready'; gameName: string; players: GameStatsPlayer[] }

export interface GameStatsWidgetProps {
  snapshot?: unknown
}

const numberFormat = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

const statLabels: Record<string, string> = {
  'Ranked zápasy': 'Ranked Matches',
  'Headshot rate': 'Headshot Rate',
  'Nejdelší kill': 'Longest Kill',
  'Nejvyšší damage': 'Most Damage',
  'Průměrný damage': 'Average Damage',
}

const waitingForStats: Fallback = {
  icon: '⌁',
  title: 'Waiting for game stats',
  detail: 'Stats will appear when they are sent to the panel.',
}

const fallbacks = {
  invalidFormat: {
    icon: '⌁',
    title: 'Waiting for game stats',
    detail: 'The message has an invalid format.',
  },
  missingLive: {
    icon: '⌁',
    title: 'Waiting for game stats',
    detail: 'The message is missing the stream status.',
  },
  missingPlayers: {
    icon: '⌁',
    title: 'Waiting for game stats',
    detail: 'The message does not contain player data.',
  },
  noPlayers: {
    icon: '⌁',
    title: 'Stats are not available yet',
    detail: 'No player stats are available for this game.',
  },
  invalidJson: {
    icon: '!',
    title: 'Invalid message',
    detail: 'The game stats message contains invalid JSON.',
  },
} satisfies Record<string, Fallback>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStatValue(value: unknown): value is StatValue {
  return (
    value === null ||
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
}

function isGameStatsPlayer(value: unknown): value is GameStatsPlayer {
  if (!isRecord(value) || typeof value.name !== 'string') {
    return false
  }

  if (
    value.kd !== null &&
    (typeof value.kd !== 'number' || !Number.isFinite(value.kd))
  ) {
    return false
  }

  return (
    isRecord(value.stats) &&
    Object.values(value.stats).every(isStatValue)
  )
}

function parseSnapshot(snapshot: unknown): ParsedSnapshot {
  if (snapshot === undefined || snapshot === null) {
    return { status: 'fallback', fallback: waitingForStats }
  }

  let payload: unknown = snapshot
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload) as unknown
    } catch {
      return { status: 'fallback', fallback: fallbacks.invalidJson }
    }
  }

  if (isRecord(payload) && payload.type === 'gamestats') {
    payload = payload.data
  }

  if (!isRecord(payload) || !isRecord(payload.stream)) {
    return { status: 'fallback', fallback: fallbacks.invalidFormat }
  }

  if (payload.stream.isLive !== true) {
    return { status: 'fallback', fallback: fallbacks.missingLive }
  }

  const gameName =
    isRecord(payload.game) && typeof payload.game.name === 'string'
      ? payload.game.name
      : 'Game stats'

  if (payload.supported === false) {
    return {
      status: 'fallback',
      fallback: {
        icon: '⌁',
        title: 'This game is not supported yet',
        detail: `${gameName} stats are not available in the extension yet.`,
      },
    }
  }

  if (!Array.isArray(payload.players)) {
    return { status: 'fallback', fallback: fallbacks.missingPlayers }
  }

  const players = payload.players.filter(isGameStatsPlayer)
  if (players.length === 0) {
    return { status: 'fallback', fallback: fallbacks.noPlayers }
  }

  return { status: 'ready', gameName, players }
}

function formatValue(value: StatValue): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return numberFormat.format(value)
  }
  return typeof value === 'string' ? value : '—'
}

export function GameStatsWidget({ snapshot }: GameStatsWidgetProps) {
  const parsed = useMemo(() => parseSnapshot(snapshot), [snapshot])
  const [selectedPlayerIndex, setSelectedPlayerIndex] = useState(0)

  useEffect(() => {
    setSelectedPlayerIndex(0)
  }, [snapshot])

  const gameName = parsed.status === 'ready' ? parsed.gameName : null
  const players = parsed.status === 'ready' ? parsed.players : []
  const playerIndex =
    players.length > 0
      ? Math.min(selectedPlayerIndex, players.length - 1)
      : 0
  const player = players[playerIndex]

  const selectPreviousPlayer = () => {
    setSelectedPlayerIndex((index) => (index - 1 + players.length) % players.length)
  }

  const selectNextPlayer = () => {
    setSelectedPlayerIndex((index) => (index + 1) % players.length)
  }

  return (
    <PanelCard title="Game stats">
      <div className={styles.widget} aria-live="polite">
        {gameName && <span className={styles.gameTitle}>{gameName}</span>}

        {parsed.status === 'fallback' ? (
          <section className={styles.fallback}>
            <span className={styles.fallbackIcon} aria-hidden="true">
              {parsed.fallback.icon}
            </span>
            <h4>{parsed.fallback.title}</h4>
            <p>{parsed.fallback.detail}</p>
          </section>
        ) : (
          <>
            <section className={styles.playerView}>
              <div className={styles.playerHeading}>
                <h4 className={styles.playerName}>{player.name}</h4>
                <div className={styles.kdBlock}>
                  <span className={styles.statLabel}>K/D</span>
                  <strong>{formatValue(player.kd)}</strong>
                </div>
              </div>

              <div className={styles.statsGrid}>
                {Object.entries(player.stats)
                  .filter(([, value]) => value !== null)
                  .map(([label, value]) => (
                    <div className={styles.stat} key={label}>
                      <strong className={styles.statValue}>
                        {formatValue(value)}
                      </strong>
                      <span className={styles.statLabel}>
                        {statLabels[label] ?? label}
                      </span>
                    </div>
                  ))}
              </div>
            </section>

            <nav className={styles.playerNavigation} aria-label="Players">
              <button
                className={styles.navButton}
                type="button"
                aria-label="Previous player"
                disabled={players.length < 2}
                onClick={selectPreviousPlayer}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <span className={styles.playerCount}>
                {playerIndex + 1} / {players.length}
              </span>
              <button
                className={styles.navButton}
                type="button"
                aria-label="Next player"
                disabled={players.length < 2}
                onClick={selectNextPlayer}
              >
                <span aria-hidden="true">›</span>
              </button>
            </nav>
          </>
        )}
      </div>
    </PanelCard>
  )
}

import { useEffect, useState } from 'react'
import { observeStreamGame } from '../../../lib/dom'
import { PanelCard } from '../shared/PanelCard'
import styles from './InfoPanel.module.css'

const GAME_WHEEL_API = 'https://najtik.stream/api/wheels/drops'
const GAME_CHANGE_REFRESH_DELAY = 30_000

interface WheelDrop {
  id: string
  label: string
  color: string
  probability: number
  pointsAward: number | null
}

interface GameWheel {
  gameName: string
  title: string
  pointMode: string
  pointCost: number
  maxSpins: number
  spinCount: number
  remainingSpins: number
  drops: WheelDrop[]
}

type WheelState =
  | { status: 'loading' }
  | { status: 'inactive' }
  | { status: 'unsupported' }
  | { status: 'waiting' }
  | { status: 'error' }
  | { status: 'ready'; wheel: GameWheel }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function parseWheel(payload: unknown): GameWheel {
  if (
    !isRecord(payload) ||
    payload.ok !== true ||
    !isRecord(payload.game) ||
    !isRecord(payload.wheel) ||
    !Array.isArray(payload.drops)
  ) {
    throw new Error('Invalid game wheel response')
  }

  const { game, wheel } = payload
  if (
    typeof game.name !== 'string' ||
    typeof wheel.title !== 'string' ||
    typeof wheel.pointMode !== 'string' ||
    !isFiniteNumber(wheel.pointCost) ||
    !isFiniteNumber(wheel.maxSpins) ||
    !isFiniteNumber(wheel.spinCount) ||
    !isFiniteNumber(wheel.remainingSpins)
  ) {
    throw new Error('Invalid game wheel details')
  }

  const drops = payload.drops.map((drop): WheelDrop => {
    if (
      !isRecord(drop) ||
      typeof drop.id !== 'string' ||
      typeof drop.label !== 'string' ||
      typeof drop.color !== 'string' ||
      !/^#[\da-f]{6}$/i.test(drop.color) ||
      !isFiniteNumber(drop.probability) ||
      (drop.pointsAward !== null && !isFiniteNumber(drop.pointsAward))
    ) {
      throw new Error('Invalid game wheel drop')
    }

    return {
      id: drop.id,
      label: drop.label,
      color: drop.color,
      probability: drop.probability,
      pointsAward: drop.pointsAward,
    }
  })

  return {
    gameName: game.name,
    title: wheel.title,
    pointMode: wheel.pointMode,
    pointCost: wheel.pointCost,
    maxSpins: wheel.maxSpins,
    spinCount: wheel.spinCount,
    remainingSpins: wheel.remainingSpins,
    drops,
  }
}

export function GameWheelWidget() {
  const [state, setState] = useState<WheelState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    let currentGame: string | null = null
    let hasObservedGame = false
    let refreshTimeout: number | null = null
    let requestController: AbortController | null = null

    const loadWheel = async () => {
      requestController?.abort()
      const controller = new AbortController()
      requestController = controller

      try {
        const response = await fetch(GAME_WHEEL_API, {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (response.status === 409) {
          if (active && !controller.signal.aborted) {
            setState({ status: 'inactive' })
          }
          return
        }
        if (response.status === 404) {
          if (active && !controller.signal.aborted) {
            setState({ status: 'unsupported' })
          }
          return
        }
        if (!response.ok) {
          throw new Error(`Game wheel request failed (HTTP ${response.status})`)
        }

        const wheel = parseWheel(await response.json())
        if (active && !controller.signal.aborted) {
          setState({ status: 'ready', wheel })
        }
      } catch {
        if (active && !controller.signal.aborted) {
          setState({ status: 'error' })
        }
      }
    }

    void loadWheel()

    const stopObservingGame = observeStreamGame((gameName) => {
      if (!hasObservedGame) {
        hasObservedGame = true
        currentGame = gameName
        return
      }

      if (currentGame === gameName) {
        return
      }

      currentGame = gameName
      requestController?.abort()
      setState({ status: 'waiting' })
      if (refreshTimeout !== null) {
        window.clearTimeout(refreshTimeout)
      }
      refreshTimeout = window.setTimeout(() => {
        refreshTimeout = null
        void loadWheel()
      }, GAME_CHANGE_REFRESH_DELAY)
    })

    return () => {
      active = false
      stopObservingGame()
      requestController?.abort()
      if (refreshTimeout !== null) {
        window.clearTimeout(refreshTimeout)
      }
    }
  }, [])

  return (
    <PanelCard
      title="Game wheel"
      className={styles.panel}
      contentClassName={styles.panelContent}
    >
      {state.status === 'loading' ? (
        <p className={styles.status}>Loading game wheel…</p>
      ) : state.status === 'inactive' ? (
        <p className={styles.status} role="status">
          The wheel is unavailable while the stream is offline or no Twitch
          game is active.
        </p>
      ) : state.status === 'unsupported' ? (
        <p className={styles.status} role="status">
          This game does not support a lucky wheel.
        </p>
      ) : state.status === 'waiting' ? (
        <p className={styles.status} role="status">
          Game changed. Checking lucky wheel in 30 seconds…
        </p>
      ) : state.status === 'error' ? (
        <p className={styles.status} role="status">
          Something went wrong. The game wheel could not be loaded.
        </p>
      ) : (
        <div className={styles.wheel}>
          <header className={styles.wheelHeader}>
            <p className={styles.gameName}>{state.wheel.gameName}</p>
            <h4>{state.wheel.title}</h4>
            <p>
              {state.wheel.pointCost.toLocaleString()} points ·{' '}
              {state.wheel.remainingSpins}/{state.wheel.maxSpins} spins
              remaining
            </p>
          </header>
          {state.wheel.drops.length === 0 ? (
            <p className={styles.status} role="status">
              No drops are available right now.
            </p>
          ) : (
            <ul className={styles.dropList}>
              {state.wheel.drops.map((drop) => (
                <li className={styles.drop} key={drop.id}>
                  <span
                    className={styles.dropColor}
                    style={{ backgroundColor: drop.color }}
                    aria-hidden="true"
                  />
                  <span className={styles.dropLabel}>{drop.label}</span>
                  <span className={styles.dropProbability}>
                    {drop.probability}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </PanelCard>
  )
}

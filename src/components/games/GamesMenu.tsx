import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { getTwitchAuthTokenFromCookie } from '../../lib/twitch/currentUser'
import styles from './GamesMenu.module.css'

type Currency = 'discord' | 'twitch_custom'
type GameId = 'coin' | 'roulette' | 'dice'
type RouletteColor = 'red' | 'black' | 'green'
type Selection =
  | { kind: 'coin'; side: 'heads' | 'tails' }
  | { kind: 'roulette-color'; color: RouletteColor }
  | { kind: 'roulette-number'; number: number }
  | { kind: 'dice-sum'; sum: number }
  | { kind: 'dice-range'; min: number; max: number }
type GameVisual =
  | { kind: 'coin'; side: 'heads' | 'tails' }
  | { kind: 'roulette'; number: number; color: RouletteColor }
  | { kind: 'dice'; first: number; second: number; sum: number }
interface GameResult {
  win: boolean
  payout: number
  newBalance: number
  message: string
  visual: GameVisual
}
interface GameResponse extends GameResult {
  server_access_token?: string
  expires_in?: number
}

const API_BASE = 'https://najtik.stream'
const games: Array<{ id: GameId; title: string; description: string }> = [
  {
    id: 'coin',
    title: 'Coin flip',
    description: 'Heads or tails. A correct call pays 2×.',
  },
  {
    id: 'roulette',
    title: 'Roulette',
    description: 'Pick a color or an exact number.',
  },
  {
    id: 'dice',
    title: 'Dice roll',
    description: 'Roll two dice and guess the total.',
  },
]
const rouletteNumbers = Array.from({ length: 37 }, (_, number) => number)
const diceSums = Array.from({ length: 11 }, (_, index) => index + 2)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isGameVisual(value: unknown): value is GameVisual {
  if (!isRecord(value)) return false
  if (
    value.kind === 'coin' &&
    (value.side === 'heads' || value.side === 'tails')
  ) {
    return true
  }
  if (
    value.kind === 'roulette' &&
    typeof value.number === 'number' &&
    Number.isInteger(value.number) &&
    value.number >= 0 &&
    value.number <= 36 &&
    (value.color === 'red' || value.color === 'black' || value.color === 'green')
  ) {
    return true
  }
  return (
    value.kind === 'dice' &&
    typeof value.first === 'number' &&
    Number.isInteger(value.first) &&
    value.first >= 1 &&
    value.first <= 6 &&
    typeof value.second === 'number' &&
    Number.isInteger(value.second) &&
    value.second >= 1 &&
    value.second <= 6 &&
    value.sum === value.first + value.second
  )
}

function isGameResult(value: unknown): value is GameResult {
  return (
    isRecord(value) &&
    typeof value.win === 'boolean' &&
    typeof value.payout === 'number' &&
    Number.isSafeInteger(value.payout) &&
    value.payout >= 0 &&
    typeof value.newBalance === 'number' &&
    Number.isSafeInteger(value.newBalance) &&
    value.newBalance >= 0 &&
    typeof value.message === 'string' &&
    isGameVisual(value.visual)
  )
}

function getServerToken(value: unknown): {
  token: string
  expiresIn: number
} | null {
  if (!isRecord(value)) return null
  if (value.server_access_token === undefined && value.expires_in === undefined) {
    return null
  }
  if (
    typeof value.server_access_token !== 'string' ||
    value.server_access_token.length === 0 ||
    typeof value.expires_in !== 'number' ||
    !Number.isSafeInteger(value.expires_in) ||
    value.expires_in <= 0
  ) {
    throw new Error('The server returned an invalid access token.')
  }
  return {
    token: value.server_access_token,
    expiresIn: value.expires_in,
  }
}

function describeResult(visual: GameVisual): string {
  if (visual.kind === 'coin') return `Landed ${visual.side}.`
  if (visual.kind === 'roulette') {
    return `Stopped on ${visual.number} · ${visual.color}.`
  }
  return `Rolled ${visual.first} + ${visual.second} = ${visual.sum}.`
}

function GameSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}

export function GamesMenu() {
  const [selectedGame, setSelectedGame] = useState<GameId>('coin')
  const [currency, setCurrency] = useState<Currency>('twitch_custom')
  const [amount, setAmount] = useState('10')
  const [coinSide, setCoinSide] = useState<'heads' | 'tails'>('heads')
  const [rouletteKind, setRouletteKind] = useState<'color' | 'number'>('color')
  const [rouletteColor, setRouletteColor] = useState<RouletteColor>('red')
  const [rouletteNumber, setRouletteNumber] = useState('17')
  const [diceKind, setDiceKind] = useState<'sum' | 'range'>('sum')
  const [diceSum, setDiceSum] = useState('7')
  const [diceMin, setDiceMin] = useState('6')
  const [diceMax, setDiceMax] = useState('8')
  const [isPlaying, setIsPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<GameResponse | null>(null)
  const [currencyResult, setCurrencyResult] = useState<Currency>('twitch_custom')
  const [tokenNotice, setTokenNotice] = useState('')
  const serverToken = useRef<{ value: string; expiresAt: number } | null>(null)

  function getSelection(): Selection {
    if (selectedGame === 'coin') {
      return { kind: 'coin', side: coinSide }
    }
    if (selectedGame === 'roulette') {
      return rouletteKind === 'color'
        ? { kind: 'roulette-color', color: rouletteColor }
        : { kind: 'roulette-number', number: Number(rouletteNumber) }
    }
    return diceKind === 'sum'
      ? { kind: 'dice-sum', sum: Number(diceSum) }
      : { kind: 'dice-range', min: Number(diceMin), max: Number(diceMax) }
  }

  async function play(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const betAmount = Number(amount)
    if (!Number.isSafeInteger(betAmount) || betAmount <= 0) {
      setError('Enter a positive whole-number bet.')
      return
    }
    if (
      selectedGame === 'dice' &&
      diceKind === 'range' &&
      Number(diceMin) > Number(diceMax)
    ) {
      setError('The minimum dice total must not exceed the maximum.')
      return
    }

    setIsPlaying(true)
    setError(null)
    setResult(null)
    setTokenNotice('')

    try {
      const cached = serverToken.current
      let authorization: string
      if (cached && cached.expiresAt > Date.now()) {
        if (import.meta.env.DEV) {
          console.info('[GamesMenu] Using cached server access token.')
        }
        authorization = `Bearer ${cached.value}`
      } else {
        serverToken.current = null
        const twitchToken = getTwitchAuthTokenFromCookie()
        if (import.meta.env.DEV) {
          console.info(
            '[GamesMenu] Twitch auth-token cookie:',
            twitchToken ? `found (${twitchToken.length} characters)` : 'not found',
          )
        }
        if (!twitchToken) {
          throw new Error(
            'The Twitch auth-token cookie is unavailable to this userscript.',
          )
        }
        if (import.meta.env.DEV) {
          console.info('[GamesMenu] Sending Twitch token for server verification.')
        }
        authorization = `${twitchToken}`
      }

      const game = selectedGame
      const response = await fetch(`${API_BASE}/api/games/${game}/play`, {
        method: 'POST',
        headers: {
          'X-Twitch-Access-Token': authorization,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currency,
          amount: betAmount,
          selection: getSelection(),
        }),
      })

      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        throw new Error('The server returned an invalid response.')
      }

      if (response.status === 401 && authorization.startsWith('Bearer ')) {
        serverToken.current = null
        throw new Error('Your game session expired. Press Play again to re-verify.')
      }
      if (!response.ok) {
        const message =
          isRecord(payload) && typeof payload.error === 'string'
            ? payload.error
            : 'Could not play this game.'
        throw new Error(message)
      }

      const issuedToken = getServerToken(payload)
      if (issuedToken) {
        serverToken.current = {
          value: issuedToken.token,
          expiresAt: Date.now() + issuedToken.expiresIn * 1000 - 5_000,
        }
      } else if (authorization.startsWith('Twitch ')) {
        setTokenNotice(
          'The game finished, but the server did not return a session token. Twitch will be checked again next play.',
        )
      }

      if (!isGameResult(payload)) {
        throw new Error('The server returned an invalid game result.')
      }
      setResult(payload)
      setCurrencyResult(currency)
    } catch (playError) {
      setError(
        playError instanceof Error
          ? playError.message
          : 'Could not play this game.',
      )
    } finally {
      setIsPlaying(false)
    }
  }

  const activeGame = games.find((game) => game.id === selectedGame)!

  return (
    <div className={styles.games}>
      <nav className={styles.gamePicker} aria-label="Choose a game">
        {games.map((game) => (
          <button
            key={game.id}
            className={styles.gameChoice}
            type="button"
            aria-pressed={selectedGame === game.id}
            disabled={isPlaying}
            onClick={() => {
              setSelectedGame(game.id)
              setResult(null)
              setError(null)
            }}
          >
            <strong>{game.title}</strong>
            <span>{game.description}</span>
          </button>
        ))}
      </nav>

      <form className={styles.gameForm} onSubmit={(event) => void play(event)}>
        <div className={styles.formHeading}>
          <div>
            <span className={styles.eyebrow}>PLAYING</span>
            <h3>{activeGame.title}</h3>
          </div>
          <GameSelect
            label="Points"
            value={currency}
            onChange={(value) =>
              setCurrency(value === 'discord' ? 'discord' : 'twitch_custom')
            }
          >
            <option value="twitch_custom">Twitch points</option>
            <option value="discord">Discord points</option>
          </GameSelect>
        </div>

        {selectedGame === 'coin' && (
          <GameSelect
            label="Your call"
            value={coinSide}
            onChange={(value) => setCoinSide(value === 'tails' ? 'tails' : 'heads')}
          >
            <option value="heads">Heads · 2× payout</option>
            <option value="tails">Tails · 2× payout</option>
          </GameSelect>
        )}

        {selectedGame === 'roulette' && (
          <div className={styles.optionRow}>
            <GameSelect
              label="Bet type"
              value={rouletteKind}
              onChange={(value) => setRouletteKind(value === 'number' ? 'number' : 'color')}
            >
              <option value="color">Color</option>
              <option value="number">Exact number</option>
            </GameSelect>
            {rouletteKind === 'color' ? (
              <GameSelect
                label="Color"
                value={rouletteColor}
                onChange={(value) =>
                  setRouletteColor(
                    value === 'black' || value === 'green' ? value : 'red',
                  )
                }
              >
                <option value="red">Red · 2×</option>
                <option value="black">Black · 2×</option>
                <option value="green">Green · 36×</option>
              </GameSelect>
            ) : (
              <GameSelect
                label="Number · 0–36"
                value={rouletteNumber}
                onChange={setRouletteNumber}
              >
                {rouletteNumbers.map((number) => (
                  <option key={number} value={number}>{number}</option>
                ))}
              </GameSelect>
            )}
          </div>
        )}

        {selectedGame === 'dice' && (
          <div className={styles.optionRow}>
            <GameSelect
              label="Guess type"
              value={diceKind}
              onChange={(value) => setDiceKind(value === 'range' ? 'range' : 'sum')}
            >
              <option value="sum">Exact sum</option>
              <option value="range">Sum range</option>
            </GameSelect>
            {diceKind === 'sum' ? (
              <GameSelect label="Sum · 2–12" value={diceSum} onChange={setDiceSum}>
                {diceSums.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </GameSelect>
            ) : (
              <>
                <GameSelect label="From" value={diceMin} onChange={setDiceMin}>
                  {diceSums.map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </GameSelect>
                <GameSelect label="To" value={diceMax} onChange={setDiceMax}>
                  {diceSums.map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </GameSelect>
              </>
            )}
          </div>
        )}

        <div className={styles.playRow}>
          <label className={styles.field}>
            <span>Bet amount</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <button className={styles.playButton} type="submit" disabled={isPlaying}>
            {isPlaying ? 'Playing…' : `Play ${activeGame.title}`}
          </button>
        </div>

        {!error && !tokenNotice && !result && (
          <p className={styles.serverNote}>
            The server validates your balance and decides the result.
          </p>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {tokenNotice && <p className={styles.notice} role="status">{tokenNotice}</p>}
        {result && (
          <section
            className={`${styles.result} ${result.win ? styles.resultWin : styles.resultLoss}`}
            aria-live="polite"
          >
            <strong>{result.win ? 'You won!' : 'Not this time'}</strong>
            <span>{describeResult(result.visual)} {result.message}</span>
            <span>
              Payout: {result.payout.toLocaleString()} · Balance:{' '}
              {result.newBalance.toLocaleString()} {currencyResult === 'discord' ? 'Discord' : 'Twitch'} points
            </span>
          </section>
        )}
      </form>
    </div>
  )
}

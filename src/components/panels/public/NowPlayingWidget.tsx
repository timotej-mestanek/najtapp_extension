import { useEffect, useState } from 'react'
import styles from './NowPlayingWidget.module.css'

const NOW_PLAYING_API = 'https://najtik.stream/api/overlays/now-playing'
const REFRESH_INTERVAL = 5_000

interface Track {
  name: string
  artists: string[]
  imageUrl: string | null
  spotifyUrl: string | null
}

interface Playback {
  track: Track | null
  isPlaying: boolean
}

type NowPlayingState =
  | { status: 'loading' }
  | { status: 'ready' | 'error'; playback: Playback }

const EMPTY_PLAYBACK: Playback = { track: null, isPlaying: false }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  try {
    return new URL(value).protocol === 'https:' ? value : null
  } catch {
    return null
  }
}

function parseNowPlaying(payload: unknown): Playback {
  if (!isRecord(payload) || !('playback' in payload)) {
    throw new Error('Invalid now-playing response')
  }

  const rawPlayback = payload.playback
  if (rawPlayback === null) {
    return EMPTY_PLAYBACK
  }
  if (!isRecord(rawPlayback) || typeof rawPlayback.is_playing !== 'boolean') {
    throw new Error('Invalid playback response')
  }

  const item = rawPlayback.item
  if (item === undefined || item === null) {
    return { track: null, isPlaying: rawPlayback.is_playing }
  }
  if (
    !isRecord(item) ||
    typeof item.name !== 'string' ||
    !Array.isArray(item.artists) ||
    !item.artists.every(
      (artist) => isRecord(artist) && typeof artist.name === 'string',
    )
  ) {
    throw new Error('Invalid track response')
  }

  const album = isRecord(item.album) ? item.album : null
  const images =
    album && Array.isArray(album.images) ? album.images : []
  const firstImage = images[0]
  const externalUrls = isRecord(item.external_urls)
    ? item.external_urls
    : null

  return {
    isPlaying: rawPlayback.is_playing,
    track: {
      name: item.name,
      artists: item.artists.map((artist) => artist.name),
      imageUrl: isRecord(firstImage) ? getHttpsUrl(firstImage.url) : null,
      spotifyUrl: getHttpsUrl(externalUrls?.spotify),
    },
  }
}

export function NowPlayingWidget() {
  const [state, setState] = useState<NowPlayingState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    let isFetching = false

    const refresh = async () => {
      if (isFetching) {
        return
      }

      isFetching = true
      try {
        const response = await fetch(NOW_PLAYING_API, {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`Now-playing request failed (HTTP ${response.status})`)
        }

        const playback = parseNowPlaying(await response.json())
        if (active) {
          setState({ status: 'ready', playback })
        }
      } catch {
        if (active && !controller.signal.aborted) {
          setState((current) => ({
            status: 'error',
            playback:
              current.status === 'loading'
                ? EMPTY_PLAYBACK
                : current.playback,
          }))
        }
      } finally {
        isFetching = false
      }
    }

    void refresh()
    const intervalId = window.setInterval(
      () => void refresh(),
      REFRESH_INTERVAL,
    )

    return () => {
      active = false
      controller.abort()
      window.clearInterval(intervalId)
    }
  }, [])

  const playback =
    state.status === 'loading' ? EMPTY_PLAYBACK : state.playback
  const track = playback.track
  const isPlaying = playback.isPlaying
  const loadError = state.status === 'error'

  return (
    <div className={styles.overlay} aria-live="polite">
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.trackRow}>
        <div
          className={`${styles.artwork} ${isPlaying ? styles.isPlaying : ''}`}
        >
          {track?.imageUrl ? (
            <img
              className={styles.albumArt}
              src={track.imageUrl}
              alt=""
              width={88}
              height={88}
              loading="lazy"
            />
          ) : (
            <SpotifyMark />
          )}
          {isPlaying && (
            <span className={styles.artworkRing} aria-hidden="true" />
          )}
        </div>
        <div className={styles.trackDetails}>
          <div className={styles.statusLine}>
            <span className={styles.liveDot} aria-hidden="true" />
            <p className={styles.statusText}>
              {isPlaying ? 'Now playing' : track ? 'Paused' : 'Spotify'}
            </p>
          </div>
          {track ? (
            <>
              {track.spotifyUrl ? (
                <a
                  href={track.spotifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.trackLink}
                  title={track.name}
                >
                  {track.name}
                </a>
              ) : (
                <h2 className={styles.trackName} title={track.name}>
                  {track.name}
                </h2>
              )}
              <p className={styles.artists}>
                {track.artists.join(', ') || 'Unknown artist'}
              </p>
            </>
          ) : (
            <p className={styles.message}>
              {loadError ? 'Could not connect to Spotify' : 'Waiting for a track…'}
            </p>
          )}
          {loadError && track && (
            <p className={styles.connectionLost}>
              Connection lost · retrying
            </p>
          )}
        </div>
        <div
          className={`${styles.equalizer} ${isPlaying ? styles.isPlaying : ''}`}
          role="img"
          aria-label={isPlaying ? 'Music is playing' : 'Music is paused'}
        >
          {[0, 1, 2, 3].map((bar) => (
            <span
              key={bar}
              style={{ animationDelay: `${bar * 110}ms` }}
            />
          ))}
        </div>
      </div>
      <div className={styles.bottomLine} aria-hidden="true" />
    </div>
  )
}

function SpotifyMark() {
  return (
    <svg
      className={styles.spotifyMark}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="28" fill="#1ed760" />
      <path
        d="M17 24c10-3 22-2 31 3M19 32c8-2 18-1 26 3M21 40c7-1 13 0 19 3"
        fill="none"
        stroke="#101712"
        strokeLinecap="round"
        strokeWidth="3.5"
      />
    </svg>
  )
}

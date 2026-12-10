import { useCallback, useEffect, useState } from 'react'
import styles from './UpdateNotice.module.css'

const LATEST_RELEASE_API =
  'https://api.github.com/repos/timotej-mestanek/najtapp_extension/releases/latest'
const UPDATE_URL =
  'https://github.com/timotej-mestanek/najtapp_extension/releases/latest/download/twitch-mod.user.js'

interface Version {
  major: number
  minor: number
  patch: number
}

type UpdateState =
  | { status: 'checking' }
  | { status: 'up-to-date' }
  | { status: 'available'; current: string; latest: string }
  | { status: 'error' }

interface UserscriptInfo {
  script: {
    version: string
  }
}

declare const GM_info: UserscriptInfo

function parseVersion(value: string): Version {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value.trim())
  if (!match) {
    throw new Error(`Unsupported userscript version: ${value}`)
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  }
}

function isNewerVersion(latest: string, current: string): boolean {
  const latestVersion = parseVersion(latest)
  const currentVersion = parseVersion(current)

  if (latestVersion.major !== currentVersion.major) {
    return latestVersion.major > currentVersion.major
  }
  if (latestVersion.minor !== currentVersion.minor) {
    return latestVersion.minor > currentVersion.minor
  }
  return latestVersion.patch > currentVersion.patch
}

export function UpdateNotice() {
  const [state, setState] = useState<UpdateState>({ status: 'checking' })
  const [dismissed, setDismissed] = useState(false)

  const checkForUpdate = useCallback(async () => {
    setState({ status: 'checking' })

    try {
      const response = await fetch(LATEST_RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
      })
      if (!response.ok) {
        throw new Error(`Update check failed with HTTP ${response.status}`)
      }

      const release: unknown = await response.json()
      if (
        typeof release !== 'object' ||
        release === null ||
        !('tag_name' in release) ||
        typeof release.tag_name !== 'string'
      ) {
        throw new Error('GitHub returned an invalid release response')
      }

      const current = GM_info.script.version
      const latest = release.tag_name
      setState(
        isNewerVersion(latest, current)
          ? { status: 'available', current, latest }
          : { status: 'up-to-date' },
      )
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error('Unable to check for userscript updates', error)
      }
      setState({ status: 'error' })
    }
  }, [])

  useEffect(() => {
    void checkForUpdate()
  }, [checkForUpdate])

  if (
    dismissed ||
    state.status === 'checking' ||
    state.status === 'up-to-date'
  ) {
    return null
  }

  return (
    <aside
      className={styles.notice}
      role={state.status === 'error' ? 'status' : 'alert'}
      aria-live="polite"
    >
      <button
        className={styles.close}
        type="button"
        aria-label="Zavřít upozornění"
        onClick={() => setDismissed(true)}
      >
        ×
      </button>
      {state.status === 'available' ? (
        <>
          <div className={styles.message}>
            Je dostupná aktualizace <strong>{state.latest}</strong> (nainstalováno{' '}
            {state.current}).
          </div>
          <a
            className={styles.updateButton}
            href={UPDATE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Aktualizovat
          </a>
        </>
      ) : (
        <>
          <div className={styles.message}>
            Aktualizaci se nepodařilo zkontrolovat.
          </div>
          <button
            className={styles.retryButton}
            type="button"
            onClick={() => void checkForUpdate()}
          >
            Zkusit znovu
          </button>
        </>
      )}
    </aside>
  )
}

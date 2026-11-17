import { PanelCard } from '../shared/PanelCard'
import { LoginToView } from '../shared/LoginToView'
import styles from './SpotifyWidget.module.css'

export interface SpotifyTrack {
  title: string
  artist: string
  artworkUrl?: string
}

export interface SpotifyWidgetProps {
  isAuthenticated?: boolean
  track?: SpotifyTrack | null
}

export function SpotifyWidget({
  isAuthenticated = false,
  track = null,
}: SpotifyWidgetProps) {
  return (
    <PanelCard title="Spotify">
      {isAuthenticated ? (
        track ? (
          <div className={styles.track}>
            {track.artworkUrl && (
              <img className={styles.artwork} src={track.artworkUrl} alt="" />
            )}
            <div className={styles.trackInfo}>
              <p className={styles.trackTitle}>{track.title}</p>
              <p className={styles.artist}>{track.artist}</p>
            </div>
          </div>
        ) : (
          <p className={styles.empty}>Spotify playback will appear here.</p>
        )
      ) : (
        <LoginToView />
      )}
    </PanelCard>
  )
}

import { GameStatsWidget } from './public/GameStatsWidget'
import { SpotifyWidget } from './account/SpotifyWidget'
import { UserCounterWidget } from './account/UserCounterWidget'
import styles from './BottomPanels.module.css'

export function BottomPanels() {
  return (
    <div className={styles.root} data-mr-bottom-panels="">
      <div className={styles.grid}>
        <GameStatsWidget />
        <SpotifyWidget />
        <UserCounterWidget username={null} count={null} />
      </div>
    </div>
  )
}

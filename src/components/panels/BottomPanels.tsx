import { GameStatsWidget } from './public/GameStatsWidget'
import { NowPlayingWidget } from './public/NowPlayingWidget'
import styles from './BottomPanels.module.css'

export function BottomPanels() {
  return (
    <div className={styles.root} data-mr-bottom-panels="">
      <div className={styles.grid}>
        <GameStatsWidget />
        <NowPlayingWidget />
      </div>
    </div>
  )
}

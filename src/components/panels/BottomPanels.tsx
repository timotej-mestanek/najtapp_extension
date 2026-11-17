import { GameStatsWidget } from './public/GameStatsWidget'
import styles from './BottomPanels.module.css'

export function BottomPanels() {
  return (
    <div className={styles.root} data-mr-bottom-panels="">
      <div className={styles.grid}>
        <GameStatsWidget />
      </div>
    </div>
  )
}

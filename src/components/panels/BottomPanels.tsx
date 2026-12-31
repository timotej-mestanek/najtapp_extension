import { GameStatsWidget } from './public/GameStatsWidget'
import { NowPlayingWidget } from './public/NowPlayingWidget'
import { SocialLinks } from './public/SocialLinks'
import styles from './BottomPanels.module.css'

export function BottomPanels() {
  return (
    <div className={styles.root} data-mr-bottom-panels="">
      <div className={styles.rows}>
        <div className={styles.topRow}>
          <div className={styles.spotify}>
            <NowPlayingWidget />
          </div>
          <div className={styles.socials}>
            <SocialLinks />
          </div>
        </div>
        <div className={styles.gameStats}>
          <GameStatsWidget />
        </div>
      </div>
    </div>
  )
}

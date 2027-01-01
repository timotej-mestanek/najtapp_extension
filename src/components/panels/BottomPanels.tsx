import { GameStatsWidget } from './public/GameStatsWidget'
import { GameWheelWidget } from './public/GameWheelWidget'
import { NowPlayingWidget } from './public/NowPlayingWidget'
import { ComingSoonPanel } from './public/ComingSoonPanel'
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
        <div className={styles.infoRow}>
          <ComingSoonPanel title="Commands" />
          <ComingSoonPanel title="Sound commands" />
          <GameWheelWidget />
        </div>
        <div className={styles.gameStats}>
          <GameStatsWidget />
        </div>
      </div>
    </div>
  )
}

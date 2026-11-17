import { PanelCard } from '../shared/PanelCard'
import styles from './GameStatsWidget.module.css'

export interface GameStat {
  label: string
  value: string | number
}

export interface GameStatsWidgetProps {
  gameName?: string | null
  stats?: readonly GameStat[]
}

export function GameStatsWidget({
  gameName,
  stats = [],
}: GameStatsWidgetProps) {
  return (
    <PanelCard title="Game stats">
      {gameName && <p className={styles.gameName}>{gameName}</p>}
      {stats.length > 0 ? (
        <dl className={styles.stats}>
          {stats.map(({ label, value }) => (
            <div className={styles.stat} key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={styles.empty}>Game stats will appear here.</p>
      )}
    </PanelCard>
  )
}

import { PanelCard } from '../shared/PanelCard'
import styles from './InfoPanel.module.css'

interface ComingSoonPanelProps {
  title: string
}

export function ComingSoonPanel({ title }: ComingSoonPanelProps) {
  return (
    <PanelCard
      title={title}
      className={styles.panel}
      contentClassName={styles.panelContent}
    >
      <div className={styles.placeholder}>
        <span className={styles.todoBadge}>TODO</span>
        <p>This panel is not available yet.</p>
      </div>
    </PanelCard>
  )
}

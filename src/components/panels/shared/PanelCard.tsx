import type { ReactNode } from 'react'
import styles from './PanelCard.module.css'

export interface PanelCardProps {
  title: string
  children: ReactNode
}

export function PanelCard({ title, children }: PanelCardProps) {
  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <h3 className={styles.title}>{title}</h3>
      </header>
      <div className={styles.content}>{children}</div>
    </article>
  )
}

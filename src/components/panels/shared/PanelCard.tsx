import type { ReactNode } from 'react'
import styles from './PanelCard.module.css'

export interface PanelCardProps {
  title: string
  children: ReactNode
  className?: string
  contentClassName?: string
}

export function PanelCard({
  title,
  children,
  className,
  contentClassName,
}: PanelCardProps) {
  return (
    <article className={[styles.card, className].filter(Boolean).join(' ')}>
      <header className={styles.header}>
        <h3 className={styles.title}>{title}</h3>
      </header>
      <div className={[styles.content, contentClassName].filter(Boolean).join(' ')}>
        {children}
      </div>
    </article>
  )
}

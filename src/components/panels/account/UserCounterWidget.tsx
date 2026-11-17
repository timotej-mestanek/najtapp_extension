import { PanelCard } from '../shared/PanelCard'
import { LoginToView } from '../shared/LoginToView'
import styles from './UserCounterWidget.module.css'

export interface UserCounterWidgetProps {
  isAuthenticated?: boolean
  username: string | null
  count: number | null
}

export function UserCounterWidget({
  isAuthenticated = false,
  username,
  count,
}: UserCounterWidgetProps) {
  const message = username
    ? count === null
      ? 'Counter data will appear here.'
      : count.toLocaleString()
    : 'Waiting for account identity.'

  return (
    <PanelCard title="User counter">
      {isAuthenticated ? (
        <>
          <p className={styles.counter}>{message}</p>
          {username && <p className={styles.username}>{username}</p>}
        </>
      ) : (
        <LoginToView />
      )}
    </PanelCard>
  )
}

import steamIcon from '../../../../images/steam.svg'
import styles from './SocialLinks.module.css'

const links = [
  {
    platform: 'instagram',
    label: 'Instagram',
    href: 'https://www.instagram.com/n4jtik/',
    icon: <InstagramIcon />,
  },
  {
    platform: 'discord',
    label: 'Discord',
    href: 'https://discord.gg/HXQXs6KGvz',
    icon: <DiscordIcon />,
  },
  {
    platform: 'steam',
    label: 'Steam',
    href: 'https://steamcommunity.com/id/n4jtik/',
    icon: <img src={steamIcon} alt="" />,
  },
  {
    platform: 'website',
    label: 'Website',
    href: 'https://najtik.stream/',
    icon: <WebsiteIcon />,
  },
]

export function SocialLinks() {
  return (
    <nav className={styles.card} aria-label="Social links">
      <div className={styles.links}>
        {links.map(({ platform, label, href, icon }) => (
          <a
            className={styles.link}
            href={href}
            key={label}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            data-platform={platform}
            title={label}
          >
            <span className={styles.icon} aria-hidden="true">
              {icon}
            </span>
          </a>
        ))}
      </div>
    </nav>
  )
}

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="18" cy="6" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  )
}

function DiscordIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M7.4 7.2a13 13 0 0 1 9.2 0l1.7 1.2a13 13 0 0 1 1.6 7.1l-3.5 2-1.2-1.5a10 10 0 0 1-6.4 0l-1.2 1.5-3.5-2a13 13 0 0 1 1.6-7.1z" />
      <circle cx="9.3" cy="12.2" r="0.8" fill="currentColor" />
      <circle cx="14.7" cy="12.2" r="0.8" fill="currentColor" />
    </svg>
  )
}

function WebsiteIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 12h17M12 3c2.4 2.5 3.5 5.5 3.5 9S14.4 18.5 12 21c-2.4-2.5-3.5-5.5-3.5-9S9.6 5.5 12 3z" />
    </svg>
  )
}

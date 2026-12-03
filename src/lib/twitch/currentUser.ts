const LOGIN_COOKIE_NAME = 'login'
const AUTH_TOKEN_COOKIE_NAME = 'auth-token'
const CHECK_INTERVAL_MS = 60_000

const loginCookiePattern = new RegExp(
  `(?:^|;\\s*)${LOGIN_COOKIE_NAME}=([^;]*)`,
)
const authTokenCookiePattern = new RegExp(
  `(?:^|;\\s*)${AUTH_TOKEN_COOKIE_NAME}=([^;]*)`,
)

export function getCurrentLoginFromCookie(): string | null {
  const match = loginCookiePattern.exec(document.cookie)
  if (!match) {
    return null
  }

  try {
    return decodeURIComponent(match[1]) || null
  } catch {
    throw new Error('The Twitch login cookie has an invalid encoding.')
  }
}

export function getTwitchAuthTokenFromCookie(): string | null {
  const match = authTokenCookiePattern.exec(document.cookie)
  if (!match) {
    return null
  }

  try {
    return decodeURIComponent(match[1]) || null
  } catch {
    throw new Error('The Twitch auth-token cookie has an invalid encoding.')
  }
}

export function startCurrentLoginLogger(): () => void {
  let active = true
  let timer: ReturnType<typeof setTimeout> | undefined

  const reportLogin = () => {
    if (!active) {
      return
    }

    try {
      const login = getCurrentLoginFromCookie()
      if (import.meta.env.DEV) {
        console.log(login)
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error('Unable to read the Twitch login cookie:', error)
      }
    } finally {
      if (active) {
        timer = setTimeout(reportLogin, CHECK_INTERVAL_MS)
      }
    }
  }

  reportLogin()

  return () => {
    active = false
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }
}

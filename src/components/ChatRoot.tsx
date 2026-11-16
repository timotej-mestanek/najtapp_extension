import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useEmotesData } from '../hooks/useEmotesData'
import type { ParsedUser } from '../types'
import { EmoteContext, type EmoteResolver } from '../lib/emotes/EmoteContext'

interface RegexCache {
  users: ParsedUser[]
  regexes: Map<string, RegExp>
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface ChatRootProps {
  children?: ReactNode
}

export default function ChatRoot({ children }: ChatRootProps) {
  const { users } = useEmotesData()
  const [version, setVersion] = useState(0)
  const versionUsers = useRef(users)
  const regexCache = useRef<RegexCache>({ users, regexes: new Map() })

  if (regexCache.current.users !== users) {
    regexCache.current = { users, regexes: new Map() }
  }

  useEffect(() => {
    if (versionUsers.current !== users) {
      versionUsers.current = users
      setVersion((currentVersion) => currentVersion + 1)
    }
  }, [users])

  const resolver = useMemo<EmoteResolver>(() => {
    const findUser = (username: string) =>
      users.find(
        (user) => user.username.toLowerCase() === username.toLowerCase(),
      )

    return {
      getRegexFor(username) {
        const key = username.toLowerCase()
        const cached = regexCache.current.regexes.get(key)
        if (cached) {
          return cached
        }

        const codes = Array.from(
          new Set(findUser(username)?.emotes.map((emote) => emote.trigger) ?? []),
        )
          .filter(Boolean)
          .sort((left, right) => right.length - left.length)

        const alternatives = codes.map(escapeRegex).join('|')
        const regex = alternatives
          ? new RegExp(`(?<![\\w-])(${alternatives})(?![\\w-])`, 'g')
          : new RegExp('(?!)', 'g')

        regexCache.current.regexes.set(key, regex)
        return regex
      },
      getEmoteUrl(username, code) {
        return (
          findUser(username)?.emotes.find((emote) => emote.trigger === code)
            ?.fullImageUrl ?? null
        )
      },
      version,
    }
  }, [users, version])

  return (
    <EmoteContext.Provider value={resolver}>{children}</EmoteContext.Provider>
  )
}

import { createContext, useContext } from 'react'

export interface EmoteResolver {
  getRegexFor: (username: string) => RegExp
  getEmoteUrl: (username: string, code: string) => string | null
  version: number
}

export const EmoteContext = createContext<EmoteResolver | null>(null)

export function useEmoteResolver(): EmoteResolver {
  const resolver = useContext(EmoteContext)
  if (!resolver) {
    throw new Error('useEmoteResolver must be used within EmoteContext.Provider')
  }
  return resolver
}

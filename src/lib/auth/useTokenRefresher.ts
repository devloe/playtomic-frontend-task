import { useCallback, useEffect, useRef } from 'react'
import { Auth } from './types'
import { ApiFetcher } from '@/lib/api/fetcher.ts'

interface UseTokenRefresherArgs {
  tokens: Auth['tokens']
  fetcher: ApiFetcher
  onUpdate: (tokens: Auth['tokens'] | null) => void
}

/**
 * Handles proactive token refreshing
 */
export function useTokenRefresher({ tokens, fetcher, onUpdate }: UseTokenRefresherArgs) {
  // Currently not strictly needed due to proactive scheduling, but useful for future edge cases.
  const refreshingPromise = useRef<Promise<void> | null>(null)
  const refreshTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  const refresh = useCallback(async (oldTokens: Auth['tokens']) => {
    if (!oldTokens?.refresh) return
    if (refreshingPromise.current) return refreshingPromise.current

    refreshingPromise.current = (async () => {
      try {
        console.log(111111, oldTokens.refresh);
        const res = await fetcher('POST /v3/auth/refresh', {
          data: { refreshToken: oldTokens.refresh },
        })

        if (!res.ok) throw new Error(res.data.message)

        const newTokens: Auth['tokens'] = {
          access: res.data.accessToken,
          accessExpiresAt: res.data.accessTokenExpiresAt,
          refresh: res.data.refreshToken,
          refreshExpiresAt: res.data.refreshTokenExpiresAt,
        }

        onUpdate(newTokens)
      } catch (err) {
        console.error('Token refresh failed:', err)
        onUpdate(null)
      } finally {
        refreshingPromise.current = null
      }
    })()

    return refreshingPromise.current
  }, [fetcher, onUpdate])

  // Schedule the next refresh 1 min before expiration
  const schedule = useCallback(
    (tokens: Auth['tokens']) => {
      if (!tokens?.accessExpiresAt) return
      if (refreshTimeout.current) clearTimeout(refreshTimeout.current)

      const expiresAt = new Date(tokens.accessExpiresAt).getTime()
      const delay = expiresAt - Date.now() - 60_000 // Refresh 1 min before expiration

      if (delay <= 0) return
      refreshTimeout.current = setTimeout(() => {
        void refresh(tokens)
      }, delay)
    },
    [refresh],
  )

  useEffect(() => {
    if (tokens) schedule(tokens)
    return () => {
      if (refreshTimeout.current) clearTimeout(refreshTimeout.current)
    }
  }, [tokens, schedule])
}
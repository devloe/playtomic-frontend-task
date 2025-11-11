import { createContext, ReactNode, useCallback, useEffect, useState } from 'react'
import { Auth, AuthInitializeConfig } from './types'
import { useApiFetcher } from '@/lib/api'
import { useTokenRefresher } from '@/lib/auth/useTokenRefresher.ts'

interface AuthProviderProps extends AuthInitializeConfig {
  children?: ReactNode

  /**
   * @see {@link AuthInitializeConfig.initialTokens}
   */
  initialTokens?: AuthInitializeConfig['initialTokens']

  /**
   * @see {@link AuthInitializeConfig.onAuthChange}
   */
  onAuthChange?: AuthInitializeConfig['onAuthChange']
}

export const AuthContext = createContext<Auth | undefined>(undefined)

/**
 * Initializes the auth state and exposes it to the component-tree below.
 *
 * This allow separate calls of `useAuth` to communicate among each-other and share
 * a single source of truth.
 */
function AuthProvider(props: AuthProviderProps): JSX.Element {
  const { initialTokens, onAuthChange, children } = props
  const fetcher = useApiFetcher()
  const [tokens, setTokens] = useState<Auth['tokens']>(null)
  const [currentUser, setCurrentUser] = useState<Auth['currentUser']>(undefined)

  const handleTokenUpdate = useCallback(
    (newTokens: Auth['tokens'] | null) => {
      setTokens(newTokens)
      if(newTokens !== undefined) onAuthChange?.(newTokens)
    },
    [onAuthChange],
  )

  useTokenRefresher({
    tokens,
    fetcher,
    onUpdate: handleTokenUpdate,
  })

  /**
   * Fetches and updates the authenticated user's profile information.
   *
   * This function checks if valid access tokens are available:
   * - If no access token exists, it sets the current user to `null` (unauthenticated state).
   * - If a token exists, it attempts to retrieve the user data from the `/v1/users/me` endpoint.
   *
   * During the fetch process:
   * - The `currentUser` state is temporarily set to `undefined` to indicate a loading state.
   * - On success, it updates `currentUser` with the fetched user data.
   * - On failure (e.g. invalid or expired token), it logs the error and sets `currentUser` to `null`
   *   to gracefully handle the unauthorized state.
   */
  const provisionUser = useCallback(async () => {
    if (!tokens?.access) {
      setCurrentUser(null)
      return
    }

    setCurrentUser(undefined) // indica que estamos cargando

    try {
      const res = await fetcher(
        'GET /v1/users/me',
        {},
        {
          /**
           * NOTE: We explicitly include the Authorization header when fetching `/users/me`
           * from within AuthProvider.
           *
           * Ideally, fetchers would automatically use the headers provided by ApiAuthConfigProvider.
           * However, AuthProvider initializes before ApiAuthConfigProvider, and we need to fetch
           * `/users/me` immediately to determine the current user state.
           *
           * This is a safe and deliberate workaround due to the provider initialization order.
           */
          headers: new Headers({
            'x-requested-with': 'playtomic-frontend-tech-task',
            'Authorization': `Bearer ${tokens.access}`,
          }),
        }
      )

      if (!res.ok) {
        throw new Error(res.data.message || 'Failed to fetch user')
      }

      setCurrentUser({
        userId: res.data.userId,
        name: res.data.displayName,
        email: res.data.email ?? '',
      })
    } catch (err) {
      console.error('Error provisioning current user', err)
      setCurrentUser(null) // fail silently
      handleTokenUpdate(null)
    }
  }, [fetcher, handleTokenUpdate, tokens?.access])

  /**
   * Logs in a user by calling the API with credentials.
   * Updates the token state when successful.
   */
  const login = useCallback(
    async (credentials: { email: string; password: string }) => {
      const res = await fetcher('POST /v3/auth/login', { data: credentials })
      if (!res.ok) {
        throw new Error(res.data.message)
      }

      const newTokens = {
        access: res.data.accessToken,
        accessExpiresAt: res.data.accessTokenExpiresAt,
        refresh: res.data.refreshToken,
        refreshExpiresAt: res.data.refreshTokenExpiresAt,
      }

      handleTokenUpdate(newTokens);
    },
    [fetcher, handleTokenUpdate],
  )

  /**
   * Logs out the current user and clears the auth state. It also notifies the
   * `onAuthChange` callback if provided.
   */
  // eslint-disable-next-line @typescript-eslint/require-await
  const logout = useCallback(async () => {
      handleTokenUpdate(null)
      setCurrentUser(null)
    }, [handleTokenUpdate])

  /**
   * Whenever the tokens change, fetch the current user.
   */
  useEffect(() => {
    if (!tokens?.access) {
      setCurrentUser(null)
      return
    }

    setCurrentUser(undefined)

    void provisionUser()
  }, [provisionUser, tokens?.access])

  /**
   * Resolves initial tokens on mount (could be a promise).
   * Populates the `tokens` state so the user can be provisioned.
   */
  useEffect(() => {
    if (!initialTokens) return

    void Promise.resolve(initialTokens).then(t => {
      if (t) {
        handleTokenUpdate(t)
      }
    })
  }, [handleTokenUpdate, initialTokens])

  const value: Auth = {
    tokens,
    currentUser,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthProvider, type AuthProviderProps }

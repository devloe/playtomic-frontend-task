import { createContext, ReactNode, useCallback, useEffect, useState } from 'react'
import { Auth, AuthInitializeConfig } from './types'
import { useApiFetcher } from '@/lib/api'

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
    }
  }, [fetcher, tokens])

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

      setTokens(newTokens)

      if(onAuthChange) {
        onAuthChange(newTokens)
      }
    },
    [fetcher, onAuthChange],
  )

  // eslint-disable-next-line @typescript-eslint/require-await
  const logout = useCallback(async () => {
      setTokens(null)
      setCurrentUser(null)

      if(onAuthChange) {
        onAuthChange(null)
      }
    }, [onAuthChange])

  useEffect(() => {
    if (!tokens?.access) {
      setCurrentUser(null)
      return
    }

    setCurrentUser(undefined)

    void provisionUser()
  }, [provisionUser, tokens?.access])

  useEffect(() => {
    if (!initialTokens) return

    void Promise.resolve(initialTokens).then(t => {
      if (t) {
        setTokens(t)
      }
    })
  }, [initialTokens])

  const value: Auth = {
    tokens,
    currentUser,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthProvider, type AuthProviderProps }

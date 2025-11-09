import { createContext, ReactNode, useCallback, useState } from 'react'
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
    },
    [fetcher],
  )

  // eslint-disable-next-line @typescript-eslint/require-await
  const logout = useCallback(async () => {
      setTokens(null)
      setCurrentUser(null)
    }, [])

  const value: Auth = {
    tokens,
    currentUser,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthProvider, type AuthProviderProps }

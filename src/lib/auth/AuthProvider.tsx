import { createContext, ReactNode, useState } from 'react'
import { Auth, AuthInitializeConfig } from './types'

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
  const [tokens, setTokens] = useState<Auth['tokens']>(null)
  const [currentUser, setCurrentUser] = useState<Auth['currentUser']>(undefined)

  const login =
    async (credentials: { email: string; password: string }) => {

    }

  const logout = async () => {

  }

  const value: Auth = {
    tokens,
    currentUser,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthProvider, type AuthProviderProps }

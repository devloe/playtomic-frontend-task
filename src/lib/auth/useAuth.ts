import { Auth } from './types'
import { useContext, } from 'react'
import { AuthContext } from '@/lib/auth/AuthProvider.tsx'

/**
 * Returns the current auth state. See {@link Auth} for more information on
 * what is included there.
 *
 * @throws {TypeError} if called from a component not descendant of AuthProvider
 */
function useAuth(): Auth {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new TypeError('useAuth must be used inside an <AuthProvider>')
  return ctx
}

export { useAuth }

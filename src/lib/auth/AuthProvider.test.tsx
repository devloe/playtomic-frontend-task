import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { AuthProvider, AuthContext } from './AuthProvider'
import React from 'react'
import { useAuth } from '@/lib/auth/useAuth.ts'

const mockFetcher = vi.fn()
vi.mock('@/lib/api', () => ({
  useApiFetcher: () => mockFetcher,
}))

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should update tokens and call onAuthChange when login succeeds', async () => {
    const fakeTokens = {
      accessToken: 'access-123',
      accessTokenExpiresAt: new Date().toISOString(),
      refreshToken: 'refresh-123',
      refreshTokenExpiresAt: new Date().toISOString(),
    }

    const fakeUserFromRequest = {
      userId: 'u1',
      displayName: 'Alice',
      email: 'alice@example.com',
    }

    const fakeUser = {
      userId: 'u1',
      name: 'Alice',
      email: 'alice@example.com',
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    mockFetcher.mockImplementation(async (endpoint) => {
      if (endpoint === 'POST /v3/auth/login') {
        return { ok: true, data: fakeTokens }
      }
      if (endpoint === 'GET /v1/users/me') {
        return { ok: true, data: fakeUserFromRequest }
      }
      return { ok: false, data: { message: 'not found' } }
    })

    const onAuthChange = vi.fn()

    const wrapper = ({ children }: {children: React.ReactNode}) => (
      <AuthProvider onAuthChange={onAuthChange}>{children}</AuthProvider>
    )

    const { result } = renderHook(() => React.useContext(AuthContext), { wrapper })

    await act(async () => {
      await result.current?.login({ email: 'alice@example.com', password: 'pass' })
    })

    expect(result.current?.tokens?.access).toBe(fakeTokens.accessToken)
    expect(result.current?.currentUser).toEqual(fakeUser)
    expect(onAuthChange).toHaveBeenCalledWith({
      access: fakeTokens.accessToken,
      accessExpiresAt: fakeTokens.accessTokenExpiresAt,
      refresh: fakeTokens.refreshToken,
      refreshExpiresAt: fakeTokens.refreshTokenExpiresAt,
    })
  })

  it('should clear tokens and currentUser on logout', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })

    await act(async () => {
      await result.current.login({ email: 'alice@example.com', password: 'pass' })
    })

    expect(result.current.tokens).not.toBeNull()
    expect(result.current.currentUser).not.toBeNull()

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.tokens).toBeNull()
    expect(result.current.currentUser).toBeNull()
  })
})
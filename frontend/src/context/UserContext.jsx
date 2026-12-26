import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import toast from 'react-hot-toast'
import UserContext from './userContextValue'
import apiClient, {
  AUTH_EXPIRED_EVENT,
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
} from '../api/apiClient'
import requestWithToast from '../api/requestWithToast'

const readSession = () => {
  if (typeof window === 'undefined') {
    return { token: null, user: null }
  }

  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY)
    const savedUser = window.localStorage.getItem(AUTH_USER_KEY)
    const user = savedUser ? JSON.parse(savedUser) : null

    if (!token || !user) {
      window.localStorage.removeItem(AUTH_TOKEN_KEY)
      window.localStorage.removeItem(AUTH_USER_KEY)
      return { token: null, user: null }
    }

    return { token, user }
  } catch {
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
    window.localStorage.removeItem(AUTH_USER_KEY)
    return { token: null, user: null }
  }
}

export function UserProvider({ children }) {
  const [session, setSession] = useState(readSession)

  const clearSession = useCallback(() => {
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
    window.localStorage.removeItem(AUTH_USER_KEY)
    setSession({ token: null, user: null })
  }, [])

  useEffect(() => {
    window.addEventListener(AUTH_EXPIRED_EVENT, clearSession)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, clearSession)
  }, [clearSession])

  const login = useCallback(async (credentials) => {
    const data = await requestWithToast(
      () => apiClient.post('/auth/login', credentials),
      { successMessage: (result) => result.message || 'Signed in.' },
    )

    try {
      window.localStorage.setItem(AUTH_TOKEN_KEY, data.token)
      window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user))
    } catch (error) {
      toast.error('Sign-in succeeded, but this browser could not save the session.')
      throw error
    }

    setSession({ token: data.token, user: data.user })
    return data
  }, [])

  const registerDealer = useCallback((details) =>
    requestWithToast(
      () => apiClient.post('/auth/register', details),
      { successMessage: (result) => result.message || 'Dealer request submitted.' },
    ), [])

  const logout = useCallback(() => {
    clearSession()
    toast.success('Signed out.')
  }, [clearSession])

  const forgotPassword = useCallback((email) =>
    requestWithToast(
      () => apiClient.post('/auth/forgot-password', { email }),
      { successMessage: (result) => result.message },
    ), [])

  const resetPassword = useCallback((details) =>
    requestWithToast(
      () => apiClient.post('/auth/reset-password', details),
      { successMessage: (result) => result.message || 'Password reset.' },
    ), [])

  const changePassword = useCallback(async (details) => {
    const data = await requestWithToast(
      () => apiClient.patch('/auth/change-password', details),
      { successMessage: (result) => result.message || 'Password changed.' },
    )
    clearSession()
    return data
  }, [clearSession])

  const getPendingDealers = useCallback(
    () => requestWithToast(() => apiClient.get('/auth/admin/dealers/pending')),
    [],
  )

  const reviewDealer = useCallback((dealerId, decision, rejectionReason) =>
    requestWithToast(
      () =>
        apiClient.patch(`/auth/admin/dealers/${dealerId}/review`, {
          decision,
          rejectionReason,
        }),
      { successMessage: (result) => result.message || 'Dealer request reviewed.' },
    ), [])

  const value = useMemo(() => ({
    user: session.user,
    token: session.token,
    isAuthenticated: Boolean(session.token && session.user),
    isAdmin: session.user?.role === 'admin',
    isDealer: session.user?.role === 'dealer',
    login,
    registerDealer,
    logout,
    forgotPassword,
    resetPassword,
    changePassword,
    getPendingDealers,
    reviewDealer,
  }), [
    session,
    login,
    registerDealer,
    logout,
    forgotPassword,
    resetPassword,
    changePassword,
    getPendingDealers,
    reviewDealer,
  ])

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>
}

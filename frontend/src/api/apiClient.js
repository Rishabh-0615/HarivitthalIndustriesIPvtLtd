import axios from 'axios'

export const AUTH_TOKEN_KEY = 'harivitthal.authToken'
export const AUTH_USER_KEY = 'harivitthal.user'
export const AUTH_EXPIRED_EVENT = 'harivitthal:auth-expired'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  headers: {
    Accept: 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.localStorage.removeItem(AUTH_TOKEN_KEY)
      window.localStorage.removeItem(AUTH_USER_KEY)
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
    }

    return Promise.reject(error)
  },
)

export const getApiErrorMessage = (error) =>
  error.response?.data?.message ||
  (error.request ? 'Unable to reach the server. Check your connection and try again.' : '') ||
  error.message ||
  'An unexpected error occurred.'

export default apiClient

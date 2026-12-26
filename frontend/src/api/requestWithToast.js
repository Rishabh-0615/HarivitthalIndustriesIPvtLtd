import toast from 'react-hot-toast'
import { getApiErrorMessage } from './apiClient'

const requestWithToast = async (request, { successMessage } = {}) => {
  try {
    const response = await request()
    const message =
      typeof successMessage === 'function'
        ? successMessage(response.data)
        : successMessage

    if (message) {
      toast.success(message)
    }

    return response.data
  } catch (error) {
    toast.error(getApiErrorMessage(error))
    throw error
  }
}

export default requestWithToast

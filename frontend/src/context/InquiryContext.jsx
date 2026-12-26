import { useCallback, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import apiClient from '../api/apiClient'
import requestWithToast from '../api/requestWithToast'
import InquiryContext from './inquiryContextValue'

export function InquiryProvider({ children }) {
  const [inquiries, setInquiries] = useState([])
  const [pagination, setPagination] = useState(null)

  const createInquiry = useCallback(async (productId, details = {}) => {
    const data = await requestWithToast(
      () => apiClient.post(`/products/${productId}/inquiries`, details),
    )

    if (data.notificationSent) {
      toast.success(data.message || 'Request sent.')
    } else {
      toast.error(data.message || 'Request saved, but its email could not be sent.')
    }

    return data
  }, [])

  const getAdminInquiries = useCallback(async (params = {}) => {
    const data = await requestWithToast(() =>
      apiClient.get('/admin/inquiries', { params }),
    )
    setInquiries(data.inquiries)
    setPagination(data.pagination)
    return data
  }, [])

  const updateInquiryStatus = useCallback(async (inquiryId, status) => {
    const data = await requestWithToast(
      () => apiClient.patch(`/admin/inquiries/${inquiryId}/status`, { status }),
      { successMessage: (result) => result.message || 'Inquiry updated.' },
    )
    setInquiries((current) =>
      current.map((inquiry) =>
        inquiry._id === inquiryId ? data.inquiry : inquiry,
      ),
    )
    return data.inquiry
  }, [])

  const retryInquiryEmail = useCallback(async (inquiryId) => {
    const data = await requestWithToast(
      () => apiClient.post(`/admin/inquiries/${inquiryId}/email/retry`),
      { successMessage: (result) => result.message || 'Inquiry email sent.' },
    )
    setInquiries((current) =>
      current.map((inquiry) =>
        inquiry._id === inquiryId
          ? {
              ...inquiry,
              emailNotification: {
                ...inquiry.emailNotification,
                status: data.emailNotification,
              },
            }
          : inquiry,
      ),
    )
    return data
  }, [])

  const value = useMemo(() => ({
    inquiries,
    pagination,
    createInquiry,
    getAdminInquiries,
    updateInquiryStatus,
    retryInquiryEmail,
  }), [
    inquiries,
    pagination,
    createInquiry,
    getAdminInquiries,
    updateInquiryStatus,
    retryInquiryEmail,
  ])

  return (
    <InquiryContext.Provider value={value}>
      {children}
    </InquiryContext.Provider>
  )
}

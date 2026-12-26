import { useContext } from 'react'
import InquiryContext from '../context/inquiryContextValue'

export function useInquiries() {
  const context = useContext(InquiryContext)
  if (!context) {
    throw new Error('useInquiries must be used within an InquiryProvider.')
  }
  return context
}

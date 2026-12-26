import { CatalogProvider } from './CatalogContext'
import { InquiryProvider } from './InquiryContext'
import { UserProvider } from './UserContext'

export function AppProviders({ children }) {
  return (
    <UserProvider>
      <CatalogProvider>
        <InquiryProvider>{children}</InquiryProvider>
      </CatalogProvider>
    </UserProvider>
  )
}

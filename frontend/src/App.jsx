import LandingPage from './components/LandingPage'
import AdminPanel from './components/AdminPanel'
import './App.css'

const isAdminLocation = () => {
  if (typeof window === 'undefined') return false

  const hostname = window.location.hostname.toLowerCase()
  const pathname = window.location.pathname.toLowerCase()
  return hostname.startsWith('admin.') || pathname === '/admin' || pathname.startsWith('/admin/')
}

function App() {
  return isAdminLocation() ? <AdminPanel /> : <LandingPage />
}

export default App

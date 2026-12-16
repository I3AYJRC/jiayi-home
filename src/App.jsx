import { Loader2, RefreshCw } from 'lucide-react'
import { useApp } from './context/AppContext'
import Sidebar from './components/Sidebar'
import AIAssistant from './components/AIAssistant'
import LayoutEditor from './components/LayoutEditor'
import Onboarding from './components/Onboarding'
import HomePage from './pages/HomePage'
import LedgerPage from './pages/LedgerPage'
import RemindersPage from './pages/RemindersPage'
import InventoryPage from './pages/InventoryPage'
import AdminPage from './pages/AdminPage'
import logoUrl from './assets/icon.png'

const PAGES = {
  home: HomePage,
  ledger: LedgerPage,
  reminders: RemindersPage,
  inventory: InventoryPage,
  admin: AdminPage
}

export default function App() {
  const { data, page, loading, loadError, layoutOpen, refresh } = useApp()

  if (loading && !data) {
    return (
      <div className="startup-screen">
        <div className="startup-card">
          <img src={logoUrl} alt="家忆" className="startup-logo" />
          <h1>家忆</h1>
          <p>正在把家里的记忆整理好…</p>
          <Loader2 size={22} className="spin" />
        </div>
      </div>
    )
  }

  if (loadError && !data) {
    return (
      <div className="startup-screen">
        <div className="startup-card">
          <img src={logoUrl} alt="家忆" className="startup-logo" />
          <h1>暂时没能打开家忆</h1>
          <p>{loadError}</p>
          <button type="button" className="btn btn-primary btn-md" onClick={() => window.location.reload()}>
            <RefreshCw size={16} />
            <span>重新加载</span>
          </button>
        </div>
      </div>
    )
  }

  if (!data) return null

  const CurrentPage = PAGES[page] || HomePage

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <CurrentPage />
      </main>
      <AIAssistant />
      {layoutOpen ? <LayoutEditor /> : null}
      {data.settings?.onboarding_done === false ? <Onboarding /> : null}
    </div>
  )
}

import { BellRing, Boxes, Home, Settings, Sparkles, Wallet } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { cn } from '../lib/utils'
import logoUrl from '../assets/icon.png'

const NAV_ITEMS = [
  { value: 'home', label: '家庭首页', icon: Home },
  { value: 'ledger', label: '家庭账本', icon: Wallet },
  { value: 'reminders', label: '提醒中心', icon: BellRing },
  { value: 'inventory', label: '物品清单', icon: Boxes }
]

export default function Sidebar() {
  const { page, navigate, data, openAssistant, appInfo } = useApp()
  const familyName = data?.settings?.family_name || '我的家'
  const members = data?.members || []

  return (
    <aside className="sidebar">
      <div className="brand">
        <img src={logoUrl} alt="家忆" className="brand-mark" />
        <div>
          <div className="brand-name">家忆</div>
          <div className="brand-caption">家庭记忆管家</div>
        </div>
      </div>

      <div className="sidebar-section-label">我的家庭</div>
      <nav className="nav-list">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = page === item.value
          return (
            <button
              key={item.value}
              type="button"
              className={cn('nav-item', active && 'active')}
              onClick={() => navigate(item.value)}
            >
              <Icon size={19} strokeWidth={2} />
              <span>{item.label}</span>
              {item.value === 'inventory' && data?.items?.length ? (
                <span className="nav-count">{data.items.length}</span>
              ) : null}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-ai-card">
        <div className="sidebar-ai-spark">
          <Sparkles size={18} />
        </div>
        <div>
          <strong>问问小忆</strong>
          <span>找东西 · 记账 · 提醒</span>
        </div>
        <button type="button" onClick={() => openAssistant()}>
          打开
        </button>
      </div>

      <div className="sidebar-spacer" />

      <button
        type="button"
        className={cn('nav-item nav-item-settings', page === 'admin' && 'active')}
        onClick={() => navigate('admin')}
      >
        <Settings size={19} strokeWidth={2} />
        <span>管理中心</span>
      </button>

      <div className="sidebar-profile">
        <div className="sidebar-family-mark">家</div>
        <div className="sidebar-profile-text">
          <strong>{familyName}</strong>
          <span>{members.length} 位成员 · 数据保存在本机</span>
        </div>
      </div>
      <div className="sidebar-version">家忆 {appInfo?.version ? `v${appInfo.version}` : ''}</div>
    </aside>
  )
}

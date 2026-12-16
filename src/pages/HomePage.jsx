import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import {
  ArrowRight,
  BellRing,
  Boxes,
  ChevronRight,
  Sparkles,
  Wallet,
  ArrowUpRight,
  CalendarDays
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Button, Card, EmojiBadge, EmptyState, SectionTitle, Tag } from '../components/ui'
import {
  formatMoney,
  formatSignedMoney,
  greetingForNow,
  monthDay,
  monthLabel,
  nextRunLabel,
  repeatShortLabel
} from '../lib/utils'

const AI_SUGGESTIONS = [
  '奶奶的降压药放哪了？',
  '记一笔：今天的午饭 28 元',
  '提醒我每天早上 8 点吃维生素'
]

function MiniHome({ rooms, onClick }) {
  if (!rooms.length) {
    return (
      <div className="mini-home-empty">
        <Boxes size={22} />
        <span>还没有户型</span>
      </div>
    )
  }
  return (
    <button type="button" className="mini-home" onClick={onClick} aria-label="打开 3D 物品地图">
      <svg viewBox="0 0 24 16" role="img" aria-label="户型缩略图">
        <defs>
          <pattern id="mini-grid" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M 1 0 L 0 0 0 1" fill="none" stroke="#E7DECD" strokeWidth="0.04" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="24" height="16" fill="url(#mini-grid)" />
        {rooms.map((room) => (
          <g key={room.id}>
            <rect
              x={room.x}
              y={room.y}
              width={room.w}
              height={room.h}
              rx="0.35"
              fill={room.color}
              stroke="#FFFDF8"
              strokeWidth="0.18"
            />
            <text
              x={room.x + room.w / 2}
              y={room.y + room.h / 2 + 0.18}
              textAnchor="middle"
              fontSize="0.62"
              fill="#56675F"
              fontWeight="600"
            >
              {room.name}
            </text>
          </g>
        ))}
      </svg>
      <span className="mini-home-hint">
        进入 3D 房屋 <ArrowRight size={14} />
      </span>
    </button>
  )
}

export default function HomePage() {
  const { data, appInfo, navigate, openAssistant } = useApp()
  const [prompt, setPrompt] = useState('')
  const {
    members,
    categories,
    transactions,
    reminders,
    reminderTypes,
    items,
    rooms
  } = data

  const now = dayjs()
  const currentMonth = now.format('YYYY-MM')
  const thisMonthTransactions = useMemo(
    () => transactions.filter((item) => item.occurred_at.slice(0, 7) === currentMonth),
    [transactions, currentMonth]
  )
  const income = useMemo(
    () => thisMonthTransactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0),
    [thisMonthTransactions]
  )
  const expense = useMemo(
    () => thisMonthTransactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0),
    [thisMonthTransactions]
  )
  const balance = income - expense

  const memberMap = useMemo(() => new Map(members.map((member) => [member.id, member])), [members])
  const categoryMap = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories])
  const typeMap = useMemo(() => new Map(reminderTypes.map((type) => [type.id, type])), [reminderTypes])

  const upcoming = useMemo(
    () =>
      reminders
        .filter((reminder) => reminder.enabled && reminder.next_run_at)
        .sort((a, b) => dayjs(a.next_run_at).valueOf() - dayjs(b.next_run_at).valueOf())
        .slice(0, 3),
    [reminders]
  )
  const recentTransactions = useMemo(
    () => [...transactions].sort((a, b) => {
      const difference = dayjs(b.occurred_at).valueOf() - dayjs(a.occurred_at).valueOf()
      return difference !== 0 ? difference : b.id - a.id
    }).slice(0, 4),
    [transactions]
  )
  const pendingLogs = useMemo(
    () => (data.reminderLogs || []).filter((log) => log.status === 'pending').slice(0, 2),
    [data.reminderLogs]
  )

  const submitPrompt = () => {
    const text = prompt.trim()
    if (!text) {
      openAssistant()
      return
    }
    openAssistant(text)
    setPrompt('')
  }

  return (
    <div className="page home-page">
      <div className="home-top">
        <div>
          <div className="eyebrow">我的家庭 · {appInfo?.name || '家忆'}</div>
          <h1 className="home-greeting">{greetingForNow()}，欢迎回家。</h1>
          <p className="home-date">
            {now.year()}年{now.month() + 1}月{now.date()}日 · {['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.day()]}
          </p>
        </div>
        <div className="home-family-pill">
          <span className="home-family-dot" />
          {data.settings.family_name || '我的家'}
        </div>
      </div>

      <section className="ai-hero">
        <div className="ai-hero-orb ai-hero-orb-one" />
        <div className="ai-hero-orb ai-hero-orb-two" />
        <div className="ai-hero-content">
          <div className="ai-hero-eyebrow">
            <Sparkles size={15} />
            小忆 · AI 家庭管家
          </div>
          <h2>
            家里的每一件事，
            <br />
            都有迹可循。
          </h2>
          <p>问一句东西在哪、记一笔今天的开销，或者让家人的用药提醒准时响起。</p>
          <div className="ai-ask-box">
            <Sparkles size={18} />
            <input
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') submitPrompt()
              }}
              placeholder="试着问问小忆：奶奶的降压药放哪了？"
              aria-label="向小忆提问"
            />
            <button type="button" onClick={submitPrompt}>
              发送
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="ai-suggestion-row">
            {AI_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="ai-suggestion"
                onClick={() => openAssistant(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
        <div className="ai-hero-art" aria-hidden="true">
          <div className="hero-art-ring hero-art-ring-one" />
          <div className="hero-art-ring hero-art-ring-two" />
          <div className="hero-art-house">
            <span className="hero-art-roof" />
            <span className="hero-art-door" />
            <span className="hero-art-window hero-art-window-one" />
            <span className="hero-art-window hero-art-window-two" />
          </div>
          <div className="hero-art-pin hero-art-pin-one">客厅 · 电视柜</div>
          <div className="hero-art-pin hero-art-pin-two">08:00 降压药</div>
          <div className="hero-art-pin hero-art-pin-three">本月结余</div>
        </div>
      </section>

      <section className="home-stats">
        <Card className="stat-card stat-card-balance">
          <div className="stat-icon stat-icon-green">
            <Wallet size={20} />
          </div>
          <div className="stat-label">本月结余</div>
          <div className="stat-value">{formatMoney(balance, { signed: true })}</div>
          <div className="stat-meta">
            收入 {formatMoney(income)} <span className="stat-dot">·</span> 支出 {formatMoney(expense)}
          </div>
        </Card>
        <Card className="stat-card">
          <div className="stat-icon stat-icon-orange">
            <BellRing size={20} />
          </div>
          <div className="stat-label">下一次提醒</div>
          <div className="stat-value stat-value-small">
            {upcoming[0] ? upcoming[0].title : '暂无提醒'}
          </div>
          <div className="stat-meta">
            {upcoming[0] ? (
              <>
                {nextRunLabel(upcoming[0].next_run_at)}
                <span className="stat-dot">·</span>
                {typeMap.get(upcoming[0].type_id)?.name || '提醒'}
              </>
            ) : (
              '可以在提醒中心添加'
            )}
          </div>
        </Card>
        <Card className="stat-card">
          <div className="stat-icon stat-icon-blue">
            <Boxes size={20} />
          </div>
          <div className="stat-label">家里的物品</div>
          <div className="stat-value">
            {items.length}
            <span className="stat-unit"> 件</span>
          </div>
          <div className="stat-meta">
            {rooms.length} 个房间 <span className="stat-dot">·</span> 在 3D 房屋里找一找
          </div>
        </Card>
      </section>

      {pendingLogs.length ? (
        <div className="pending-banner">
          <div className="pending-banner-icon">
            <BellRing size={18} />
          </div>
          <div>
            <strong>有 {pendingLogs.length} 条提醒等待确认</strong>
            <span>{pendingLogs.map((log) => log.scheduled_for.slice(11, 16)).join('、')} 到时间了，完成后记得打卡。</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('reminders')}>
            去确认
          </Button>
        </div>
      ) : null}

      <section className="home-grid">
        <Card className="home-panel">
          <SectionTitle
            title="接下来"
            subtitle="让家里的事，提前一点被看见。"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('reminders')}>
                全部提醒
                <ChevronRight size={15} />
              </Button>
            }
          />
          {upcoming.length ? (
            <div className="upcoming-list">
              {upcoming.map((reminder) => {
                const type = typeMap.get(reminder.type_id)
                const member = memberMap.get(reminder.member_id)
                return (
                  <button
                    type="button"
                    key={reminder.id}
                    className="upcoming-row"
                    onClick={() => navigate('reminders')}
                  >
                    <EmojiBadge emoji={type?.icon || '🔔'} color={type?.color || '#7CA6C9'} size="md" />
                    <div className="upcoming-main">
                      <strong>{reminder.title}</strong>
                      <span>
                        {nextRunLabel(reminder.next_run_at)}
                        {member ? ` · ${member.name}` : ''}
                      </span>
                    </div>
                    <Tag tone="soft">{repeatShortLabel(reminder.repeat_rule, reminder.weekdays, reminder.start_date)}</Tag>
                    <ChevronRight size={16} className="row-chevron" />
                  </button>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="还没有安排提醒"
              description="添加一条用药或家庭事务提醒，小忆也会在时间到时通知你。"
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('reminders')}>
                  去添加提醒
                </Button>
              }
            />
          )}
        </Card>

        <Card className="home-panel">
          <SectionTitle
            title="最近账目"
            subtitle={monthLabel(now)}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('ledger')}>
                去账本
                <ChevronRight size={15} />
              </Button>
            }
          />
          {recentTransactions.length ? (
            <div className="recent-list">
              {recentTransactions.map((transaction) => {
                const category = categoryMap.get(transaction.category_id)
                const member = memberMap.get(transaction.member_id)
                return (
                  <div key={transaction.id} className="recent-row">
                    <EmojiBadge
                      emoji={category?.icon || '📦'}
                      color={category?.color || '#9CA8A2'}
                      size="sm"
                    />
                    <div className="recent-main">
                      <strong>{transaction.note || category?.name || '未命名账目'}</strong>
                      <span>
                        {monthDay(transaction.occurred_at)}
                        {member ? ` · ${member.name}` : ''}
                      </span>
                    </div>
                    <span className={`recent-amount ${transaction.type}`}>
                      {formatSignedMoney(transaction.type, transaction.amount)}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={Wallet}
              title="这个月还没有账目"
              description="从一笔买菜或一杯咖啡开始，慢慢看清家里的钱花在哪里。"
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('ledger')}>
                  去记一笔
                </Button>
              }
            />
          )}
        </Card>

        <Card className="home-panel home-map-panel">
          <SectionTitle
            title="物品地图"
            subtitle="看得见的家，找得到的东西。"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('inventory')}>
                看 3D
                <ChevronRight size={15} />
              </Button>
            }
          />
          <MiniHome rooms={rooms} onClick={() => navigate('inventory')} />
          <div className="home-map-foot">
            <span>{items.length} 件物品</span>
            <span className="stat-dot">·</span>
            <span>{rooms.length} 个房间</span>
          </div>
        </Card>
      </section>
    </div>
  )
}

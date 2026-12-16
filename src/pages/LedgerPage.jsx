import { useEffect, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wallet
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { useApp } from '../context/AppContext'
import {
  Button,
  Card,
  ColorSwatches,
  EmojiBadge,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Segmented,
  Tag
} from '../components/ui'
import {
  dateInput,
  formatMoney,
  formatSignedMoney,
  monthDay,
  monthLabel,
  monthRange
} from '../lib/utils'

const TYPE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'expense', label: '支出' },
  { value: 'income', label: '收入' }
]

const CATEGORY_COLORS = ['#E9A178', '#7FAE8E', '#7CA6C9', '#D3B66E', '#D98C8C', '#B7A1D6', '#D6A2B6', '#9CA8A2']

function TransactionModal({ open, onClose, editing, initial, data, run }) {
  const categories = data.categories
  const members = data.members
  const [form, setForm] = useState(() => ({
    type: initial?.type || editing?.type || 'expense',
    amount: initial?.amount ?? editing?.amount ?? '',
    category_id: initial?.category_id ?? editing?.category_id ?? '',
    member_id: initial?.member_id ?? editing?.member_id ?? '',
    occurred_at: initial?.occurred_at || editing?.occurred_at || dateInput(),
    note: initial?.note ?? editing?.note ?? ''
  }))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const availableCategories = categories.filter((category) => category.kind === form.type)

  useEffect(() => {
    if (!form.category_id || !availableCategories.some((category) => category.id === form.category_id)) {
      setForm((current) => ({
        ...current,
        category_id: availableCategories[0]?.id || ''
      }))
    }
  }, [form.type, availableCategories, form.category_id])

  const submit = async () => {
    setError('')
    const amount = Number(form.amount)
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) {
      setError('请输入大于 0 的金额')
      return
    }
    if (!form.category_id) {
      setError('请选择一个分类')
      return
    }
    if (!form.occurred_at) {
      setError('请选择日期')
      return
    }
    setSaving(true)
    try {
      await run(
        'transactions.save',
        {
          id: editing?.id,
          type: form.type,
          amount,
          category_id: Number(form.category_id),
          member_id: form.member_id ? Number(form.member_id) : null,
          occurred_at: form.occurred_at,
          note: form.note.trim(),
          source: editing?.source || initial?.source || 'manual'
        },
        { success: editing ? '账目已更新' : '已经记下这一笔' }
      )
      onClose()
    } catch (submitError) {
      setError(submitError.message || '保存失败，请稍后重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? '编辑账目' : '记一笔'}
      subtitle="把今天的花销和收入，安稳地放进家庭账本里。"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            取消
          </Button>
          <Button onClick={submit} loading={saving}>
            {editing ? '保存修改' : '记下来'}
          </Button>
        </>
      }
    >
      <div className="form-stack">
        <Segmented
          options={[
            { value: 'expense', label: '支出' },
            { value: 'income', label: '收入' }
          ]}
          value={form.type}
          onChange={(type) => setForm((current) => ({ ...current, type }))}
        />
        <Field label="金额" required>
          <div className="money-input">
            <span>¥</span>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={form.amount}
              onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
              autoFocus
            />
          </div>
        </Field>
        <div className="form-grid">
          <Field label="分类" required>
            <select
              value={form.category_id}
              onChange={(event) => setForm((current) => ({ ...current, category_id: event.target.value }))}
            >
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.icon} {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="日期" required>
            <input
              type="date"
              value={form.occurred_at}
              onChange={(event) => setForm((current) => ({ ...current, occurred_at: event.target.value }))}
            />
          </Field>
        </div>
        <div className="form-grid">
          <Field label="家庭成员">
            <select
              value={form.member_id}
              onChange={(event) => setForm((current) => ({ ...current, member_id: event.target.value }))}
            >
              <option value="">不指定成员</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="备注">
            <input
              type="text"
              placeholder="例如：周末采购"
              value={form.note}
              onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
            />
          </Field>
        </div>
        {error ? <div className="form-error">{error}</div> : null}
      </div>
    </Modal>
  )
}

function ExpenseDonut({ items, total }) {
  if (!items.length) {
    return (
      <div className="chart-empty">
        <span>本月还没有支出</span>
        <p>记下第一笔支出，这里就会出现分类占比。</p>
      </div>
    )
  }
  return (
    <div className="donut-wrap">
      <ResponsiveContainer width="100%" height={210}>
        <PieChart>
          <Pie
            data={items}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={84}
            paddingAngle={3}
            stroke="none"
          >
            {items.map((item, index) => (
              <Cell key={item.name} fill={item.color || CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(value) => formatMoney(value)} />
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-center">
        <span>支出合计</span>
        <strong>{formatMoney(total, { decimals: 0 })}</strong>
      </div>
    </div>
  )
}

export default function LedgerPage() {
  const { data, run, confirm, prefillRequest, clearPrefill, openAssistant } = useApp()
  const { transactions, categories, members } = data
  const [cursor, setCursor] = useState(dayjs().startOf('month'))
  const [typeFilter, setTypeFilter] = useState('all')
  const [memberFilter, setMemberFilter] = useState('')
  const [keyword, setKeyword] = useState('')
  const [modal, setModal] = useState({ open: false, editing: null, initial: null, key: 0 })

  const memberMap = useMemo(() => new Map(members.map((member) => [member.id, member])), [members])
  const categoryMap = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories])
  const monthKey = cursor.format('YYYY-MM')

  useEffect(() => {
    if (prefillRequest?.kind === 'transaction') {
      setModal({
        open: true,
        editing: null,
        initial: prefillRequest.data || {},
        key: prefillRequest.nonce
      })
      clearPrefill()
    }
  }, [prefillRequest, clearPrefill])

  const monthTransactions = useMemo(
    () => transactions.filter((item) => item.occurred_at.slice(0, 7) === monthKey),
    [transactions, monthKey]
  )
  const income = monthTransactions
    .filter((item) => item.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0)
  const expense = monthTransactions
    .filter((item) => item.type === 'expense')
    .reduce((sum, item) => sum + item.amount, 0)

  const expenseByCategory = useMemo(() => {
    const map = new Map()
    for (const transaction of monthTransactions) {
      if (transaction.type !== 'expense') continue
      const category = categoryMap.get(transaction.category_id)
      const key = category?.name || '其他'
      const current = map.get(key) || {
        name: key,
        color: category?.color,
        value: 0
      }
      current.value += transaction.amount
      map.set(key, current)
    }
    return [...map.values()].sort((a, b) => b.value - a.value)
  }, [monthTransactions, categoryMap])

  const trendData = useMemo(() => {
    const labels = []
    for (let offset = 5; offset >= 0; offset -= 1) {
      const month = cursor.subtract(offset, 'month')
      const key = month.format('YYYY-MM')
      const monthly = transactions.filter((item) => item.occurred_at.slice(0, 7) === key)
      labels.push({
        name: month.format('M月'),
        income: monthly.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0),
        expense: monthly.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
      })
    }
    return labels
  }, [transactions, cursor])

  const filteredTransactions = useMemo(() => {
    const lowerKeyword = keyword.trim().toLowerCase()
    return monthTransactions
      .filter((item) => typeFilter === 'all' || item.type === typeFilter)
      .filter((item) => !memberFilter || item.member_id === Number(memberFilter))
      .filter((item) => {
        if (!lowerKeyword) return true
        const category = categoryMap.get(item.category_id)
        return `${item.note || ''} ${category?.name || ''} ${memberMap.get(item.member_id)?.name || ''}`
          .toLowerCase()
          .includes(lowerKeyword)
      })
  }, [monthTransactions, typeFilter, memberFilter, keyword, categoryMap, memberMap])

  const openAdd = () => setModal({ open: true, editing: null, initial: null, key: Date.now() })
  const openEdit = (transaction) =>
    setModal({ open: true, editing: transaction, initial: null, key: Date.now() })
  const closeModal = () => setModal((current) => ({ ...current, open: false }))

  const removeTransaction = async (transaction) => {
    const confirmed = await confirm({
      title: '删除这笔账目？',
      message: `将删除「${transaction.note || categoryMap.get(transaction.category_id)?.name || '未命名账目'}」这笔记录。`,
      confirmLabel: '删除',
      danger: true
    })
    if (!confirmed) return
    try {
      await run('transactions.delete', { id: transaction.id }, { success: '账目已删除' })
    } catch {
      // The toast already explains what happened.
    }
  }

  const hasFilters = typeFilter !== 'all' || !!memberFilter || !!keyword.trim()
  const clearFilters = () => {
    setTypeFilter('all')
    setMemberFilter('')
    setKeyword('')
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="FAMILY LEDGER"
        title="家庭账本"
        subtitle="每一笔有来处，月底才看得清。"
        actions={
          <>
            <div className="month-switch">
              <IconButton label="上个月" icon={ChevronLeft} onClick={() => setCursor(cursor.subtract(1, 'month'))} />
              <button type="button" className="month-current" onClick={() => setCursor(dayjs().startOf('month'))}>
                {monthLabel(cursor)}
              </button>
              <IconButton label="下个月" icon={ChevronRight} onClick={() => setCursor(cursor.add(1, 'month'))} />
            </div>
            <Button variant="secondary" icon={Sparkles} onClick={() => openAssistant()}>
              问小忆
            </Button>
            <Button icon={Plus} onClick={openAdd}>
              记一笔
            </Button>
          </>
        }
      />

      <section className="wallet-summary">
        <div className="wallet-summary-glow" />
        <div className="wallet-summary-head">
          <div>
            <span className="wallet-summary-kicker">本月结余</span>
            <div className="wallet-balance">{formatMoney(income - expense)}</div>
          </div>
          <div className="wallet-summary-mark">
            <Wallet size={22} />
          </div>
        </div>
        <div className="wallet-summary-columns">
          <div>
            <span className="wallet-sm-label">
              <ArrowDownLeft size={15} /> 收入
            </span>
            <strong className="income-text">{formatMoney(income)}</strong>
          </div>
          <div className="wallet-divider" />
          <div>
            <span className="wallet-sm-label">
              <ArrowUpRight size={15} /> 支出
            </span>
            <strong className="expense-text">{formatMoney(expense)}</strong>
          </div>
          <div className="wallet-divider" />
          <div>
            <span className="wallet-sm-label">本月账目</span>
            <strong>{monthTransactions.length} 笔</strong>
          </div>
        </div>
      </section>

      <section className="ledger-chart-grid">
        <Card className="chart-card">
          <div className="chart-card-head">
            <div>
              <h3>支出构成</h3>
              <p>{monthLabel(cursor)} 的钱都去了哪里</p>
            </div>
          </div>
          <ExpenseDonut items={expenseByCategory} total={expense} />
          {expenseByCategory.length ? (
            <div className="chart-legend">
              {expenseByCategory.slice(0, 4).map((item, index) => (
                <div key={item.name} className="chart-legend-item">
                  <span
                    className="chart-dot"
                    style={{ backgroundColor: item.color || CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                  />
                  <span>{item.name}</span>
                  <strong>{formatMoney(item.value, { decimals: 0 })}</strong>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
        <Card className="chart-card">
          <div className="chart-card-head">
            <div>
              <h3>最近六个月</h3>
              <p>收入与支出的节奏</p>
            </div>
            <div className="chart-inline-legend">
              <span><i className="legend-income" /> 收入</span>
              <span><i className="legend-expense" /> 支出</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={trendData} margin={{ top: 12, right: 4, left: 0, bottom: 0 }} barGap={4}>
              <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#E8E0D2" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#7C8A84' }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#A4AEA8' }} width={50} />
              <Tooltip formatter={(value) => formatMoney(value, { decimals: 0 })} />
              <Bar dataKey="income" fill="#4F8A72" radius={[5, 5, 0, 0]} maxBarSize={20} />
              <Bar dataKey="expense" fill="#E39A72" radius={[5, 5, 0, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </section>

      <Card className="ledger-list-card">
        <div className="ledger-list-toolbar">
          <div>
            <h3>账目明细</h3>
            <p>{monthLabel(cursor)} · 共 {monthTransactions.length} 笔</p>
          </div>
          <div className="ledger-filters">
            <Segmented options={TYPE_OPTIONS} value={typeFilter} onChange={setTypeFilter} />
            <select
              className="compact-select"
              value={memberFilter}
              onChange={(event) => setMemberFilter(event.target.value)}
              aria-label="按成员筛选"
            >
              <option value="">全部成员</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
            <div className="search-field compact-search">
              <Search size={15} />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="搜索备注或分类"
                aria-label="搜索账目"
              />
            </div>
          </div>
        </div>

        {filteredTransactions.length ? (
          <div className="table-wrap">
            <table className="data-table ledger-table">
              <thead>
                <tr>
                  <th>账目</th>
                  <th>成员</th>
                  <th>日期</th>
                  <th className="align-right">金额</th>
                  <th aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((transaction) => {
                  const category = categoryMap.get(transaction.category_id)
                  const member = memberMap.get(transaction.member_id)
                  return (
                    <tr key={transaction.id}>
                      <td>
                        <div className="tx-name-cell">
                          <EmojiBadge
                            emoji={category?.icon || '📦'}
                            color={category?.color || '#9CA8A2'}
                            size="sm"
                          />
                          <div>
                            <strong>{transaction.note || category?.name || '未命名账目'}</strong>
                            <span>
                              {category?.name || '未分类'}
                              {transaction.source?.startsWith('ai') ? <Tag tone="ai" className="source-tag">AI</Tag> : null}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        {member ? (
                          <span className="member-inline">
                            <i style={{ backgroundColor: member.color }} />
                            {member.name}
                          </span>
                        ) : (
                          <span className="muted-text">家庭公共</span>
                        )}
                      </td>
                      <td className="muted-text">{monthDay(transaction.occurred_at)}</td>
                      <td className={`align-right amount-cell ${transaction.type}`}>
                        {formatSignedMoney(transaction.type, transaction.amount)}
                      </td>
                      <td>
                        <div className="row-actions">
                          <IconButton
                            label="编辑账目"
                            icon={Pencil}
                            onClick={() => openEdit(transaction)}
                          />
                          <IconButton
                            label="删除账目"
                            icon={Trash2}
                            variant="danger"
                            onClick={() => removeTransaction(transaction)}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : hasFilters ? (
          <EmptyState
            icon={Search}
            title="没有找到符合条件的账目"
            description="换个关键词，或者清除筛选看看本月所有记录。"
            action={<Button variant="secondary" onClick={clearFilters}>清除筛选</Button>}
          />
        ) : (
          <EmptyState
            icon={Wallet}
            title="这个月还没有账目"
            description="记下一笔买菜、交通或工资，让家庭账本开始运转起来。"
            action={<Button icon={Plus} onClick={openAdd}>记一笔</Button>}
          />
        )}
      </Card>

      {modal.open ? (
        <TransactionModal
          key={modal.key}
          open={modal.open}
          onClose={closeModal}
          editing={modal.editing}
          initial={modal.initial}
          data={data}
          run={run}
        />
      ) : null}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  History,
  Pencil,
  Plus,
  Repeat2,
  Sparkles,
  Trash2,
  XCircle
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  Button,
  Card,
  EmojiBadge,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Segmented,
  Switch,
  Tag
} from '../components/ui'
import {
  WEEKDAYS,
  cn,
  dateInput,
  formatTime,
  logStatusLabel,
  nextRunLabel,
  repeatLabel,
  scheduleLabel,
  weekdayLabels
} from '../lib/utils'

const REPEAT_OPTIONS = [
  { value: 'once', label: '仅一次' },
  { value: 'daily', label: '每天' },
  { value: 'weekly', label: '每周' },
  { value: 'monthly', label: '每月' }
]

function defaultStart() {
  const nextHour = dayjs().add(1, 'hour').minute(0).second(0)
  return { date: nextHour.format('YYYY-MM-DD'), time: nextHour.format('HH:mm') }
}

function ReminderModal({ open, onClose, editing, initial, data, run }) {
  const { reminderTypes, members } = data
  const next = defaultStart()
  const [form, setForm] = useState(() => {
    const base = editing || initial || {}
    const startDate = base.start_date || next.date
    const repeat = base.repeat_rule || 'once'
    return {
      title: base.title || '',
      type_id: base.type_id || reminderTypes[0]?.id || '',
      member_id: base.member_id || '',
      remind_time: base.remind_time || next.time,
      start_date: startDate,
      repeat_rule: repeat,
      weekdays: Array.isArray(base.weekdays) ? base.weekdays : [dayjs(startDate).day()],
      end_date: base.end_date || '',
      note: base.note || '',
      enabled: editing ? !!editing.enabled : true
    }
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const toggleWeekday = (value) => {
    setForm((current) => {
      const has = current.weekdays.includes(value)
      return {
        ...current,
        weekdays: has ? current.weekdays.filter((day) => day !== value) : [...current.weekdays, value].sort()
      }
    })
  }

  const submit = async () => {
    setError('')
    if (!form.title.trim()) {
      setError('请填写提醒标题')
      return
    }
    if (!form.type_id) {
      setError('请选择提醒类型')
      return
    }
    if (!form.remind_time) {
      setError('请选择提醒时间')
      return
    }
    if (!form.start_date) {
      setError('请选择开始日期')
      return
    }
    if (form.repeat_rule === 'weekly' && !form.weekdays.length) {
      setError('每周提醒至少选择一天')
      return
    }
    if (form.end_date && dayjs(form.end_date).isBefore(form.start_date, 'day')) {
      setError('结束日期不能早于开始日期')
      return
    }
    setSaving(true)
    try {
      await run(
        'reminders.save',
        {
          id: editing?.id,
          title: form.title.trim(),
          type_id: Number(form.type_id),
          member_id: form.member_id ? Number(form.member_id) : null,
          remind_time: form.remind_time,
          start_date: form.start_date,
          repeat_rule: form.repeat_rule,
          weekdays: form.repeat_rule === 'weekly' ? form.weekdays : [],
          end_date: form.end_date || null,
          note: form.note.trim(),
          enabled: form.enabled
        },
        { success: editing ? '提醒已更新' : '提醒已添加' }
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
      title={editing ? '编辑提醒' : '添加提醒'}
      subtitle="用药、缴费或家里的小事，都可以按时被记得。"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            取消
          </Button>
          <Button onClick={submit} loading={saving}>
            {editing ? '保存修改' : '添加提醒'}
          </Button>
        </>
      }
    >
      <div className="form-stack">
        <Field label="提醒事项" required>
          <input
            type="text"
            placeholder="例如：奶奶的降压药"
            value={form.title}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            autoFocus
          />
        </Field>

        <Field label="提醒类型" required>
          <div className="type-picker">
            {reminderTypes.map((type) => (
              <button
                key={type.id}
                type="button"
                className={cn('type-picker-item', Number(form.type_id) === type.id && 'active')}
                style={{
                  '--type-color': type.color,
                  backgroundColor: Number(form.type_id) === type.id ? `${type.color}20` : undefined,
                  borderColor: Number(form.type_id) === type.id ? type.color : undefined
                }}
                onClick={() => setForm((current) => ({ ...current, type_id: type.id }))}
              >
                <span>{type.icon}</span>
                {type.name}
              </button>
            ))}
          </div>
        </Field>

        <div className="form-grid">
          <Field label="提醒对象">
            <select
              value={form.member_id}
              onChange={(event) => setForm((current) => ({ ...current, member_id: event.target.value }))}
            >
              <option value="">不指定成员</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </Field>
          <Field label="提醒时间" required>
            <input
              type="time"
              value={form.remind_time}
              onChange={(event) => setForm((current) => ({ ...current, remind_time: event.target.value }))}
            />
          </Field>
        </div>

        <div className="form-grid">
          <Field label="开始日期" required>
            <input
              type="date"
              value={form.start_date}
              onChange={(event) => setForm((current) => ({ ...current, start_date: event.target.value }))}
            />
          </Field>
          <Field label="重复规则" required>
            <select
              value={form.repeat_rule}
              onChange={(event) => {
                const repeatRule = event.target.value
                setForm((current) => ({
                  ...current,
                  repeat_rule: repeatRule,
                  weekdays: repeatRule === 'weekly' && !current.weekdays.length
                    ? [dayjs(current.start_date).day()]
                    : current.weekdays
                }))
              }}
            >
              {REPEAT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>
        </div>

        {form.repeat_rule === 'weekly' ? (
          <Field label="每周哪几天" required hint="可以多选">
            <div className="weekday-picker">
              {WEEKDAYS.map((weekday) => (
                <button
                  key={weekday.value}
                  type="button"
                  className={cn('weekday-chip', form.weekdays.includes(weekday.value) && 'active')}
                  onClick={() => toggleWeekday(weekday.value)}
                >
                  {weekday.short}
                </button>
              ))}
            </div>
          </Field>
        ) : null}

        <div className="form-grid">
          <Field label="结束日期" hint="不填则长期有效">
            <input
              type="date"
              value={form.end_date}
              min={form.start_date}
              onChange={(event) => setForm((current) => ({ ...current, end_date: event.target.value }))}
            />
          </Field>
          <Field label="备注">
            <input
              type="text"
              placeholder="例如：饭后服用 1 片"
              value={form.note}
              onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
            />
          </Field>
        </div>

        <div className="form-switch-row">
          <div>
            <strong>启用提醒</strong>
            <span>关闭后不会弹出系统通知，但规则会保留。</span>
          </div>
          <Switch
            checked={form.enabled}
            onChange={(enabled) => setForm((current) => ({ ...current, enabled }))}
            label="启用提醒"
          />
        </div>
        {error ? <div className="form-error">{error}</div> : null}
      </div>
    </Modal>
  )
}

export default function RemindersPage() {
  const {
    data,
    run,
    confirm,
    prefillRequest,
    clearPrefill,
    openAssistant,
    focusLogRequest,
    setFocusLogRequest
  } = useApp()
  const { reminders, reminderLogs, reminderTypes, members } = data
  const [modal, setModal] = useState({ open: false, editing: null, initial: null, key: 0 })
  const [togglingId, setTogglingId] = useState(null)
  const [markingLogId, setMarkingLogId] = useState(null)
  const [highlightLogId, setHighlightLogId] = useState(null)
  const [pendingFocusLogId, setPendingFocusLogId] = useState(null)

  const typeMap = useMemo(() => new Map(reminderTypes.map((type) => [type.id, type])), [reminderTypes])
  const memberMap = useMemo(() => new Map(members.map((member) => [member.id, member])), [members])
  const reminderMap = useMemo(() => new Map(reminders.map((reminder) => [reminder.id, reminder])), [reminders])

  const activeReminders = useMemo(
    () =>
      reminders
        .filter((reminder) => reminder.enabled)
        .sort((a, b) => dayjs(a.next_run_at).valueOf() - dayjs(b.next_run_at).valueOf()),
    [reminders]
  )
  const inactiveReminders = useMemo(
    () => reminders.filter((reminder) => !reminder.enabled),
    [reminders]
  )
  const nextReminder = activeReminders[0]
  const pendingLogs = useMemo(
    () => reminderLogs.filter((log) => log.status === 'pending'),
    [reminderLogs]
  )

  useEffect(() => {
    if (prefillRequest?.kind === 'reminder') {
      setModal({
        open: true,
        editing: null,
        initial: prefillRequest.data || {},
        key: prefillRequest.nonce
      })
      clearPrefill()
    }
  }, [prefillRequest, clearPrefill])

  useEffect(() => {
    if (!focusLogRequest) return
    if (focusLogRequest.logId) setPendingFocusLogId(focusLogRequest.logId)
    setFocusLogRequest(null)
  }, [focusLogRequest, setFocusLogRequest])

  useEffect(() => {
    if (!pendingFocusLogId) return
    const exists = reminderLogs.some((log) => log.id === pendingFocusLogId)
    if (!exists) return
    setHighlightLogId(pendingFocusLogId)
    const timer = setTimeout(() => {
      const element = document.getElementById(`reminder-log-${pendingFocusLogId}`)
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 120)
    const clearTimer = setTimeout(() => setHighlightLogId(null), 3200)
    setPendingFocusLogId(null)
    return () => {
      clearTimeout(timer)
      clearTimeout(clearTimer)
    }
  }, [pendingFocusLogId, reminderLogs])

  const openAdd = () => setModal({ open: true, editing: null, initial: null, key: Date.now() })
  const openEdit = (reminder) =>
    setModal({ open: true, editing: reminder, initial: null, key: Date.now() })
  const closeModal = () => setModal((current) => ({ ...current, open: false }))

  const reminderPayload = (reminder, overrides = {}) => ({
    id: reminder.id,
    title: reminder.title,
    type_id: reminder.type_id,
    member_id: reminder.member_id,
    remind_time: reminder.remind_time,
    start_date: reminder.start_date,
    repeat_rule: reminder.repeat_rule,
    weekdays: reminder.weekdays || [],
    end_date: reminder.end_date,
    note: reminder.note || '',
    enabled: reminder.enabled,
    ...overrides
  })

  const toggleReminder = async (reminder) => {
    setTogglingId(reminder.id)
    try {
      await run(
        'reminders.save',
        reminderPayload(reminder, { enabled: !reminder.enabled }),
        { success: reminder.enabled ? '提醒已停用' : '提醒已启用' }
      )
    } catch {
      // The toast already explains what happened.
    } finally {
      setTogglingId(null)
    }
  }

  const deleteReminder = async (reminder) => {
    const confirmed = await confirm({
      title: '删除这条提醒？',
      message: `将删除「${reminder.title}」以及它的历史记录。`,
      confirmLabel: '删除',
      danger: true
    })
    if (!confirmed) return
    try {
      await run('reminders.delete', { id: reminder.id }, { success: '提醒已删除' })
    } catch {
      // ignore; error toast shown
    }
  }

  const markLog = async (log, status) => {
    setMarkingLogId(log.id)
    try {
      await run(
        'reminderLogs.mark',
        { id: log.id, status },
        { success: status === 'done' ? '已记录完成' : '已标记为错过' }
      )
    } catch {
      // ignore
    } finally {
      setMarkingLogId(null)
    }
  }

  const renderReminder = (reminder) => {
    const type = typeMap.get(reminder.type_id)
    const member = memberMap.get(reminder.member_id)
    const ended = !reminder.enabled && !reminder.next_run_at
    return (
      <div key={reminder.id} className={cn('reminder-item', !reminder.enabled && 'is-inactive')}>
        <div className="reminder-item-icon" style={{ backgroundColor: `${type?.color || '#7CA6C9'}1A` }}>
          {type?.icon || '🔔'}
        </div>
        <div className="reminder-item-main">
          <div className="reminder-item-title-row">
            <strong>{reminder.title}</strong>
            {ended ? <Tag tone="muted">已结束</Tag> : !reminder.enabled ? <Tag tone="muted">已停用</Tag> : null}
          </div>
          <div className="reminder-item-meta">
            <span><Clock size={13} /> {reminder.remind_time}</span>
            <span><Repeat2 size={13} /> {repeatLabel(reminder)}</span>
            {member ? <span><i className="member-dot" style={{ backgroundColor: member.color }} /> {member.name}</span> : null}
          </div>
          {reminder.note ? <p className="reminder-item-note">{reminder.note}</p> : null}
        </div>
        <div className="reminder-item-side">
          <div className="reminder-next-label">
            {reminder.enabled ? (
              <>
                <span>下一次</span>
                <strong>{nextRunLabel(reminder.next_run_at)}</strong>
              </>
            ) : (
              <span>{ended ? '这条提醒已经完成' : '提醒已暂停'}</span>
            )}
          </div>
          <div className="reminder-item-actions">
            <Switch
              checked={!!reminder.enabled}
              onChange={() => toggleReminder(reminder)}
              label={reminder.enabled ? '停用提醒' : '启用提醒'}
              disabled={togglingId === reminder.id}
            />
            <IconButton label="编辑提醒" icon={Pencil} onClick={() => openEdit(reminder)} />
            <IconButton label="删除提醒" icon={Trash2} variant="danger" onClick={() => deleteReminder(reminder)} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="FAMILY REMINDERS"
        title="提醒中心"
        subtitle="用药、缴费和家里的大小事，到点就提醒。"
        actions={
          <>
            <Button variant="secondary" icon={Sparkles} onClick={() => openAssistant()}>
              问小忆
            </Button>
            <Button icon={Plus} onClick={openAdd}>添加提醒</Button>
          </>
        }
      />

      <section className="reminder-spotlight">
        <div className="reminder-spotlight-art">
          <div className="spotlight-ring" />
          <div className="spotlight-ring spotlight-ring-two" />
          <div className="spotlight-clock">
            <Clock size={34} strokeWidth={1.7} />
          </div>
        </div>
        <div className="reminder-spotlight-body">
          <span className="spotlight-kicker">下一次提醒</span>
          {nextReminder ? (
            <>
              <h2>{nextReminder.title}</h2>
              <div className="spotlight-meta">
                <strong>{nextRunLabel(nextReminder.next_run_at)}</strong>
                <span>{repeatLabel(nextReminder)}</span>
                {nextReminder.member_id ? <span>{memberMap.get(nextReminder.member_id)?.name}</span> : null}
              </div>
            </>
          ) : (
            <>
              <h2>今天没有新的提醒</h2>
              <div className="spotlight-meta">
                <span>可以添加一条用药或家庭事务提醒</span>
              </div>
            </>
          )}
        </div>
        <div className="reminder-spotlight-stats">
          <div>
            <strong>{activeReminders.length}</strong>
            <span>进行中</span>
          </div>
          <div>
            <strong>{pendingLogs.length}</strong>
            <span>待确认</span>
          </div>
        </div>
      </section>

      <div className="reminders-grid">
        <Card className="reminders-panel">
          <div className="panel-heading">
            <div>
              <h2>我的提醒</h2>
              <p>{activeReminders.length} 条进行中，{inactiveReminders.length} 条已停用或结束</p>
            </div>
            <EmojiBadge emoji="⏰" color="#D4A13F" size="md" />
          </div>
          {reminders.length ? (
            <div className="reminder-list">
              {activeReminders.map(renderReminder)}
              {inactiveReminders.map(renderReminder)}
            </div>
          ) : (
            <EmptyState
              icon={BellRing}
              title="还没有提醒"
              description="添加一条用药或家庭事务提醒，时间到了小忆会弹出系统通知。"
              action={<Button icon={Plus} onClick={openAdd}>添加第一条提醒</Button>}
            />
          )}
        </Card>

        <Card className="reminder-logs-panel">
          <div className="panel-heading">
            <div>
              <h2>提醒记录</h2>
              <p>每一次到点、完成或错过，都留在这里。</p>
            </div>
            <History size={20} color="#8A9A92" />
          </div>
          {reminderLogs.length ? (
            <div className="log-list">
              {reminderLogs.slice(0, 14).map((log) => {
                const reminder = reminderMap.get(log.reminder_id)
                const type = reminder ? typeMap.get(reminder.type_id) : null
                const member = reminder ? memberMap.get(reminder.member_id) : null
                const isPending = log.status === 'pending'
                const done = log.status === 'done'
                return (
                  <div
                    key={log.id}
                    id={`reminder-log-${log.id}`}
                    className={cn(
                      'log-item',
                      done && 'is-done',
                      log.status === 'missed' && 'is-missed',
                      highlightLogId === log.id && 'is-highlighted'
                    )}
                  >
                    <div className="log-status-icon">
                      {done ? <CheckCircle2 size={19} /> : log.status === 'missed' ? <XCircle size={19} /> : <Clock size={19} />}
                    </div>
                    <div className="log-main">
                      <div className="log-title-row">
                        <strong>{reminder?.title || '已删除的提醒'}</strong>
                        <Tag tone={done ? 'success' : log.status === 'missed' ? 'danger' : 'warning'}>
                          {logStatusLabel(log.status)}
                        </Tag>
                      </div>
                      <span className="log-meta">
                        {scheduleLabel(log.scheduled_for)}
                        {member ? ` · ${member.name}` : ''}
                        {type ? ` · ${type.name}` : ''}
                      </span>
                      {log.note ? <span className="log-note">{log.note}</span> : null}
                      {isPending ? (
                        <div className="log-actions">
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={markingLogId === log.id}
                            onClick={() => markLog(log, 'done')}
                          >
                            完成
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => markLog(log, 'missed')}
                            disabled={markingLogId === log.id}
                          >
                            {type?.name === '用药' ? '漏服' : '错过'}
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="还没有提醒记录"
              description="等到提醒触发后，这里会出现完成、漏服或错过记录。"
            />
          )}
        </Card>
      </div>

      {modal.open ? (
        <ReminderModal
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

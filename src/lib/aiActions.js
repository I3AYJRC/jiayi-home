import dayjs from 'dayjs'

function cleanText(value) {
  return String(value ?? '').trim()
}

function validDate(value) {
  if (!value) return null
  const date = dayjs(value)
  if (!date.isValid()) return null
  return date.format('YYYY-MM-DD')
}

export function parseAssistantResponse(content) {
  const raw = String(content || '').trim()
  if (!raw) throw new Error('AI 没有返回内容')
  let cleaned = raw
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  }
  let parsed
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    throw new Error('AI 返回的内容不是有效 json，请再试一次')
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('AI 返回的内容格式不正确')
  return parsed
}

export function resolveFindAction(action, data) {
  const payload = action?.data || {}
  const rawIds = []
  if (payload.itemId !== undefined && payload.itemId !== null) rawIds.push(Number(payload.itemId))
  if (payload.item_id !== undefined && payload.item_id !== null) rawIds.push(Number(payload.item_id))
  const candidateIds = Array.isArray(payload.candidates)
    ? payload.candidates
    : Array.isArray(payload.candidateIds)
      ? payload.candidateIds
      : Array.isArray(action?.candidates)
        ? action.candidates
        : []
  for (const id of candidateIds) rawIds.push(Number(id))
  const ids = [...new Set(rawIds.filter((id) => Number.isInteger(id) && id > 0))]
  return ids
    .map((id) => data.items.find((item) => item.id === id))
    .filter(Boolean)
}

export function normalizeTransactionAction(action, data, imageData, source) {
  const payload = action?.data || {}
  let type = payload.type === 'income' ? 'income' : payload.type === 'expense' ? 'expense' : null
  let category = data.categories.find((item) => item.id === Number(payload.category_id))
  if (!type && category) type = category.kind
  if (!type) type = 'expense'
  if (category && category.kind !== type) category = null
  if (!category) {
    category =
      data.categories.find((item) => item.kind === type && item.name === '其他') ||
      data.categories.find((item) => item.kind === type)
  }
  const amount = Number(payload.amount)
  if (!Number.isFinite(amount) || amount <= 0) return null
  const member = data.members.find((item) => item.id === Number(payload.member_id))
  return {
    type,
    amount: Math.round(amount * 100) / 100,
    category_id: category?.id || '',
    member_id: member?.id || '',
    occurred_at: validDate(payload.occurred_at) || dayjs().format('YYYY-MM-DD'),
    note: cleanText(payload.note),
    source: imageData ? 'ai_image' : source || 'ai_text'
  }
}

export function normalizeReminderAction(action, data) {
  const payload = action?.data || {}
  const today = dayjs().format('YYYY-MM-DD')
  const title = cleanText(payload.title)
  if (!title) return null
  let type = data.reminderTypes.find((item) => item.id === Number(payload.type_id))
  if (!type) {
    const label = payload.type_name === '用药' || /药/.test(title) ? '用药' : '事务'
    type = data.reminderTypes.find((item) => item.name === label) || data.reminderTypes[0]
  }
  if (!type) return null
  const member = data.members.find((item) => item.id === Number(payload.member_id))
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(payload.remind_time || ''))
    ? String(payload.remind_time)
    : ''
  if (!time) return null
  const startDate = validDate(payload.start_date) || today
  let repeatRule = ['once', 'daily', 'weekly', 'monthly'].includes(payload.repeat_rule)
    ? payload.repeat_rule
    : 'once'
  let weekdays = Array.isArray(payload.weekdays)
    ? [...new Set(payload.weekdays.map(Number).filter((day) => day >= 0 && day <= 6))].sort()
    : []
  if (repeatRule === 'weekly' && !weekdays.length) weekdays = [dayjs(startDate).day()]
  return {
    title,
    type_id: type.id,
    member_id: member?.id || '',
    remind_time: time,
    start_date: startDate,
    repeat_rule: repeatRule,
    weekdays,
    end_date: validDate(payload.end_date) || '',
    note: cleanText(payload.note),
    enabled: true
  }
}

export function normalizeItemAction(action, data, imageData, source) {
  const payload = action?.data || {}
  const name = cleanText(payload.name)
  if (!name) return null
  const member = data.members.find((item) => item.id === Number(payload.member_id))
  const room = data.rooms.find((item) => item.id === Number(payload.room_id))
  if (!room) return null
  let furniture = data.furniture.find((item) => item.id === Number(payload.furniture_id))
  if (furniture && furniture.room_id !== room.id) furniture = null
  return {
    name,
    category: cleanText(payload.category) || '其他',
    quantity: Number(payload.quantity) > 0 ? Number(payload.quantity) : 1,
    unit: cleanText(payload.unit) || '件',
    member_id: member?.id || '',
    room_id: room.id,
    furniture_id: furniture?.id || '',
    sublocation: cleanText(payload.sublocation),
    note: cleanText(payload.note),
    photo: imageData || null,
    source: imageData ? 'ai_image' : source || 'ai_text'
  }
}

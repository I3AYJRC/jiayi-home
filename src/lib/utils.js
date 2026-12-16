import dayjs from 'dayjs'

export const WEEKDAYS = [
  { value: 0, label: '周日', short: '日' },
  { value: 1, label: '周一', short: '一' },
  { value: 2, label: '周二', short: '二' },
  { value: 3, label: '周三', short: '三' },
  { value: 4, label: '周四', short: '四' },
  { value: 5, label: '周五', short: '五' },
  { value: 6, label: '周六', short: '六' }
]

export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export function formatNumber(value, options = {}) {
  return Number(value || 0).toLocaleString('zh-CN', {
    minimumFractionDigits: options.decimals ?? 2,
    maximumFractionDigits: options.decimals ?? 2
  })
}

export function formatMoney(value, options = {}) {
  const number = Number(value || 0)
  const negative = number < 0
  const sign = negative ? '-' : options.signed && number > 0 ? '+' : ''
  return `${sign}¥${formatNumber(Math.abs(number), { decimals: options.decimals ?? 2 })}`
}

export function formatSignedMoney(type, amount) {
  const sign = type === 'income' ? '+' : '-'
  return `${sign}¥${formatNumber(Math.abs(Number(amount) || 0))}`
}

export function monthDay(value) {
  const date = dayjs(value)
  return `${date.month() + 1}月${date.date()}日`
}

export function fullDate(value) {
  const date = dayjs(value)
  return `${date.year()}年${date.month() + 1}月${date.date()}日`
}

export function formatTime(value) {
  return dayjs(value).format('HH:mm')
}

export function nextRunLabel(value) {
  if (!value) return '已结束'
  const date = dayjs(value)
  if (!date.isValid()) return '时间待定'
  const now = dayjs()
  const time = date.format('HH:mm')
  if (date.isSame(now, 'day')) return `今天 ${time}`
  if (date.isSame(now.add(1, 'day'), 'day')) return `明天 ${time}`
  if (date.isSame(now.add(2, 'day'), 'day')) return `后天 ${time}`
  if (date.year() === now.year()) return `${date.month() + 1}月${date.date()}日 ${time}`
  return `${date.year()}年${date.month() + 1}月${date.date()}日 ${time}`
}

export function scheduleLabel(value) {
  if (!value) return '未安排'
  const date = dayjs(value)
  if (!date.isValid()) return '时间待定'
  return `${date.month() + 1}月${date.date()}日 ${date.format('HH:mm')}`
}

export function weekdayLabels(weekdays = []) {
  return WEEKDAYS.filter((day) => weekdays.includes(day.value)).map((day) => day.label)
}

export function repeatLabel(reminder) {
  if (!reminder) return ''
  if (reminder.repeat_rule === 'once') return '仅一次'
  if (reminder.repeat_rule === 'daily') return '每天'
  if (reminder.repeat_rule === 'weekly') {
    const labels = weekdayLabels(reminder.weekdays)
    return labels.length ? `每${labels.join('、').replace(/周/g, '周')}` : '每周'
  }
  if (reminder.repeat_rule === 'monthly') {
    return reminder.start_date ? `每月${dayjs(reminder.start_date).date()}日` : '每月'
  }
  return ''
}

export function repeatShortLabel(rule, weekdays = [], startDate) {
  if (rule === 'once') return '仅一次'
  if (rule === 'daily') return '每天'
  if (rule === 'weekly') {
    const labels = WEEKDAYS.filter((day) => weekdays.includes(day.value)).map((day) => day.short)
    return labels.length ? `每周${labels.join('、')}` : '每周'
  }
  if (rule === 'monthly') return startDate ? `每月${dayjs(startDate).date()}日` : '每月'
  return ''
}

export function logStatusLabel(status) {
  if (status === 'done') return '已完成'
  if (status === 'missed') return '已错过'
  return '待确认'
}

export function monthKey(value = new Date()) {
  return dayjs(value).format('YYYY-MM')
}

export function monthLabel(value) {
  const date = dayjs(value)
  return `${date.year()}年${date.month() + 1}月`
}

export function monthRange(value) {
  const date = dayjs(value)
  return {
    start: date.startOf('month').format('YYYY-MM-DD'),
    end: date.endOf('month').format('YYYY-MM-DD')
  }
}

export function dateInput(value = new Date()) {
  return dayjs(value).format('YYYY-MM-DD')
}

export function timeInput(date = new Date()) {
  return dayjs(date).format('HH:mm')
}

export function greetingForNow() {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function toInitial(name) {
  const text = String(name || '家').trim()
  return text.slice(0, 1) || '家'
}

export function truncate(text, length = 24) {
  const value = String(text || '')
  return value.length > length ? `${value.slice(0, length)}…` : value
}

export function percent(value, total) {
  if (!total) return 0
  return Math.round((Number(value) / Number(total)) * 100)
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片解析失败'))
    image.src = src
  })
}

export async function compressImageFile(file, maxSide = 1280) {
  if (!file || !file.type.startsWith('image/')) throw new Error('请选择图片文件')
  const source = await readFileAsDataUrl(file)
  const image = await loadImage(source)
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.drawImage(image, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.82)
}

export function captureVideoFrame(video, maxSide = 1280) {
  const sourceWidth = video.videoWidth || 640
  const sourceHeight = video.videoHeight || 480
  const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight))
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.drawImage(video, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.82)
}

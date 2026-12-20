'use strict'

const { DatabaseSync } = require('node:sqlite')
const dayjs = require('dayjs')
const customParseFormat = require('dayjs/plugin/customParseFormat')
const fs = require('node:fs')
const path = require('node:path')
const config = require('./config.cjs')

dayjs.extend(customParseFormat)

const GRID_COLS = 24
const GRID_ROWS = 16
const GRID_CELL_METERS = 0.5
const SCHEMA_VERSION = 1

let db = null
let databaseFilePath = null

const SETTING_DEFAULTS = {
  family_name: '我的家',
  onboarding_done: false,
  seeded_once: false,
  close_to_tray: true,
  auto_launch: false,
  ai_relay_url: '',
  ai_model: 'deepseek-flash'
}

const EDITABLE_SETTING_KEYS = new Set([
  'family_name',
  'onboarding_done',
  'close_to_tray',
  'auto_launch',
  'ai_relay_url',
  'ai_model'
])

function nowIso() {
  return new Date().toISOString()
}

function localDateTime(value) {
  return dayjs(value).format('YYYY-MM-DDTHH:mm:ss')
}

function localDate(value) {
  return dayjs(value).format('YYYY-MM-DD')
}

function toPlain(row) {
  return row ? { ...row } : null
}

function toPlainList(rows) {
  return rows.map((row) => ({ ...row }))
}

function all(sql, params = []) {
  return db.prepare(sql).all(...params)
}

function get(sql, params = []) {
  return db.prepare(sql).get(...params)
}

function run(sql, params = []) {
  return db.prepare(sql).run(...params)
}

function insertRow(table, data) {
  const keys = Object.keys(data)
  const sql = `INSERT INTO ${table} (${keys.map((key) => `"${key}"`).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`
  const values = keys.map((key) => (data[key] === undefined ? null : data[key]))
  const result = db.prepare(sql).run(...values)
  return Number(result.lastInsertRowid)
}

function updateRow(table, id, data) {
  const keys = Object.keys(data)
  if (!keys.length) return
  const sql = `UPDATE ${table} SET ${keys.map((key) => `"${key}" = ?`).join(', ')} WHERE id = ?`
  db.prepare(sql).run(...keys.map((key) => (data[key] === undefined ? null : data[key])), id)
}

function deleteRow(table, id) {
  db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id)
}

function parseJson(value, fallback) {
  if (value === null || value === undefined) return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function getSettings() {
  const rows = all('SELECT key, value FROM settings')
  const settings = { ...SETTING_DEFAULTS }
  for (const row of rows) {
    settings[row.key] = parseJson(row.value, row.value)
  }
  return settings
}

function getSetting(key) {
  const row = get('SELECT value FROM settings WHERE key = ?', [key])
  if (!row) return SETTING_DEFAULTS[key]
  return parseJson(row.value, row.value)
}

function setSetting(key, value) {
  run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)]
  )
}

function ensureSettingsDefaults() {
  for (const [key, value] of Object.entries(SETTING_DEFAULTS)) {
    const existing = get('SELECT key FROM settings WHERE key = ?', [key])
    if (!existing) setSetting(key, value)
  }
}

function normalizeRelayUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '')
}

function migrateLegacyAiRelayUrl() {
  const configured = normalizeRelayUrl(getSetting('ai_relay_url'))
  if (!configured) return
  const legacy = new Set((config.legacyAiRelayUrls || []).map(normalizeRelayUrl))
  if (legacy.has(configured)) setSetting('ai_relay_url', '')
}

function createSchema() {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT '家庭成员',
      color TEXT NOT NULL DEFAULT '#2F6F5E',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
      icon TEXT NOT NULL DEFAULT '📦',
      color TEXT NOT NULL DEFAULT '#9CA8A2',
      builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      amount REAL NOT NULL CHECK (amount > 0),
      category_id INTEGER NOT NULL,
      member_id INTEGER,
      occurred_at TEXT NOT NULL,
      note TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
      FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS reminder_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT '🔔',
      color TEXT NOT NULL DEFAULT '#7CA6C9',
      builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      type_id INTEGER NOT NULL,
      member_id INTEGER,
      remind_time TEXT NOT NULL,
      start_date TEXT NOT NULL,
      repeat_rule TEXT NOT NULL CHECK (repeat_rule IN ('once', 'daily', 'weekly', 'monthly')),
      weekdays TEXT,
      end_date TEXT,
      note TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      next_run_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (type_id) REFERENCES reminder_types(id) ON DELETE RESTRICT,
      FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS reminder_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reminder_id INTEGER NOT NULL,
      scheduled_for TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      completed_at TEXT,
      note TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (reminder_id, scheduled_for),
      FOREIGN KEY (reminder_id) REFERENCES reminders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      w REAL NOT NULL,
      h REAL NOT NULL,
      color TEXT NOT NULL DEFAULT '#F1DCC2',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS furniture (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      w REAL NOT NULL,
      h REAL NOT NULL,
      color TEXT NOT NULL DEFAULT '#C7A883',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '其他',
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT '件',
      member_id INTEGER,
      room_id INTEGER NOT NULL,
      furniture_id INTEGER,
      sublocation TEXT,
      note TEXT,
      photo TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE RESTRICT,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT,
      FOREIGN KEY (furniture_id) REFERENCES furniture(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_occurred ON transactions(occurred_at);
    CREATE INDEX IF NOT EXISTS idx_reminders_next ON reminders(next_run_at);
    CREATE INDEX IF NOT EXISTS idx_logs_reminder ON reminder_logs(reminder_id);
    CREATE INDEX IF NOT EXISTS idx_items_room ON items(room_id);

    PRAGMA user_version = ${SCHEMA_VERSION};
  `)
}

function parseWeekdays(value) {
  if (Array.isArray(value)) return value
  if (!value) return []
  const parsed = parseJson(value, [])
  return Array.isArray(parsed) ? parsed : []
}

function computeNextRun(reminder, fromDate = new Date()) {
  const now = dayjs(fromDate)
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(reminder.remind_time || '').trim())
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null

  const startDate = dayjs(reminder.start_date)
  if (!startDate.isValid()) return null
  const endDate = reminder.end_date ? dayjs(reminder.end_date).endOf('day') : null

  const build = (dateLike) =>
    dayjs(dateLike).hour(hour).minute(minute).second(0).millisecond(0)

  let candidate = null
  const repeat = reminder.repeat_rule || 'once'

  if (repeat === 'once') {
    candidate = build(startDate)
    if (!candidate.isAfter(now)) return null
  } else if (repeat === 'daily') {
    candidate = build(startDate)
    if (!candidate.isAfter(now)) {
      candidate = build(now.startOf('day'))
      if (!candidate.isAfter(now)) candidate = candidate.add(1, 'day')
    }
  } else if (repeat === 'weekly') {
    let weekdays = parseWeekdays(reminder.weekdays)
    if (!weekdays.length) weekdays = [startDate.day()]
    let cursor = now.isBefore(startDate, 'day') ? startDate.startOf('day') : now.startOf('day')
    for (let i = 0; i < 14; i += 1) {
      if (weekdays.includes(cursor.day())) {
        const option = build(cursor)
        if (option.isAfter(now) && !option.isBefore(startDate)) {
          candidate = option
          break
        }
      }
      cursor = cursor.add(1, 'day')
    }
    if (!candidate) return null
  } else if (repeat === 'monthly') {
    const anchorDay = startDate.date()
    let cursor = now.startOf('month')
    if (startDate.startOf('month').isAfter(cursor)) cursor = startDate.startOf('month')
    for (let i = 0; i < 36; i += 1) {
      const day = Math.min(anchorDay, cursor.daysInMonth())
      const option = build(cursor.date(day))
      if (option.isAfter(now) && !option.isBefore(startDate, 'day')) {
        candidate = option
        break
      }
      cursor = cursor.add(1, 'month')
    }
    if (!candidate) return null
  } else {
    return null
  }

  if (endDate && candidate.isAfter(endDate)) return null
  return candidate.format('YYYY-MM-DDTHH:mm:ss')
}

function seedAll() {
  const now = nowIso()
  const today = dayjs()
  const todayText = today.format('YYYY-MM-DD')

  const memberIds = {}
  for (const member of [
    { key: 'me', name: '我', role: '家庭管理员', color: '#2F6F5E' },
    { key: 'mom', name: '妈妈', role: '家庭成员', color: '#D68C6A' },
    { key: 'grandma', name: '奶奶', role: '家庭成员', color: '#8A7CB8' }
  ]) {
    memberIds[member.key] = insertRow('members', {
      name: member.name,
      role: member.role,
      color: member.color,
      created_at: now
    })
  }

  const categorySeeds = [
    ['餐饮', 'expense', '🍜', '#E9A178'],
    ['买菜', 'expense', '🥬', '#7FAE8E'],
    ['交通', 'expense', '🚇', '#7CA6C9'],
    ['日用', 'expense', '🧴', '#D3B66E'],
    ['医疗', 'expense', '💊', '#D98C8C'],
    ['娱乐', 'expense', '🎬', '#D6A2B6'],
    ['人情', 'expense', '🧧', '#B7A1D6'],
    ['其他', 'expense', '📦', '#9CA8A2'],
    ['工资', 'income', '💼', '#4F8A72'],
    ['奖金', 'income', '🎁', '#D4A13F'],
    ['其他收入', 'income', '💰', '#8AA5BC']
  ]
  const categoryIds = {}
  for (const [name, kind, icon, color] of categorySeeds) {
    categoryIds[name] = insertRow('categories', {
      name,
      kind,
      icon,
      color,
      builtin: 1,
      created_at: now
    })
  }

  const typeSeeds = [
    ['用药', '💊', '#D98C8C'],
    ['事务', '✅', '#D4A13F'],
    ['其他', '🔔', '#7CA6C9']
  ]
  const typeIds = {}
  for (const [name, icon, color] of typeSeeds) {
    typeIds[name] = insertRow('reminder_types', {
      name,
      icon,
      color,
      builtin: 1,
      created_at: now
    })
  }

  const txSeeds = [
    {
      type: 'income',
      amount: 6800,
      category: '工资',
      member: 'me',
      day: 1,
      note: '本月工资'
    },
    {
      type: 'expense',
      amount: 96.5,
      category: '买菜',
      member: 'mom',
      daysAgo: 1,
      note: '周末采购蔬菜和水果'
    },
    {
      type: 'expense',
      amount: 32,
      category: '餐饮',
      member: 'me',
      daysAgo: 2,
      note: '学校食堂午餐'
    },
    {
      type: 'expense',
      amount: 45,
      category: '医疗',
      member: 'grandma',
      daysAgo: 4,
      note: '社区医院挂号'
    },
    {
      type: 'expense',
      amount: 78,
      category: '日用',
      member: 'mom',
      daysAgo: 6,
      note: '洗衣液、纸巾'
    },
    {
      type: 'expense',
      amount: 6,
      category: '交通',
      member: 'me',
      daysAgo: 8,
      note: '地铁出行'
    },
    {
      type: 'expense',
      amount: 126,
      category: '餐饮',
      member: 'mom',
      daysAgo: 10,
      note: '周日家庭聚餐'
    },
    {
      type: 'expense',
      amount: 88,
      category: '娱乐',
      member: 'me',
      daysAgo: 12,
      note: '周末电影'
    }
  ]

  for (const tx of txSeeds) {
    const date = tx.daysAgo !== undefined
      ? today.subtract(tx.daysAgo, 'day').format('YYYY-MM-DD')
      : today.date(Math.min(tx.day, today.daysInMonth())).format('YYYY-MM-DD')
    insertRow('transactions', {
      type: tx.type,
      amount: tx.amount,
      category_id: categoryIds[tx.category],
      member_id: memberIds[tx.member],
      occurred_at: date,
      note: tx.note,
      source: 'manual',
      created_at: now,
      updated_at: now
    })
  }

  const roomSeeds = [
    { key: 'living', name: '客厅', x: 0, y: 0, w: 10, h: 8, color: '#F1DCC2' },
    { key: 'kitchen', name: '厨房', x: 10, y: 0, w: 6, h: 6, color: '#E9E3D3' },
    { key: 'bath', name: '卫生间', x: 16, y: 0, w: 6, h: 6, color: '#DCE7E4' },
    { key: 'master', name: '主卧', x: 0, y: 8, w: 10, h: 8, color: '#F0D9D9' },
    { key: 'second', name: '次卧', x: 10, y: 6, w: 8, h: 10, color: '#E4DEED' },
    { key: 'study', name: '书房', x: 18, y: 6, w: 6, h: 10, color: '#E5E0C9' }
  ]
  const roomIds = {}
  for (const room of roomSeeds) {
    roomIds[room.key] = insertRow('rooms', {
      name: room.name,
      x: room.x,
      y: room.y,
      w: room.w,
      h: room.h,
      color: room.color,
      created_at: now,
      updated_at: now
    })
  }

  const furnitureSeeds = [
    { key: 'sofa', room: 'living', name: '布艺沙发', type: 'sofa', x: 1, y: 1, w: 4, h: 2, color: '#D9B99B' },
    { key: 'coffee', room: 'living', name: '茶几', type: 'coffee_table', x: 4, y: 4, w: 3, h: 2, color: '#B48B64' },
    { key: 'tv', room: 'living', name: '电视柜', type: 'tv_cabinet', x: 4, y: 7, w: 4, h: 1, color: '#C7A883' },
    { key: 'shoe', room: 'living', name: '入户鞋柜', type: 'shoe_cabinet', x: 8, y: 0, w: 2, h: 1, color: '#B99472' },
    { key: 'fridge', room: 'kitchen', name: '双门冰箱', type: 'fridge', x: 0, y: 0, w: 2, h: 2, color: '#DDE2E0' },
    { key: 'kitchen_cabinet', room: 'kitchen', name: '橱柜', type: 'cabinet', x: 3, y: 0, w: 3, h: 2, color: '#D3BC9D' },
    { key: 'dining', room: 'kitchen', name: '餐桌', type: 'dining_table', x: 1, y: 3, w: 4, h: 3, color: '#C49A74' },
    { key: 'washer', room: 'bath', name: '洗衣机', type: 'washing_machine', x: 0, y: 0, w: 2, h: 2, color: '#D8DDDA' },
    { key: 'bath_cabinet', room: 'bath', name: '浴室柜', type: 'bath_cabinet', x: 4, y: 0, w: 2, h: 1, color: '#CBD8D5' },
    { key: 'bed', room: 'master', name: '双人床', type: 'bed', x: 0, y: 1, w: 4, h: 6, color: '#C8A98C' },
    { key: 'wardrobe', room: 'master', name: '衣柜', type: 'wardrobe', x: 7, y: 0, w: 3, h: 2, color: '#B99573' },
    { key: 'nightstand', room: 'master', name: '床头柜', type: 'nightstand', x: 5, y: 3, w: 2, h: 2, color: '#C2A07B' },
    { key: 'single_bed', room: 'second', name: '单人床', type: 'single_bed', x: 0, y: 1, w: 3, h: 5, color: '#B8C7D6' },
    { key: 'study_desk', room: 'second', name: '书桌', type: 'desk', x: 4, y: 0, w: 4, h: 2, color: '#C6A27D' },
    { key: 'study_chair', room: 'second', name: '椅子', type: 'chair', x: 5, y: 3, w: 2, h: 2, color: '#9C8B7B' },
    { key: 'bookcase', room: 'second', name: '书架', type: 'bookcase', x: 0, y: 0, w: 2, h: 1, color: '#9E7B5A' },
    { key: 'storage', room: 'study', name: '储物柜', type: 'storage_cabinet', x: 0, y: 0, w: 3, h: 2, color: '#B2A58E' },
    { key: 'desk', room: 'study', name: '书桌', type: 'desk', x: 0, y: 7, w: 4, h: 2, color: '#C6A27D' },
    { key: 'chair', room: 'study', name: '椅子', type: 'chair', x: 4, y: 8, w: 2, h: 2, color: '#9C8B7B' },
    { key: 'medicine_box', room: 'study', name: '药箱', type: 'medicine_box', x: 4, y: 7, w: 2, h: 1, color: '#D8CFC2' }
  ]
  const furnitureIds = {}
  for (const furniture of furnitureSeeds) {
    furnitureIds[furniture.key] = insertRow('furniture', {
      room_id: roomIds[furniture.room],
      name: furniture.name,
      type: furniture.type,
      x: furniture.x,
      y: furniture.y,
      w: furniture.w,
      h: furniture.h,
      color: furniture.color,
      created_at: now,
      updated_at: now
    })
  }

  const itemSeeds = [
    {
      name: '黑色充电宝',
      category: '电子',
      quantity: 1,
      unit: '个',
      member: 'me',
      room: 'living',
      furniture: 'tv',
      sublocation: '第二层抽屉',
      note: '10000mAh，出门常带，用完要及时放回'
    },
    {
      name: '遥控器',
      category: '电子',
      quantity: 1,
      unit: '个',
      member: 'me',
      room: 'living',
      furniture: 'coffee',
      sublocation: '桌面右侧',
      note: '电视和机顶盒共用'
    },
    {
      name: '备用雨伞',
      category: '日用品',
      quantity: 1,
      unit: '把',
      member: 'mom',
      room: 'living',
      furniture: 'shoe',
      sublocation: '柜顶',
      note: '黑色长柄伞'
    },
    {
      name: '洗衣液',
      category: '日用品',
      quantity: 1,
      unit: '瓶',
      member: 'mom',
      room: 'bath',
      furniture: 'washer',
      sublocation: '洗衣机旁',
      note: '补充装放在阳台柜里'
    },
    {
      name: '奶奶的降压药（苯磺酸氨氯地平片）',
      category: '药品',
      quantity: 1,
      unit: '盒',
      member: 'grandma',
      room: 'master',
      furniture: 'nightstand',
      sublocation: '第一层抽屉',
      note: '奶奶每天早上饭后服用 1 片'
    },
    {
      name: '电子体温计',
      category: '医疗用品',
      quantity: 1,
      unit: '支',
      member: 'mom',
      room: 'master',
      furniture: 'nightstand',
      sublocation: '第二层',
      note: '白色，软头电子体温计'
    },
    {
      name: '医保卡',
      category: '证件',
      quantity: 1,
      unit: '张',
      member: 'mom',
      room: 'master',
      furniture: 'wardrobe',
      sublocation: '证件抽屉',
      note: '用一个蓝色卡套装着'
    },
    {
      name: '老人手机充电线',
      category: '电子',
      quantity: 1,
      unit: '根',
      member: 'grandma',
      room: 'second',
      furniture: 'study_desk',
      sublocation: '右侧抽屉',
      note: '给奶奶的老人机用的长线'
    },
    {
      name: '备用钥匙',
      category: '工具',
      quantity: 1,
      unit: '串',
      member: 'me',
      room: 'second',
      furniture: 'bookcase',
      sublocation: '第二层',
      note: '家门备用钥匙，贴了红色标签'
    },
    {
      name: '感冒药',
      category: '药品',
      quantity: 1,
      unit: '盒',
      member: 'mom',
      room: 'study',
      furniture: 'medicine_box',
      sublocation: '上层',
      note: '有效期到明年，感冒时使用'
    },
    {
      name: '工具箱',
      category: '工具',
      quantity: 1,
      unit: '个',
      member: 'me',
      room: 'study',
      furniture: 'storage',
      sublocation: '底层',
      note: '螺丝刀、卷尺、胶带都在里面'
    },
    {
      name: '备用灯泡',
      category: '家居',
      quantity: 2,
      unit: '个',
      member: 'me',
      room: 'study',
      furniture: 'storage',
      sublocation: '上层',
      note: '客厅吸顶灯用，暖光'
    },
    {
      name: '牛奶',
      category: '食品',
      quantity: 6,
      unit: '盒',
      member: 'mom',
      room: 'kitchen',
      furniture: 'fridge',
      sublocation: '冷藏层',
      note: '早餐喝，注意保质期'
    },
    {
      name: '咖啡豆',
      category: '食品',
      quantity: 1,
      unit: '袋',
      member: 'me',
      room: 'kitchen',
      furniture: 'kitchen_cabinet',
      sublocation: '上层柜',
      note: '中度烘焙，开封后要密封'
    }
  ]

  for (const item of itemSeeds) {
    insertRow('items', {
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      unit: item.unit,
      member_id: memberIds[item.member],
      room_id: roomIds[item.room],
      furniture_id: furnitureIds[item.furniture],
      sublocation: item.sublocation,
      note: item.note,
      photo: null,
      source: 'manual',
      created_at: now,
      updated_at: now
    })
  }

  const reminderSeeds = [
    {
      key: 'blood_pressure',
      title: '奶奶的降压药',
      type: '用药',
      member: 'grandma',
      remind_time: '08:00',
      start_date: todayText,
      repeat_rule: 'daily',
      weekdays: null,
      end_date: null,
      note: '早饭后服用 1 片（苯磺酸氨氯地平片）',
      enabled: 1
    },
    {
      key: 'cleaning',
      title: '本周大扫除',
      type: '事务',
      member: 'mom',
      remind_time: '09:30',
      start_date: todayText,
      repeat_rule: 'weekly',
      weekdays: [6],
      end_date: null,
      note: '客厅、厨房和卫生间',
      enabled: 1
    },
    {
      key: 'electricity',
      title: '交电费',
      type: '事务',
      member: 'me',
      remind_time: '10:00',
      start_date: todayText,
      repeat_rule: 'monthly',
      weekdays: null,
      end_date: null,
      note: '月底前确认账单并缴费',
      enabled: 1
    },
    {
      key: 'checkup',
      title: '奶奶复诊',
      type: '事务',
      member: 'grandma',
      remind_time: '09:00',
      start_date: today.add(3, 'day').format('YYYY-MM-DD'),
      repeat_rule: 'once',
      weekdays: null,
      end_date: null,
      note: '带上医保卡和既往检查单',
      enabled: 1
    }
  ]
  const reminderIds = {}
  for (const reminder of reminderSeeds) {
    const reminderData = {
      title: reminder.title,
      type_id: typeIds[reminder.type],
      member_id: memberIds[reminder.member],
      remind_time: reminder.remind_time,
      start_date: reminder.start_date,
      repeat_rule: reminder.repeat_rule,
      weekdays: reminder.weekdays ? JSON.stringify(reminder.weekdays) : null,
      end_date: reminder.end_date,
      note: reminder.note,
      enabled: reminder.enabled,
      next_run_at: null,
      created_at: now,
      updated_at: now
    }
    const id = insertRow('reminders', reminderData)
    reminderIds[reminder.key] = id
    const nextRun = computeNextRun(reminderData, new Date())
    updateRow('reminders', id, { next_run_at: nextRun })
  }

  const logSeeds = []
  const medicationLogs = [
    { daysAgo: 1, status: 'done' },
    { daysAgo: 2, status: 'missed' },
    { daysAgo: 3, status: 'done' }
  ]
  for (const log of medicationLogs) {
    const day = today.subtract(log.daysAgo, 'day').format('YYYY-MM-DD')
    logSeeds.push({
      reminder_id: reminderIds.blood_pressure,
      scheduled_for: `${day}T08:00:00`,
      status: log.status,
      completed_at: log.status === 'done'
        ? today.subtract(log.daysAgo, 'day').hour(8).minute(12).format('YYYY-MM-DDTHH:mm:ss')
        : null,
      note: log.status === 'done' ? '按时服用' : '当天忘记记录，补记为漏服',
      created_at: now
    })
  }
  const previousSaturday = today.subtract(1, 'week').day(6)
  logSeeds.push({
    reminder_id: reminderIds.cleaning,
    scheduled_for: previousSaturday.hour(9).minute(30).format('YYYY-MM-DDTHH:mm:ss'),
    status: 'done',
    completed_at: previousSaturday.hour(11).minute(5).format('YYYY-MM-DDTHH:mm:ss'),
    note: '做完了全部区域',
    created_at: now
  })
  for (const log of logSeeds) {
    insertRow('reminder_logs', log)
  }
}

function resetDatabaseTables() {
  db.exec('BEGIN')
  try {
    for (const table of [
      'reminder_logs',
      'reminders',
      'transactions',
      'items',
      'furniture',
      'rooms',
      'members',
      'categories',
      'reminder_types'
    ]) {
      db.exec(`DELETE FROM ${table}`)
    }
    try {
      db.exec('DELETE FROM sqlite_sequence')
    } catch {
      // sqlite_sequence only exists once an AUTOINCREMENT table has been used.
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function seedInitialDataIfNeeded() {
  const seeded = getSetting('seeded_once')
  if (seeded) return
  const count = get('SELECT COUNT(*) AS c FROM members').c
  if (!count) {
    resetDatabaseTables()
    seedAll()
  }
  setSetting('seeded_once', true)
}

function openDatabase(filePath) {
  databaseFilePath = filePath
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  db = new DatabaseSync(filePath)
  createSchema()
  ensureSettingsDefaults()
  migrateLegacyAiRelayUrl()
  seedInitialDataIfNeeded()
  return db
}

function closeDatabase() {
  if (db) {
    try {
      db.close()
    } catch {
      // ignore close errors
    }
  }
  db = null
}

function getBootstrap() {
  const members = toPlainList(all('SELECT * FROM members ORDER BY id ASC'))
  const categories = toPlainList(all('SELECT * FROM categories ORDER BY kind ASC, id ASC')).map((category) => ({
    ...category,
    builtin: !!category.builtin
  }))
  const transactions = toPlainList(
    all('SELECT * FROM transactions ORDER BY occurred_at DESC, id DESC')
  )
  const reminderTypes = toPlainList(all('SELECT * FROM reminder_types ORDER BY id ASC')).map((type) => ({
    ...type,
    builtin: !!type.builtin
  }))
  const reminders = toPlainList(
    all("SELECT * FROM reminders ORDER BY enabled DESC, COALESCE(next_run_at, '9999') ASC, id ASC")
  ).map((reminder) => ({
    ...reminder,
    enabled: !!reminder.enabled,
    weekdays: parseWeekdays(reminder.weekdays)
  }))
  const reminderLogs = toPlainList(
    all('SELECT * FROM reminder_logs ORDER BY scheduled_for DESC, id DESC LIMIT 300')
  )
  const rooms = toPlainList(all('SELECT * FROM rooms ORDER BY id ASC'))
  const furniture = toPlainList(all('SELECT * FROM furniture ORDER BY room_id ASC, id ASC'))
  const items = toPlainList(all('SELECT * FROM items ORDER BY id DESC'))
  return {
    members,
    categories,
    transactions,
    reminderTypes,
    reminders,
    reminderLogs,
    rooms,
    furniture,
    items,
    settings: getSettings(),
    grid: { cols: GRID_COLS, rows: GRID_ROWS, cellMeters: GRID_CELL_METERS }
  }
}

function requireFiniteNumber(value, label) {
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(`${label} 必须是数字`)
  return number
}

function requireText(value, label) {
  const text = String(value ?? '').trim()
  if (!text) throw new Error(`${label} 不能为空`)
  return text
}

function requireId(value, label) {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) throw new Error(`${label} 无效`)
  return id
}

function optionalId(value) {
  if (value === null || value === undefined || value === '') return null
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) throw new Error('关联记录无效')
  return id
}

function validateDate(value, label) {
  const text = requireText(value, label)
  if (!dayjs(text, 'YYYY-MM-DD', true).isValid()) throw new Error(`${label} 格式应为 YYYY-MM-DD`)
  return text
}

function saveMember(payload) {
  const name = requireText(payload.name, '成员姓名')
  const role = String(payload.role || '家庭成员').trim() || '家庭成员'
  const color = String(payload.color || '#2F6F5E')
  const now = nowIso()
  if (payload.id) {
    const id = requireId(payload.id, '成员')
    if (!get('SELECT id FROM members WHERE id = ?', [id])) throw new Error('成员不存在')
    updateRow('members', id, { name, role, color })
    return getBootstrap().members.find((member) => member.id === id)
  }
  const id = insertRow('members', { name, role, color, created_at: now })
  return getBootstrap().members.find((member) => member.id === id)
}

function deleteMember(id) {
  const memberId = requireId(id, '成员')
  const txCount = get('SELECT COUNT(*) AS c FROM transactions WHERE member_id = ?', [memberId]).c
  const reminderCount = get('SELECT COUNT(*) AS c FROM reminders WHERE member_id = ?', [memberId]).c
  const itemCount = get('SELECT COUNT(*) AS c FROM items WHERE member_id = ?', [memberId]).c
  if (txCount + reminderCount + itemCount > 0) {
    throw new Error('该成员仍有关联的账目、提醒或物品，请先转移或删除后再删除成员')
  }
  deleteRow('members', memberId)
}

function saveCategory(payload) {
  const name = requireText(payload.name, '分类名称')
  const kind = payload.kind === 'income' ? 'income' : 'expense'
  const icon = String(payload.icon || '📦')
  const color = String(payload.color || '#9CA8A2')
  if (payload.id) {
    const id = requireId(payload.id, '分类')
    const existing = get('SELECT * FROM categories WHERE id = ?', [id])
    if (!existing) throw new Error('分类不存在')
    const data = { name, kind, icon, color }
    if (!existing.builtin) data.builtin = existing.builtin
    updateRow('categories', id, data)
    return getBootstrap().categories.find((category) => category.id === id)
  }
  const id = insertRow('categories', {
    name,
    kind,
    icon,
    color,
    builtin: 0,
    created_at: nowIso()
  })
  return getBootstrap().categories.find((category) => category.id === id)
}

function deleteCategory(id) {
  const categoryId = requireId(id, '分类')
  const category = get('SELECT * FROM categories WHERE id = ?', [categoryId])
  if (!category) return
  if (category.builtin) throw new Error('内置分类不能删除，可以在新增时创建自己的分类')
  const count = get('SELECT COUNT(*) AS c FROM transactions WHERE category_id = ?', [categoryId]).c
  if (count > 0) throw new Error('该分类下仍有账目，请先修改或删除相关账目')
  deleteRow('categories', categoryId)
}

function saveReminderType(payload) {
  const name = requireText(payload.name, '提醒类型名称')
  const icon = String(payload.icon || '🔔')
  const color = String(payload.color || '#7CA6C9')
  if (payload.id) {
    const id = requireId(payload.id, '提醒类型')
    const existing = get('SELECT * FROM reminder_types WHERE id = ?', [id])
    if (!existing) throw new Error('提醒类型不存在')
    if (existing.builtin) throw new Error('内置提醒类型不能修改')
    updateRow('reminder_types', id, { name, icon, color })
    return getBootstrap().reminderTypes.find((type) => type.id === id)
  }
  const id = insertRow('reminder_types', {
    name,
    icon,
    color,
    builtin: 0,
    created_at: nowIso()
  })
  return getBootstrap().reminderTypes.find((type) => type.id === id)
}

function deleteReminderType(id) {
  const typeId = requireId(id, '提醒类型')
  const type = get('SELECT * FROM reminder_types WHERE id = ?', [typeId])
  if (!type) return
  if (type.builtin) throw new Error('内置提醒类型不能删除')
  const count = get('SELECT COUNT(*) AS c FROM reminders WHERE type_id = ?', [typeId]).c
  if (count > 0) throw new Error('该类型下仍有提醒，请先修改或删除相关提醒')
  deleteRow('reminder_types', typeId)
}

function saveTransaction(payload) {
  const type = payload.type === 'income' ? 'income' : 'expense'
  const amount = Math.round(requireFiniteNumber(payload.amount, '金额') * 100) / 100
  if (amount <= 0) throw new Error('金额必须大于 0')
  const categoryId = requireId(payload.category_id, '分类')
  const memberId = optionalId(payload.member_id)
  const occurredAt = validateDate(payload.occurred_at, '日期')
  const note = String(payload.note || '').trim()
  const category = get('SELECT * FROM categories WHERE id = ?', [categoryId])
  if (!category) throw new Error('分类不存在')
  if (category.kind !== type) throw new Error('分类类型与收支类型不一致')
  if (memberId) {
    const member = get('SELECT id FROM members WHERE id = ?', [memberId])
    if (!member) throw new Error('成员不存在')
  }
  const now = nowIso()
  if (payload.id) {
    const id = requireId(payload.id, '账目')
    const existing = get('SELECT id FROM transactions WHERE id = ?', [id])
    if (!existing) throw new Error('账目不存在')
    updateRow('transactions', id, {
      type,
      amount,
      category_id: categoryId,
      member_id: memberId,
      occurred_at: occurredAt,
      note,
      updated_at: now
    })
    return id
  }
  return insertRow('transactions', {
    type,
    amount,
    category_id: categoryId,
    member_id: memberId,
    occurred_at: occurredAt,
    note,
    source: payload.source || 'manual',
    created_at: now,
    updated_at: now
  })
}

function deleteTransaction(id) {
  deleteRow('transactions', requireId(id, '账目'))
}

function saveReminder(payload) {
  const title = requireText(payload.title, '提醒标题')
  const typeId = requireId(payload.type_id, '提醒类型')
  const memberId = optionalId(payload.member_id)
  const remindTime = requireText(payload.remind_time, '提醒时间')
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(remindTime)) throw new Error('提醒时间格式应为 HH:mm')
  const startDate = validateDate(payload.start_date, '开始日期')
  const repeatRule = ['once', 'daily', 'weekly', 'monthly'].includes(payload.repeat_rule)
    ? payload.repeat_rule
    : 'once'
  let weekdays = payload.weekdays
  if (typeof weekdays === 'string') weekdays = parseJson(weekdays, [])
  weekdays = Array.isArray(weekdays)
    ? [...new Set(weekdays.map((day) => Number(day)).filter((day) => day >= 0 && day <= 6))].sort()
    : []
  if (repeatRule === 'weekly' && !weekdays.length) throw new Error('每周提醒至少选择一天')
  const endDate = payload.end_date ? validateDate(payload.end_date, '结束日期') : null
  if (endDate && dayjs(endDate).isBefore(startDate, 'day')) throw new Error('结束日期不能早于开始日期')
  const enabled = payload.enabled !== undefined ? !!payload.enabled : true
  const note = String(payload.note || '').trim()
  if (!get('SELECT id FROM reminder_types WHERE id = ?', [typeId])) throw new Error('提醒类型不存在')
  if (memberId && !get('SELECT id FROM members WHERE id = ?', [memberId])) throw new Error('成员不存在')

  const data = {
    title,
    type_id: typeId,
    member_id: memberId,
    remind_time: remindTime,
    start_date: startDate,
    repeat_rule: repeatRule,
    weekdays: weekdays.length ? JSON.stringify(weekdays) : null,
    end_date: endDate,
    note,
    enabled: enabled ? 1 : 0
  }

  if (payload.id) {
    const id = requireId(payload.id, '提醒')
    const existing = get('SELECT * FROM reminders WHERE id = ?', [id])
    if (!existing) throw new Error('提醒不存在')
    const nextRun = computeNextRun({ ...data, weekdays }, new Date())
    if (enabled && !nextRun) throw new Error('这条提醒规则没有下一次触发时间，请检查日期或结束日期')
    updateRow('reminders', id, { ...data, next_run_at: nextRun, updated_at: nowIso() })
    return id
  }

  const nextRun = computeNextRun({ ...data, weekdays }, new Date())
  if (enabled && !nextRun) throw new Error('提醒时间已经过去或没有下一次触发时间，请调整日期')
  return insertRow('reminders', {
    ...data,
    next_run_at: nextRun,
    created_at: nowIso(),
    updated_at: nowIso()
  })
}

function deleteReminder(id) {
  deleteRow('reminders', requireId(id, '提醒'))
}

function markReminderLog(id, status) {
  const logId = requireId(id, '提醒记录')
  if (!['pending', 'done', 'missed'].includes(status)) throw new Error('提醒状态无效')
  const existing = get('SELECT * FROM reminder_logs WHERE id = ?', [logId])
  if (!existing) throw new Error('提醒记录不存在')
  updateRow('reminder_logs', logId, {
    status,
    completed_at: status === 'done' ? localDateTime(new Date()) : null
  })
}

function saveRoom(payload) {
  const name = requireText(payload.name, '房间名称')
  const x = requireFiniteNumber(payload.x, '房间横坐标')
  const y = requireFiniteNumber(payload.y, '房间纵坐标')
  const w = requireFiniteNumber(payload.w, '房间宽度')
  const h = requireFiniteNumber(payload.h, '房间高度')
  if (w < 2 || h < 2) throw new Error('房间最小尺寸为 1m × 1m')
  if (x < 0 || y < 0 || x + w > GRID_COLS || y + h > GRID_ROWS) {
    throw new Error('房间超出了户型可用范围')
  }
  const color = String(payload.color || '#F1DCC2')
  const id = payload.id ? requireId(payload.id, '房间') : null
  const others = all('SELECT * FROM rooms WHERE id != ?', [id || 0])
  for (const other of others) {
    const overlaps =
      x < other.x + other.w &&
      x + w > other.x &&
      y < other.y + other.h &&
      y + h > other.y
    if (overlaps) throw new Error(`房间“${name}”与“${other.name}”重叠`)
  }

  if (id) {
    if (!get('SELECT id FROM rooms WHERE id = ?', [id])) throw new Error('房间不存在')
    const furniture = all('SELECT * FROM furniture WHERE room_id = ?', [id])
    for (const piece of furniture) {
      if (piece.x + piece.w > w || piece.y + piece.h > h) {
        throw new Error(`房间缩小后放不下家具“${piece.name}”，请先调整家具位置`)
      }
    }
    updateRow('rooms', id, { name, x, y, w, h, color, updated_at: nowIso() })
    return id
  }
  return insertRow('rooms', {
    name,
    x,
    y,
    w,
    h,
    color,
    created_at: nowIso(),
    updated_at: nowIso()
  })
}

function deleteRoom(id) {
  const roomId = requireId(id, '房间')
  const furnitureCount = get('SELECT COUNT(*) AS c FROM furniture WHERE room_id = ?', [roomId]).c
  const itemCount = get('SELECT COUNT(*) AS c FROM items WHERE room_id = ?', [roomId]).c
  if (furnitureCount + itemCount > 0) {
    throw new Error('房间内仍有家具或物品，请先清空后再删除房间')
  }
  deleteRow('rooms', roomId)
}

function saveFurniture(payload) {
  const name = requireText(payload.name, '家具名称')
  const roomId = requireId(payload.room_id, '房间')
  const type = requireText(payload.type, '家具类型')
  const x = requireFiniteNumber(payload.x, '家具横坐标')
  const y = requireFiniteNumber(payload.y, '家具纵坐标')
  const w = requireFiniteNumber(payload.w, '家具宽度')
  const h = requireFiniteNumber(payload.h, '家具深度')
  if (w < 1 || h < 1) throw new Error('家具最小尺寸为 0.5m × 0.5m')
  const room = get('SELECT * FROM rooms WHERE id = ?', [roomId])
  if (!room) throw new Error('房间不存在')
  if (x < 0 || y < 0 || x + w > room.w || y + h > room.h) {
    throw new Error('家具必须完整放在所属房间内')
  }
  const color = String(payload.color || '#C7A883')
  const id = payload.id ? requireId(payload.id, '家具') : null
  const others = all('SELECT * FROM furniture WHERE room_id = ? AND id != ?', [roomId, id || 0])
  for (const other of others) {
    const overlaps =
      x < other.x + other.w &&
      x + w > other.x &&
      y < other.y + other.h &&
      y + h > other.y
    if (overlaps) throw new Error(`家具“${name}”与“${other.name}”重叠`)
  }
  if (id) {
    if (!get('SELECT id FROM furniture WHERE id = ?', [id])) throw new Error('家具不存在')
    updateRow('furniture', id, {
      room_id: roomId,
      name,
      type,
      x,
      y,
      w,
      h,
      color,
      updated_at: nowIso()
    })
    run('UPDATE items SET room_id = ? WHERE furniture_id = ?', [roomId, id])
    return id
  }
  return insertRow('furniture', {
    room_id: roomId,
    name,
    type,
    x,
    y,
    w,
    h,
    color,
    created_at: nowIso(),
    updated_at: nowIso()
  })
}

function deleteFurniture(id) {
  const furnitureId = requireId(id, '家具')
  const count = get('SELECT COUNT(*) AS c FROM items WHERE furniture_id = ?', [furnitureId]).c
  if (count > 0) throw new Error('这件家具上仍有物品，请先移动或删除相关物品')
  deleteRow('furniture', furnitureId)
}

function saveItem(payload) {
  const name = requireText(payload.name, '物品名称')
  const category = String(payload.category || '其他').trim() || '其他'
  const quantity = requireFiniteNumber(payload.quantity, '数量')
  if (quantity <= 0) throw new Error('数量必须大于 0')
  const unit = String(payload.unit || '件').trim() || '件'
  const memberId = optionalId(payload.member_id)
  const roomId = requireId(payload.room_id, '房间')
  const furnitureId = optionalId(payload.furniture_id)
  const sublocation = String(payload.sublocation || '').trim()
  const note = String(payload.note || '').trim()
  const room = get('SELECT * FROM rooms WHERE id = ?', [roomId])
  if (!room) throw new Error('房间不存在')
  if (memberId && !get('SELECT id FROM members WHERE id = ?', [memberId])) throw new Error('成员不存在')
  if (furnitureId) {
    const furniture = get('SELECT * FROM furniture WHERE id = ?', [furnitureId])
    if (!furniture) throw new Error('家具不存在')
    if (furniture.room_id !== roomId) throw new Error('家具不属于所选房间，请重新选择')
  }
  if (payload.photo && String(payload.photo).length > 4_500_000) {
    throw new Error('图片过大，请选择更小的图片')
  }

  const now = nowIso()
  const data = {
    name,
    category,
    quantity,
    unit,
    member_id: memberId,
    room_id: roomId,
    furniture_id: furnitureId,
    sublocation,
    note,
    updated_at: now
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'photo')) {
    data.photo = payload.photo || null
  }
  if (payload.id) {
    const id = requireId(payload.id, '物品')
    const existing = get('SELECT id FROM items WHERE id = ?', [id])
    if (!existing) throw new Error('物品不存在')
    updateRow('items', id, data)
    return id
  }
  return insertRow('items', {
    ...data,
    source: payload.source || 'manual',
    created_at: now
  })
}

function deleteItem(id) {
  deleteRow('items', requireId(id, '物品'))
}

function updateSettings(payload) {
  if (!payload || typeof payload !== 'object') return getSettings()
  for (const [key, value] of Object.entries(payload)) {
    if (!EDITABLE_SETTING_KEYS.has(key)) continue
    if (['onboarding_done', 'close_to_tray', 'auto_launch'].includes(key)) {
      setSetting(key, !!value)
    } else if (key === 'ai_relay_url') {
      const relayValue = String(value ?? '').trim()
      setSetting(key, normalizeRelayUrl(relayValue) === normalizeRelayUrl(config.aiRelayUrl) ? '' : relayValue)
    } else if (['family_name', 'ai_model'].includes(key)) {
      setSetting(key, String(value ?? '').trim())
    }
  }
  return getSettings()
}

function resetSampleData() {
  resetDatabaseTables()
  setSetting('seeded_once', true)
  setSetting('onboarding_done', false)
  seedAll()
  return getBootstrap()
}

function clearUserData() {
  db.exec('BEGIN')
  try {
    for (const table of ['reminder_logs', 'reminders', 'transactions', 'items', 'furniture', 'rooms']) {
      db.exec(`DELETE FROM ${table}`)
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  return getBootstrap()
}

function listActiveReminders() {
  return toPlainList(
    all('SELECT * FROM reminders WHERE enabled = 1 AND next_run_at IS NOT NULL ORDER BY next_run_at ASC')
  ).map((reminder) => ({ ...reminder, weekdays: parseWeekdays(reminder.weekdays) }))
}

function createReminderLogIfAbsent(reminderId, scheduledFor, status) {
  const existing = get(
    'SELECT id FROM reminder_logs WHERE reminder_id = ? AND scheduled_for = ?',
    [reminderId, scheduledFor]
  )
  if (existing) return null
  return insertRow('reminder_logs', {
    reminder_id: reminderId,
    scheduled_for: scheduledFor,
    status: status || 'pending',
    completed_at: null,
    note: null,
    created_at: nowIso()
  })
}

function updateReminderAfterFire(id, nextRunAt, enabled) {
  updateRow('reminders', id, {
    next_run_at: nextRunAt,
    enabled: enabled ? 1 : 0,
    updated_at: nowIso()
  })
}

function checkpointDatabase() {
  if (!db) return
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  } catch {
    // ignore checkpoint failures
  }
}

function validateBackupFile(filePath) {
  let testDb
  try {
    testDb = new DatabaseSync(filePath)
    const tables = testDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name)
    const required = ['members', 'categories', 'transactions', 'reminders', 'items', 'rooms', 'furniture']
    if (!required.every((name) => tables.includes(name))) {
      throw new Error('不是有效的家忆数据备份文件')
    }
    const integrity = testDb.prepare('PRAGMA quick_check').get()
    if (!integrity || integrity.quick_check !== 'ok') {
      throw new Error('备份文件已损坏，无法恢复')
    }
  } catch (error) {
    if (error && error.message && error.message.includes('不是有效')) throw error
    if (error && error.message && error.message.includes('损坏')) throw error
    throw new Error('无法读取该备份文件，请选择家忆导出的 .db 备份')
  } finally {
    if (testDb) {
      try {
        testDb.close()
      } catch {
        // ignore
      }
    }
  }
}

module.exports = {
  GRID_COLS,
  GRID_ROWS,
  GRID_CELL_METERS,
  openDatabase,
  closeDatabase,
  getBootstrap,
  getSettings,
  getSetting,
  setSetting,
  updateSettings,
  saveMember,
  deleteMember,
  saveCategory,
  deleteCategory,
  saveReminderType,
  deleteReminderType,
  saveTransaction,
  deleteTransaction,
  saveReminder,
  deleteReminder,
  markReminderLog,
  saveRoom,
  deleteRoom,
  saveFurniture,
  deleteFurniture,
  saveItem,
  deleteItem,
  resetSampleData,
  clearUserData,
  computeNextRun,
  listActiveReminders,
  createReminderLogIfAbsent,
  updateReminderAfterFire,
  checkpointDatabase,
  validateBackupFile,
  getDatabasePath: () => databaseFilePath
}

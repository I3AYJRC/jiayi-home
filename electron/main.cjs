'use strict'

const fs = require('node:fs')
const path = require('node:path')

const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  dialog,
  Notification,
  nativeImage,
  shell,
  session
} = require('electron')
const dayjs = require('dayjs')
const db = require('./db.cjs')
const ai = require('./ai.cjs')
const config = require('./config.cjs')

app.setName(config.productName)
app.setAppUserModelId(config.appId)

const isDev = !!process.env.VITE_DEV_SERVER_URL
const startHidden = process.argv.includes('--hidden')
const RESOURCES_DIR = path.join(__dirname, 'assets')

let mainWindow = null
let tray = null
let quitting = false
let schedulerTimer = null
let schedulerRunning = false
let trayHintShown = false

function assetPath(filename) {
  return path.join(RESOURCES_DIR, filename)
}

function getAppIcon() {
  const icon = nativeImage.createFromPath(assetPath('icon.png'))
  return icon.isEmpty() ? undefined : icon
}

function logError(context, error) {
  const message = error && error.stack ? error.stack : String(error)
  console.error(`[${context}] ${message}`)
  if (!app.isReady()) return
  try {
    const logDir = path.join(app.getPath('userData'), 'logs')
    fs.mkdirSync(logDir, { recursive: true })
    fs.appendFileSync(
      path.join(logDir, 'jiayi.log'),
      `[${new Date().toISOString()}] [${context}] ${message}\n`,
      'utf8'
    )
  } catch {
    // Logging must never break the app.
  }
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.webContents.send(channel, payload)
    } catch (error) {
      logError('sendToRenderer', error)
    }
  }
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow()
  }
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 720,
    center: true,
    backgroundColor: '#f7f3ea',
    title: '家忆',
    show: false,
    icon: getAppIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  mainWindow.once('ready-to-show', () => {
    if (!startHidden) mainWindow.show()
  })

  mainWindow.on('close', (event) => {
    if (quitting) return
    if (db.getSetting('close_to_tray')) {
      event.preventDefault()
      mainWindow.hide()
      if (!trayHintShown) {
        trayHintShown = true
        if (Notification.isSupported()) {
          new Notification({
            title: '家忆仍在后台运行',
            body: '提醒会继续工作。点击托盘图标可重新打开，右键托盘图标可以退出。',
            icon: getAppIcon()
          }).show()
        }
      }
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    logError('did-fail-load', `${errorCode} ${errorDescription}`)
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logError('render-process-gone', JSON.stringify(details))
  })

  mainWindow.webContents.on('console-message', (event) => {
    if (event.level === 'error' || event.level === 'warning' || Number(event.level) >= 2) {
      console.error(`[renderer] ${event.message}`)
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url)
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') shell.openExternal(url)
    } catch {
      // Ignore malformed URLs.
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isDev && url.startsWith(process.env.VITE_DEV_SERVER_URL)) return
    if (url.startsWith('file:')) return
    event.preventDefault()
    try {
      const parsed = new URL(url)
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') shell.openExternal(url)
    } catch {
      // Ignore malformed URLs.
    }
  })

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/renderer/index.html'))
  }
}

function createTray() {
  if (tray) return
  const trayIcon = nativeImage.createFromPath(assetPath('tray.png'))
  if (trayIcon.isEmpty()) {
    logError('tray', '托盘图标缺失，跳过创建托盘')
    return
  }
  tray = new Tray(trayIcon)
  tray.setToolTip('家忆 · 家庭记忆管家')
  const menu = Menu.buildFromTemplate([
    {
      label: '打开家忆',
      click: () => showMainWindow()
    },
    {
      label: '查看提醒',
      click: () => {
        showMainWindow()
        sendToRenderer('open-reminders')
      }
    },
    { type: 'separator' },
    {
      label: '退出家忆',
      click: () => {
        quitting = true
        app.quit()
      }
    }
  ])
  tray.setContextMenu(menu)
  tray.on('click', () => showMainWindow())
  tray.on('double-click', () => showMainWindow())
}

function showReminderNotification(reminder, logId) {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title: `家忆 · ${reminder.title}`,
      body: reminder.note || '到时间了，记得完成并打卡。',
      icon: getAppIcon()
    })
    notification.on('click', () => {
      showMainWindow()
      sendToRenderer('open-reminder', {
        reminderId: reminder.id,
        logId
      })
    })
    notification.show()
  }
  sendToRenderer('reminder-due', {
    reminder,
    logId
  })
}

function processDueReminders() {
  const now = new Date()
  const active = db.listActiveReminders()
  let changed = false
  for (const reminder of active) {
    if (!reminder.next_run_at) continue
    const due = new Date(reminder.next_run_at)
    if (Number.isNaN(due.getTime()) || due > now) continue
    const lateMinutes = (now.getTime() - due.getTime()) / 60000
    const status = lateMinutes > 60 ? 'missed' : 'pending'
    const logId = db.createReminderLogIfAbsent(reminder.id, reminder.next_run_at, status)
    const nextRun = db.computeNextRun(reminder, now)
    db.updateReminderAfterFire(reminder.id, nextRun, !!nextRun)
    changed = true
    if (logId && status === 'pending') {
      showReminderNotification(reminder, logId)
    }
  }
  if (changed) {
    sendToRenderer('data-changed', { source: 'scheduler' })
  }
}

function startReminderScheduler() {
  const tick = () => {
    if (schedulerRunning) return
    schedulerRunning = true
    try {
      processDueReminders()
    } catch (error) {
      logError('scheduler', error)
    } finally {
      schedulerRunning = false
    }
  }
  tick()
  schedulerTimer = setInterval(tick, 10000)
}

function applyAutoLaunch(enabled) {
  if (!app.isPackaged || process.platform !== 'win32') return
  try {
    app.setLoginItemSettings({
      openAtLogin: !!enabled,
      path: app.getPath('exe'),
      args: ['--hidden']
    })
  } catch (error) {
    logError('autoLaunch', error)
  }
}

function normalizeVersion(version) {
  return String(version || '').replace(/^v/i, '').trim()
}

function compareVersions(a, b) {
  const left = normalizeVersion(a).split('-')[0].split('.').map((part) => Number(part) || 0)
  const right = normalizeVersion(b).split('-')[0].split('.').map((part) => Number(part) || 0)
  const length = Math.max(left.length, right.length, 3)
  for (let index = 0; index < length; index += 1) {
    const l = left[index] || 0
    const r = right[index] || 0
    if (l > r) return 1
    if (l < r) return -1
  }
  return 0
}

async function checkForUpdate() {
  const currentVersion = app.getVersion()
  if (!config.githubOwner || !config.githubRepo) {
    return {
      ok: true,
      configured: false,
      currentVersion,
      message: '尚未绑定 GitHub 仓库'
    }
  }
  try {
    const response = await fetch(
      `https://api.github.com/repos/${config.githubOwner}/${config.githubRepo}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'jiayi-home'
        },
        signal: AbortSignal.timeout(15000)
      }
    )
    if (response.status === 404) {
      return {
        ok: true,
        configured: true,
        noRelease: true,
        currentVersion,
        message: '暂时还没有正式发布版本'
      }
    }
    if (!response.ok) throw new Error(`GitHub 返回 ${response.status}`)
    const release = await response.json()
    const latestVersion = normalizeVersion(release.tag_name)
    return {
      ok: true,
      configured: true,
      currentVersion,
      latestVersion,
      latestName: release.name,
      notes: release.body,
      releaseUrl: release.html_url,
      publishedAt: release.published_at,
      hasUpdate: compareVersions(latestVersion, currentVersion) > 0
    }
  } catch (error) {
    logError('checkUpdate', error)
    return {
      ok: false,
      configured: true,
      currentVersion,
      message: '暂时无法检查更新，请检查网络后重试'
    }
  }
}

function timestampForFile() {
  return dayjs().format('YYYYMMDD-HHmm')
}

async function backupData() {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: '备份家忆数据',
    defaultPath: path.join(app.getPath('documents'), `家忆数据备份-${timestampForFile()}.db`),
    filters: [{ name: '家忆数据备份', extensions: ['db'] }],
    properties: ['showOverwriteConfirmation']
  })
  if (canceled || !filePath) return { canceled: true }
  try {
    db.checkpointDatabase()
    fs.copyFileSync(db.getDatabasePath(), filePath)
    return { canceled: false, filePath }
  } catch (error) {
    logError('backup', error)
    throw new Error('备份失败，请检查保存位置后重试')
  }
}

async function restoreData() {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: '选择家忆数据备份',
    properties: ['openFile'],
    filters: [{ name: '家忆数据备份', extensions: ['db'] }]
  })
  if (canceled || !filePaths || !filePaths[0]) return { canceled: true }
  const sourcePath = filePaths[0]
  db.validateBackupFile(sourcePath)
  const confirmation = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    title: '恢复数据',
    message: '恢复后，当前数据会被备份内容覆盖，应用会自动重启。',
    detail: '恢复前，当前数据会另存一份到应用数据目录，作为安全备份。',
    buttons: ['取消', '恢复并重启'],
    defaultId: 0,
    cancelId: 0,
    noLink: true
  })
  if (confirmation.response !== 1) return { canceled: true }

  const dbPath = db.getDatabasePath()
  try {
    db.checkpointDatabase()
    fs.copyFileSync(dbPath, path.join(app.getPath('userData'), 'backup-before-restore.db'))
    db.closeDatabase()
    for (const suffix of ['-wal', '-shm']) {
      const sidecar = `${dbPath}${suffix}`
      if (fs.existsSync(sidecar)) fs.rmSync(sidecar)
    }
    fs.copyFileSync(sourcePath, dbPath)
  } catch (error) {
    logError('restore', error)
    try {
      db.openDatabase(dbPath)
    } catch (reopenError) {
      logError('restore-reopen', reopenError)
    }
    throw new Error('恢复数据失败，原数据已保留')
  }

  setTimeout(() => {
    quitting = true
    app.relaunch()
    app.exit(0)
  }, 700)
  return { restarting: true }
}

function registerIpcHandlers() {
  const handlers = {
    'data.bootstrap': () => db.getBootstrap(),
    'data.resetSample': () => db.resetSampleData(),
    'data.clear': () => db.clearUserData(),
    'members.save': (payload) => db.saveMember(payload),
    'members.delete': (payload) => db.deleteMember(payload.id),
    'categories.save': (payload) => db.saveCategory(payload),
    'categories.delete': (payload) => db.deleteCategory(payload.id),
    'reminderTypes.save': (payload) => db.saveReminderType(payload),
    'reminderTypes.delete': (payload) => db.deleteReminderType(payload.id),
    'transactions.save': (payload) => db.saveTransaction(payload),
    'transactions.delete': (payload) => db.deleteTransaction(payload.id),
    'reminders.save': (payload) => db.saveReminder(payload),
    'reminders.delete': (payload) => db.deleteReminder(payload.id),
    'reminderLogs.mark': (payload) => {
      db.markReminderLog(payload.id, payload.status)
      return true
    },
    'rooms.save': (payload) => db.saveRoom(payload),
    'rooms.delete': (payload) => db.deleteRoom(payload.id),
    'furniture.save': (payload) => db.saveFurniture(payload),
    'furniture.delete': (payload) => db.deleteFurniture(payload.id),
    'items.save': (payload) => db.saveItem(payload),
    'items.delete': (payload) => db.deleteItem(payload.id),
    'settings.update': (payload) => {
      const previousAutoLaunch = !!db.getSetting('auto_launch')
      const settings = db.updateSettings(payload)
      if (payload && Object.prototype.hasOwnProperty.call(payload, 'auto_launch')) {
        const nextAutoLaunch = !!db.getSetting('auto_launch')
        if (nextAutoLaunch !== previousAutoLaunch) applyAutoLaunch(nextAutoLaunch)
      }
      return settings
    },
    'app.info': () => ({
      name: app.getName(),
      version: app.getVersion(),
      isPackaged: app.isPackaged,
      platform: process.platform,
      repository:
        config.githubOwner && config.githubRepo
          ? `https://github.com/${config.githubOwner}/${config.githubRepo}`
          : '',
      repositoryConfigured: !!(config.githubOwner && config.githubRepo),
      ai: ai.getStatus()
    }),
    'app.checkUpdate': checkForUpdate,
    'app.openExternal': (payload) => {
      const url = String(payload && payload.url ? payload.url : '')
      const parsed = new URL(url)
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('只能打开网页链接')
      }
      shell.openExternal(url)
      return true
    },
    'app.backup': backupData,
    'app.restore': restoreData,
    'app.testNotification': () => {
      if (Notification.isSupported()) {
        new Notification({
          title: '家忆 · 测试通知',
          body: '系统通知已经可以正常工作。',
          icon: getAppIcon()
        }).show()
      }
      return true
    },
    'ai.getStatus': () => ai.getStatus(),
    'ai.setApiKey': (payload) => ai.setApiKey(payload && payload.key),
    'ai.clearApiKey': () => ai.clearApiKey(),
    'ai.chat': (payload) => ai.chat(payload)
  }

  ipcMain.handle('api', async (_event, method, payload) => {
    try {
      const handler = handlers[method]
      if (!handler) throw new Error('未知操作')
      const data = await handler(payload)
      return { ok: true, data }
    } catch (error) {
      logError(`api:${method}`, error)
      let message = error && error.message ? error.message : '操作失败，请稍后重试'
      if (message.includes('UNIQUE constraint failed')) message = '已存在相同的数据，请检查后重试'
      if (message.includes('FOREIGN KEY constraint failed')) message = '该数据仍被其他内容引用，无法操作'
      if (message.includes('SQLITE_')) message = '数据保存失败，请稍后重试'
      return { ok: false, error: message }
    }
  })
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
} else {
app.on('second-instance', () => {
  showMainWindow()
})

app.whenReady().then(() => {
  try {
      const dbPath = path.join(app.getPath('userData'), 'jiayi.db')
      db.openDatabase(dbPath)
      Menu.setApplicationMenu(null)
      session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
        const allowed = ['media', 'notifications', 'fullscreen', 'clipboard-sanitized-write']
        callback(allowed.includes(permission))
      })
      registerIpcHandlers()
      createWindow()
      createTray()
      startReminderScheduler()
      if (db.getSetting('auto_launch') && app.isPackaged) {
        // Keep the login item aligned with the setting after an app update.
        applyAutoLaunch(true)
      }
    } catch (error) {
      logError('startup', error)
      dialog.showErrorBox('家忆启动失败', '应用初始化时遇到问题，请重启应用后重试。')
      app.quit()
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
    else showMainWindow()
  })

  app.on('before-quit', () => {
    quitting = true
    if (schedulerTimer) clearInterval(schedulerTimer)
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}

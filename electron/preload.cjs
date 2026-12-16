'use strict'

const { contextBridge, ipcRenderer } = require('electron')

const ALLOWED_EVENTS = new Set([
  'data-changed',
  'reminder-due',
  'open-reminder',
  'open-reminders'
])

let subscriptionId = 0
const subscriptions = new Map()

contextBridge.exposeInMainWorld('jiayi', {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome
  },
  invoke: (method, payload) => ipcRenderer.invoke('api', method, payload),
  subscribe: (channel, callback) => {
    if (!ALLOWED_EVENTS.has(channel)) throw new Error('不支持的事件')
    if (typeof callback !== 'function') throw new Error('事件回调无效')
    subscriptionId += 1
    const id = subscriptionId
    const listener = (_event, data) => {
      try {
        callback(data)
      } catch (error) {
        console.error('event handler error', error)
      }
    }
    subscriptions.set(id, { channel, listener })
    ipcRenderer.on(channel, listener)
    return id
  },
  unsubscribe: (id) => {
    const item = subscriptions.get(id)
    if (!item) return
    ipcRenderer.removeListener(item.channel, item.listener)
    subscriptions.delete(id)
  }
})

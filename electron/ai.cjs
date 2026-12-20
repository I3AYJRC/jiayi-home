'use strict'

const { safeStorage } = require('electron')
const db = require('./db.cjs')
const config = require('./config.cjs')

const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/chat/completions'
const API_KEY_SETTING = 'ai_api_key_enc'

function resolveModel() {
  const configured = String(db.getSetting('ai_model') || '').trim()
  const fromEnv = String(process.env.JIAYI_AI_MODEL || '').trim()
  return configured || fromEnv || config.aiModel || 'deepseek-flash'
}

function resolveRelayUrl() {
  const configured = String(db.getSetting('ai_relay_url') || '').trim()
  const fromEnv = String(process.env.JIAYI_AI_RELAY_URL || '').trim()
  return configured || fromEnv || String(config.aiRelayUrl || '').trim()
}

function encryptedKeyExists() {
  return !!db.getSetting(API_KEY_SETTING)
}

function getDirectKey() {
  const envKey = String(process.env.DEEPSEEK_API_KEY || '').trim()
  if (envKey) return envKey
  const encrypted = db.getSetting(API_KEY_SETTING)
  if (!encrypted) return ''
  if (!safeStorage.isEncryptionAvailable()) return ''
  try {
    return safeStorage.decryptString(Buffer.from(String(encrypted), 'base64'))
  } catch {
    return ''
  }
}

function getStatus() {
  const relayUrl = resolveRelayUrl()
  return {
    relayConfigured: !!relayUrl,
    relayUrl,
    model: resolveModel(),
    hasDirectKey: !!getDirectKey(),
    encryptionAvailable: safeStorage.isEncryptionAvailable()
  }
}

function saveApiKey(rawKey) {
  const key = String(rawKey || '').trim()
  if (!key) {
    db.setSetting(API_KEY_SETTING, '')
    return getStatus()
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('当前系统不支持安全存储，无法保存备用 Key')
  }
  if (key.length < 12) throw new Error('Key 长度不正确，请检查后重试')
  const encrypted = safeStorage.encryptString(key).toString('base64')
  db.setSetting(API_KEY_SETTING, encrypted)
  return getStatus()
}

function clearApiKey() {
  db.setSetting(API_KEY_SETTING, '')
  return getStatus()
}

function friendlyMessageForStatus(status) {
  if (status === 401) return 'AI 服务鉴权失败，请检查 API Key 是否正确'
  if (status === 402) return 'AI 服务额度不足，请检查账号余额'
  if (status === 403) return 'AI 服务拒绝了本次请求，请稍后再试'
  if (status === 404) return 'AI 服务地址不可用，请检查中转服务配置'
  if (status === 429) return 'AI 服务繁忙，请稍后重试'
  if (status >= 500) return 'AI 服务暂时不可用，请稍后重试'
  return `AI 服务返回了错误（${status}），请稍后重试`
}

async function postJson(url, headers, body, timeoutMs) {
  const maxAttempts = 3
  const retryDelaysMs = [500, 1200]
  let response
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt - 1] || 1200))
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Jiayi-Client': 'jiayi-home/1.0',
          ...headers
        },
        body: JSON.stringify(body),
        signal: controller.signal
      })
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new Error('AI 响应超时，请检查网络后重试')
      }
      if (attempt === maxAttempts - 1) {
        throw new Error('无法连接 AI 服务，请检查网络后重试')
      }
      continue
    } finally {
      clearTimeout(timer)
    }
    break
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    if (!response.ok) throw new Error(friendlyMessageForStatus(response.status))
    throw new Error('AI 服务返回了无法解析的内容，请稍后重试')
  }

  if (!response.ok) {
    const detail = data && data.error && data.error.message
    const statusMessage = friendlyMessageForStatus(response.status)
    throw new Error(detail && response.status === 400 ? `请求格式需要调整：${detail}` : statusMessage)
  }
  return data
}

function extractContent(data) {
  const choice = data && data.choices && data.choices[0]
  const message = choice && choice.message
  const content = message && message.content
  if (!content || !String(content).trim()) {
    throw new Error('AI 没有返回有效内容，请重试')
  }
  return String(content).trim()
}

function buildRequest(payload) {
  if (!payload || !Array.isArray(payload.messages) || !payload.messages.length) {
    throw new Error('AI 请求内容为空')
  }
  const messages = payload.messages.slice(-12).map((message) => {
    if (!message || !['system', 'user', 'assistant'].includes(message.role)) {
      throw new Error('AI 消息格式无效')
    }
    if (Array.isArray(message.content)) {
      return {
        role: message.role,
        content: message.content.map((part) => {
          if (part.type === 'text') return { type: 'text', text: String(part.text || '') }
          if (part.type === 'image_url' && part.image_url && part.image_url.url) {
            return {
              type: 'image_url',
              image_url: { url: String(part.image_url.url) }
            }
          }
          throw new Error('AI 消息中包含不支持的内容')
        })
      }
    }
    return { role: message.role, content: String(message.content || '') }
  })

  const body = {
    model: resolveModel(),
    messages,
    thinking: { type: 'disabled' },
    max_tokens: Math.min(Math.max(Number(payload.max_tokens) || 1200, 128), 4096),
    temperature: Math.min(Math.max(Number(payload.temperature ?? 0.2), 0), 1)
  }
  if (payload.response_format === 'json' || payload.responseFormat === 'json') {
    body.response_format = { type: 'json_object' }
  }
  return body
}

async function requestDirect(body) {
  const key = getDirectKey()
  if (!key) throw new Error('尚未配置 AI 服务')
  const data = await postJson(
    process.env.JIAYI_DEEPSEEK_ENDPOINT || DEEPSEEK_ENDPOINT,
    { Authorization: `Bearer ${key}` },
    body,
    60000
  )
  return extractContent(data)
}

async function requestRelay(body) {
  const relayUrl = resolveRelayUrl()
  if (!relayUrl) throw new Error('尚未配置 AI 中转服务')
  if (!/^https?:\/\//i.test(relayUrl)) throw new Error('AI 中转服务地址格式不正确')
  const data = await postJson(relayUrl, {}, body, 60000)
  return extractContent(data)
}

async function chat(payload) {
  const body = buildRequest(payload)
  const relayUrl = resolveRelayUrl()
  let relayError = null
  if (relayUrl) {
    try {
      const content = await requestRelay(body)
      return { content, provider: 'relay' }
    } catch (error) {
      relayError = error
    }
  }

  const key = getDirectKey()
  if (key) {
    try {
      const content = await requestDirect(body)
      return {
        content,
        provider: 'direct',
        fallbackFromRelay: !!relayUrl,
        warning: relayError ? '中转服务不可用，已使用本机备用 Key 完成请求' : null
      }
    } catch (error) {
      if (relayError) throw new Error(error.message || relayError.message)
      throw error
    }
  }

  if (relayError) throw relayError
  throw new Error('尚未配置 AI 服务，请在管理页填写中转服务地址或备用 Key')
}

module.exports = {
  chat,
  getStatus,
  setApiKey: saveApiKey,
  clearApiKey,
  resolveRelayUrl,
  resolveModel,
  DEEPSEEK_ENDPOINT
}

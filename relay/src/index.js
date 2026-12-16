const UPSTREAM = 'https://api.deepseek.com/chat/completions'
const CLIENT_HEADER = 'X-Jiayi-Client'
const CLIENT_VALUE = 'jiayi-home/1.0'
const MAX_BODY_BYTES = 8 * 1024 * 1024

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...extraHeaders
    }
  })
}

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-jiayi-client',
    'access-control-allow-methods': 'POST, OPTIONS'
  }
}

function errorResponse(message, status = 400) {
  return jsonResponse({ error: { message } }, status, corsHeaders())
}

async function checkRateLimit(env, request) {
  const kv = env.AI_KV
  if (!kv) return { allowed: true }
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
  const now = new Date()
  const dayKey = `global:${now.toISOString().slice(0, 10)}`
  const minuteKey = `ip:${ip}:${Math.floor(now.getTime() / 60000)}`
  const dailyLimit = Number(env.GLOBAL_DAILY_LIMIT || 300)
  const ipMinuteLimit = Number(env.IP_MINUTE_LIMIT || 20)

  try {
    const [dailyCountRaw, ipCountRaw] = await Promise.all([kv.get(dayKey), kv.get(minuteKey)])
    const dailyCount = Number(dailyCountRaw || 0)
    const ipCount = Number(ipCountRaw || 0)
    if (dailyCount >= dailyLimit) return { allowed: false, reason: '今日 AI 使用额度已用完，请明天再试' }
    if (ipCount >= ipMinuteLimit) return { allowed: false, reason: '请求太频繁，请稍后再试' }
    await Promise.all([
      kv.put(dayKey, String(dailyCount + 1), { expirationTtl: 90000 }),
      kv.put(minuteKey, String(ipCount + 1), { expirationTtl: 180 })
    ])
    return { allowed: true }
  } catch {
    // A broken optional rate limiter must not take the AI service down.
    return { allowed: true }
  }
}

function sanitizeMessages(messages) {
  if (!Array.isArray(messages)) return null
  return messages.slice(-20).map((message) => {
    if (!message || !['system', 'user', 'assistant'].includes(message.role)) return null
    if (Array.isArray(message.content)) {
      const content = []
      for (const part of message.content) {
        if (!part) continue
        if (part.type === 'text') {
          content.push({ type: 'text', text: String(part.text || '') })
        } else if (part.type === 'image_url' && part.image_url && part.image_url.url) {
          content.push({
            type: 'image_url',
            image_url: { url: String(part.image_url.url) }
          })
        }
      }
      return { role: message.role, content }
    }
    return { role: message.role, content: String(message.content || '') }
  }).filter(Boolean)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() })
    }

    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse({ ok: true, service: 'jiayi-ai-relay', time: new Date().toISOString() })
    }

    if (url.pathname !== '/v1/chat') {
      return errorResponse('Not found', 404)
    }

    if (request.method !== 'POST') {
      return errorResponse('Method not allowed', 405)
    }

    if (request.headers.get(CLIENT_HEADER) !== CLIENT_VALUE) {
      return errorResponse('Forbidden', 403)
    }

    if (!env.DEEPSEEK_API_KEY) {
      return errorResponse('服务端还没有配置 DeepSeek API Key', 500)
    }

    const length = Number(request.headers.get('content-length') || 0)
    if (length > MAX_BODY_BYTES) {
      return errorResponse('请求内容过大', 413)
    }

    let body
    try {
      body = await request.json()
    } catch {
      return errorResponse('请求内容不是有效的 JSON', 400)
    }

    const messages = sanitizeMessages(body && body.messages)
    if (!messages || !messages.length) {
      return errorResponse('缺少对话内容', 400)
    }

    const rate = await checkRateLimit(env, request)
    if (!rate.allowed) {
      return errorResponse(rate.reason, 429, corsHeaders())
    }

    const payload = {
      model: 'deepseek-flash',
      messages,
      thinking: { type: 'disabled' },
      max_tokens: Math.min(Math.max(Number(body.max_tokens) || 1200, 32), 4096),
      temperature: Math.min(Math.max(Number(body.temperature ?? 0.2), 0), 1)
    }
    if (body.response_format && body.response_format.type === 'json_object') {
      payload.response_format = { type: 'json_object' }
    }

    try {
      const response = await fetch(UPSTREAM, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })
      const text = await response.text()
      return new Response(text, {
        status: response.status,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          ...corsHeaders()
        }
      })
    } catch {
      return errorResponse('无法连接 DeepSeek 服务，请稍后再试', 502)
    }
  }
}

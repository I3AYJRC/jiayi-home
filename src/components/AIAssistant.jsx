import { useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import {
  Camera,
  ImagePlus,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  Sparkles,
  X
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Button, IconButton, Modal, Tag } from './ui'
import { buildAssistantSystemPrompt } from '../lib/aiPrompt'
import {
  normalizeItemAction,
  normalizeReminderAction,
  normalizeTransactionAction,
  parseAssistantResponse,
  resolveFindAction
} from '../lib/aiActions'
import {
  captureVideoFrame,
  compressImageFile,
  formatMoney,
  formatSignedMoney,
  repeatShortLabel
} from '../lib/utils'
import { itemCategoryIcon, itemCategoryColor } from '../lib/house'
import { cn } from '../lib/utils'

const SUGGESTIONS = [
  '奶奶的降压药放哪了？',
  '记一笔：今天的午饭 28 元',
  '提醒我每天早上 8 点吃维生素'
]

const INITIAL_GREETING =
  '你好，我是小忆。你可以问我东西在哪、让我记一笔、添加提醒，或者拍张照片让我识别。家里的数据保存在这台电脑上，涉及保存时我会先让你确认。'

function CameraCaptureModal({ open, onClose, onCapture }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    setReady(false)
    setError('')

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('当前环境不支持摄像头')
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setReady(true)
      } catch {
        if (!cancelled) {
          setError('无法打开摄像头，请检查权限，或者改用“选择图片”。')
        }
      }
    }
    start()

    return () => {
      cancelled = true
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }
  }, [open])

  const capture = () => {
    if (!videoRef.current || !ready) return
    const image = captureVideoFrame(videoRef.current)
    onCapture(image)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="拍一张照片"
      subtitle="可以拍账单、药盒，或者想登记进家里的物品。"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>取消</Button>
          <Button icon={Camera} onClick={capture} disabled={!ready}>拍下这张</Button>
        </>
      }
    >
      <div className="camera-preview">
        <video ref={videoRef} autoPlay playsInline muted />
        {!ready && !error ? (
          <div className="camera-message">
            <Loader2 size={22} className="spin" />
            <span>正在打开摄像头…</span>
          </div>
        ) : null}
        {error ? (
          <div className="camera-message">
            <Camera size={24} />
            <span>{error}</span>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

export default function AIAssistant() {
  const {
    data,
    assistantOpen,
    assistantSeed,
    closeAssistant,
    openAssistant,
    run,
    focusItem,
    requestPrefill,
    showToast
  } = useApp()
  const [messages, setMessages] = useState([
    { id: 0, role: 'assistant', text: INITIAL_GREETING, greeting: true }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [attachedImage, setAttachedImage] = useState(null)
  const [imageLoading, setImageLoading] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [composing, setComposing] = useState(false)
  const messageIdRef = useRef(0)
  const modelHistoryRef = useRef([])
  const pendingImageRef = useRef(null)
  const lastSeedRef = useRef(0)
  const loadingRef = useRef(false)
  const sendRef = useRef(null)
  const scrollRef = useRef(null)
  const fileInputRef = useRef(null)
  const inputRef = useRef(null)

  const memberMap = useMemo(
    () => new Map((data?.members || []).map((member) => [member.id, member])),
    [data]
  )
  const categoryMap = useMemo(
    () => new Map((data?.categories || []).map((category) => [category.id, category])),
    [data]
  )
  const reminderTypeMap = useMemo(
    () => new Map((data?.reminderTypes || []).map((type) => [type.id, type])),
    [data]
  )
  const roomMap = useMemo(
    () => new Map((data?.rooms || []).map((room) => [room.id, room])),
    [data]
  )
  const furnitureMap = useMemo(
    () => new Map((data?.furniture || []).map((piece) => [piece.id, piece])),
    [data]
  )

  const nextMessageId = () => {
    messageIdRef.current += 1
    return messageIdRef.current
  }

  const scrollToBottom = () => {
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading])

  useEffect(() => {
    if (assistantOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 260)
      return () => clearTimeout(timer)
    }
    setCameraOpen(false)
    return undefined
  }, [assistantOpen])

  const sendMessage = async (textArg, imageArg) => {
    if (loadingRef.current || !data) return
    const text = String(textArg ?? '').trim()
    const imageData = imageArg || null
    if (!text && !imageData) return

    loadingRef.current = true
    setLoading(true)
    const userMessage = {
      id: nextMessageId(),
      role: 'user',
      text,
      image: imageData
    }
    setMessages((items) => [...items, userMessage])
    setInput('')
    setAttachedImage(null)
    if (imageData) pendingImageRef.current = imageData

    const system = buildAssistantSystemPrompt(data)
    const history = modelHistoryRef.current.slice(-8)
    const currentContent = imageData
      ? [
          { type: 'text', text: text || '请识别这张图片。' },
          { type: 'image_url', image_url: { url: imageData } }
        ]
      : text
    const requestMessages = [
      { role: 'system', content: system },
      ...history,
      { role: 'user', content: currentContent }
    ]

    try {
      const response = await run(
        'ai.chat',
        {
          messages: requestMessages,
          response_format: 'json',
          temperature: 0.2,
          max_tokens: 1400
        },
        { refresh: false, silent: true }
      )
      const parsed = parseAssistantResponse(response.content)
      const intent = typeof parsed.intent === 'string' ? parsed.intent : 'chat'
      const action = { ...parsed, intent }
      const withImage = ['add_item', 'add_transaction', 'add_reminder'].includes(intent)
      const actionImage = withImage ? pendingImageRef.current || imageData : null

      modelHistoryRef.current.push({
        role: 'user',
        content: imageData ? `[用户上传了一张图片] ${text}`.trim() : text
      })
      modelHistoryRef.current.push({
        role: 'assistant',
        content: JSON.stringify(parsed)
      })
      if (modelHistoryRef.current.length > 16) {
        modelHistoryRef.current = modelHistoryRef.current.slice(-16)
      }

      const reply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : '我明白了。'
      const assistantMessage = {
        id: nextMessageId(),
        role: 'assistant',
        text: reply,
        action,
        imageData: actionImage,
        warning: response.warning || null
      }
      setMessages((items) => [...items, assistantMessage])

      if (intent === 'find_item') {
        const found = resolveFindAction(action, data)
        if (found.length === 1) focusItem(found[0].id)
      }

      if (withImage) {
        let validDraft = null
        if (intent === 'add_item') {
          validDraft = normalizeItemAction(action, data, actionImage, 'ai_text')
        } else if (intent === 'add_transaction') {
          validDraft = normalizeTransactionAction(action, data, actionImage)
        } else if (intent === 'add_reminder') {
          validDraft = normalizeReminderAction(action, data)
        }
        if (validDraft) pendingImageRef.current = null
      }
    } catch (error) {
      setMessages((items) => [
        ...items,
        {
          id: nextMessageId(),
          role: 'assistant',
          text: `这次没能完成：${error.message || 'AI 服务暂时不可用'}`,
          error: true
        }
      ])
      setInput(text)
      if (imageData) setAttachedImage({ dataUrl: imageData, name: '已恢复的图片' })
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  sendRef.current = sendMessage

  useEffect(() => {
    if (!assistantOpen || !assistantSeed) return
    if (lastSeedRef.current === assistantSeed.nonce) return
    if (loadingRef.current) return
    lastSeedRef.current = assistantSeed.nonce
    sendRef.current(assistantSeed.prompt, null)
  }, [assistantOpen, assistantSeed, loading])

  const handleSend = () => {
    if (loading || imageLoading) return
    if (!input.trim() && !attachedImage?.dataUrl) return
    sendMessage(input, attachedImage?.dataUrl || null)
  }

  const clearConversation = () => {
    if (loadingRef.current) return
    setMessages([{ id: 0, role: 'assistant', text: INITIAL_GREETING, greeting: true }])
    modelHistoryRef.current = []
    pendingImageRef.current = null
    lastSeedRef.current = 0
    setInput('')
    setAttachedImage(null)
  }

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setImageLoading(true)
    try {
      const dataUrl = await compressImageFile(file, 1280)
      setAttachedImage({ dataUrl, name: file.name })
    } catch (error) {
      showToast(error.message || '图片处理失败', 'error')
    } finally {
      setImageLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleCapture = (dataUrl) => {
    setAttachedImage({ dataUrl, name: '摄像头拍照' })
  }

  const renderFindCard = (message) => {
    const found = resolveFindAction(message.action, data)
    if (!found.length) return null
    return (
      <div className="ai-action-card ai-find-card">
        <div className="ai-action-label">
          <MapPin size={14} />
          找到以下位置
        </div>
        {found.map((item) => {
          const room = roomMap.get(item.room_id)
          const furniture = furnitureMap.get(item.furniture_id)
          return (
            <div key={item.id} className="ai-find-row">
              <div
                className="ai-find-icon"
                style={{ backgroundColor: `${itemCategoryColor(item.category)}1f` }}
              >
                {item.photo ? <img src={item.photo} alt="" /> : <span>{itemCategoryIcon(item.category)}</span>}
              </div>
              <div className="ai-find-main">
                <strong>{item.name}</strong>
                <span>
                  {room?.name || '未放置'}
                  {furniture ? ` · ${furniture.name}` : ''}
                  {item.sublocation ? ` · ${item.sublocation}` : ''}
                </span>
              </div>
              <Button variant="secondary" size="sm" icon={MapPin} onClick={() => focusItem(item.id)}>
                定位
              </Button>
            </div>
          )
        })}
      </div>
    )
  }

  const renderTransactionCard = (message) => {
    const prefill = normalizeTransactionAction(message.action, data, message.imageData)
    if (!prefill) return null
    const category = categoryMap.get(prefill.category_id)
    const member = memberMap.get(prefill.member_id)
    return (
      <div className="ai-action-card">
        <div className="ai-action-label">
          <span>账本草稿</span>
          <Tag tone="ai">AI 识别</Tag>
        </div>
        <div className="ai-draft-row">
          <span
            className="ai-draft-icon"
            style={{ backgroundColor: `${category?.color || '#9CA8A2'}1f` }}
          >
            {category?.icon || '📦'}
          </span>
          <div className="ai-draft-main">
            <strong>{prefill.note || category?.name || '未命名账目'}</strong>
            <span>
              {category?.name || '未分类'}
              {member ? ` · ${member.name}` : ''}
              {' · '}
              {dayjs(prefill.occurred_at).format('M月D日')}
            </span>
          </div>
          <strong className={cn('ai-draft-amount', prefill.type)}>
            {formatSignedMoney(prefill.type, prefill.amount)}
          </strong>
        </div>
        <Button
          size="sm"
          onClick={() => requestPrefill('transaction', prefill)}
        >
          打开表单确认
        </Button>
      </div>
    )
  }

  const renderReminderCard = (message) => {
    const prefill = normalizeReminderAction(message.action, data)
    if (!prefill) return null
    const type = reminderTypeMap.get(prefill.type_id)
    const member = memberMap.get(prefill.member_id)
    return (
      <div className="ai-action-card">
        <div className="ai-action-label">
          <span>提醒草稿</span>
          <Tag tone="ai">AI 解析</Tag>
        </div>
        <div className="ai-draft-row">
          <span
            className="ai-draft-icon"
            style={{ backgroundColor: `${type?.color || '#7CA6C9'}1f` }}
          >
            {type?.icon || '🔔'}
          </span>
          <div className="ai-draft-main">
            <strong>{prefill.title}</strong>
            <span>
              {dayjs(prefill.start_date).format('M月D日')} {prefill.remind_time} · {repeatShortLabel(prefill.repeat_rule, prefill.weekdays, prefill.start_date)}
              {member ? ` · ${member.name}` : ''}
            </span>
          </div>
        </div>
        <Button size="sm" onClick={() => requestPrefill('reminder', prefill)}>
          打开表单确认
        </Button>
      </div>
    )
  }

  const renderItemCard = (message) => {
    const prefill = normalizeItemAction(message.action, data, message.imageData, 'ai_text')
    if (!prefill) return null
    const room = roomMap.get(prefill.room_id)
    const furniture = furnitureMap.get(prefill.furniture_id)
    return (
      <div className="ai-action-card">
        <div className="ai-action-label">
          <span>物品草稿</span>
          <Tag tone="ai">AI 识别</Tag>
        </div>
        <div className="ai-draft-row">
          <span
            className="ai-draft-icon"
            style={{ backgroundColor: `${itemCategoryColor(prefill.category)}1f` }}
          >
            {prefill.photo ? <img src={prefill.photo} alt="" /> : itemCategoryIcon(prefill.category)}
          </span>
          <div className="ai-draft-main">
            <strong>{prefill.name}</strong>
            <span>
              {prefill.category} · {prefill.quantity} {prefill.unit}
              {room ? ` · ${room.name}` : ''}
              {furniture ? ` / ${furniture.name}` : ''}
            </span>
          </div>
        </div>
        <Button size="sm" onClick={() => requestPrefill('item', prefill)}>
          打开表单确认
        </Button>
      </div>
    )
  }

  const renderAction = (message) => {
    if (!message.action) return null
    switch (message.action.intent) {
      case 'find_item':
        return renderFindCard(message)
      case 'add_transaction':
        return renderTransactionCard(message)
      case 'add_reminder':
        return renderReminderCard(message)
      case 'add_item':
        return renderItemCard(message)
      default:
        return null
    }
  }

  return (
    <>
      <button
        type="button"
        className={cn('assistant-fab', assistantOpen && 'is-hidden')}
        onClick={() => openAssistant()}
        aria-label="打开小忆 AI 管家"
      >
        <Sparkles size={20} />
        <span>小忆</span>
      </button>

      <aside className={cn('ai-panel', assistantOpen && 'open')} aria-hidden={!assistantOpen}>
        <div className="ai-panel-head">
          <div className="ai-panel-identity">
            <div className="ai-avatar">忆</div>
            <div>
              <strong>小忆</strong>
              <span>AI 家庭管家 · DeepSeek</span>
            </div>
          </div>
          <div className="ai-panel-actions">
            <IconButton
              label="开始新对话"
              icon={RefreshCw}
              onClick={clearConversation}
              disabled={loading}
            />
            <IconButton label="关闭小忆" icon={X} onClick={closeAssistant} />
          </div>
        </div>

        <div className="ai-messages" ref={scrollRef}>
          {messages.map((message) => {
            if (message.role === 'assistant') {
              return (
                <div key={message.id} className="ai-message-row assistant">
                  <div className="ai-message-avatar">忆</div>
                  <div className="ai-message-body">
                    <div className={cn('ai-bubble', message.error && 'error')}>{message.text}</div>
                    {message.warning ? <div className="ai-message-warning">{message.warning}</div> : null}
                    {renderAction(message)}
                    {message.greeting && messages.length === 1 ? (
                      <div className="ai-suggestions">
                        {SUGGESTIONS.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => sendMessage(suggestion, null)}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            }
            return (
              <div key={message.id} className="ai-message-row user">
                <div className="ai-message-body">
                  {message.image ? (
                    <img className="ai-user-image" src={message.image} alt="上传的图片" />
                  ) : null}
                  {message.text ? <div className="ai-bubble user-bubble">{message.text}</div> : null}
                </div>
              </div>
            )
          })}
          {loading ? (
            <div className="ai-message-row assistant">
              <div className="ai-message-avatar">忆</div>
              <div className="ai-message-body">
                <div className="ai-bubble ai-loading-bubble">
                  <span />
                  <span />
                  <span />
                  小忆正在思考
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="ai-composer">
          {attachedImage ? (
            <div className="ai-attachment">
              <img src={attachedImage.dataUrl} alt="待发送的图片" />
              <div>
                <strong>{attachedImage.name || '图片'}</strong>
                <span>将和这句话一起交给小忆识别</span>
              </div>
              <IconButton
                label="移除图片"
                icon={X}
                onClick={() => setAttachedImage(null)}
              />
            </div>
          ) : null}
          <div className="ai-input-box">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => setComposing(false)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  if (composing || event.nativeEvent?.isComposing) return
                  event.preventDefault()
                  handleSend()
                }
              }}
              placeholder="问问小忆：降压药放哪了？"
              disabled={loading}
            />
            <div className="ai-input-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleFile}
              />
              <button
                type="button"
                className="ai-tool-button"
                title="选择图片"
                aria-label="选择图片"
                onClick={() => fileInputRef.current?.click()}
                disabled={imageLoading || loading}
              >
                {imageLoading ? <Loader2 size={17} className="spin" /> : <ImagePlus size={17} />}
              </button>
              <button
                type="button"
                className="ai-tool-button"
                title="拍照"
                aria-label="调用摄像头拍照"
                onClick={() => setCameraOpen(true)}
                disabled={imageLoading || loading}
              >
                <Camera size={17} />
              </button>
              <button
                type="button"
                className="ai-send-button"
                onClick={handleSend}
                disabled={loading || imageLoading || (!input.trim() && !attachedImage)}
                aria-label="发送"
              >
                <Send size={17} />
              </button>
            </div>
          </div>
          <p className="ai-composer-hint">
            AI 会自动填写草稿，保存前请核对；遇到失败时可以重试或改用手动录入。
          </p>
        </div>
      </aside>

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCapture}
      />
    </>
  )
}

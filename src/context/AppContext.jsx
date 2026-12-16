import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import { api, subscribe } from '../lib/api'
import { ConfirmDialog, ToastViewport } from '../components/ui'

const AppContext = createContext(null)

let sequence = 0
function nextSequence() {
  sequence += 1
  return sequence
}

export function AppProvider({ children }) {
  const [data, setData] = useState(null)
  const [appInfo, setAppInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [page, setPage] = useState('home')
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState(null)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [assistantSeed, setAssistantSeed] = useState(null)
  const [layoutOpen, setLayoutOpen] = useState(false)
  const [prefillRequest, setPrefillRequest] = useState(null)
  const [focusItemRequest, setFocusItemRequest] = useState(null)
  const [focusLogRequest, setFocusLogRequest] = useState(null)
  const toastTimers = useRef(new Map())
  const refreshTimer = useRef(null)
  const loadRequestId = useRef(0)

  const dismissToast = useCallback((id) => {
    setToasts((items) => items.filter((item) => item.id !== id))
    const timer = toastTimers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      toastTimers.current.delete(id)
    }
  }, [])

  const showToast = useCallback(
    (message, tone = 'success') => {
      if (!message) return
      const id = nextSequence()
      setToasts((items) => [...items.slice(-3), { id, message, tone }])
      const timer = setTimeout(() => {
        setToasts((items) => items.filter((item) => item.id !== id))
        toastTimers.current.delete(id)
      }, 4200)
      toastTimers.current.set(id, timer)
    },
    []
  )

  const refresh = useCallback(async () => {
    try {
      const next = await api('data.bootstrap')
      setData(next)
      return next
    } catch (error) {
      showToast(error.message || '刷新数据失败', 'error')
      throw error
    }
  }, [showToast])

  const refreshAppInfo = useCallback(async () => {
    try {
      const info = await api('app.info')
      setAppInfo(info)
      return info
    } catch {
      return null
    }
  }, [])

  const run = useCallback(
    async (method, payload, options = {}) => {
      try {
        const result = await api(method, payload)
        if (options.success) showToast(options.success, 'success')
        if (options.refresh !== false) await refresh()
        if (options.refreshAppInfo) await refreshAppInfo()
        return result
      } catch (error) {
        if (!options.silent) {
          showToast(options.errorMessage || error.message || '操作失败，请稍后重试', 'error')
        }
        throw error
      }
    },
    [refresh, refreshAppInfo, showToast]
  )

  useEffect(() => {
    let cancelled = false
    const requestId = ++loadRequestId.current
    async function load() {
      try {
        setLoading(true)
        setLoadError('')
        const [bootstrap, info] = await Promise.all([
          api('data.bootstrap'),
          api('app.info').catch(() => null)
        ])
        if (cancelled || requestId !== loadRequestId.current) return
        setData(bootstrap)
        if (info) setAppInfo(info)
        setLoading(false)
      } catch (error) {
        if (cancelled || requestId !== loadRequestId.current) return
        setLoadError(error.message || '加载失败')
        setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const unsubscribeHandlers = [
      subscribe('data-changed', () => {
        if (refreshTimer.current) clearTimeout(refreshTimer.current)
        refreshTimer.current = setTimeout(() => {
          refresh().catch(() => {})
        }, 120)
      }),
      subscribe('reminder-due', (payload) => {
        showToast(`提醒：${payload?.reminder?.title || '到时间了'}`, 'info')
      }),
      subscribe('open-reminders', () => {
        setPage('reminders')
      }),
      subscribe('open-reminder', (payload) => {
        setPage('reminders')
        setFocusLogRequest({ ...payload, nonce: nextSequence() })
      })
    ]
    return () => {
      unsubscribeHandlers.forEach((unsubscribe) => unsubscribe())
      if (refreshTimer.current) clearTimeout(refreshTimer.current)
      for (const timer of toastTimers.current.values()) clearTimeout(timer)
      toastTimers.current.clear()
    }
  }, [refresh, showToast])

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      setConfirmState({ options, resolve })
    })
  }, [])

  const resolveConfirm = (result) => {
    if (confirmState?.resolve) confirmState.resolve(result)
    setConfirmState(null)
  }

  const navigate = useCallback((nextPage) => {
    setPage(nextPage)
  }, [])

  const openAssistant = useCallback((prompt) => {
    setAssistantOpen(true)
    if (prompt && String(prompt).trim()) {
      setAssistantSeed({ prompt: String(prompt).trim(), nonce: nextSequence() })
    }
  }, [])

  const closeAssistant = useCallback(() => setAssistantOpen(false), [])

  const requestPrefill = useCallback((kind, payload) => {
    setPrefillRequest({ kind, data: payload, nonce: nextSequence() })
    setAssistantOpen(false)
    setPage(kind === 'transaction' ? 'ledger' : kind === 'reminder' ? 'reminders' : 'inventory')
  }, [])

  const clearPrefill = useCallback(() => setPrefillRequest(null), [])

  const focusItem = useCallback((itemId) => {
    if (!itemId) return
    setPage('inventory')
    setFocusItemRequest({ itemId, nonce: nextSequence() })
  }, [])

  const value = useMemo(
    () => ({
      data,
      appInfo,
      loading,
      loadError,
      page,
      navigate,
      setPage,
      showToast,
      refresh,
      refreshAppInfo,
      run,
      confirm,
      assistantOpen,
      assistantSeed,
      openAssistant,
      closeAssistant,
      layoutOpen,
      setLayoutOpen,
      prefillRequest,
      requestPrefill,
      clearPrefill,
      focusItemRequest,
      focusItem,
      focusLogRequest,
      setFocusLogRequest
    }),
    [
      data,
      appInfo,
      loading,
      loadError,
      page,
      navigate,
      showToast,
      refresh,
      refreshAppInfo,
      run,
      confirm,
      assistantOpen,
      assistantSeed,
      openAssistant,
      closeAssistant,
      layoutOpen,
      prefillRequest,
      requestPrefill,
      clearPrefill,
      focusItemRequest,
      focusItem,
      focusLogRequest
    ]
  )

  return (
    <AppContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.options?.title}
        message={confirmState?.options?.message}
        detail={confirmState?.options?.detail}
        confirmLabel={confirmState?.options?.confirmLabel}
        cancelLabel={confirmState?.options?.cancelLabel}
        danger={confirmState?.options?.danger}
        onConfirm={() => resolveConfirm(true)}
        onCancel={() => resolveConfirm(false)}
      />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </AppContext.Provider>
  )
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp 必须在 AppProvider 内使用')
  return context
}

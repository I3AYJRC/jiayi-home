export class ApiError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function api(method, payload) {
  if (!window.jiayi) {
    throw new ApiError('请在“家忆”桌面应用中打开此页面')
  }
  let result
  try {
    result = await window.jiayi.invoke(method, payload)
  } catch (error) {
    throw new ApiError(error?.message ? String(error.message) : '操作失败，请稍后重试')
  }
  if (!result || !result.ok) {
    throw new ApiError(result?.error || '操作失败，请稍后重试')
  }
  return result.data
}

export function subscribe(channel, handler) {
  if (!window.jiayi) return () => {}
  const id = window.jiayi.subscribe(channel, handler)
  return () => window.jiayi.unsubscribe(id)
}

import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || '页面渲染遇到问题' }
  }

  componentDidCatch(error, info) {
    console.error('renderer error', error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="crash-screen">
        <div className="crash-card">
          <div className="crash-icon">
            <AlertTriangle size={28} />
          </div>
          <h1>页面遇到了一点问题</h1>
          <p>{this.state.message}</p>
          <button type="button" className="btn btn-primary btn-md" onClick={() => window.location.reload()}>
            <RefreshCw size={16} />
            <span>重新加载</span>
          </button>
        </div>
      </div>
    )
  }
}

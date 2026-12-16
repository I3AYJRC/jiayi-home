import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  PackageOpen,
  X
} from 'lucide-react'
import { cn } from '../lib/utils'

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  children,
  className,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cn('btn', `btn-${variant}`, `btn-${size}`, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 size={16} className="spin" /> : Icon ? <Icon size={16} strokeWidth={2.2} /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  )
}

export function IconButton({ label, icon: Icon, variant = 'ghost', className, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn('icon-btn', `icon-btn-${variant}`, className)}
      {...props}
    >
      <Icon size={17} strokeWidth={2.1} />
    </button>
  )
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cn('card', className)} {...props}>
      {children}
    </div>
  )
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-header-actions">{actions}</div> : null}
    </header>
  )
}

export function SectionTitle({ title, subtitle, action }) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function Field({ label, hint, error, required, children, className }) {
  return (
    <label className={cn('field', className)}>
      {label ? (
        <span className="field-label">
          {label}
          {required ? <span className="field-required">*</span> : null}
        </span>
      ) : null}
      {children}
      {hint && !error ? <span className="field-hint">{hint}</span> : null}
      {error ? <span className="field-error">{error}</span> : null}
    </label>
  )
}

export function Segmented({ options, value, onChange, className }) {
  return (
    <div className={cn('segmented', className)} role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={cn('segmented-item', value === option.value && 'active')}
          onClick={() => onChange(option.value)}
        >
          {option.icon ? <option.icon size={14} /> : null}
          {option.label}
          {option.count !== undefined ? <span className="segmented-count">{option.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function Tag({ tone = 'neutral', children, className }) {
  return <span className={cn('tag', `tag-${tone}`, className)}>{children}</span>
}

export function Switch({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={cn('switch', checked && 'is-on')}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-knob" />
    </button>
  )
}

export function EmojiBadge({ emoji, color = '#2F6F5E', size = 'md', className }) {
  return (
    <span
      className={cn('emoji-badge', `emoji-badge-${size}`, className)}
      style={{ backgroundColor: `${color}22`, color }}
    >
      {emoji}
    </span>
  )
}

export function Avatar({ name, color = '#2F6F5E', size = 'md' }) {
  return (
    <span
      className={cn('avatar', `avatar-${size}`)}
      style={{ backgroundColor: `${color}24`, color }}
      title={name}
    >
      {String(name || '家').slice(0, 1)}
    </span>
  )
}

export function EmptyState({ icon: Icon = PackageOpen, title, description, action, className }) {
  return (
    <div className={cn('empty-state', className)}>
      <div className="empty-icon">
        <Icon size={28} strokeWidth={1.8} />
      </div>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  footer,
  children,
  className,
  closeOnOverlay = true
}) {
  useEffect(() => {
    if (!open) return undefined
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (closeOnOverlay && event.target === event.currentTarget) onClose?.()
      }}
    >
      <section
        className={cn('modal', `modal-${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <IconButton label="关闭" icon={X} onClick={onClose} />
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </section>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  open,
  title = '请确认',
  message,
  detail,
  confirmLabel = '确定',
  cancelLabel = '取消',
  danger = false,
  loading = false,
  onConfirm,
  onCancel
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="confirm-content">
        <div className={cn('confirm-icon', danger && 'danger')}>
          <AlertCircle size={24} />
        </div>
        <div>
          <p className="confirm-message">{message}</p>
          {detail ? <p className="confirm-detail">{detail}</p> : null}
        </div>
      </div>
    </Modal>
  )
}

export function ToastViewport({ toasts, onDismiss }) {
  if (!toasts.length) return null
  return createPortal(
    <div className="toast-viewport" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = toast.tone === 'error' ? AlertCircle : toast.tone === 'info' ? Info : CheckCircle2
        return (
          <div key={toast.id} className={cn('toast', `toast-${toast.tone || 'success'}`)}>
            <Icon size={18} />
            <span>{toast.message}</span>
            <button type="button" aria-label="关闭提示" onClick={() => onDismiss(toast.id)}>
              <X size={15} />
            </button>
          </div>
        )
      })}
    </div>,
    document.body
  )
}

export function LoadingBlock({ label = '正在加载…' }) {
  return (
    <div className="loading-block">
      <Loader2 size={22} className="spin" />
      <span>{label}</span>
    </div>
  )
}

export function ColorSwatches({ colors, value, onChange }) {
  return (
    <div className="color-swatches">
      {colors.map((color) => {
        const option = typeof color === 'string' ? { value: color, name: color } : color
        return (
          <button
            key={option.value}
            type="button"
            title={option.name}
            aria-label={option.name}
            className={cn('color-swatch', value === option.value && 'active')}
            style={{ backgroundColor: option.value }}
            onClick={() => onChange(option.value)}
          />
        )
      })}
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { getColor } from '../utils/colors.js'
import { btnDanger, btnPrimary, btnSecondary, iconBtn } from './styles.js'

export function Card({ className = '', highlight = false, children }) {
  return (
    <section
      className={`rounded-3xl bg-white p-5 shadow-soft dark:bg-slate-900 sm:p-6 ${highlight ? 'ring-2 ring-teal-300 dark:ring-teal-700' : 'ring-1 ring-slate-100 dark:ring-slate-800'} ${className}`}
    >
      {children}
    </section>
  )
}

export function CardHeader({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div>
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

export function Avatar({ member, size = 'md', className = '' }) {
  const sizes = { sm: 'h-6 w-6 text-[11px]', md: 'h-8 w-8 text-sm', lg: 'h-10 w-10 text-base' }
  const color = member ? getColor(member.color).avatar : 'bg-slate-300 text-white dark:bg-slate-600'
  return (
    <span
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold ${sizes[size]} ${color} ${className}`}
      aria-hidden="true"
    >
      {member ? Array.from(member.name)[0]?.toUpperCase() : '?'}
    </span>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-800/40">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-teal-500 shadow-soft dark:bg-slate-800">
        <Icon className="h-6 w-6" />
      </span>
      <p className="font-medium text-slate-700 dark:text-slate-200">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** 小標籤（狀態、模式）。tone: slate | teal | amber | rose */
export function Badge({ tone = 'slate', children, className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    teal: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-200',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-200',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]} ${className}`}>
      {children}
    </span>
  )
}

/**
 * 確認視窗。可放入 children 顯示詳細影響；hideConfirm 用於「只能告知、不能執行」的阻擋情境。
 * 確認按鈕使用淡粉紅外框（危險操作）。
 */
export function ConfirmDialog({
  open,
  title,
  message,
  children,
  confirmText = '確定',
  cancelText = '取消',
  hideConfirm = false,
  tone = 'danger',
  onConfirm,
  onCancel,
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 p-4 backdrop-blur-sm sm:items-center"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
        {message && <p className="mt-2 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{message}</p>}
        {children && <div className="mt-3 text-sm text-slate-600 dark:text-slate-300">{children}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onCancel} className={btnSecondary}>
            {cancelText}
          </button>
          {!hideConfirm && (
            <button onClick={onConfirm} className={tone === 'danger' ? btnDanger : btnPrimary}>
              {confirmText}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * 彈窗（以 portal 掛在 document.body 下，列印時才能獨立於 #root 之外）。
 * 標題列與底部按鈕列帶 no-print，列印時隱藏。
 */
export function Modal({ open, onClose, title, subtitle, icon: Icon, children, footer, size = 'md' }) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open) return null
  const widths = { md: 'max-w-2xl', lg: 'max-w-4xl' }
  return createPortal(
    <div
      className="print-overlay fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`print-sheet flex max-h-[94vh] w-full flex-col rounded-t-3xl bg-white text-slate-800 shadow-2xl dark:bg-slate-900 dark:text-slate-100 sm:rounded-3xl ${widths[size]}`}
      >
        <div className="no-print flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="flex items-center gap-3">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300">
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div>
              <h2 className="text-base font-semibold">{title}</h2>
              {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
            </div>
          </div>
          <button onClick={onClose} className={iconBtn} aria-label="關閉">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="print-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
        {footer && (
          <div className="no-print flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

import { AlertTriangle } from 'lucide-react'

/**
 * 非阻塞的淺黃色提醒橫幅：有待確認事項、被略過的消費或警告時顯示。
 * 「以後再說」只是暫時收合，不影響其他記帳與檢視功能。
 */
export default function PendingBanner({ openIssueCount, skippedCount, warningCount, onOpen, onDismiss }) {
  const parts = []
  if (openIssueCount > 0) parts.push(`${openIssueCount} 筆匯入資料待確認`)
  if (skippedCount > 0) parts.push(`${skippedCount} 筆消費因資料不完整未計入結算`)
  if (warningCount > 0) parts.push(`${warningCount} 則警告`)
  if (parts.length === 0) return null

  return (
    <div
      role="status"
      className="no-print mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-500/10 dark:text-amber-100"
    >
      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
      <p className="min-w-0 flex-1 basis-60">{parts.join('、')}。其他功能仍可正常使用。</p>
      <div className="flex gap-2">
        <button
          onClick={onDismiss}
          className="rounded-xl px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-500/20"
        >
          以後再說
        </button>
        <button
          onClick={onOpen}
          className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
        >
          現在處理
        </button>
      </div>
    </div>
  )
}

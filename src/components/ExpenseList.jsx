import { useState } from 'react'
import { AlertTriangle, ChevronDown, ListOrdered, Pencil, ReceiptText, Trash2 } from 'lucide-react'
import { Avatar, Badge, Card, CardHeader, EmptyState } from './ui.jsx'
import { iconBtn, iconBtnDanger } from './styles.js'
import ExplainCard from './ExplainCard.jsx'
import { computeTotals, explainExpenseSplit, formatMoney, getExpensePayers, SPLIT_MODE_LABELS, toCents } from '../utils/money.js'

export default function ExpenseList({ expenses, members, editingId, remainderRule, devMode, skippedById, onEdit, onDelete }) {
  const byId = new Map(members.map((m) => [m.id, m]))
  const [openIds, setOpenIds] = useState(() => new Set())
  const toggleOpen = (id) =>
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <Card>
      <CardHeader icon={ListOrdered} title="消費紀錄" subtitle={`共 ${expenses.length} 筆`} />
      {expenses.length === 0 ? (
        <EmptyState icon={ReceiptText} title="還沒有任何花費" description="新增第一筆花費後，系統會自動幫你算出誰該付給誰。" />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {[...expenses].reverse().map((e) => {
            const skipped = skippedById.get(e.id)
            const payers = getExpensePayers(e).map((p) => ({ ...p, member: byId.get(p.memberId) }))
            const firstPayer = payers[0]?.member
            const participants = e.participantIds.map((id) => byId.get(id)).filter(Boolean)
            const isEditing = editingId === e.id
            const open = openIds.has(e.id)
            const explain = open ? explainExpenseSplit(e, members, remainderRule) : null
            const totals = computeTotals(e)
            const shownTotal = totals.ok ? totals.totalCents : toCents(e.amount)
            const hasFee = Number(e.feeRate) > 0 || Number(e.discount) > 0

            return (
              <li key={e.id} className={`-mx-2 rounded-2xl px-2 py-3 transition ${isEditing ? 'bg-teal-50 dark:bg-teal-500/10' : ''}`}>
                <div className="flex items-center gap-3">
                  <Avatar member={firstPayer} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate font-medium text-slate-800 dark:text-slate-100">{e.title}</p>
                      <p className="shrink-0 font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                        {formatMoney(shownTotal)}
                      </p>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {payers.length > 1 ? `${payers.length} 人共同墊付` : (firstPayer?.name ?? '（付款人不存在）')}
                        </span>{' '}
                        付款・
                        {participants.length === members.length ? '全員' : `${participants.length} 人`}分攤
                      </p>
                      <div className="flex shrink-0 -space-x-1.5">
                        {participants.slice(0, 5).map((m) => (
                          <Avatar key={m.id} member={m} size="sm" className="ring-2 ring-white dark:ring-slate-900" />
                        ))}
                        {participants.length > 5 && (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-900">
                            +{participants.length - 5}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {e.splitMode && e.splitMode !== 'equal' && <Badge tone="teal">{SPLIT_MODE_LABELS[e.splitMode]}</Badge>}
                      {hasFee && (
                        <Badge>
                          {Number(e.feeRate) > 0 && `服務費 ${e.feeRate}%`}
                          {Number(e.feeRate) > 0 && Number(e.discount) > 0 && '・'}
                          {Number(e.discount) > 0 && `折扣 ${formatMoney(toCents(e.discount))}`}
                        </Badge>
                      )}
                      {skipped && (
                        <Badge tone="amber">
                          <AlertTriangle className="h-3 w-3" />
                          未計入結算
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                    <button
                      onClick={() => toggleOpen(e.id)}
                      className={iconBtn}
                      aria-expanded={open}
                      aria-label={`${open ? '收合' : '展開'}「${e.title}」的算式依據`}
                      title="算式依據"
                    >
                      <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
                    </button>
                    <button onClick={() => onEdit(e)} className={iconBtn} aria-label={`編輯 ${e.title}`}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => onDelete(e)} className={iconBtnDanger} aria-label={`刪除 ${e.title}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {skipped && (
                  <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                    未計入結算：{skipped.join('；')}
                  </p>
                )}
                {open && (
                  <div className="mt-3">
                    <ExplainCard expense={e} explain={explain} devMode={devMode} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

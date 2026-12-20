import { ArrowRight, Check, ClipboardCheck, Copy, FileText, HandCoins, PartyPopper, Undo2 } from 'lucide-react'
import { Avatar, Badge, Card, CardHeader, EmptyState } from './ui.jsx'
import { btnDangerSm, btnOutlineLg, btnOutlineSm, btnPrimaryLg, btnPrimarySm, btnSuccessLg } from './styles.js'
import { formatMoney, toCents } from '../utils/money.js'
import { formatDateTime } from '../utils/format.js'
import { describeMethod } from '../utils/export.js'

export default function SettlementCard({
  transfers,
  plan,
  members,
  repayments,
  hasExpenses,
  copied,
  devMode,
  skippedExpenses,
  onCopy,
  onOpenReport,
  onMarkTransferred,
  onConfirmRepayment,
  onUndoRepayment,
}) {
  const byId = new Map(members.map((m) => [m.id, m]))
  const nameOf = (id) => byId.get(id)?.name ?? '（已移除）'
  const pendingFor = (t) => repayments.find((r) => r.status === 'pending' && r.fromId === t.from && r.toId === t.to)
  const history = [...repayments].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <Card>
      <CardHeader
        icon={HandCoins}
        title="轉帳建議"
        subtitle={hasExpenses ? `最少只要 ${transfers.length} 筆轉帳（已扣除確認收到的還款）` : '尚未記帳，還不需要轉帳'}
      />

      {!hasExpenses ? (
        <EmptyState icon={HandCoins} title="記帳後才會出現" description="記錄花費後，這裡會告訴大家誰該轉多少給誰。" />
      ) : transfers.length === 0 ? (
        <EmptyState icon={PartyPopper} title="大家都已結清！" description="目前沒有人需要再轉帳。" />
      ) : (
        <ol className="space-y-2">
          {transfers.map((t, i) => {
            const from = byId.get(t.from)
            const to = byId.get(t.to)
            const pending = pendingFor(t)
            return (
              <li key={`${t.from}-${t.to}-${i}`} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Avatar member={from} size="sm" />
                    <span className="truncate text-sm font-medium text-coral-600 dark:text-coral-200">{from?.name}</span>
                  </div>
                  <div className="flex shrink-0 flex-col items-center">
                    <span className="text-sm font-bold tabular-nums text-slate-800 dark:text-slate-100">{formatMoney(t.amount)}</span>
                    <ArrowRight className="h-4 w-4 text-teal-500" />
                  </div>
                  <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                    <span className="truncate text-sm font-medium text-teal-700 dark:text-teal-200">{to?.name}</span>
                    <Avatar member={to} size="sm" />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                  {pending ? (
                    <>
                      <Badge tone="amber">待 {nameOf(t.to)} 確認收到 {formatMoney(toCents(pending.amount))}</Badge>
                      <button onClick={() => onUndoRepayment(pending)} className={btnDangerSm}>
                        <Undo2 className="h-3.5 w-3.5" />
                        撤銷
                      </button>
                      <button onClick={() => onConfirmRepayment(pending.id)} className={btnPrimarySm}>
                        <Check className="h-3.5 w-3.5" />
                        確認收到
                      </button>
                    </>
                  ) : (
                    <button onClick={() => onMarkTransferred(t)} className={btnOutlineSm}>
                      <Check className="h-3.5 w-3.5" />
                      標記已轉帳
                    </button>
                  )}
                </div>
                {devMode && (
                  <p className="mt-1 text-right font-mono text-[11px] text-teal-700 dark:text-teal-300">
                    cents: {t.amount}
                  </p>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {history.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">還款紀錄（{history.length}）</p>
          <ul className="space-y-1.5">
            {history.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">
                  {nameOf(r.fromId)} → {nameOf(r.toId)}　<b className="tabular-nums">{formatMoney(toCents(r.amount))}</b>
                  <span className="ml-1 text-slate-400">{formatDateTime(r.createdAt)}</span>
                </span>
                {r.status === 'confirmed' ? <Badge tone="teal">已確認收到</Badge> : <Badge tone="amber">待確認</Badge>}
                {r.status === 'pending' && (
                  <button
                    onClick={() => onConfirmRepayment(r.id)}
                    className="rounded-lg px-2 py-1 font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-900/30"
                  >
                    確認收到
                  </button>
                )}
                <button
                  onClick={() => onUndoRepayment(r)}
                  className="rounded-lg px-2 py-1 font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                >
                  撤銷
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {devMode && (
        <div className="mt-4 space-y-1 rounded-xl border border-dashed border-teal-300 p-3 font-mono text-[11px] text-slate-600 dark:border-teal-700 dark:text-slate-300">
          <p className="font-sans text-xs font-semibold text-teal-700 dark:text-teal-300">開發者資訊</p>
          <p>演算法：{plan.method}（{describeMethod(plan)}）</p>
          <p>非零餘額人數：{plan.participants}</p>
          <p>被略過的消費：{skippedExpenses.length}</p>
          {skippedExpenses.map(({ expense, reasons }) => (
            <p key={expense.id} className="break-all">
              ・{expense.id.slice(0, 8)} 「{expense.title}」: {reasons.join('；')}
            </p>
          ))}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          onClick={onCopy}
          disabled={!hasExpenses}
          className={copied ? btnSuccessLg : btnPrimaryLg}
        >
          {copied ? <ClipboardCheck className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? '已複製，可貼到 LINE' : '複製對帳文字'}
        </button>
        <button onClick={onOpenReport} disabled={!hasExpenses} className={btnOutlineLg}>
          <FileText className="h-4 w-4" />
          結算報表
        </button>
      </div>
    </Card>
  )
}

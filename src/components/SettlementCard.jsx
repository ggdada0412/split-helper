import { ArrowRight, ClipboardCheck, Copy, HandCoins, PartyPopper } from 'lucide-react'
import { Avatar, Card, CardHeader, EmptyState } from './ui.jsx'
import { formatMoney } from '../utils/money.js'

export default function SettlementCard({ transfers, members, hasExpenses, copied, onCopy }) {
  const byId = new Map(members.map((m) => [m.id, m]))

  return (
    <Card>
      <CardHeader
        icon={HandCoins}
        title="還款清單"
        subtitle={hasExpenses ? `最少只需 ${transfers.length} 筆轉帳` : '自動計算最少轉帳次數'}
      />

      {!hasExpenses ? (
        <EmptyState icon={HandCoins} title="還沒有需要結算的帳" description="記下消費後，這裡會告訴你「誰該轉多少錢給誰」。" />
      ) : transfers.length === 0 ? (
        <EmptyState icon={PartyPopper} title="大家都結清了！" description="目前沒有人需要轉帳 🎉" />
      ) : (
        <ol className="space-y-2">
          {transfers.map((t, i) => {
            const from = byId.get(t.from)
            const to = byId.get(t.to)
            return (
              <li key={`${t.from}-${t.to}-${i}`} className="flex items-center gap-2 rounded-2xl bg-slate-50 p-3 sm:gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Avatar member={from} size="sm" />
                  <span className="truncate text-sm font-medium text-coral-600">{from?.name}</span>
                </div>
                <div className="flex shrink-0 flex-col items-center">
                  <span className="text-sm font-bold tabular-nums text-slate-800">{formatMoney(t.amount)}</span>
                  <ArrowRight className="h-4 w-4 text-indigo-400" />
                </div>
                <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                  <span className="truncate text-sm font-medium text-emerald-600">{to?.name}</span>
                  <Avatar member={to} size="sm" />
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <button
        onClick={onCopy}
        disabled={!hasExpenses}
        className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
          copied ? 'bg-emerald-500 text-white' : 'bg-slate-900 text-white hover:bg-slate-800'
        }`}
      >
        {copied ? <ClipboardCheck className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copied ? '已複製！快貼到 LINE 群組吧' : '一鍵複製分帳明細'}
      </button>
    </Card>
  )
}

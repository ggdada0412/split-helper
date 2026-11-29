import { Scale } from 'lucide-react'
import { Avatar, Card, CardHeader, EmptyState } from './ui.jsx'
import { formatMoney } from '../utils/money.js'

export default function BalanceCard({ balances, hasExpenses }) {
  return (
    <Card>
      <CardHeader icon={Scale} title="個人收支" subtitle="墊付 − 應付 = 淨餘額" />

      {!hasExpenses ? (
        <EmptyState icon={Scale} title="尚無收支資料" description="新增消費後，這裡會顯示每個人的墊付與應付金額。" />
      ) : (
        <ul className="space-y-2">
          {balances.map(({ member, paid, owed, net }) => {
            const tone =
              net > 0
                ? 'bg-emerald-50 text-emerald-700'
                : net < 0
                  ? 'bg-coral-50 text-coral-600'
                  : 'bg-slate-100 text-slate-500'
            return (
              <li key={member.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                <Avatar member={member} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{member.name}</p>
                  <p className="text-xs tabular-nums text-slate-500">
                    墊付 {formatMoney(paid)}・應付 {formatMoney(owed)}
                  </p>
                </div>
                <div className={`shrink-0 rounded-xl px-2.5 py-1 text-right ${tone}`}>
                  <p className="text-[10px] font-medium leading-tight opacity-80">
                    {net > 0 ? '應收' : net < 0 ? '應付' : '已結清'}
                  </p>
                  <p className="text-sm font-bold leading-tight tabular-nums">{formatMoney(net, { sign: true })}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

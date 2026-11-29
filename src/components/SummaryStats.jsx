import { Coins, Receipt, UserRound } from 'lucide-react'
import { formatMoney } from '../utils/money.js'

export default function SummaryStats({ totalCents, expenseCount, memberCount }) {
  const avg = memberCount > 0 ? Math.round(totalCents / memberCount) : 0
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="col-span-2 rounded-3xl bg-gradient-to-br from-indigo-600 to-indigo-500 p-6 text-white shadow-lg shadow-indigo-200">
        <div className="flex items-center gap-2 text-sm text-indigo-100">
          <Coins className="h-4 w-4" />
          活動總花費
        </div>
        <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">{formatMoney(totalCents)}</p>
      </div>
      <div className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-slate-100">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Receipt className="h-3.5 w-3.5" />
          消費筆數
        </div>
        <p className="mt-1 text-2xl font-bold text-slate-800 tabular-nums">{expenseCount}</p>
      </div>
      <div className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-slate-100">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <UserRound className="h-3.5 w-3.5" />
          人均花費
        </div>
        <p className="mt-1 text-2xl font-bold text-slate-800 tabular-nums">{formatMoney(avg)}</p>
      </div>
    </div>
  )
}

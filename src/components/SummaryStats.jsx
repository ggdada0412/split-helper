import { Coins, Receipt, UserRound } from 'lucide-react'
import { formatMoney } from '../utils/money.js'

export default function SummaryStats({ totalCents, expenseCount, memberCount, skippedCount = 0 }) {
  const avg = memberCount > 0 ? Math.round(totalCents / memberCount) : 0
  const card = 'rounded-3xl bg-white p-5 shadow-soft ring-1 ring-slate-100 dark:bg-slate-900 dark:ring-slate-800'
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="col-span-2 rounded-3xl bg-gradient-to-br from-teal-700 to-teal-500 p-6 text-white shadow-lg shadow-teal-200 dark:shadow-teal-950">
        <div className="flex items-center gap-2 text-sm text-teal-50">
          <Coins className="h-4 w-4" />
          活動總花費（含服務費、折扣後）
        </div>
        <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">{formatMoney(totalCents)}</p>
        {skippedCount > 0 && <p className="mt-1 text-xs text-teal-50/90">另有 {skippedCount} 筆消費資料不完整，未計入</p>}
      </div>
      <div className={card}>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Receipt className="h-3.5 w-3.5" />
          消費筆數
        </div>
        <p className="mt-1 text-2xl font-bold tabular-nums text-slate-800 dark:text-slate-100">{expenseCount}</p>
      </div>
      <div className={card}>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <UserRound className="h-3.5 w-3.5" />
          平均每人花費
        </div>
        <p className="mt-1 text-2xl font-bold tabular-nums text-slate-800 dark:text-slate-100">{formatMoney(avg)}</p>
      </div>
    </div>
  )
}

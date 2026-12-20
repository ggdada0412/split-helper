import { Scale } from 'lucide-react'
import { Avatar, Card, CardHeader, EmptyState } from './ui.jsx'
import { formatMoney } from '../utils/money.js'

export default function BalanceCard({ balances, hasExpenses, devMode }) {
  return (
    <Card>
      <CardHeader icon={Scale} title="個人帳務" subtitle="墊付 − 應分攤 ± 已確認還款；正數＝應收、負數＝應付" />
      {!hasExpenses ? (
        <EmptyState icon={Scale} title="尚無帳務資料" description="新增消費後，這裡會顯示每個人墊付了多少、應該分攤多少。" />
      ) : (
        <ul className="space-y-2">
          {balances.map(({ member, paid, owed, sent, received, rawNet, net }) => {
            const tone =
              net > 0
                ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-200'
                : net < 0
                  ? 'bg-coral-50 text-coral-600 dark:bg-coral-500/15 dark:text-coral-200'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            const repaid = sent > 0 || received > 0
            return (
              <li key={member.id} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <Avatar member={member} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{member.name}</p>
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    墊付 {formatMoney(paid)}・應分攤 {formatMoney(owed)}
                  </p>
                  {repaid && (
                    <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      已還款：付出 {formatMoney(sent)}・收到 {formatMoney(received)}
                    </p>
                  )}
                  {devMode && (
                    <p className="mt-0.5 font-mono text-[11px] text-teal-700 dark:text-teal-300">
                      cents: paid={paid} owed={owed} sent={sent} received={received} rawNet={rawNet} net={net}
                    </p>
                  )}
                </div>
                <div className={`shrink-0 rounded-xl px-2.5 py-1 text-right ${tone}`}>
                  <p className="text-[10px] font-medium leading-tight opacity-80">{net > 0 ? '應收' : net < 0 ? '應付' : '已結清'}</p>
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

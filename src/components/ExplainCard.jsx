import { Badge } from './ui.jsx'
import { formatMoney, formatPercent } from '../utils/money.js'
import { formatDateTime } from '../utils/format.js'

const Row = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
    <span className="shrink-0 text-slate-500 dark:text-slate-400">{label}</span>
    <span className="text-right font-medium text-slate-800 dark:text-slate-100">{children}</span>
  </div>
)

/** 算式依據卡：讓團員自己核對這筆消費是怎麼算出來的。 */
export default function ExplainCard({ expense, explain, devMode }) {
  if (!explain.ok) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-500/10 dark:text-amber-200">
        <p className="font-medium">這筆消費目前無法計算，未計入結算：</p>
        <ul className="mt-1 list-inside list-disc">
          {explain.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs opacity-80">建立：{formatDateTime(expense.createdAt)}　更新：{formatDateTime(expense.updatedAt)}</p>
      </div>
    )
  }

  const { remainder } = explain
  return (
    <div className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
      <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
        <Row label="含費折後總額">
          <span className="text-base font-bold tabular-nums">{formatMoney(explain.totalCents)}</span>
        </Row>
        <Row label="付款人">
          {explain.payers.map((p) => (
            <span key={p.memberId} className="ml-2 inline-block">
              {p.name} {formatMoney(p.cents)}
            </span>
          ))}
        </Row>
        <Row label="拆帳方式">
          <Badge tone="teal">{explain.modeLabel}</Badge>
        </Row>
        <Row label="計算公式">
          <span className="tabular-nums">{explain.formula}</span>
        </Row>
        <Row label="費率／折扣">
          {explain.feeRate > 0 ? `服務費 ${formatPercent(explain.feeRate)}（${formatMoney(explain.feeCents)}）` : '無服務費'}
          {'、'}
          {explain.discountCents > 0 ? `折扣 ${formatMoney(explain.discountCents)}` : '無折扣'}
        </Row>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] text-left text-sm">
          <thead className="text-xs text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-1 pr-2 font-medium">分攤者</th>
              <th className="py-1 pr-2 font-medium">比例依據</th>
              <th className="py-1 pr-2 text-right font-medium">占比</th>
              <th className="py-1 text-right font-medium">分攤金額</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
            {explain.participants.map((p) => (
              <tr key={p.memberId}>
                <td className="py-1.5 pr-2">{p.name}</td>
                <td className="py-1.5 pr-2 text-slate-500 dark:text-slate-400">{p.basisLabel}</td>
                <td className="py-1.5 pr-2 text-right tabular-nums">{(p.ratio * 100).toFixed(2)}%</td>
                <td className="py-1.5 text-right font-semibold tabular-nums">
                  {formatMoney(p.finalCents)}
                  {p.remainderCents > 0 && (
                    <span className="ml-1 text-[11px] font-normal text-teal-700 dark:text-teal-300">（含尾差 +{formatMoney(p.remainderCents)}）</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-sm text-slate-600 dark:text-slate-300">
        <b>尾差歸屬：</b>
        {remainder.note}
      </p>
      {expense.note && (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          <b>備註：</b>
          {expense.note}
        </p>
      )}
      <p className="text-xs text-slate-400">
        建立：{formatDateTime(expense.createdAt)}　最後更新：{formatDateTime(expense.updatedAt)}
      </p>

      {devMode && (
        <div className="rounded-xl border border-dashed border-teal-300 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-600 dark:border-teal-700 dark:bg-slate-900 dark:text-slate-300">
          <p className="mb-1 font-sans text-xs font-semibold text-teal-700 dark:text-teal-300">開發者資訊（單位：分）</p>
          <p>
            subtotal={explain.subtotalCents} fee={explain.feeCents} discount={explain.discountCents} total={explain.totalCents}
          </p>
          <p>
            weightSum={explain.result.weightSum} remainder={remainder.cents} rule={remainder.rule}
            {remainder.fellBack ? '（由 payer 退回 first）' : ''}
          </p>
          {explain.participants.map((p) => (
            <p key={p.memberId}>
              {p.name}: raw={p.rawCents.toFixed(4)} floor={p.floorCents} adj=+{p.remainderCents} final={p.finalCents} diff=
              {(p.finalCents - p.rawCents).toFixed(4)}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

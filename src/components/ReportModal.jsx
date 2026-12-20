import { useEffect, useMemo } from 'react'
import { AlertTriangle, Download, FileText, Printer } from 'lucide-react'
import { Badge, Modal } from './ui.jsx'
import { btnOutline, btnPrimary } from './styles.js'
import { buildCsv, buildReportData, csvFileName, describeMethod, downloadTextFile } from '../utils/export.js'
import { formatMoney, formatPercent, toCents } from '../utils/money.js'
import { formatDateTime } from '../utils/format.js'

const th = 'py-1.5 pr-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400'
const td = 'py-1.5 pr-3 align-top'

function Section({ title, children }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
      {children}
    </section>
  )
}

function Stat({ label, value, sub }) {
  return (
    <div className="print-card rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-0.5 text-lg font-bold tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-slate-500 dark:text-slate-400">{sub}</p>}
    </div>
  )
}

function ReportBody({ onClose, title, members, expenses, repayments, settings, devMode }) {
  // 彈窗每次開啟才會掛載，因此「重算時間」就是打開的當下；資料變動時也會重新計算
  const report = useMemo(
    () => buildReportData({ title, members, expenses, repayments, settings, now: new Date() }),
    [title, members, expenses, repayments, settings],
  )
  const nameOf = (id) => members.find((m) => m.id === id)?.name ?? '（已移除）'

  // 列印：隱藏 App 主畫面（見 index.css），並暫時取消夜間模式，避免整頁黑底
  useEffect(() => {
    const html = document.documentElement
    html.classList.add('report-open')
    let wasDark = false
    const before = () => {
      wasDark = html.classList.contains('dark')
      html.classList.remove('dark')
    }
    const after = () => {
      if (wasDark) html.classList.add('dark')
      wasDark = false
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
      after()
      html.classList.remove('report-open')
    }
  }, [])

  const exportCsv = () => downloadTextFile(csvFileName(report.generatedAt), buildCsv(report), 'text/csv')
  const { counts, progress, repayments: rp } = report

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={FileText}
      title="結算報表"
      subtitle={`依目前最新的消費與還款重新計算，${formatDateTime(report.generatedAt.getTime())}`}
      footer={
        <>
          <button onClick={exportCsv} className={btnOutline}>
            <Download className="h-4 w-4" />
            匯出 CSV
          </button>
          <button onClick={() => window.print()} className={btnOutline}>
            <Printer className="h-4 w-4" />
            列印／存成 PDF
          </button>
          <button onClick={onClose} className={btnPrimary}>
            關閉
          </button>
        </>
      }
    >
      <article className="text-sm text-slate-700 dark:text-slate-200">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">{report.title}　結算報表</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          重算時間：{formatDateTime(report.generatedAt.getTime())}　尾差規則：{report.remainderRuleLabel}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="總花費" value={formatMoney(report.totalCents)} sub="含服務費、折扣後" />
          <Stat
            label="消費筆數"
            value={`${counts.expenses} 筆`}
            sub={counts.skipped > 0 ? `其中 ${counts.skipped} 筆未計入` : `${members.length} 位成員`}
          />
          <Stat label="結清進度" value={`${progress.percent}%`} sub={`已結 ${formatMoney(progress.settledCents)} / ${formatMoney(progress.totalToSettleCents)}`} />
          <Stat label="還款紀錄" value={`${rp.confirmed.length} / ${rp.all.length}`} sub="已確認 / 全部" />
        </div>

        <Section title="每人明細">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr>
                  <th className={th}>成員</th>
                  <th className={`${th} text-right`}>墊付</th>
                  <th className={`${th} text-right`}>應分攤</th>
                  <th className={`${th} text-right`}>已付出還款</th>
                  <th className={`${th} text-right`}>已收到還款</th>
                  <th className={`${th} text-right`}>淨額</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.balances.map((b) => (
                  <tr key={b.member.id}>
                    <td className={td}>{b.member.name}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatMoney(b.paid)}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatMoney(b.owed)}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatMoney(b.sent)}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatMoney(b.received)}</td>
                    <td className={`${td} text-right font-semibold tabular-nums`}>
                      {formatMoney(b.net, { sign: true })}
                      <span className="ml-1 text-[11px] font-normal text-slate-500">{b.net > 0 ? '應收' : b.net < 0 ? '應付' : '已結清'}</span>
                      {devMode && <div className="font-mono text-[10px] font-normal text-teal-700 dark:text-teal-300">{b.net} 分</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="最少轉帳建議">
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
            演算法：{describeMethod(report.plan)}。已扣除確認收到的還款。
          </p>
          {report.transfers.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">大家都已結清，不需要再轉帳 🎉</p>
          ) : (
            <ol className="space-y-1.5">
              {report.transfers.map((t, i) => (
                <li key={i} className="print-card flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                  <span>
                    {i + 1}. {nameOf(t.from)} → {nameOf(t.to)}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatMoney(t.amount)}
                    {devMode && <span className="ml-2 font-mono text-[10px] font-normal text-teal-700 dark:text-teal-300">{t.amount} 分</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Section>

        {rp.all.length > 0 && (
          <Section title="還款紀錄">
            <ul className="space-y-1">
              {rp.all.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {nameOf(r.fromId)} → {nameOf(r.toId)}　{formatMoney(toCents(r.amount))}
                    <span className="ml-2 text-xs text-slate-400">{formatDateTime(r.createdAt)}</span>
                  </span>
                  {r.status === 'confirmed' ? <Badge tone="teal">已確認收到</Badge> : <Badge tone="amber">待確認（尚未計入）</Badge>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="消費明細">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr>
                  <th className={th}>品項</th>
                  <th className={th}>付款人</th>
                  <th className={th}>拆帳</th>
                  <th className={`${th} text-right`}>小計</th>
                  <th className={`${th} text-right`}>服務費</th>
                  <th className={`${th} text-right`}>折扣</th>
                  <th className={`${th} text-right`}>總額</th>
                  <th className={th}>分攤</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.expenseRows.map(({ expense: e, ok, explain: x, reasons }) =>
                  ok ? (
                    <tr key={e.id}>
                      <td className={td}>
                        {e.title}
                        {e.note && <div className="text-[11px] text-slate-400">{e.note}</div>}
                      </td>
                      <td className={td}>{x.payers.map((p) => (x.payers.length > 1 ? `${p.name} ${formatMoney(p.cents)}` : p.name)).join('、')}</td>
                      <td className={td}>{x.modeLabel}</td>
                      <td className={`${td} text-right tabular-nums`}>{formatMoney(x.subtotalCents)}</td>
                      <td className={`${td} text-right tabular-nums`}>
                        {x.feeCents > 0 ? `${formatMoney(x.feeCents)}（${formatPercent(x.feeRate)}）` : '—'}
                      </td>
                      <td className={`${td} text-right tabular-nums`}>{x.discountCents > 0 ? `-${formatMoney(x.discountCents)}` : '—'}</td>
                      <td className={`${td} text-right font-semibold tabular-nums`}>{formatMoney(x.totalCents)}</td>
                      <td className={`${td} text-xs`}>{x.participants.map((p) => `${p.name} ${formatMoney(p.finalCents)}`).join('、')}</td>
                    </tr>
                  ) : (
                    <tr key={e.id}>
                      <td className={td}>{e.title}</td>
                      <td className={td} colSpan={7}>
                        <span className="text-amber-700 dark:text-amber-300">未計入結算：{reasons.join('；')}</span>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </Section>

        {(report.warnings.length > 0 || counts.skipped > 0) && (
          <Section title="需要注意">
            <ul className="space-y-1 text-amber-800 dark:text-amber-200">
              {report.warnings.map((w, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  {w.message}
                </li>
              ))}
              {report.skippedExpenses.map(({ expense, reasons }) => (
                <li key={expense.id} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />「{expense.title}」未計入：{reasons.join('；')}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {devMode && (
          <Section title="開發者資訊">
            <pre className="print-card overflow-x-auto rounded-xl border border-dashed border-teal-300 p-3 font-mono text-[11px] dark:border-teal-700">
              {JSON.stringify(
                {
                  method: report.plan.method,
                  participants: report.plan.participants,
                  totalCents: report.totalCents,
                  skipped: report.skippedExpenses.map((s) => ({ id: s.expense.id, title: s.expense.title, reasons: s.reasons })),
                  progress: report.progress,
                },
                null,
                2,
              )}
            </pre>
          </Section>
        )}
      </article>
    </Modal>
  )
}

/** 只有開啟時才掛載內容，確保每次打開都重新計算。 */
export default function ReportModal({ open, ...props }) {
  return open ? <ReportBody {...props} /> : null
}

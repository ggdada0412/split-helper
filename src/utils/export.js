// 結算報表資料、CSV / JSON 匯出。報表每次都由「目前最新」的消費與還款重新計算。
import { explainExpenseSplit, REMAINDER_RULE_LABELS, toCents } from './money.js'
import { computeBalances, planTransfers } from './settle.js'
import { formatDateTime, formatTimestamp } from './format.js'
import { buildBackup } from './schema.js'

export function buildReportData({ title, members, expenses, repayments = [], settings, now = new Date() }) {
  const rule = settings?.remainderRule ?? 'first'
  const calc = computeBalances(members, expenses, repayments, { remainderRule: rule })
  const plan = planTransfers(calc.balances.map((b) => ({ id: b.member.id, amount: b.net })))

  const expenseRows = expenses.map((expense) => {
    const explain = explainExpenseSplit(expense, members, rule)
    return { expense, ok: explain.ok, explain, reasons: explain.ok ? [] : explain.errors }
  })

  const totalToSettleCents = calc.balances.reduce((s, b) => s + Math.max(b.rawNet, 0), 0)
  const remainingCents = calc.balances.reduce((s, b) => s + Math.max(b.net, 0), 0)
  const settledCents = Math.max(0, totalToSettleCents - remainingCents)

  const confirmed = repayments.filter((r) => r.status === 'confirmed')
  const pending = repayments.filter((r) => r.status !== 'confirmed')
  const sumCents = (list) => list.reduce((s, r) => s + (toCents(r.amount) || 0), 0)

  return {
    title: title || '未命名活動',
    generatedAt: now,
    remainderRule: rule,
    remainderRuleLabel: REMAINDER_RULE_LABELS[rule],
    members,
    balances: calc.balances,
    skippedExpenses: calc.skippedExpenses,
    warnings: calc.warnings,
    totalCents: calc.totalCents,
    expenseRows,
    counts: {
      expenses: expenses.length,
      valid: expenses.length - calc.skippedExpenses.length,
      skipped: calc.skippedExpenses.length,
    },
    plan,
    transfers: plan.transfers,
    progress: {
      totalToSettleCents,
      remainingCents,
      settledCents,
      percent: totalToSettleCents > 0 ? Math.round((settledCents / totalToSettleCents) * 100) : 100,
    },
    repayments: {
      all: repayments,
      confirmed,
      pending,
      confirmedCents: sumCents(confirmed),
      pendingCents: sumCents(pending),
    },
  }
}

export const describeMethod = (plan) =>
  plan.method === 'exact'
    ? `精確演算法（DP，保證筆數最少；${plan.participants} 人有未結清餘額）`
    : plan.method === 'greedy'
      ? `貪婪近似法（${plan.participants} 人有未結清餘額，超過 16 人，筆數不保證最少）`
      : '無需轉帳'

// ---------- CSV ----------

const quote = (v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
/** 文字欄位：開頭是 = + - @ 的內容加上單引號，避免在 Excel 被當成公式執行。 */
const textCell = (s) => quote(/^[=+\-@\t\r]/.test(String(s ?? '')) ? `'${s}` : String(s ?? ''))
const moneyCell = (cents) => (cents / 100).toFixed(2)

/** 產生結算 CSV。開頭帶 UTF-8 BOM（\uFEFF），Excel 開啟才不會亂碼。 */
export function buildCsv(report) {
  const nameOf = (id) => report.members.find((m) => m.id === id)?.name ?? '（已移除成員）'
  const lines = []
  const add = (...cells) => lines.push(cells.join(','))

  add(textCell('結算結果'), textCell(report.title))
  add(textCell('重算時間'), textCell(formatDateTime(report.generatedAt.getTime())))
  add(textCell('總花費'), moneyCell(report.totalCents))
  add(textCell('消費筆數'), String(report.counts.expenses), textCell(`未計入 ${report.counts.skipped} 筆`))
  add(textCell('尾差規則'), textCell(report.remainderRuleLabel))
  add(textCell('轉帳演算法'), textCell(describeMethod(report.plan)))
  lines.push('')

  add(textCell('每人明細'))
  add('成員', '墊付', '應分攤', '已付出還款', '已收到還款', '淨額（正=應收，負=應付）')
  for (const b of report.balances) {
    add(textCell(b.member.name), moneyCell(b.paid), moneyCell(b.owed), moneyCell(b.sent), moneyCell(b.received), moneyCell(b.net))
  }
  lines.push('')

  add(textCell('建議轉帳（扣除已確認還款後）'))
  add('付款人', '收款人', '金額')
  if (report.transfers.length === 0) add(textCell('（無需轉帳）'))
  for (const t of report.transfers) add(textCell(nameOf(t.from)), textCell(nameOf(t.to)), moneyCell(t.amount))
  lines.push('')

  add(textCell('消費明細'))
  add('品項', '小計', '服務費', '折扣', '含費折後總額', '拆帳模式', '付款人', '參與者', '分攤金額', '備註', '狀態')
  for (const row of report.expenseRows) {
    const e = row.expense
    if (!row.ok) {
      add(textCell(e.title), '', '', '', '', '', '', '', '', textCell(e.note ?? ''), textCell(`未計入：${row.reasons.join('；')}`))
      continue
    }
    const x = row.explain
    add(
      textCell(e.title),
      moneyCell(x.subtotalCents),
      moneyCell(x.feeCents),
      moneyCell(x.discountCents),
      moneyCell(x.totalCents),
      textCell(x.modeLabel),
      textCell(x.payers.map((p) => `${p.name} ${moneyCell(p.cents)}`).join('、')),
      textCell(x.participants.map((p) => p.name).join('、')),
      textCell(x.participants.map((p) => `${p.name} ${moneyCell(p.finalCents)}`).join('、')),
      textCell(e.note ?? ''),
      textCell('正常'),
    )
  }
  if (report.repayments.all.length > 0) {
    lines.push('')
    add(textCell('還款紀錄'))
    add('付款人', '收款人', '金額', '狀態', '建立時間')
    for (const r of report.repayments.all) {
      add(
        textCell(nameOf(r.fromId)),
        textCell(nameOf(r.toId)),
        moneyCell(toCents(r.amount)),
        textCell(r.status === 'confirmed' ? '已確認收到' : '待確認'),
        textCell(formatDateTime(r.createdAt)),
      )
    }
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

export const csvFileName = (now = new Date()) => `結算結果_${formatTimestamp(now)}.csv`
export const backupFileName = (now = new Date()) => `分帳備份_${formatTimestamp(now)}.json`
export const buildBackupJson = (state, now = new Date()) => JSON.stringify(buildBackup(state, now), null, 2)

/** 觸發瀏覽器下載文字檔。 */
export function downloadTextFile(filename, content, mime) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

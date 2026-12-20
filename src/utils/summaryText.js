import { formatMoney, formatPercent } from './money.js'
import { formatDateTime } from './format.js'

/**
 * 產生貼到 LINE 的對帳文字。
 * @param {object} report buildReportData() 的結果（含最新的消費與還款）
 */
export function buildSummaryText(report) {
  const nameOf = (id) => report.members.find((m) => m.id === id)?.name ?? '（已移除）'
  const lines = []
  lines.push(`【${report.title}】帳務摘要`)
  lines.push(`🕒 ${formatDateTime(report.generatedAt.getTime())} 重新計算`)
  lines.push('')
  lines.push(`💰 總花費：${formatMoney(report.totalCents)}（共 ${report.counts.valid} 筆）`)
  lines.push(`👥 成員（${report.members.length} 人）：${report.members.map((m) => m.name).join('、')}`)
  lines.push(`📐 尾差規則：${report.remainderRuleLabel}（最小單位 $0.01，尾差不會讓總額對不上）`)

  if (report.expenseRows.length > 0) {
    lines.push('')
    lines.push('🧾 消費明細')
    for (const row of report.expenseRows) {
      const e = row.expense
      if (!row.ok) {
        lines.push(`• ${e.title}：⚠️ 未計入結算（${row.reasons.join('；')}）`)
        continue
      }
      const x = row.explain
      const parts = [x.modeLabel]
      if (x.feeRate > 0) parts.push(`服務費 ${formatPercent(x.feeRate)} ${formatMoney(x.feeCents)}`)
      if (x.discountCents > 0) parts.push(`折扣 -${formatMoney(x.discountCents)}`)
      const who = x.participants.length === report.members.length ? '全員' : `${x.participants.length} 人`
      const payers = x.payers.map((p) => (x.payers.length > 1 ? `${p.name} ${formatMoney(p.cents)}` : p.name)).join('、')
      lines.push(`• ${e.title} ${formatMoney(x.totalCents)}（${parts.join('，')}）`)
      lines.push(`  ${payers} 付，${who}分攤`)
    }
  }

  lines.push('')
  lines.push('📊 個人淨額（正數＝應收，負數＝應付）')
  for (const b of report.balances) lines.push(`• ${b.member.name}：${formatMoney(b.net, { sign: true })}`)

  const { confirmed, pending, confirmedCents } = report.repayments
  if (confirmed.length > 0 || pending.length > 0) {
    lines.push('')
    lines.push(
      `✅ 還款進度：已確認 ${confirmed.length} 筆 ${formatMoney(confirmedCents)}，結清 ${report.progress.percent}%` +
        (pending.length > 0 ? `；另有 ${pending.length} 筆待收款人確認` : ''),
    )
  }

  lines.push('')
  lines.push('💸 待轉帳')
  if (report.transfers.length === 0) {
    lines.push('大家都已結清，不需要再轉帳 🎉')
  } else {
    report.transfers.forEach((t, i) => {
      lines.push(`${i + 1}. ${nameOf(t.from)} → ${nameOf(t.to)}：${formatMoney(t.amount)}`)
    })
    if (report.plan.method === 'greedy') lines.push('（人數較多，採近似演算法，筆數不一定最少）')
  }
  if (report.counts.skipped > 0) {
    lines.push('')
    lines.push(`⚠️ 有 ${report.counts.skipped} 筆消費資料不完整，未計入以上結算。`)
  }
  lines.push('')
  lines.push('— 由「揪團分帳小幫手」產生')
  return lines.join('\n')
}

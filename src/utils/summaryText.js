import { formatMoney, toCents } from './money.js'

/** 產生適合貼到 LINE 群組的純文字明細。 */
export function buildSummaryText({ title, members, expenses, transfers }) {
  const nameOf = (id) => members.find((m) => m.id === id)?.name ?? '（已移除）'
  const total = expenses.reduce((s, e) => s + toCents(e.amount), 0)
  const lines = []

  lines.push(`【${title || '揪團活動'}】分帳明細`)
  lines.push('')
  lines.push(`💰 總花費：${formatMoney(total)}`)
  lines.push(`👥 成員：${members.length} 人（${members.map((m) => m.name).join('、')}）`)

  if (expenses.length) {
    lines.push('')
    lines.push('🧾 消費紀錄')
    for (const e of expenses) {
      const count = e.participantIds.length
      const who = count === members.length ? '全員' : `${count} 人`
      lines.push(`・${e.title} ${formatMoney(toCents(e.amount))}（${nameOf(e.payerId)} 付，${who}分）`)
    }
  }

  lines.push('')
  lines.push('💸 還款清單')
  if (transfers.length === 0) {
    lines.push('大家都已結清，不需要轉帳 🎉')
  } else {
    transfers.forEach((t, i) => {
      lines.push(`${i + 1}. ${nameOf(t.from)} ➜ ${nameOf(t.to)}：${formatMoney(t.amount)}`)
    })
  }

  lines.push('')
  lines.push('— 由「揪團分帳小幫手」產生')
  return lines.join('\n')
}

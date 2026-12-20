import { computeExpenseSplit, formatMoney, getExpensePayers, toCents } from './money.js'

/**
 * 計算每人墊付、應分攤、已確認還款與淨額（單位：分）。
 * 淨額 > 0 表示應收，< 0 表示應付。
 *
 *   net = paid − owed + sent − received
 *   sent     已確認還款中「我付出去」的金額（還清自己欠的）
 *   received 已確認還款中「我收到」的金額（收回別人欠我的）
 *
 * 無效消費不會被靜默略過：會放進 skippedExpenses 並附上原因。
 * 只有 status === 'confirmed' 的還款會計入，pending 不影響淨額。
 *
 * @returns {{ balances, skippedExpenses, warnings, totalCents, splits }}
 */
export function computeBalances(members, expenses, repayments = [], options = {}) {
  const rule = options.remainderRule ?? 'first'
  const map = new Map(
    members.map((m) => [m.id, { member: m, paid: 0, owed: 0, sent: 0, received: 0, rawNet: 0, net: 0 }]),
  )
  const skippedExpenses = []
  const warnings = []
  const splits = new Map()
  let totalCents = 0

  for (const exp of expenses) {
    const r = computeExpenseSplit(exp, members, rule)
    if (!r.ok) {
      skippedExpenses.push({ expense: exp, reasons: r.errors })
      continue
    }
    splits.set(exp.id, r)
    totalCents += r.totalCents
    for (const [id, c] of r.payerCents) map.get(id).paid += c
    for (const [id, c] of r.shares) map.get(id).owed += c
  }

  for (const rp of repayments) {
    if (!map.has(rp.fromId) || !map.has(rp.toId)) {
      warnings.push({
        code: 'repayment_unknown_member',
        message: '有一筆還款紀錄包含已不存在的成員，未計入結算',
        refId: rp.id,
      })
      continue
    }
    const cents = toCents(rp.amount)
    if (rp.fromId === rp.toId || !Number.isFinite(cents) || cents <= 0) {
      warnings.push({ code: 'repayment_invalid', message: '有一筆還款紀錄的金額或對象不正確，未計入結算', refId: rp.id })
      continue
    }
    if (rp.status !== 'confirmed') continue
    map.get(rp.fromId).sent += cents
    map.get(rp.toId).received += cents
  }

  const balances = members.map((m) => {
    const b = map.get(m.id)
    b.rawNet = b.paid - b.owed
    b.net = b.rawNet + b.sent - b.received
    if (b.net !== 0 && Math.sign(b.net) !== Math.sign(b.rawNet)) {
      warnings.push({
        code: 'over_repaid',
        message: `${m.name} 的已確認還款超過原本的應付（或應收）金額，目前淨額 ${formatMoney(b.net, { sign: true })}，請檢查還款紀錄`,
        refId: m.id,
      })
    }
    return b
  })

  return { balances, skippedExpenses, warnings, totalCents, splits }
}

/** 貪婪法：每次讓最大債務人付給最大債權人。 */
function greedySettle(people) {
  const creditors = people.filter((p) => p.amount > 0).map((p) => ({ ...p }))
  const debtors = people.filter((p) => p.amount < 0).map((p) => ({ ...p, amount: -p.amount }))
  const result = []
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.amount - a.amount)
    debtors.sort((a, b) => b.amount - a.amount)
    const c = creditors[0]
    const d = debtors[0]
    const pay = Math.min(c.amount, d.amount)
    result.push({ from: d.id, to: c.id, amount: pay })
    c.amount -= pay
    d.amount -= pay
    if (c.amount === 0) creditors.shift()
    if (d.amount === 0) debtors.shift()
  }
  return result
}

export const EXACT_LIMIT = 16

/**
 * 最少筆數轉帳，並回報使用的演算法。
 *   exact  非零餘額人數 ≤ 16：以位元遮罩 DP 找出最多個「加總為 0 的子群組」，群組內再用貪婪法
 *   greedy 人數 > 16：整體直接用貪婪法（結果可行但不保證筆數最少）
 *   none   沒有任何人需要轉帳
 *
 * @param {{id: string, amount: number}[]} balances amount 為淨額（分）
 */
export function planTransfers(balances) {
  const people = balances.filter((b) => b.amount !== 0)
  const n = people.length
  if (n === 0) return { transfers: [], method: 'none', participants: 0 }
  if (n > EXACT_LIMIT) return { transfers: greedySettle(people), method: 'greedy', participants: n }

  const size = 1 << n
  const sum = new Float64Array(size) // 以雙精度存加總，避免大金額溢位
  const dp = new Int8Array(size)
  for (let mask = 1; mask < size; mask++) {
    const low = mask & -mask
    const i = 31 - Math.clz32(low)
    sum[mask] = sum[mask ^ low] + people[i].amount
  }
  for (let mask = 1; mask < size; mask++) {
    let best = 0
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        const v = dp[mask ^ (1 << i)]
        if (v > best) best = v
      }
    }
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0)
  }

  // 回溯：沿最佳路徑逐一移除成員，每當剩餘集合加總為 0，就切出一個獨立結清群組
  const groups = []
  let current = []
  let mask = size - 1
  while (mask) {
    const bonus = sum[mask] === 0 ? 1 : 0
    if (bonus && current.length) {
      groups.push(current)
      current = []
    }
    for (let i = 0; i < n; i++) {
      const bit = 1 << i
      if (mask & bit && dp[mask ^ bit] + bonus === dp[mask]) {
        current.push(people[i])
        mask ^= bit
        break
      }
    }
  }
  if (current.length) groups.push(current)
  return { transfers: groups.flatMap(greedySettle), method: 'exact', participants: n }
}

/** 相容舊介面：只回傳轉帳陣列。 */
export const minimizeTransfers = (balances) => planTransfers(balances).transfers

/**
 * 分析移除某成員的影響，並判斷是否必須先阻擋。
 * 阻擋條件（避免整筆帳蒸發或結算失衡）：
 *   1. 他是某些消費的付款人
 *   2. 有與他相關的還款紀錄
 *   3. 他參與「指定金額」模式的消費（移除後指定金額合計會對不上）
 *   4. 他是某筆消費唯一的分攤者
 */
export function analyzeMemberRemoval(memberId, members, expenses, repayments = [], remainderRule = 'first') {
  const paid = []
  const joined = []
  for (const e of expenses) {
    const r = computeExpenseSplit(e, members, remainderRule)
    const totalCents = r.ok ? r.totalCents : toCents(e.amount)
    const payerEntry = getExpensePayers(e, totalCents).find((p) => p.memberId === memberId)
    if (payerEntry) paid.push({ expense: e, cents: toCents(payerEntry.amount), totalCents })
    if (Array.isArray(e.participantIds) && e.participantIds.includes(memberId)) {
      joined.push({
        expense: e,
        shareCents: r.ok ? (r.shares.get(memberId) ?? 0) : 0,
        totalCents,
        sole: e.participantIds.length === 1,
        exact: e.splitMode === 'exact',
      })
    }
  }
  const related = repayments.filter((rp) => rp.fromId === memberId || rp.toId === memberId)
  const repaymentCents = related.reduce((s, rp) => s + (toCents(rp.amount) || 0), 0)

  const blockers = []
  if (paid.length > 0) {
    blockers.push({
      type: 'payer',
      message: `他是 ${paid.length} 筆消費的付款人（共墊付 ${formatMoney(paid.reduce((s, p) => s + p.cents, 0))}）。請先編輯這些消費，改派其他付款人。`,
      expenses: paid.map((p) => p.expense),
    })
  }
  if (related.length > 0) {
    blockers.push({
      type: 'repayment',
      message: `有 ${related.length} 筆與他相關的還款紀錄（合計 ${formatMoney(repaymentCents)}）。請先在「轉帳建議」下方撤銷這些紀錄。`,
      expenses: [],
    })
  }
  const exactOnes = joined.filter((j) => j.exact)
  if (exactOnes.length > 0) {
    blockers.push({
      type: 'exact',
      message: `他參與 ${exactOnes.length} 筆「指定金額」消費，移除後各人金額會對不上小計。請先編輯這些消費。`,
      expenses: exactOnes.map((j) => j.expense),
    })
  }
  const soleOnes = joined.filter((j) => j.sole && !j.exact)
  if (soleOnes.length > 0) {
    blockers.push({
      type: 'sole',
      message: `他是 ${soleOnes.length} 筆消費唯一的分攤者，移除後這些消費將沒有人分攤。請先編輯或刪除這些消費。`,
      expenses: soleOnes.map((j) => j.expense),
    })
  }

  return {
    paidCount: paid.length,
    paidCents: paid.reduce((s, p) => s + p.cents, 0),
    joinedCount: joined.length,
    joinedTotalCents: joined.reduce((s, j) => s + j.totalCents, 0),
    ownShareCents: joined.reduce((s, j) => s + j.shareCents, 0),
    repaymentCount: related.length,
    repaymentCents,
    hasRelations: paid.length > 0 || joined.length > 0 || related.length > 0,
    blockers,
    canRemove: blockers.length === 0,
  }
}

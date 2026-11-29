import { splitAmount, toCents } from './money.js'

/**
 * 計算每位成員的總墊付、總應付與淨餘額（單位：分）。
 * 淨餘額 > 0：應收；< 0：應付。
 */
export function computeBalances(members, expenses) {
  const map = new Map(members.map((m) => [m.id, { member: m, paid: 0, owed: 0, net: 0 }]))

  for (const exp of expenses) {
    const cents = toCents(exp.amount)
    const participants = members
      .map((m) => m.id)
      .filter((id) => exp.participantIds.includes(id))
    if (!map.has(exp.payerId) || participants.length === 0) continue

    map.get(exp.payerId).paid += cents
    for (const [id, share] of splitAmount(cents, participants)) {
      map.get(id).owed += share
    }
  }

  return members.map((m) => {
    const b = map.get(m.id)
    return { ...b, net: b.paid - b.owed }
  })
}

/** 貪婪法：每次讓「欠最多的人」還給「應收最多的人」。 */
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

const EXACT_LIMIT = 16

/**
 * 最小轉帳次數演算法。
 *
 * 若有 n 位非零餘額的成員，能拆成 k 個「總和為 0 的子群組」，
 * 則最少只需要 n - k 筆轉帳。人數不多時（≤ 16）以位元 DP 找出
 * 最多的零和群組，再於各群組內用貪婪法配對；人數更多時退回貪婪法。
 *
 * @param {{id: string, amount: number}[]} balances amount 為淨餘額（分）
 * @returns {{from: string, to: string, amount: number}[]}
 */
export function minimizeTransfers(balances) {
  const people = balances.filter((b) => b.amount !== 0)
  const n = people.length
  if (n === 0) return []
  if (n > EXACT_LIMIT) return greedySettle(people)

  const size = 1 << n
  const sum = new Int32Array(size)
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

  // 回溯：沿著最佳路徑逐一移除成員，每遇到零和遮罩即切出一個群組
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

  return groups.flatMap(greedySettle)
}

import { describe, expect, it } from 'vitest'
import { analyzeMemberRemoval, computeBalances, EXACT_LIMIT, minimizeTransfers, planTransfers } from '../settle.js'

const members = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
  { id: 'c', name: 'C' },
]
const netSum = (balances) => balances.reduce((s, b) => s + b.net, 0)

const expense = (over = {}) => ({
  id: 'e1',
  title: '晚餐',
  amount: 300,
  splitMode: 'equal',
  payers: [
    { memberId: 'a', amount: 200 },
    { memberId: 'b', amount: 100 },
  ],
  participantIds: ['a', 'b', 'c'],
  feeRate: 0,
  discount: 0,
  ...over,
})

describe('多人共同墊付與已確認還款', () => {
  it('多人墊付：總淨額為 0，各人淨額正確', () => {
    const { balances, skippedExpenses, warnings, totalCents } = computeBalances(members, [expense()], [])
    expect(skippedExpenses).toEqual([])
    expect(warnings).toEqual([])
    expect(totalCents).toBe(30000)
    expect(balances.map((b) => b.paid)).toEqual([20000, 10000, 0])
    expect(balances.map((b) => b.net)).toEqual([10000, 0, -10000])
    expect(netSum(balances)).toBe(0)
  })

  it('已確認還款納入淨額：付款方淨額增加、收款方扣抵，總和仍為 0', () => {
    const repayments = [{ id: 'r1', fromId: 'c', toId: 'a', amount: 40, status: 'confirmed', createdAt: 1 }]
    const { balances, warnings } = computeBalances(members, [expense()], repayments)
    expect(warnings).toEqual([])
    expect(balances.map((b) => b.net)).toEqual([6000, 0, -6000])
    expect(balances[2]).toMatchObject({ sent: 4000, rawNet: -10000 })
    expect(balances[0]).toMatchObject({ received: 4000, rawNet: 10000 })
    expect(netSum(balances)).toBe(0)
  })

  it('還清後所有人淨額為 0，且不需要再轉帳', () => {
    const repayments = [{ id: 'r1', fromId: 'c', toId: 'a', amount: 100, status: 'confirmed', createdAt: 1 }]
    const { balances } = computeBalances(members, [expense()], repayments)
    expect(balances.map((b) => b.net)).toEqual([0, 0, 0])
    expect(planTransfers(balances.map((b) => ({ id: b.member.id, amount: b.net }))).transfers).toEqual([])
  })

  it('待確認（pending）的還款不影響淨額', () => {
    const repayments = [{ id: 'r1', fromId: 'c', toId: 'a', amount: 100, status: 'pending', createdAt: 1 }]
    const { balances } = computeBalances(members, [expense()], repayments)
    expect(balances.map((b) => b.net)).toEqual([10000, 0, -10000])
  })

  it('還款超過應付時給出警告，總和仍為 0', () => {
    const repayments = [{ id: 'r1', fromId: 'c', toId: 'a', amount: 150, status: 'confirmed', createdAt: 1 }]
    const { balances, warnings } = computeBalances(members, [expense()], repayments)
    expect(netSum(balances)).toBe(0)
    expect(warnings.map((w) => w.code)).toContain('over_repaid')
  })

  it('包含不存在成員的還款不計入，並提出警告', () => {
    const repayments = [{ id: 'r1', fromId: 'ghost', toId: 'a', amount: 50, status: 'confirmed', createdAt: 1 }]
    const { balances, warnings } = computeBalances(members, [expense()], repayments)
    expect(warnings[0].code).toBe('repayment_unknown_member')
    expect(netSum(balances)).toBe(0)
    expect(balances[0].net).toBe(10000)
  })

  it('含服務費與折扣的多人墊付總和為 0', () => {
    const e = expense({
      amount: 100,
      feeRate: 10,
      discount: 5.55,
      payers: [
        { memberId: 'a', amount: 50 },
        { memberId: 'c', amount: 54.45 },
      ],
    })
    const { balances, totalCents } = computeBalances(members, [e], [], { remainderRule: 'largest' })
    expect(totalCents).toBe(10445)
    expect(netSum(balances)).toBe(0)
  })
})

describe('無效消費不再被靜默略過', () => {
  it('回傳 skippedExpenses 與原因，其他消費照常計算', () => {
    const bad = expense({ id: 'bad', title: '壞帳', payers: [{ memberId: 'a', amount: 10 }] })
    const noPayer = expense({ id: 'nopayer', payers: [] })
    const { balances, skippedExpenses, totalCents } = computeBalances(members, [expense(), bad, noPayer], [])
    expect(skippedExpenses.map((s) => s.expense.id)).toEqual(['bad', 'nopayer'])
    expect(skippedExpenses[0].reasons[0]).toMatch(/墊付總額/)
    expect(skippedExpenses[1].reasons).toContain('請選擇付款人')
    expect(totalCents).toBe(30000)
    expect(netSum(balances)).toBe(0)
  })
})

describe('債務簡化', () => {
  const applyTransfers = (nets, transfers) => {
    const left = new Map(nets.map((n) => [n.id, n.amount]))
    for (const t of transfers) {
      left.set(t.from, left.get(t.from) + t.amount) // 付款者的負債減少
      left.set(t.to, left.get(t.to) - t.amount)
    }
    return [...left.values()]
  }

  it('結果轉帳後每個人都歸零，且筆數最少', () => {
    const nets = [
      { id: 'a', amount: 1000 },
      { id: 'b', amount: -1000 },
      { id: 'c', amount: 500 },
      { id: 'd', amount: -500 },
    ]
    const plan = planTransfers(nets)
    expect(plan.method).toBe('exact')
    expect(plan.transfers).toHaveLength(2) // 貪婪法會是 3 筆
    expect(applyTransfers(nets, plan.transfers).every((v) => v === 0)).toBe(true)
  })

  it('一般情況：轉帳總和使所有人歸零', () => {
    const nets = [
      { id: 'a', amount: 7350 },
      { id: 'b', amount: -1234 },
      { id: 'c', amount: -2200 },
      { id: 'd', amount: 410 },
      { id: 'e', amount: -4326 },
    ]
    const transfers = minimizeTransfers(nets)
    expect(applyTransfers(nets, transfers).every((v) => v === 0)).toBe(true)
    expect(transfers.length).toBeLessThanOrEqual(4)
  })

  it('超過 16 人時退回貪婪法，不會出錯且仍歸零', () => {
    const n = EXACT_LIMIT + 4
    const nets = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, amount: 0 }))
    for (let i = 0; i < n - 1; i++) {
      nets[i].amount = (i % 2 === 0 ? 1 : -1) * (100 + i * 7)
    }
    nets[n - 1].amount = -nets.slice(0, n - 1).reduce((s, x) => s + x.amount, 0)
    expect(nets.reduce((s, x) => s + x.amount, 0)).toBe(0)

    const plan = planTransfers(nets)
    expect(plan.method).toBe('greedy')
    expect(plan.participants).toBe(n)
    expect(plan.transfers.length).toBeGreaterThan(0)
    expect(applyTransfers(nets, plan.transfers).every((v) => v === 0)).toBe(true)
  })

  it('剛好 16 人仍使用精確演算法', () => {
    const nets = Array.from({ length: 16 }, (_, i) => ({ id: `p${i}`, amount: i % 2 === 0 ? 100 : -100 }))
    const plan = planTransfers(nets)
    expect(plan.method).toBe('exact')
    expect(plan.transfers).toHaveLength(8)
  })

  it('沒有人需要轉帳時回傳 none', () => {
    expect(planTransfers([{ id: 'a', amount: 0 }])).toEqual({ transfers: [], method: 'none', participants: 0 })
  })
})

describe('移除成員影響分析', () => {
  it('付款人與還款相關者會被阻擋，並列出筆數與金額', () => {
    const repayments = [{ id: 'r1', fromId: 'c', toId: 'a', amount: 40, status: 'pending', createdAt: 1 }]
    const info = analyzeMemberRemoval('a', members, [expense()], repayments)
    expect(info.canRemove).toBe(false)
    expect(info.paidCount).toBe(1)
    expect(info.paidCents).toBe(20000)
    expect(info.joinedCount).toBe(1)
    expect(info.repaymentCount).toBe(1)
    expect(info.blockers.map((b) => b.type)).toEqual(['payer', 'repayment'])
  })

  it('只有分攤（平均模式）可以在確認後移除', () => {
    const info = analyzeMemberRemoval('c', members, [expense()], [])
    expect(info.canRemove).toBe(true)
    expect(info.joinedCount).toBe(1)
    expect(info.joinedTotalCents).toBe(30000)
    expect(info.ownShareCents).toBe(10000)
  })

  it('指定金額消費與唯一分攤者會被阻擋', () => {
    const exact = expense({ splitMode: 'exact', exactAmounts: { a: 100, b: 100, c: 100 } })
    expect(analyzeMemberRemoval('c', members, [exact], []).blockers.map((b) => b.type)).toEqual(['exact'])
    const sole = expense({ id: 'e2', participantIds: ['c'] })
    expect(analyzeMemberRemoval('c', members, [sole], []).blockers.map((b) => b.type)).toEqual(['sole'])
  })
})

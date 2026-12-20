import { describe, expect, it } from 'vitest'
import { computeExpenseSplit, explainExpenseSplit, splitAmount } from '../money.js'

const members = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
  { id: 'c', name: 'C' },
]
const sum = (map) => [...map.values()].reduce((s, v) => s + v, 0)
const obj = (map) => Object.fromEntries(map)

const base = (over = {}) => ({
  id: 'e',
  title: '測試',
  amount: 100,
  splitMode: 'equal',
  payers: [{ memberId: 'a', amount: 100 }],
  participantIds: ['a', 'b', 'c'],
  feeRate: 0,
  discount: 0,
  ...over,
})

describe('平均拆帳除不盡的尾差', () => {
  it('first：尾差給名單靠前者（與舊版 splitAmount 相同）', () => {
    const r = computeExpenseSplit(base(), members, 'first')
    expect(r.ok).toBe(true)
    expect(obj(r.shares)).toEqual({ a: 3334, b: 3333, c: 3333 })
    expect(sum(r.shares)).toBe(10000)
    expect(obj(splitAmount(10000, ['a', 'b', 'c']))).toEqual(obj(r.shares))
  })

  it('payer：尾差由主要墊付人吸收', () => {
    const e = base({ payers: [{ memberId: 'c', amount: 100 }] })
    const r = computeExpenseSplit(e, members, 'payer')
    expect(obj(r.shares)).toEqual({ a: 3333, b: 3333, c: 3334 })
    expect(sum(r.shares)).toBe(10000)
  })

  it('payer：主要墊付人沒有參與分攤時退回名單順序，總和仍相等', () => {
    const e = base({ payers: [{ memberId: 'c', amount: 100 }], participantIds: ['a', 'b'], amount: 100.01 })
    e.payers[0].amount = 100.01
    const r = computeExpenseSplit(e, members, 'payer')
    expect(r.ok).toBe(true)
    expect(r.fellBack).toBe(true)
    expect(sum(r.shares)).toBe(10001)
    expect(obj(r.shares)).toEqual({ a: 5001, b: 5000 })
  })

  it('largest：尾差由分攤金額最大者吸收', () => {
    const e = base({ splitMode: 'weight', weights: { a: 1, b: 1, c: 2 }, amount: 100.01, payers: [{ memberId: 'a', amount: 100.01 }] })
    const largest = computeExpenseSplit(e, members, 'largest')
    const first = computeExpenseSplit(e, members, 'first')
    expect(obj(largest.shares)).toEqual({ a: 2500, b: 2500, c: 5001 })
    expect(obj(first.shares)).toEqual({ a: 2501, b: 2500, c: 5000 })
    expect(sum(largest.shares)).toBe(10001)
    expect(sum(first.shares)).toBe(10001)
  })

  it('三種規則下各種金額與人數，總和都等於應付總額', () => {
    const rules = ['first', 'payer', 'largest']
    for (const rule of rules) {
      for (const amount of [0.01, 0.07, 1, 99.99, 100, 1234.56, 10000000]) {
        for (const ids of [['a'], ['a', 'b'], ['a', 'b', 'c']]) {
          const e = base({ amount, participantIds: ids, payers: [{ memberId: 'b', amount }] })
          const r = computeExpenseSplit(e, members, rule)
          expect(r.ok, `${rule} ${amount} ${ids}`).toBe(true)
          expect(sum(r.shares)).toBe(r.totalCents)
        }
      }
    }
  })
})

describe('服務費與折扣等比例攤提', () => {
  it('10% 服務費與折扣：總和 = 含費折後總額', () => {
    const e = base({ amount: 100, feeRate: 10, discount: 5.55, payers: [{ memberId: 'a', amount: 104.45 }] })
    const r = computeExpenseSplit(e, members, 'first')
    expect(r.ok).toBe(true)
    expect(r.subtotalCents).toBe(10000)
    expect(r.feeCents).toBe(1000)
    expect(r.discountCents).toBe(555)
    expect(r.totalCents).toBe(10445)
    expect(sum(r.shares)).toBe(10445)
    expect(sum(r.payerCents)).toBe(10445)
  })

  it('指定金額 + 服務費：依各人指定金額的比例攤提', () => {
    const e = base({
      splitMode: 'exact',
      amount: 100,
      feeRate: 10,
      exactAmounts: { a: 50, b: 30, c: 20 },
      payers: [{ memberId: 'a', amount: 110 }],
    })
    const r = computeExpenseSplit(e, members)
    expect(obj(r.shares)).toEqual({ a: 5500, b: 3300, c: 2200 })
  })

  it('權重 + 服務費 + 折扣：總和相等', () => {
    const e = base({
      splitMode: 'weight',
      amount: 333.33,
      feeRate: 10,
      discount: 12.34,
      weights: { a: 2, b: 1, c: 1 },
      payers: [{ memberId: 'a', amount: 354.32 }],
    })
    const r = computeExpenseSplit(e, members, 'largest')
    expect(r.ok).toBe(true)
    expect(r.totalCents).toBe(33333 + 3333 - 1234)
    expect(sum(r.shares)).toBe(r.totalCents)
  })
})

describe('指定金額與比例權重', () => {
  it('exact：合計等於小計時通過', () => {
    const e = base({ splitMode: 'exact', exactAmounts: { a: 70, b: 20, c: 10 } })
    const r = computeExpenseSplit(e, members)
    expect(r.ok).toBe(true)
    expect(obj(r.shares)).toEqual({ a: 7000, b: 2000, c: 1000 })
  })

  it('exact：合計不等於小計時回報繁體中文錯誤', () => {
    const e = base({ splitMode: 'exact', exactAmounts: { a: 70, b: 20, c: 5 } })
    const r = computeExpenseSplit(e, members)
    expect(r.ok).toBe(false)
    expect(r.errors.join()).toMatch(/指定金額合計 \$95 與小計 \$100 不符（尚差 \$5）/)
    expect(r.shares.size).toBe(0)
  })

  it('weight：2:1:1 依比例分配', () => {
    const e = base({ splitMode: 'weight', weights: { a: 2, b: 1, c: 1 } })
    const r = computeExpenseSplit(e, members)
    expect(obj(r.shares)).toEqual({ a: 5000, b: 2500, c: 2500 })
  })

  it('weight：權重為 0 或負數時回報錯誤', () => {
    const e = base({ splitMode: 'weight', weights: { a: 0, b: 1, c: -1 } })
    const r = computeExpenseSplit(e, members)
    expect(r.ok).toBe(false)
    expect(r.errors).toContain('A 的權重必須大於 0')
    expect(r.errors).toContain('C 的權重必須大於 0')
  })
})

describe('驗證錯誤（阻擋送出的原因）', () => {
  const errorsOf = (over) => computeExpenseSplit(base(over), members).errors.join('｜')

  it('總額小於等於 0', () => {
    expect(errorsOf({ amount: 0 })).toMatch(/小計必須大於 0/)
    expect(errorsOf({ amount: -5 })).toMatch(/小計必須大於 0/)
    expect(errorsOf({ amount: 50, discount: 80, payers: [{ memberId: 'a', amount: 1 }] })).toMatch(/折扣後總額必須大於 0/)
  })

  it('墊付總額與含費折後總額不符', () => {
    const msg = errorsOf({ payers: [{ memberId: 'a', amount: 60 }, { memberId: 'b', amount: 30 }] })
    expect(msg).toMatch(/墊付總額 \$90 與含費折後總額 \$100 不符（尚差 \$10）/)
  })

  it('沒有付款人、沒有參與者', () => {
    expect(errorsOf({ payers: [] })).toMatch(/請選擇付款人/)
    expect(errorsOf({ participantIds: [] })).toMatch(/沒有任何分攤者/)
  })

  it('服務費率與折扣超出範圍', () => {
    expect(errorsOf({ feeRate: 150 })).toMatch(/服務費率/)
    expect(errorsOf({ discount: -1 })).toMatch(/折扣金額不可為負數/)
  })

  it('付款人不存在或重複', () => {
    expect(errorsOf({ payers: [{ memberId: 'zzz', amount: 100 }] })).toMatch(/付款人不存在/)
    expect(errorsOf({ payers: [{ memberId: 'a', amount: 50 }, { memberId: 'a', amount: 50 }] })).toMatch(/重複/)
  })
})

describe('explainExpenseSplit 算式說明', () => {
  it('列出小計、服務費、折扣、總額、每人比例與尾差歸屬', () => {
    const e = base({ amount: 100, feeRate: 10, discount: 5.55, payers: [{ memberId: 'a', amount: 104.45 }] })
    const x = explainExpenseSplit(e, members, 'first')
    expect(x.ok).toBe(true)
    expect(x.totalCents).toBe(10445)
    expect(x.formula).toBe('小計 $100 + 服務費 $10（10%） − 折扣 $5.55 = $104.45')
    expect(x.steps.map((s) => s.key)).toEqual(['subtotal', 'fee', 'discount', 'total', 'ratio', 'shares', 'remainder', 'final'])
    expect(x.participants.map((p) => p.finalCents)).toEqual([3482, 3482, 3481])
    expect(x.participants.reduce((s, p) => s + p.finalCents, 0)).toBe(10445)
    expect(x.remainder.cents).toBe(2)
    expect(x.remainder.assignedTo.map((a) => a.name)).toEqual(['A', 'B'])
  })

  it('無法計算時回傳原因而不丟例外', () => {
    const x = explainExpenseSplit(base({ amount: 0 }), members, 'first')
    expect(x.ok).toBe(false)
    expect(x.steps[0].detail).toMatch(/小計必須大於 0/)
  })
})

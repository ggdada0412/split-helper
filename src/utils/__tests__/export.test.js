import { describe, expect, it } from 'vitest'
import { backupFileName, buildCsv, buildReportData, csvFileName, describeMethod } from '../export.js'
import { buildSummaryText } from '../summaryText.js'

const members = [
  { id: 'a', name: 'A' },
  { id: 'b', name: '=B' },
  { id: 'c', name: 'C,逗號' },
]
const expenses = [
  {
    id: 'e1',
    title: '火鍋',
    amount: 100,
    splitMode: 'equal',
    payers: [{ memberId: 'a', amount: 104.45 }],
    participantIds: ['a', 'b', 'c'],
    feeRate: 10,
    discount: 5.55,
    note: '含"引號"',
  },
  { id: 'e2', title: '壞帳', amount: 0, splitMode: 'equal', payers: [], participantIds: ['a'], feeRate: 0, discount: 0 },
]
const now = new Date(2026, 4, 1, 9, 5)

describe('結算報表、CSV 與 LINE 文字', () => {
  const report = buildReportData({
    title: '五月聚餐',
    members,
    expenses,
    repayments: [{ id: 'r1', fromId: 'c', toId: 'a', amount: 10, status: 'confirmed', createdAt: 1 }],
    settings: { remainderRule: 'first' },
    now,
  })

  it('報表依目前資料重算：總額、筆數、略過項目、轉帳與進度', () => {
    expect(report.totalCents).toBe(10445)
    expect(report.counts).toEqual({ expenses: 2, valid: 1, skipped: 1 })
    expect(report.skippedExpenses[0].expense.id).toBe('e2')
    expect(report.balances.reduce((s, b) => s + b.net, 0)).toBe(0)
    expect(report.plan.method).toBe('exact')
    expect(report.progress.percent).toBeGreaterThan(0)
    expect(describeMethod(report.plan)).toMatch(/精確演算法/)
    expect(describeMethod({ method: 'greedy', participants: 20 })).toMatch(/貪婪近似法.*20 人/)
  })

  it('CSV 開頭有 UTF-8 BOM，使用 CRLF，並正確跳脫逗號、引號與公式字元', () => {
    const csv = buildCsv(report)
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv).toContain('\r\n')
    expect(csv).toContain("'=B") // 以 = 開頭的名稱被加上單引號，避免 Excel 當成公式
    expect(csv).toContain('"C,逗號"')
    expect(csv).toContain('"含""引號"""')
    expect(csv).toContain('未計入：')
    expect(csv).toContain('104.45')
  })

  it('檔名格式為 結算結果_YYYYMMDD_HHMM.csv', () => {
    expect(csvFileName(now)).toBe('結算結果_20260501_0905.csv')
    expect(backupFileName(now)).toBe('分帳備份_20260501_0905.json')
  })

  it('LINE 對帳文字包含服務費、折扣、拆帳模式、還款進度與尾差規則', () => {
    const text = buildSummaryText(report)
    expect(text).toContain('【五月聚餐】帳務摘要')
    expect(text).toContain('平均分攤')
    expect(text).toContain('服務費 10%')
    expect(text).toContain('折扣 -$5.55')
    expect(text).toContain('還款進度：已確認 1 筆')
    expect(text).toContain('尾差規則：名單靠前者')
    expect(text).toContain('未計入結算')
  })
})

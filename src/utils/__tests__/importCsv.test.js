import { describe, expect, it } from 'vitest'
import {
  buildImportPlan,
  buildSampleCsv,
  decodeCsvBuffer,
  detectColumnMapping,
  draftToExpense,
  parseAmount,
  parseCsv,
  validateCsvFile,
} from '../importCsv.js'

const members = [
  { id: 'a', name: '小明', aliases: ['阿明'] },
  { id: 'b', name: '小華' },
  { id: 'c', name: 'Amy' },
]
let n = 0
const makeId = () => `id${++n}`

const plan = (text) => {
  const rows = parseCsv(text)
  return buildImportPlan({ rows, mapping: detectColumnMapping(rows[0]), members, now: 1000, makeId })
}

describe('CSV 解析', () => {
  it('支援逗號與雙引號、跳脫引號、欄位內換行、CRLF 與 BOM', () => {
    const text = '\uFEFF品項,金額,備註\r\n"晚餐, 火鍋",1200,"他說""好""\n第二行"\r\n計程車,350,\r\n'
    expect(parseCsv(text)).toEqual([
      ['品項', '金額', '備註'],
      ['晚餐, 火鍋', '1200', '他說"好"\n第二行'],
      ['計程車', '350', ''],
    ])
  })

  it('自動辨識分號分隔', () => {
    expect(parseCsv('a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })

  it('金額容許貨幣符號與千分位，異常值回傳 null', () => {
    expect(parseAmount('$1,200')).toBe(1200)
    expect(parseAmount('１２００元')).toBe(1200)
    expect(parseAmount('12.5')).toBe(12.5)
    for (const bad of ['', 'abc', '-5', '0', '1e3', '99999999999']) expect(parseAmount(bad)).toBeNull()
  })

  it('檢查副檔名、空檔與過大檔案', () => {
    expect(validateCsvFile({ name: 'a.txt', size: 10 })).toMatch(/\.csv/)
    expect(validateCsvFile({ name: 'a.csv', size: 0 })).toMatch(/空/)
    expect(validateCsvFile({ name: 'a.CSV', size: 10 })).toBeNull()
    expect(validateCsvFile({ name: 'a.csv', size: 99 * 1024 * 1024 })).toMatch(/太大/)
  })

  it('UTF-8 檔案可正確解碼', () => {
    const bytes = new TextEncoder().encode('\uFEFF品項,金額\r\n火鍋,100')
    const { text, encoding } = decodeCsvBuffer(bytes.buffer)
    expect(encoding).toBe('utf-8')
    expect(parseCsv(text)[1]).toEqual(['火鍋', '100'])
  })
})

describe('逐列檢查：問題列進入 pendingIssues，不中斷整批', () => {
  it('正常列直接可匯入，含引號逗號的品項保持完整', () => {
    const { ready, issues } = plan('品項,金額,付款人,參與者,備註\r\n"晚餐, 火鍋",1200,小明,"小明、小華、Amy",好吃')
    expect(issues).toEqual([])
    expect(ready).toHaveLength(1)
    expect(ready[0].expense).toMatchObject({
      title: '晚餐, 火鍋',
      amount: 1200,
      splitMode: 'equal',
      payers: [{ memberId: 'a', amount: 1200 }],
      participantIds: ['a', 'b', 'c'],
      note: '好吃',
    })
  })

  it('缺付款人、缺參與者、未知成員、金額異常各自成為待確認事項，其餘列照常匯入', () => {
    const text = [
      '品項,金額,付款人,參與者,備註,服務費%',
      '早餐,100,小明,全員,,',
      '午餐,200,,小明、小華,,',
      '下午茶,300,小華,,,',
      '晚餐,400,小明,"小明、路人甲、路人乙",,',
      '宵夜,abc,小華,小華,,',
      '計程車,500,阿明,小明,,',
    ].join('\r\n')
    const { ready, issues, rowCount } = plan(text)
    expect(rowCount).toBe(6)
    expect(ready.map((r) => r.expense.title)).toEqual(['早餐', '計程車']) // 阿明 是 小明 的別名
    expect(ready[1].expense.payers[0].memberId).toBe('a')
    expect(issues).toHaveLength(4)

    const types = (i) => issues[i].reasons.map((r) => r.type)
    expect(types(0)).toEqual(['missing_payer'])
    expect(types(1)).toEqual(['missing_participants'])
    expect(types(2)).toEqual(['unknown_member'])
    expect(issues[2].reasons[0].names).toEqual(['路人甲', '路人乙'])
    expect(types(3)).toEqual(['bad_amount'])
    expect(issues.every((i) => i.status === 'open' && i.source === 'csv')).toBe(true)
    expect(issues[0].row).toBe(3)
    expect(issues[0].draft).toMatchObject({ title: '午餐', amount: 200, participantNames: ['小明', '小華'] })
  })

  it('含服務費的列要求使用者確認', () => {
    const { ready, issues } = plan('品項,金額,付款人,參與者,服務費%\r\n火鍋,1000,小明,全員,10')
    expect(ready).toEqual([])
    expect(issues[0].reasons.map((r) => r.type)).toEqual(['fee_unconfirmed'])
    expect(issues[0].draft.feeRate).toBe(10)
  })

  it('一列同時有多個問題時全部列出，空白列被略過', () => {
    const { issues, blankCount } = plan('品項,金額,付款人,參與者\r\n,,,\r\n壞帳,-3,,')
    expect(blankCount).toBe(1)
    expect(issues).toHaveLength(1)
    expect(issues[0].reasons.map((r) => r.type)).toEqual(['bad_amount', 'missing_payer', 'missing_participants'])
  })

  it('確認修正：草稿 + 使用者選擇 -> 付款金額自動等於含費總額', () => {
    const { issues } = plan('品項,金額,付款人,參與者,服務費%\r\n火鍋,1000,小明,全員,10')
    const { expense, errors } = draftToExpense(issues[0].draft, { payerId: 'a', participantIds: ['a', 'b', 'c'], members })
    expect(errors).toEqual([])
    expect(expense.feeRate).toBe(10)
    expect(expense.payers).toEqual([{ memberId: 'a', amount: 1100 }])
  })

  it('範例 CSV 用現有成員名稱時可直接匯入', () => {
    const rows = parseCsv(buildSampleCsv(members))
    const { ready, issues } = buildImportPlan({ rows, mapping: detectColumnMapping(rows[0]), members, makeId })
    expect(ready.length + issues.length).toBe(3)
    expect(ready.map((r) => r.expense.title)).toEqual(['計程車', '早餐'])
    expect(issues).toHaveLength(1) // 「晚餐, 火鍋」含服務費 10%，需確認
    expect(issues[0].reasons[0].type).toBe('fee_unconfirmed')
  })
})

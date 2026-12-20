import { describe, expect, it } from 'vitest'
import { migrateState, parseBackup, removeMemberFromState, createInitialState, STORAGE_KEY_V1, STORAGE_KEY_V2 } from '../schema.js'
import { readPersisted } from '../../hooks/useLocalStorage.js'
import { computeBalances } from '../settle.js'

const v1 = () => ({
  title: '花蓮旅遊',
  members: [
    { id: 'm1', name: '小明', color: 0 },
    { id: 'm2', name: '小華', color: 1 },
    { id: 'm3', name: '小美', color: 2 },
  ],
  expenses: [
    { id: 'e1', title: '晚餐', amount: 300, payerId: 'm1', participantIds: ['m1', 'm2', 'm3'], createdAt: 1700000000000 },
    { id: 'e2', title: '計程車', amount: 100, payerId: 'm2', participantIds: ['m1', 'm2', 'm3'], createdAt: 1700000100000 },
  ],
})

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
  }
}

describe('v1 -> v2 資料遷移', () => {
  it('保留所有成員與消費，並補上 v2 預設欄位', () => {
    const input = v1()
    const snapshot = JSON.stringify(input)
    const out = migrateState(input)

    expect(JSON.stringify(input)).toBe(snapshot) // 純函式：不修改輸入
    expect(out.schemaVersion).toBe(2)
    expect(out.title).toBe('花蓮旅遊')
    expect(out.members.map((m) => [m.id, m.name, m.color])).toEqual([
      ['m1', '小明', 0],
      ['m2', '小華', 1],
      ['m3', '小美', 2],
    ])
    expect(out.settings).toEqual({ remainderRule: 'first', theme: 'light', devMode: false })
    expect(out.repayments).toEqual([])
    expect(out.pendingIssues).toEqual([])
    expect(out.expenses).toHaveLength(2)

    const e1 = out.expenses[0]
    expect(e1).toMatchObject({
      id: 'e1',
      title: '晚餐',
      amount: 300,
      splitMode: 'equal',
      payers: [{ memberId: 'm1', amount: 300 }],
      participantIds: ['m1', 'm2', 'm3'],
      feeRate: 0,
      discount: 0,
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
    })
    expect('payerId' in e1).toBe(false)
  })

  it('遷移前後的結算結果一致（v1 平均拆分、尾差靠前）', () => {
    const out = migrateState(v1())
    const { balances, skippedExpenses } = computeBalances(out.members, out.expenses, out.repayments)
    expect(skippedExpenses).toEqual([])
    // 小明付 300、小華付 100，三人平均分攤 400：每人 133.34 / 133.33 / 133.33（尾差給名單靠前者）
    expect(balances.map((b) => b.owed)).toEqual([13334, 13333, 13333])
    expect(balances.map((b) => b.net)).toEqual([30000 - 13334, 10000 - 13333, -13333])
    expect(balances.reduce((s, b) => s + b.net, 0)).toBe(0)
  })

  it('v2 資料重複遷移結果不變（冪等）', () => {
    const once = migrateState(v1())
    expect(migrateState(once)).toEqual(once)
  })

  it('格式錯誤或版本過新時丟出錯誤，而不是回傳壞資料', () => {
    expect(() => migrateState(null)).toThrow()
    expect(() => migrateState([])).toThrow()
    expect(() => migrateState({ members: 'x', expenses: [] })).toThrow()
    expect(() => migrateState({ schemaVersion: 99, members: [], expenses: [] })).toThrow(/版本/)
  })

  it('略過格式不正確的項目，但不影響其他資料', () => {
    const raw = v1()
    raw.expenses.push({ title: '沒有 id' }, null)
    const out = migrateState(raw)
    expect(out.expenses.map((e) => e.id)).toEqual(['e1', 'e2'])
  })
})

describe('讀取儲存空間（遷移與損壞防護）', () => {
  const opts = { legacyKey: STORAGE_KEY_V1, migrate: migrateState }

  it('只有 v1 時升級為 v2，且 v1 原文不被改動', () => {
    const raw = JSON.stringify(v1())
    const storage = fakeStorage({ [STORAGE_KEY_V1]: raw })
    const r = readPersisted(storage, STORAGE_KEY_V2, createInitialState(), opts)
    expect(r.status).toBe('migrated')
    expect(r.value.schemaVersion).toBe(2)
    expect(r.value.expenses).toHaveLength(2)
    expect(storage.data.get(STORAGE_KEY_V1)).toBe(raw)
  })

  it('v2 存在時優先使用 v2', () => {
    const v2 = migrateState(v1())
    v2.title = '已是 v2'
    const storage = fakeStorage({ [STORAGE_KEY_V1]: JSON.stringify(v1()), [STORAGE_KEY_V2]: JSON.stringify(v2) })
    const r = readPersisted(storage, STORAGE_KEY_V2, createInitialState(), opts)
    expect(r.status).toBe('ok')
    expect(r.value.title).toBe('已是 v2')
  })

  it('v2 損毀：不丟例外、備份原文，並改用 v1 還原', () => {
    const storage = fakeStorage({ [STORAGE_KEY_V1]: JSON.stringify(v1()), [STORAGE_KEY_V2]: '{壞掉的 json' })
    const r = readPersisted(storage, STORAGE_KEY_V2, createInitialState(), opts)
    expect(r.status).toBe('recovered')
    expect(r.error).toMatch(/無法讀取/)
    expect(r.value.members).toHaveLength(3)
    const backupKey = [...storage.data.keys()].find((k) => k.startsWith(`${STORAGE_KEY_V2}:corrupt-`))
    expect(storage.data.get(backupKey)).toBe('{壞掉的 json')
  })

  it('v2 損毀且沒有 v1：回傳空白狀態與錯誤訊息，不白屏', () => {
    const storage = fakeStorage({ [STORAGE_KEY_V2]: 'not json' })
    const r = readPersisted(storage, STORAGE_KEY_V2, createInitialState(), opts)
    expect(r.status).toBe('error')
    expect(r.error).toBeTruthy()
    expect(r.value.members).toEqual([])
  })

  it('沒有 storage（無痕模式等）時提示而不丟例外', () => {
    const r = readPersisted(null, STORAGE_KEY_V2, createInitialState(), opts)
    expect(r.status).toBe('unavailable')
    expect(r.error).toBeTruthy()
  })
})

describe('備份還原與移除成員', () => {
  it('parseBackup 能讀回自己匯出的備份，並拒絕壞檔', () => {
    const state = migrateState(v1())
    const text = JSON.stringify({ app: 'split-helper', kind: 'backup', schemaVersion: 2, exportedAt: '2026-01-02T03:04:05.000Z', data: state })
    const ok = parseBackup(text)
    expect(ok.ok).toBe(true)
    expect(ok.state).toEqual(state)
    expect(ok.meta.exportedAt).toBe('2026-01-02T03:04:05.000Z')
    expect(parseBackup('不是 json').ok).toBe(false)
    expect(parseBackup('{"hello":1}').ok).toBe(false)
  })

  it('removeMemberFromState 只移除成員與關聯，不刪消費', () => {
    const state = migrateState(v1())
    const next = removeMemberFromState(state, 'm3')
    expect(next.members.map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(next.expenses).toHaveLength(2)
    expect(next.expenses[0].participantIds).toEqual(['m1', 'm2'])
  })
})

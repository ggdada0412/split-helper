// 資料結構 v2、v1 -> v2 遷移與驗證。本檔只放純函式，不碰 localStorage。

export const SCHEMA_VERSION = 2
export const STORAGE_KEY_V1 = 'split-helper:v1'
export const STORAGE_KEY_V2 = 'split-helper:v2'
export const STORAGE_KEY_PRE_RESTORE = 'split-helper:pre-restore'
export const DEFAULT_TITLE = '我的揪團活動'

export const DEFAULT_SETTINGS = Object.freeze({ remainderRule: 'first', theme: 'light', devMode: false })

const SPLIT_MODES = ['equal', 'exact', 'weight']
const REMAINDER_RULES = ['first', 'payer', 'largest']
const ISSUE_STATUSES = ['open', 'ignored', 'resolved']

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const num = (v, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}
const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v))

export function createInitialState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    title: DEFAULT_TITLE,
    members: [],
    settings: { ...DEFAULT_SETTINGS },
    expenses: [],
    repayments: [],
    pendingIssues: [],
  }
}

export function normalizeSettings(raw) {
  const s = isObj(raw) ? raw : {}
  return {
    remainderRule: REMAINDER_RULES.includes(s.remainderRule) ? s.remainderRule : DEFAULT_SETTINGS.remainderRule,
    theme: s.theme === 'dark' ? 'dark' : 'light',
    devMode: s.devMode === true,
  }
}

function normalizeNumberMap(raw) {
  if (!isObj(raw)) return undefined
  const out = {}
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(v)
    if (Number.isFinite(n)) out[k] = n
  }
  return out
}

function normalizeMember(m, index, notes, seen) {
  if (!isObj(m) || !m.id || seen.has(m.id)) {
    notes.push(`略過一位格式不正確或重複的成員（第 ${index + 1} 位）`)
    return null
  }
  seen.add(m.id)
  const member = {
    id: String(m.id),
    name: str(m.name).trim() || '未命名成員',
    color: Number.isInteger(m.color) && m.color >= 0 ? m.color : index,
  }
  const aliases = Array.isArray(m.aliases) ? m.aliases.map((a) => str(a).trim()).filter(Boolean) : []
  member.aliases = [...new Set(aliases)]
  return member
}

/** 單筆消費：v1（單一 payerId）與 v2（payers 陣列）都能轉成 v2 形狀。 */
export function normalizeExpense(e, index = 0, notes = [], seen = new Set()) {
  if (!isObj(e) || !e.id || seen.has(e.id)) {
    notes.push(`略過一筆格式不正確或重複的消費（第 ${index + 1} 筆）`)
    return null
  }
  seen.add(e.id)
  const amount = num(e.amount, NaN)

  let payers
  if (Array.isArray(e.payers)) {
    payers = e.payers
      .filter((p) => isObj(p) && p.memberId)
      .map((p) => ({ memberId: String(p.memberId), amount: num(p.amount, NaN) }))
  } else if (e.payerId) {
    payers = [{ memberId: String(e.payerId), amount }] // v1 沒有服務費與折扣，墊付額 = 小計
  } else {
    payers = []
  }

  const splitMode = SPLIT_MODES.includes(e.splitMode) ? e.splitMode : 'equal'
  const expense = {
    id: String(e.id),
    title: str(e.title).trim() || '未命名消費',
    amount,
    splitMode,
    payers,
    participantIds: Array.isArray(e.participantIds) ? e.participantIds.map(String) : [],
    feeRate: num(e.feeRate, 0),
    discount: num(e.discount, 0),
    createdAt: num(e.createdAt, 0),
    updatedAt: num(e.updatedAt, num(e.createdAt, 0)),
  }
  const weights = normalizeNumberMap(e.weights)
  if (splitMode === 'weight' && weights) expense.weights = weights
  const exact = normalizeNumberMap(e.exactAmounts)
  if (splitMode === 'exact' && exact) expense.exactAmounts = exact
  const note = str(e.note).trim()
  if (note) expense.note = note
  return expense
}

export function normalizeRepayment(r, index = 0, notes = [], seen = new Set()) {
  if (!isObj(r) || !r.id || !r.fromId || !r.toId || seen.has(r.id)) {
    notes.push(`略過一筆格式不正確的還款紀錄（第 ${index + 1} 筆）`)
    return null
  }
  seen.add(r.id)
  const out = {
    id: String(r.id),
    fromId: String(r.fromId),
    toId: String(r.toId),
    amount: num(r.amount, NaN),
    createdAt: num(r.createdAt, 0),
    status: r.status === 'confirmed' ? 'confirmed' : 'pending',
  }
  if (out.status === 'confirmed') out.confirmedAt = num(r.confirmedAt, out.createdAt)
  return out
}

export function normalizePendingIssue(p, index = 0, notes = [], seen = new Set()) {
  if (!isObj(p) || !p.id || seen.has(p.id)) {
    notes.push(`略過一筆格式不正確的待確認事項（第 ${index + 1} 筆）`)
    return null
  }
  seen.add(p.id)
  const d = isObj(p.draft) ? p.draft : {}
  const issue = {
    id: String(p.id),
    source: p.source === 'check' ? 'check' : 'csv',
    row: Number.isInteger(p.row) ? p.row : null,
    status: ISSUE_STATUSES.includes(p.status) ? p.status : 'open',
    createdAt: num(p.createdAt, 0),
    reasons: Array.isArray(p.reasons)
      ? p.reasons
          .filter((r) => isObj(r))
          .map((r) => ({
            type: str(r.type) || 'other',
            message: str(r.message),
            ...(Array.isArray(r.names) ? { names: r.names.map(str) } : {}),
          }))
      : [],
    draft: {
      title: str(d.title),
      amount: d.amount === null || d.amount === undefined || d.amount === '' ? null : num(d.amount, null),
      amountRaw: str(d.amountRaw),
      feeRate: num(d.feeRate, 0),
      note: str(d.note),
      payerName: str(d.payerName),
      participantNames: Array.isArray(d.participantNames) ? d.participantNames.map(str) : [],
    },
  }
  if (p.resolvedExpenseId) issue.resolvedExpenseId = String(p.resolvedExpenseId)
  if (p.resolvedAt) issue.resolvedAt = num(p.resolvedAt, 0)
  return issue
}

function normalizeList(raw, fn) {
  const notes = []
  const seen = new Set()
  const list = Array.isArray(raw) ? raw : []
  const out = list.map((item, i) => fn(item, i, notes, seen)).filter(Boolean)
  return { out, notes }
}

/**
 * 把 v1 或 v2 的原始資料轉成乾淨的 v2 狀態，並回報遷移過程中略過的項目。
 * 純函式：不讀寫儲存空間、不產生隨機值，同樣的輸入永遠得到同樣的輸出。
 * 格式根本不對（不是物件、缺 members / expenses 陣列、版本比本程式新）時丟出 Error。
 */
export function migrateWithReport(raw) {
  if (!isObj(raw)) throw new Error('資料格式不正確（不是物件）')
  const version = raw.schemaVersion === undefined ? 1 : raw.schemaVersion
  if (!Number.isInteger(version) || version < 1) throw new Error('資料版本不正確')
  if (version > SCHEMA_VERSION) throw new Error(`資料版本（v${version}）比目前程式支援的版本新，請先更新程式`)
  if (!Array.isArray(raw.members) || !Array.isArray(raw.expenses)) {
    throw new Error('資料格式不正確（缺少 members 或 expenses 陣列）')
  }

  const notes = []
  const members = normalizeList(raw.members, (m, i, n, seen) => normalizeMember(m, i, n, seen))
  const expenses = normalizeList(raw.expenses, normalizeExpense)
  const repayments = normalizeList(raw.repayments, normalizeRepayment)
  const pendingIssues = normalizeList(raw.pendingIssues, normalizePendingIssue)
  notes.push(...members.notes, ...expenses.notes, ...repayments.notes, ...pendingIssues.notes)

  const state = {
    schemaVersion: SCHEMA_VERSION,
    title: str(raw.title).trim() || DEFAULT_TITLE,
    members: members.out,
    settings: normalizeSettings(raw.settings),
    expenses: expenses.out,
    repayments: repayments.out,
    pendingIssues: pendingIssues.out,
  }
  return { state, notes, fromVersion: version }
}

/** v1 / v2 -> v2（純函式）。 */
export const migrateState = (raw) => migrateWithReport(raw).state

/** 備份檔格式：外層帶版本與匯出時間，資料放在 data。 */
export function buildBackup(state, now = new Date()) {
  return { app: 'split-helper', kind: 'backup', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data: state }
}

/**
 * 解析並驗證備份 JSON 文字。接受兩種內容：本程式匯出的備份檔，或直接是 v1 / v2 狀態。
 * @returns {{ ok: boolean, errors: string[], state?: object, notes?: string[], meta?: object }}
 */
export function parseBackup(text) {
  let json
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return { ok: false, errors: ['檔案不是有效的 JSON'] }
  }
  const payload = isObj(json) && isObj(json.data) && json.kind === 'backup' ? json.data : json
  try {
    const { state, notes, fromVersion } = migrateWithReport(payload)
    return {
      ok: true,
      errors: [],
      state,
      notes,
      meta: {
        exportedAt: isObj(json) && typeof json.exportedAt === 'string' ? json.exportedAt : null,
        fromVersion,
      },
    }
  } catch (e) {
    return { ok: false, errors: [e.message] }
  }
}

/** 從狀態中移除成員：從所有分攤名單與權重／指定金額中拿掉，並清掉相關還款。不會刪除任何消費。 */
export function removeMemberFromState(state, memberId) {
  return {
    ...state,
    members: state.members.filter((m) => m.id !== memberId),
    expenses: state.expenses.map((e) => {
      if (!e.participantIds.includes(memberId)) return e
      const next = { ...e, participantIds: e.participantIds.filter((id) => id !== memberId) }
      if (e.weights) next.weights = Object.fromEntries(Object.entries(e.weights).filter(([k]) => k !== memberId))
      if (e.exactAmounts) {
        next.exactAmounts = Object.fromEntries(Object.entries(e.exactAmounts).filter(([k]) => k !== memberId))
      }
      return next
    }),
    repayments: state.repayments.filter((r) => r.fromId !== memberId && r.toId !== memberId),
  }
}

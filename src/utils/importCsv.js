// 純前端 CSV 帳單匯入：解碼、解析、欄位對應、逐列檢查。不依賴任何第三方套件。
import { computeExpenseSplit, computeTotals, fromCents, MAX_AMOUNT_YUAN } from './money.js'
import { uid } from './id.js'

export const MAX_CSV_BYTES = 2 * 1024 * 1024
export const ALL_TOKENS = ['全員', '全部', '所有人', '大家', 'all', 'everyone']

export const FIELD_DEFS = [
  { key: 'title', label: '品項', required: false, aliases: ['品項', '項目', '名稱', '消費', '消費項目', 'title', 'item', 'name'] },
  { key: 'amount', label: '金額', required: true, aliases: ['金額', '小計', '價格', '花費', 'amount', 'price', 'total'] },
  { key: 'payer', label: '付款人', required: false, aliases: ['付款人', '墊付人', '代墊', '誰付', 'payer', 'paidby', 'paid by'] },
  { key: 'participants', label: '參與者', required: false, aliases: ['參與者', '分攤者', '分攤', '參與', '分攤人', 'participants', 'members', 'shared by'] },
  { key: 'note', label: '備註', required: false, aliases: ['備註', '說明', '註記', 'note', 'notes', 'memo'] },
  { key: 'feeRate', label: '服務費%', required: false, aliases: ['服務費%', '服務費', '服務費率', '稅金%', 'fee', 'feerate', 'service', 'service%'] },
]

const norm = (s) => String(s ?? '').normalize('NFKC').trim().toLowerCase()

/** 檢查檔案是否可以匯入，回傳錯誤訊息；沒問題回傳 null。 */
export function validateCsvFile(file) {
  if (!file) return '請選擇檔案'
  if (!/\.csv$/i.test(file.name ?? '')) return '只支援 .csv 檔案，請確認副檔名'
  if (file.size === 0) return '檔案是空的'
  if (file.size > MAX_CSV_BYTES) return `檔案太大（上限 ${Math.round(MAX_CSV_BYTES / 1024 / 1024)} MB）`
  return null
}

/** Excel 繁中版的「CSV（逗號分隔）」常是 Big5，因此 UTF-8 解碼失敗時改試 Big5。 */
export function decodeCsvBuffer(buffer) {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(buffer), encoding: 'utf-8' }
  } catch {
    try {
      return { text: new TextDecoder('big5').decode(buffer), encoding: 'big5' }
    } catch {
      return { text: new TextDecoder('utf-8').decode(buffer), encoding: 'utf-8-lossy' }
    }
  }
}

function detectDelimiter(text) {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? ''
  const counts = { ',': 0, ';': 0, '\t': 0 }
  let inQuotes = false
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes && ch in counts) counts[ch]++
  }
  let best = ','
  for (const d of [';', '\t']) if (counts[d] > counts[best]) best = d
  return best
}

/** RFC 4180 風格解析：支援引號欄位、欄位內逗號與換行、"" 轉義、CRLF。 */
export function parseCsv(text, delimiter = detectDelimiter(text)) {
  const src = text.replace(/^\uFEFF/, '')
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false
  let i = 0
  const pushField = () => {
    row.push(field)
    field = ''
  }
  const pushRow = () => {
    pushField()
    rows.push(row)
    row = []
  }
  while (i < src.length) {
    const ch = src[i]
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      field += ch
      i++
      continue
    }
    if (ch === '"' && field === '') {
      inQuotes = true
      i++
    } else if (ch === delimiter) {
      pushField()
      i++
    } else if (ch === '\r') {
      if (src[i + 1] === '\n') i++
      pushRow()
      i++
    } else if (ch === '\n') {
      pushRow()
      i++
    } else {
      field += ch
      i++
    }
  }
  if (field !== '' || row.length > 0) pushRow()
  return rows
}

/** 依標題文字自動猜測欄位對應；找不到的欄位為 -1。 */
export function detectColumnMapping(headers) {
  const mapping = {}
  const used = new Set()
  for (const def of FIELD_DEFS) {
    const aliases = def.aliases.map(norm)
    let idx = headers.findIndex((h, i) => !used.has(i) && aliases.includes(norm(h)))
    if (idx < 0) idx = headers.findIndex((h, i) => !used.has(i) && aliases.some((a) => a.length > 1 && norm(h).includes(a)))
    mapping[def.key] = idx
    if (idx >= 0) used.add(idx)
  }
  return mapping
}

/** 解析金額字串（容許 $、逗號、「元」、全形數字）。無法辨識或超出範圍回傳 null。 */
export function parseAmount(raw) {
  const cleaned = String(raw ?? '')
    .normalize('NFKC')
    .replace(/[$,\s]/g, '')
    .replace(/元$/, '')
  if (cleaned === '' || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n <= 0 || n > MAX_AMOUNT_YUAN) return null
  return Math.round(n * 100) / 100
}

/** 解析服務費百分比。回傳 { ok, value }；空字串視為沒有服務費。 */
export function parseFeeRate(raw) {
  const cleaned = String(raw ?? '')
    .normalize('NFKC')
    .replace(/[%\s]/g, '')
  if (cleaned === '') return { ok: true, value: 0 }
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { ok: false, value: null }
  const n = Number(cleaned)
  return n <= 100 ? { ok: true, value: n } : { ok: false, value: null }
}

export function splitNames(raw) {
  return String(raw ?? '')
    .split(/[、，,;；/|＋+\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 以成員名稱或別名（不分大小寫、全半形）找成員，找不到回傳 null。 */
export function resolveMemberId(name, members) {
  const key = norm(name)
  if (!key) return null
  const hit = members.find((m) => norm(m.name) === key || (m.aliases ?? []).some((a) => norm(a) === key))
  return hit ? hit.id : null
}

/**
 * 把 CSV 列轉成「可直接匯入的消費」與「待確認事項」，單列有問題不會中斷其他列。
 * rows[0] 視為標題列。
 * @returns {{ ready: {row:number, expense:object}[], issues: object[], blankCount: number, rowCount: number }}
 */
export function buildImportPlan({ rows, mapping, members, now = Date.now(), makeId = uid }) {
  const ready = []
  const issues = []
  let blankCount = 0
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r]
    if (cells.every((c) => String(c).trim() === '')) {
      blankCount++
      continue
    }
    const get = (key) => (mapping[key] >= 0 ? String(cells[mapping[key]] ?? '').trim() : '')
    const reasons = []

    const title = get('title') || '未命名消費'
    const amountRaw = get('amount')
    const amount = parseAmount(amountRaw)
    if (amount === null) {
      reasons.push({
        type: 'bad_amount',
        message: amountRaw === '' ? '缺少金額' : `金額「${amountRaw}」無法辨識或不合理（需為 0 到 ${MAX_AMOUNT_YUAN.toLocaleString()} 之間的數字）`,
      })
    }

    const unknown = []
    const payerName = get('payer')
    let payerId = null
    if (!payerName) reasons.push({ type: 'missing_payer', message: '缺少付款人' })
    else {
      payerId = resolveMemberId(payerName, members)
      if (!payerId) unknown.push(payerName)
    }

    const participantsRaw = get('participants')
    let participantNames = splitNames(participantsRaw)
    let participantIds = []
    if (participantNames.length === 0) {
      reasons.push({ type: 'missing_participants', message: '缺少參與者' })
    } else if (participantNames.some((n) => ALL_TOKENS.includes(norm(n)))) {
      participantNames = members.map((m) => m.name)
      participantIds = members.map((m) => m.id)
      if (participantIds.length === 0) reasons.push({ type: 'missing_participants', message: '目前沒有任何成員可套用「全員」' })
    } else {
      for (const n of participantNames) {
        const id = resolveMemberId(n, members)
        if (id) participantIds.push(id)
        else unknown.push(n)
      }
    }
    const unknownNames = [...new Set(unknown)]
    if (unknownNames.length > 0) {
      reasons.push({ type: 'unknown_member', message: `找不到成員：${unknownNames.join('、')}`, names: unknownNames })
    }

    let feeRate = 0
    if (mapping.feeRate >= 0) {
      const feeRaw = get('feeRate')
      const fee = parseFeeRate(feeRaw)
      if (!fee.ok) {
        reasons.push({ type: 'fee_unconfirmed', message: `服務費「${feeRaw}」無法辨識，請確認` })
      } else if (fee.value > 0) {
        feeRate = fee.value
        reasons.push({ type: 'fee_unconfirmed', message: `匯入資料含服務費 ${fee.value}%，請確認是否套用` })
      }
    }

    const note = get('note')
    if (reasons.length === 0) {
      const { expense } = draftToExpense(
        { title, amount, feeRate, note },
        { payerId, participantIds, members },
        { id: makeId(), now },
      )
      ready.push({ row: r + 1, expense })
    } else {
      issues.push({
        id: makeId(),
        source: 'csv',
        row: r + 1,
        status: 'open',
        createdAt: now,
        reasons,
        draft: { title, amount, amountRaw, feeRate, note, payerName, participantNames },
      })
    }
  }
  return { ready, issues, blankCount, rowCount: ready.length + issues.length }
}

/**
 * 把草稿轉成消費（單一付款人、平均分攤）。付款金額自動等於含費折後總額。
 * @returns {{ expense: object, errors: string[] }} errors 非空代表不可儲存
 */
export function draftToExpense(draft, { payerId, participantIds, members }, { id = uid(), now = Date.now() } = {}) {
  const base = {
    id,
    title: String(draft.title ?? '').trim() || '未命名消費',
    amount: Number(draft.amount),
    splitMode: 'equal',
    participantIds,
    feeRate: Number(draft.feeRate) || 0,
    discount: 0,
    createdAt: now,
    updatedAt: now,
  }
  const note = String(draft.note ?? '').trim()
  if (note) base.note = note
  const totals = computeTotals(base)
  const payAmount = totals.ok ? fromCents(totals.totalCents) : 0
  const expense = { ...base, payers: payerId ? [{ memberId: payerId, amount: payAmount }] : [] }
  const errors = computeExpenseSplit(expense, members).errors
  return { expense, errors }
}

/** 範例 CSV 內容（有成員時使用現有成員名稱，讓範例可以直接匯入）。 */
export function buildSampleCsv(members = []) {
  const names = members.map((m) => m.name)
  const [a, b, c] = names.length >= 3 ? names : names.length === 2 ? [names[0], names[1], '小美'] : ['小明', '小華', '小美']
  const lines = [
    '品項,金額,付款人,參與者,備註,服務費%',
    `"晚餐, 火鍋",1200,${a},"${a}、${b}、${c}",含飲料,10`,
    `計程車,350,${b},${a}、${b},"備註含""引號""",0`,
    `早餐,180,${c},全員,,`,
  ]
  return lines.join('\r\n') + '\r\n'
}

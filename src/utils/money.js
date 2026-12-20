// 所有金額以「整數分（cents）」計算，避免浮點誤差。
// 對外資料（expense.amount、payers[].amount、discount、repayments[].amount）單位為「元」，計算前一律 toCents。

export const MAX_AMOUNT_YUAN = 10_000_000
const WEIGHT_SCALE = 100 // 權重最多取到小數 2 位，內部轉成整數

export const SPLIT_MODES = ['equal', 'exact', 'weight']
export const SPLIT_MODE_LABELS = { equal: '平均分攤', exact: '指定金額', weight: '比例權重' }
export const REMAINDER_RULES = ['first', 'payer', 'largest']
export const REMAINDER_RULE_LABELS = {
  first: '名單靠前者',
  payer: '主要墊付人吸收',
  largest: '分攤金額最大者吸收',
}

export const toCents = (value) => Math.round(Number(value) * 100)
export const fromCents = (cents) => cents / 100

export function formatMoney(cents, { sign = false } = {}) {
  const abs = Math.abs(cents) / 100
  const text = abs.toLocaleString('zh-TW', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
  const prefix = sign ? (cents > 0 ? '+' : cents < 0 ? '-' : '') : cents < 0 ? '-' : ''
  return `${prefix}$${text}`
}

export const formatPercent = (rate) => `${Number(Number(rate).toFixed(2))}%`

/**
 * 舊版平均拆分（保留相容）：餘數從名單靠前的人開始，每人多分 1 分。
 * @returns {Map<string, number>} memberId -> cents
 */
export function splitAmount(totalCents, participantIds) {
  const shares = new Map()
  const n = participantIds.length
  if (n === 0 || totalCents <= 0) return shares
  const base = Math.floor(totalCents / n)
  let remainder = totalCents - base * n
  for (const id of participantIds) {
    shares.set(id, base + (remainder > 0 ? 1 : 0))
    if (remainder > 0) remainder--
  }
  return shares
}

/**
 * 依整數權重等比例分配 totalCents，保證總和恆等於 totalCents。
 * 先對每人無條件捨去，再把剩餘的「分」依 rule 分派：
 *   first   名單靠前者各多 1 分
 *   payer   主要墊付人一人吸收（若他不在分攤名單內，退回 first）
 *   largest 捨去後分攤金額最大者一人吸收（同額取名單靠前者）
 * @param {number} totalCents
 * @param {{id: string, weight: number}[]} entries weight 為非負整數；權重 0 的人不會被分到尾差
 */
export function allocateProportional(totalCents, entries, rule = 'first', mainPayerId = null) {
  const out = {
    shares: new Map(),
    floors: new Map(),
    raws: new Map(),
    weightSum: 0,
    remainder: 0,
    assigned: new Map(),
    effectiveRule: REMAINDER_RULES.includes(rule) ? rule : 'first',
    fellBack: false,
  }
  const weightSum = entries.reduce((s, e) => s + e.weight, 0)
  out.weightSum = weightSum
  if (entries.length === 0 || weightSum <= 0 || !(totalCents > 0)) return out

  const T = BigInt(totalCents)
  const W = BigInt(weightSum)
  let floorSum = 0
  for (const e of entries) {
    const fl = Number((T * BigInt(e.weight)) / W) // BigInt 避免大金額 × 權重超出 2^53
    out.floors.set(e.id, fl)
    out.raws.set(e.id, (totalCents * e.weight) / weightSum)
    floorSum += fl
  }
  const remainder = totalCents - floorSum
  out.remainder = remainder

  if (remainder > 0) {
    const eligible = entries.filter((e) => e.weight > 0)
    let effective = out.effectiveRule
    if (effective === 'payer' && !eligible.some((e) => e.id === mainPayerId)) {
      effective = 'first'
      out.fellBack = true
    }
    out.effectiveRule = effective
    if (effective === 'payer') {
      out.assigned.set(mainPayerId, remainder)
    } else if (effective === 'largest') {
      let best = eligible[0]
      for (const e of eligible) if (out.floors.get(e.id) > out.floors.get(best.id)) best = e
      out.assigned.set(best.id, remainder)
    } else {
      let left = remainder
      for (const e of eligible) {
        if (left <= 0) break
        out.assigned.set(e.id, 1)
        left--
      }
    }
  }
  for (const e of entries) out.shares.set(e.id, out.floors.get(e.id) + (out.assigned.get(e.id) ?? 0))
  return out
}

/** 取得消費的付款人清單（相容尚未遷移的舊格式 payerId）。 */
export function getExpensePayers(expense, fallbackTotalCents = 0) {
  if (Array.isArray(expense.payers)) return expense.payers
  if (expense.payerId) return [{ memberId: expense.payerId, amount: fromCents(fallbackTotalCents) }]
  return []
}

/** 小計、服務費、折扣、含費折後總額。任何一項異常都會回報 errors，且 totalCents 為 NaN。 */
export function computeTotals(expense) {
  const errors = []
  const subtotalCents = toCents(expense.amount)
  const subtotalOk = Number.isFinite(subtotalCents) && subtotalCents > 0
  if (!subtotalOk) errors.push('小計必須大於 0')
  else if (subtotalCents > MAX_AMOUNT_YUAN * 100) {
    errors.push(`金額過大（單筆上限 ${formatMoney(MAX_AMOUNT_YUAN * 100)}）`)
  }
  const amountOk = subtotalOk && subtotalCents <= MAX_AMOUNT_YUAN * 100

  const blank = (v) => v === undefined || v === null || v === ''
  const feeRate = blank(expense.feeRate) ? 0 : Number(expense.feeRate)
  const rateOk = Number.isFinite(feeRate) && feeRate >= 0 && feeRate <= 100
  if (!rateOk) errors.push('服務費率需介於 0% 到 100%')

  const discountCents = blank(expense.discount) ? 0 : toCents(expense.discount)
  const discountOk = Number.isFinite(discountCents) && discountCents >= 0
  if (!discountOk) errors.push('折扣金額不可為負數')

  let feeCents = 0
  let totalCents = NaN
  if (amountOk && rateOk) feeCents = Math.round((subtotalCents * Math.round(feeRate * 100)) / 10000)
  if (amountOk && rateOk && discountOk) {
    totalCents = subtotalCents + feeCents - discountCents
    if (totalCents <= 0) errors.push('折扣後總額必須大於 0（折扣不可大於或等於小計加服務費）')
  }
  return {
    ok: errors.length === 0,
    errors,
    subtotalCents: amountOk ? subtotalCents : NaN,
    feeRate: rateOk ? feeRate : 0,
    feeCents,
    discountCents: discountOk ? discountCents : 0,
    totalCents: errors.length === 0 ? totalCents : NaN,
  }
}

const diffText = (sum, target) =>
  `${sum > target ? '超出' : '尚差'} ${formatMoney(Math.abs(sum - target))}`

/**
 * 計算單筆消費的完整拆帳結果（全部為整數分）。
 * 回傳 ok=false 時 errors 為繁體中文原因，shares / payerCents 為空。
 */
export function computeExpenseSplit(expense, members, remainderRule = 'first') {
  const totals = computeTotals(expense)
  const errors = [...totals.errors]
  const memberIds = new Set(members.map((m) => m.id))
  const nameOf = (id) => members.find((m) => m.id === id)?.name ?? '（已移除成員）'

  // 參與者（依成員名單順序，與舊版「名單靠前」規則一致）
  const rawIds = Array.isArray(expense.participantIds) ? [...new Set(expense.participantIds)] : []
  const unknownParticipants = rawIds.filter((id) => !memberIds.has(id))
  if (rawIds.length === 0) errors.push('沒有任何分攤者')
  else if (unknownParticipants.length > 0) errors.push('分攤者包含已不存在的成員')
  const participantIds = members.map((m) => m.id).filter((id) => rawIds.includes(id))

  // 基礎比例
  const mode = expense.splitMode ?? 'equal'
  const baseWeights = new Map()
  if (mode === 'equal') {
    for (const id of participantIds) baseWeights.set(id, 1)
  } else if (mode === 'weight') {
    for (const id of participantIds) {
      const raw = expense.weights?.[id]
      const w = raw === undefined || raw === null ? 1 : Number(raw)
      const scaled = Math.round(w * WEIGHT_SCALE)
      if (!Number.isFinite(w) || scaled < 1) errors.push(`${nameOf(id)} 的權重必須大於 0`)
      else baseWeights.set(id, scaled)
    }
  } else if (mode === 'exact') {
    let sum = 0
    let valid = true
    for (const id of participantIds) {
      const raw = expense.exactAmounts?.[id]
      const c = raw === undefined || raw === null || raw === '' ? 0 : toCents(raw)
      if (!Number.isFinite(c) || c < 0) {
        errors.push(`${nameOf(id)} 的指定金額不可為負數`)
        valid = false
      } else {
        baseWeights.set(id, c)
        sum += c
      }
    }
    if (valid && Number.isFinite(totals.subtotalCents) && sum !== totals.subtotalCents) {
      errors.push(
        `指定金額合計 ${formatMoney(sum)} 與小計 ${formatMoney(totals.subtotalCents)} 不符（${diffText(sum, totals.subtotalCents)}）`,
      )
    }
  } else {
    errors.push('未知的拆帳模式')
  }

  // 付款人
  const payers = getExpensePayers(expense, totals.totalCents)
  const payerCents = new Map()
  if (payers.length === 0) errors.push('請選擇付款人')
  for (const p of payers) {
    if (!memberIds.has(p.memberId)) {
      errors.push('付款人不存在於成員名單')
      continue
    }
    if (payerCents.has(p.memberId)) {
      errors.push(`${nameOf(p.memberId)} 在付款人中重複出現`)
      continue
    }
    if (!totals.ok) {
      payerCents.set(p.memberId, 0)
      continue
    }
    const c = toCents(p.amount)
    if (!Number.isFinite(c) || c <= 0) errors.push(`${nameOf(p.memberId)} 的墊付金額必須大於 0`)
    else payerCents.set(p.memberId, c)
  }
  if (totals.ok && payers.length > 0 && errors.length === 0) {
    const paySum = [...payerCents.values()].reduce((s, c) => s + c, 0)
    if (paySum !== totals.totalCents) {
      errors.push(
        `墊付總額 ${formatMoney(paySum)} 與含費折後總額 ${formatMoney(totals.totalCents)} 不符（${diffText(paySum, totals.totalCents)}）`,
      )
    }
  }

  let mainPayerId = null
  let best = -1
  for (const p of payers) {
    const c = payerCents.get(p.memberId) ?? 0
    if (memberIds.has(p.memberId) && c > best) {
      best = c
      mainPayerId = p.memberId
    }
  }

  const result = {
    ok: errors.length === 0,
    errors,
    mode,
    remainderRule,
    subtotalCents: totals.subtotalCents,
    feeRate: totals.feeRate,
    feeCents: totals.feeCents,
    discountCents: totals.discountCents,
    totalCents: totals.totalCents,
    participantIds,
    baseWeights,
    weightSum: 0,
    mainPayerId,
    payerCents: new Map(),
    shares: new Map(),
    floors: new Map(),
    raws: new Map(),
    remainderCents: 0,
    remainderAssigned: new Map(),
    effectiveRule: remainderRule,
    fellBack: false,
  }
  if (!result.ok) return result

  const alloc = allocateProportional(
    totals.totalCents,
    participantIds.map((id) => ({ id, weight: baseWeights.get(id) })),
    remainderRule,
    mainPayerId,
  )
  result.payerCents = payerCents
  result.shares = alloc.shares
  result.floors = alloc.floors
  result.raws = alloc.raws
  result.weightSum = alloc.weightSum
  result.remainderCents = alloc.remainder
  result.remainderAssigned = alloc.assigned
  result.effectiveRule = alloc.effectiveRule
  result.fellBack = alloc.fellBack
  return result
}

/**
 * 產生結構化的算式說明（供「算式依據卡」與報表使用）。
 * steps 為給人看的繁體中文步驟；其餘欄位供程式與除錯顯示使用。
 */
export function explainExpenseSplit(expense, members, remainderRule = 'first') {
  const r = computeExpenseSplit(expense, members, remainderRule)
  const nameOf = (id) => members.find((m) => m.id === id)?.name ?? '（已移除成員）'
  const modeLabel = SPLIT_MODE_LABELS[r.mode] ?? r.mode
  if (!r.ok) {
    return {
      ok: false,
      errors: r.errors,
      mode: r.mode,
      modeLabel,
      steps: [{ key: 'invalid', label: '無法計算', detail: r.errors.join('；') }],
      result: r,
    }
  }

  const participants = r.participantIds.map((id) => {
    const w = r.baseWeights.get(id)
    const basisLabel =
      r.mode === 'equal'
        ? '平均（1 份）'
        : r.mode === 'weight'
          ? `權重 ${Number((w / WEIGHT_SCALE).toFixed(2))}`
          : `指定 ${formatMoney(w)}`
    return {
      memberId: id,
      name: nameOf(id),
      basisLabel,
      ratio: w / r.weightSum,
      rawCents: r.raws.get(id),
      floorCents: r.floors.get(id),
      remainderCents: r.remainderAssigned.get(id) ?? 0,
      finalCents: r.shares.get(id),
    }
  })
  const payers = [...r.payerCents].map(([memberId, cents]) => ({ memberId, name: nameOf(memberId), cents }))
  const assignedNames = [...r.remainderAssigned].map(([id, c]) => ({ memberId: id, name: nameOf(id), cents: c }))

  const formula =
    `小計 ${formatMoney(r.subtotalCents)} + 服務費 ${formatMoney(r.feeCents)}` +
    `${r.feeRate > 0 ? `（${formatPercent(r.feeRate)}）` : ''} − 折扣 ${formatMoney(r.discountCents)}` +
    ` = ${formatMoney(r.totalCents)}`

  let remainderNote
  if (r.remainderCents === 0) remainderNote = '各人按比例剛好整除，沒有尾差。'
  else {
    const who = assignedNames.map((a) => `${a.name}（+${formatMoney(a.cents)}）`).join('、')
    remainderNote = `無條件捨去後剩 ${r.remainderCents} 分（${formatMoney(r.remainderCents)}），依「${REMAINDER_RULE_LABELS[r.effectiveRule]}」分給 ${who}。`
    if (r.fellBack) remainderNote += ' 原設定為主要墊付人吸收，但他未參與分攤，因此改依名單順序。'
  }

  const steps = [
    { key: 'subtotal', label: '小計', detail: `${formatMoney(r.subtotalCents)}（${modeLabel}）` },
    {
      key: 'fee',
      label: '服務費／稅金',
      detail: r.feeRate > 0 ? `${formatPercent(r.feeRate)} × ${formatMoney(r.subtotalCents)} = ${formatMoney(r.feeCents)}` : '無',
    },
    { key: 'discount', label: '折扣', detail: r.discountCents > 0 ? `− ${formatMoney(r.discountCents)}` : '無' },
    { key: 'total', label: '含費折後總額', detail: formula },
    {
      key: 'ratio',
      label: '每人原始比例',
      detail: participants.map((p) => `${p.name} ${p.basisLabel}（${(p.ratio * 100).toFixed(2)}%）`).join('；'),
    },
    {
      key: 'shares',
      label: '每人分攤（捨去後）',
      detail: participants.map((p) => `${p.name} ${formatMoney(p.floorCents)}`).join('；'),
    },
    { key: 'remainder', label: '尾差歸屬', detail: remainderNote },
    {
      key: 'final',
      label: '最終分攤',
      detail: `${participants.map((p) => `${p.name} ${formatMoney(p.finalCents)}`).join('；')}（合計 ${formatMoney(
        participants.reduce((s, p) => s + p.finalCents, 0),
      )}）`,
    },
  ]

  return {
    ok: true,
    errors: [],
    mode: r.mode,
    modeLabel,
    subtotalCents: r.subtotalCents,
    feeRate: r.feeRate,
    feeCents: r.feeCents,
    discountCents: r.discountCents,
    totalCents: r.totalCents,
    formula,
    payers,
    participants,
    remainder: {
      cents: r.remainderCents,
      rule: r.effectiveRule,
      ruleLabel: REMAINDER_RULE_LABELS[r.effectiveRule],
      fellBack: r.fellBack,
      assignedTo: assignedNames,
      note: remainderNote,
    },
    steps,
    result: r,
  }
}

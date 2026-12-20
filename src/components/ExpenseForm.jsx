import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, CheckCheck, ChevronDown, PencilLine, Plus, Receipt, X } from 'lucide-react'
import { Avatar, Card, CardHeader } from './ui.jsx'
import { btnPrimaryLg, btnSecondaryLg, chipOff, chipOn, inputCls, inputSmCls, labelCls } from './styles.js'
import {
  computeExpenseSplit,
  computeTotals,
  formatMoney,
  fromCents,
  SPLIT_MODE_LABELS,
  toCents,
} from '../utils/money.js'

const MODES = ['equal', 'exact', 'weight']
const MODE_HINT = {
  equal: '每位分攤者平均負擔',
  exact: '為每位分攤者填入各自的金額，合計必須等於小計',
  weight: '依比例分攤，例如 2:1:1（可填小數）',
}

const strMap = (obj, fallback = '') =>
  Object.fromEntries(Object.entries(obj ?? {}).map(([k, v]) => [k, v === undefined ? fallback : String(v)]))

/**
 * 新增 / 編輯消費表單。
 * 父層以 key 重置：切換編輯目標時整個表單會重新載入。
 */
export default function ExpenseForm({ members, editing, remainderRule, onSave, onCancelEdit }) {
  const allIds = useMemo(() => members.map((m) => m.id), [members])

  const [title, setTitle] = useState(editing?.title ?? '')
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '')
  const [mode, setMode] = useState(editing?.splitMode ?? 'equal')
  const [payerMode, setPayerMode] = useState(editing && editing.payers.length > 1 ? 'multi' : 'single')
  const [payerId, setPayerId] = useState(editing?.payers?.[0]?.memberId ?? members[0]?.id ?? '')
  const [payerAmounts, setPayerAmounts] = useState(() =>
    editing && editing.payers.length > 1 ? strMap(Object.fromEntries(editing.payers.map((p) => [p.memberId, p.amount]))) : {},
  )
  const [participantIds, setParticipantIds] = useState(editing?.participantIds ?? allIds)
  // 使用者自行調整過參與者後，就不再自動「全選」新加入的成員
  const [customized, setCustomized] = useState(Boolean(editing))
  const [weights, setWeights] = useState(() => strMap(editing?.weights, '1'))
  const [exact, setExact] = useState(() => strMap(editing?.exactAmounts))
  const [feeRate, setFeeRate] = useState(editing?.feeRate ? String(editing.feeRate) : '')
  const [discount, setDiscount] = useState(editing?.discount ? String(editing.discount) : '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [showExtra, setShowExtra] = useState(Boolean(editing && (editing.feeRate || editing.discount || editing.note)))
  const [showErrors, setShowErrors] = useState(false)

  useEffect(() => {
    setParticipantIds((prev) => (customized ? prev.filter((id) => allIds.includes(id)) : allIds))
    setPayerId((prev) => (allIds.includes(prev) ? prev : (allIds[0] ?? '')))
  }, [allIds, customized])

  // ----- 即時計算 -----
  const selectedIds = allIds.filter((id) => participantIds.includes(id))
  const numOr = (s, blank = 0) => (s === '' || s === undefined ? blank : Number(s))

  const draftBase = {
    amount: numOr(amount),
    splitMode: mode,
    participantIds: selectedIds,
    feeRate: numOr(feeRate),
    discount: numOr(discount),
  }
  if (mode === 'weight') {
    draftBase.weights = Object.fromEntries(selectedIds.map((id) => [id, weights[id] === undefined ? 1 : Number(weights[id])]))
  }
  if (mode === 'exact') {
    draftBase.exactAmounts = Object.fromEntries(selectedIds.map((id) => [id, numOr(exact[id])]))
  }
  const totals = computeTotals(draftBase)

  const payers =
    payerMode === 'single'
      ? payerId
        ? [{ memberId: payerId, amount: totals.ok ? fromCents(totals.totalCents) : 0 }]
        : []
      : members.filter((m) => Number(payerAmounts[m.id]) > 0).map((m) => ({ memberId: m.id, amount: Number(payerAmounts[m.id]) }))

  const result = computeExpenseSplit({ ...draftBase, payers }, members, remainderRule)

  // 預覽每人金額時不受「墊付不平」影響，因此另用一組一定平衡的付款人
  const previewPayer =
    payerMode === 'single'
      ? payerId
      : (payers.slice().sort((a, b) => b.amount - a.amount)[0]?.memberId ?? members[0]?.id)
  const preview = totals.ok
    ? computeExpenseSplit(
        { ...draftBase, payers: [{ memberId: previewPayer, amount: fromCents(totals.totalCents) }] },
        members,
        remainderRule,
      )
    : null
  const shareOf = (id) => (preview?.ok ? preview.shares.get(id) : null)

  const paySum = payers.reduce((s, p) => s + (toCents(p.amount) || 0), 0)
  const exactSum = selectedIds.reduce((s, id) => s + (toCents(numOr(exact[id])) || 0), 0)
  const errors = [...(title.trim() ? [] : ['請輸入消費項目名稱']), ...result.errors]

  const allSelected = selectedIds.length === members.length && members.length > 0
  const clearError = () => setShowErrors(false)

  const toggle = (id) => {
    setCustomized(true)
    setParticipantIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }
  const toggleAll = () => {
    setCustomized(true)
    setParticipantIds(allSelected ? [] : allIds)
  }

  const reset = () => {
    setTitle('')
    setAmount('')
    setPayerAmounts({})
    setWeights({})
    setExact({})
    setFeeRate('')
    setDiscount('')
    setNote('')
    setParticipantIds(allIds)
    setCustomized(false)
    setShowErrors(false)
  }

  const submit = (e) => {
    e.preventDefault()
    if (errors.length > 0) return setShowErrors(true)
    const payload = {
      title: title.trim(),
      amount: fromCents(totals.subtotalCents),
      splitMode: mode,
      payers: payers.map((p) => ({ memberId: p.memberId, amount: fromCents(toCents(p.amount)) })),
      participantIds: selectedIds,
      feeRate: totals.feeRate,
      discount: fromCents(totals.discountCents),
    }
    if (mode === 'weight') payload.weights = draftBase.weights
    if (mode === 'exact') payload.exactAmounts = draftBase.exactAmounts
    if (note.trim()) payload.note = note.trim()
    onSave(payload)
    if (!editing) reset()
  }

  if (members.length === 0) {
    return (
      <Card>
        <CardHeader icon={Receipt} title="新增消費" />
        <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          👆 請先在上方新增成員，才能開始記帳。
        </p>
      </Card>
    )
  }

  const payerLine = (m) => {
    const active = payerId === m.id
    return (
      <button
        type="button"
        key={m.id}
        role="radio"
        aria-checked={active}
        onClick={() => {
          setPayerId(m.id)
          clearError()
        }}
        className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm font-medium transition ${
          active
            ? 'bg-teal-600 text-white shadow-md shadow-teal-200 dark:shadow-teal-950'
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
        }`}
      >
        <Avatar member={m} size="sm" className={active ? 'ring-2 ring-white' : ''} />
        {m.name}
      </button>
    )
  }

  const diffTone = (ok) => (ok ? 'text-teal-700 dark:text-teal-300' : 'text-amber-700 dark:text-amber-300')

  return (
    <Card highlight={Boolean(editing)}>
      <CardHeader
        icon={editing ? PencilLine : Receipt}
        title={editing ? '編輯消費' : '新增消費'}
        subtitle={editing ? `正在修改「${editing.title}」` : '記錄每一筆花費'}
        action={
          editing && (
            <button
              onClick={onCancelEdit}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="取消編輯"
            >
              <X className="h-5 w-5" />
            </button>
          )
        }
      />

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <label className="sm:col-span-3">
            <span className={labelCls}>項目名稱</span>
            <input
              value={title}
              maxLength={40}
              onChange={(e) => {
                setTitle(e.target.value)
                clearError()
              }}
              placeholder="例如：晚餐、計程車"
              className={inputCls}
            />
          </label>
          <label className="sm:col-span-2">
            <span className={labelCls}>小計（元）</span>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value)
                  clearError()
                }}
                placeholder="0"
                className={`${inputCls} pl-7 font-semibold tabular-nums`}
              />
            </div>
          </label>
        </div>

        {/* 拆帳模式 */}
        <div>
          <span className={labelCls}>拆帳方式</span>
          <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {MODES.map((m) => (
              <button
                type="button"
                role="tab"
                aria-selected={mode === m}
                key={m}
                onClick={() => {
                  setMode(m)
                  clearError()
                }}
                className={`rounded-lg py-1.5 text-sm font-medium transition ${
                  mode === m
                    ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-700 dark:text-teal-200'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {SPLIT_MODE_LABELS[m]}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{MODE_HINT[mode]}</p>
        </div>

        {/* 付款人 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">付款人</span>
            <button
              type="button"
              onClick={() => {
                setPayerMode((p) => (p === 'single' ? 'multi' : 'single'))
                clearError()
              }}
              className="rounded-lg px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-900/30"
            >
              {payerMode === 'single' ? '改為多人墊付' : '改回單一付款人'}
            </button>
          </div>
          {payerMode === 'single' ? (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="付款人">
              {members.map(payerLine)}
            </div>
          ) : (
            <div className="space-y-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center gap-2">
                  <Avatar member={m} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700 dark:text-slate-200">{m.name}</span>
                  <div className="relative w-32">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={payerAmounts[m.id] ?? ''}
                      onChange={(e) => {
                        setPayerAmounts((p) => ({ ...p, [m.id]: e.target.value }))
                        clearError()
                      }}
                      placeholder="0"
                      aria-label={`${m.name} 墊付金額`}
                      className={`${inputSmCls} pl-6 text-right tabular-nums`}
                    />
                  </div>
                </div>
              ))}
              {totals.ok ? (
                <p className={`text-xs ${diffTone(paySum === totals.totalCents)}`}>
                  墊付合計 {formatMoney(paySum)} / 含費折後總額 {formatMoney(totals.totalCents)}
                  {paySum === totals.totalCents
                    ? ' ✓ 相符'
                    : `（${paySum > totals.totalCents ? '超出' : '尚差'} ${formatMoney(Math.abs(paySum - totals.totalCents))}）`}
                </p>
              ) : (
                <p className="text-xs text-slate-400">先輸入有效的小計，才能核對墊付總額。</p>
              )}
            </div>
          )}
        </div>

        {/* 分攤者 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              分攤者 <span className="text-slate-400">（{selectedIds.length}/{members.length}）</span>
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-900/30"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {allSelected ? '取消全選' : '全選'}
            </button>
          </div>

          {mode === 'equal' ? (
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const active = participantIds.includes(m.id)
                const share = shareOf(m.id)
                return (
                  <button
                    type="button"
                    key={m.id}
                    aria-pressed={active}
                    onClick={() => {
                      toggle(m.id)
                      clearError()
                    }}
                    className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm ring-1 transition active:scale-95 ${active ? chipOn : chipOff}`}
                  >
                    <span className="relative">
                      <Avatar member={m} size="sm" className={active ? '' : 'opacity-40 grayscale'} />
                      {active && (
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-white dark:bg-slate-900">
                          <Check className="h-2.5 w-2.5 text-teal-600" strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span>{m.name}</span>
                    {active && share != null && <span className="text-xs font-semibold tabular-nums opacity-80">{formatMoney(share)}</span>}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {members.map((m) => {
                const active = participantIds.includes(m.id)
                const share = shareOf(m.id)
                return (
                  <div key={m.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        toggle(m.id)
                        clearError()
                      }}
                      className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm ring-1 transition ${active ? chipOn : chipOff}`}
                    >
                      <Avatar member={m} size="sm" className={active ? '' : 'opacity-40 grayscale'} />
                      <span className="truncate">{m.name}</span>
                      {active && <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-teal-600" strokeWidth={3} />}
                    </button>
                    {active && (
                      <>
                        <div className="relative w-28">
                          {mode === 'exact' && (
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">$</span>
                          )}
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step={mode === 'exact' ? '0.01' : 'any'}
                            value={mode === 'exact' ? (exact[m.id] ?? '') : (weights[m.id] ?? '1')}
                            onChange={(e) => {
                              const v = e.target.value
                              if (mode === 'exact') setExact((p) => ({ ...p, [m.id]: v }))
                              else setWeights((p) => ({ ...p, [m.id]: v }))
                              clearError()
                            }}
                            placeholder={mode === 'exact' ? '0' : '1'}
                            aria-label={`${m.name} ${mode === 'exact' ? '指定金額' : '權重'}`}
                            className={`${inputSmCls} text-right tabular-nums ${mode === 'exact' ? 'pl-6' : ''}`}
                          />
                        </div>
                        <span className="w-16 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          {share != null ? formatMoney(share) : ''}
                        </span>
                      </>
                    )}
                  </div>
                )
              })}
              {mode === 'exact' &&
                (Number.isFinite(totals.subtotalCents) ? (
                  <p className={`text-xs ${diffTone(exactSum === totals.subtotalCents)}`}>
                    指定金額合計 {formatMoney(exactSum)} / 小計 {formatMoney(totals.subtotalCents)}
                    {exactSum === totals.subtotalCents
                      ? ' ✓ 相符'
                      : `（${exactSum > totals.subtotalCents ? '超出' : '尚差'} ${formatMoney(Math.abs(exactSum - totals.subtotalCents))}）`}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">先輸入有效的小計，才能核對指定金額。</p>
                ))}
            </div>
          )}
        </div>

        {/* 服務費 / 折扣 / 備註 */}
        <div>
          <button
            type="button"
            onClick={() => setShowExtra((v) => !v)}
            aria-expanded={showExtra}
            className="flex items-center gap-1 rounded-lg px-1 py-1 text-xs font-medium text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-200"
          >
            <ChevronDown className={`h-4 w-4 transition ${showExtra ? 'rotate-180' : ''}`} />
            服務費／折扣／備註（選填）
            {(feeRate || discount || note) && <span className="ml-1 h-1.5 w-1.5 rounded-full bg-teal-500" />}
          </button>
          {showExtra && (
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label>
                <span className={labelCls}>服務費／稅金（%）</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="0.1"
                  value={feeRate}
                  onChange={(e) => {
                    setFeeRate(e.target.value)
                    clearError()
                  }}
                  placeholder="0"
                  className={`${inputCls} tabular-nums`}
                />
              </label>
              <label>
                <span className={labelCls}>折扣金額（元）</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={(e) => {
                    setDiscount(e.target.value)
                    clearError()
                  }}
                  placeholder="0"
                  className={`${inputCls} tabular-nums`}
                />
              </label>
              <label className="col-span-2">
                <span className={labelCls}>備註</span>
                <input value={note} maxLength={100} onChange={(e) => setNote(e.target.value)} placeholder="例如：含飲料" className={inputCls} />
              </label>
            </div>
          )}
        </div>

        {/* 摘要 */}
        <div className="space-y-1 rounded-2xl bg-teal-50 px-4 py-3 dark:bg-teal-500/10">
          <div className="flex items-center justify-between">
            <span className="text-sm text-teal-800 dark:text-teal-200">含費折後總額</span>
            <span className="text-lg font-bold tabular-nums text-teal-800 dark:text-teal-100">
              {totals.ok ? formatMoney(totals.totalCents) : '—'}
            </span>
          </div>
          {totals.ok && (totals.feeCents > 0 || totals.discountCents > 0) && (
            <p className="text-xs text-teal-700/80 dark:text-teal-200/70">
              小計 {formatMoney(totals.subtotalCents)} + 服務費 {formatMoney(totals.feeCents)} − 折扣 {formatMoney(totals.discountCents)}
            </p>
          )}
          {preview?.ok && selectedIds.length > 0 && (
            <p className="text-xs text-teal-700/80 dark:text-teal-200/70">
              共 {selectedIds.length} 人分攤
              {preview.remainderCents > 0 && `，尾差 ${preview.remainderCents} 分依「${remainderRuleName(remainderRule)}」處理`}
            </p>
          )}
        </div>

        {showErrors && errors.length > 0 && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
          >
            <p className="mb-1 flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-4 w-4" />
              尚無法儲存，請修正：
            </p>
            <ul className="list-inside list-disc space-y-0.5">
              {errors.map((er) => (
                <li key={er}>{er}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex gap-2">
          {editing && (
            <button type="button" onClick={onCancelEdit} className={`${btnSecondaryLg} flex-1`}>
              取消
            </button>
          )}
          <button type="submit" className={`${btnPrimaryLg} flex-[2]`}>
            {editing ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editing ? '儲存變更' : '新增消費'}
          </button>
        </div>
      </form>
    </Card>
  )
}

const RULE_NAMES = { first: '名單靠前者', payer: '主要墊付人吸收', largest: '分攤最大者吸收' }
const remainderRuleName = (rule) => RULE_NAMES[rule] ?? RULE_NAMES.first

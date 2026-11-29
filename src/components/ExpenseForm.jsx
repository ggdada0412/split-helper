import { useEffect, useMemo, useState } from 'react'
import { Check, CheckCheck, PencilLine, Plus, Receipt, X } from 'lucide-react'
import { Avatar, Card, CardHeader } from './ui.jsx'
import { getColor } from '../utils/colors.js'
import { formatMoney, splitAmount, toCents } from '../utils/money.js'

/**
 * 新增 / 編輯消費表單。
 * 父層以 key 控制重置：切換「編輯哪一筆」時會重新掛載。
 */
export default function ExpenseForm({ members, editing, onSave, onCancelEdit }) {
  const allIds = useMemo(() => members.map((m) => m.id), [members])

  const [title, setTitle] = useState(editing?.title ?? '')
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '')
  const [payerId, setPayerId] = useState(editing?.payerId ?? members[0]?.id ?? '')
  const [participantIds, setParticipantIds] = useState(editing?.participantIds ?? allIds)
  // 使用者尚未手動調整分攤成員時，新加入的成員自動納入
  const [customized, setCustomized] = useState(Boolean(editing))
  const [error, setError] = useState('')

  useEffect(() => {
    setParticipantIds((prev) => (customized ? prev.filter((id) => allIds.includes(id)) : allIds))
    setPayerId((prev) => (allIds.includes(prev) ? prev : allIds[0] ?? ''))
  }, [allIds, customized])

  const cents = toCents(amount || 0)
  const selected = members.filter((m) => participantIds.includes(m.id))
  const shares = splitAmount(cents, selected.map((m) => m.id))
  const shareValues = [...shares.values()]
  const uneven = shareValues.length > 0 && shareValues.some((v) => v !== shareValues[0])
  const allSelected = selected.length === members.length && members.length > 0

  const toggle = (id) => {
    setCustomized(true)
    setError('')
    setParticipantIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleAll = () => {
    setCustomized(true)
    setError('')
    setParticipantIds(allSelected ? [] : allIds)
  }

  const reset = () => {
    setTitle('')
    setAmount('')
    setParticipantIds(allIds)
    setCustomized(false)
    setError('')
  }

  const submit = (e) => {
    e.preventDefault()
    if (!title.trim()) return setError('請輸入消費項目名稱')
    if (!(cents > 0)) return setError('請輸入大於 0 的金額')
    if (!payerId) return setError('請選擇付款人')
    if (participantIds.length === 0) return setError('至少要選擇一位分攤成員')
    onSave({
      title: title.trim(),
      amount: cents / 100,
      payerId,
      participantIds: allIds.filter((id) => participantIds.includes(id)),
    })
    if (!editing) reset()
  }

  if (members.length === 0) {
    return (
      <Card>
        <CardHeader icon={Receipt} title="新增消費" />
        <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          👆 請先在上方新增成員，才能開始記帳喔！
        </p>
      </Card>
    )
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-100'

  return (
    <Card className={editing ? 'ring-2 ring-indigo-300' : ''}>
      <CardHeader
        icon={editing ? PencilLine : Receipt}
        title={editing ? '編輯消費' : '新增消費'}
        subtitle={editing ? `正在修改「${editing.title}」` : '記下每一筆花費'}
        action={
          editing && (
            <button
              onClick={onCancelEdit}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="取消編輯"
            >
              <X className="h-5 w-5" />
            </button>
          )
        }
      />

      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <label className="sm:col-span-3">
            <span className="mb-1.5 block text-xs font-medium text-slate-500">項目名稱</span>
            <input
              value={title}
              maxLength={40}
              onChange={(e) => {
                setTitle(e.target.value)
                setError('')
              }}
              placeholder="例如：燒肉晚餐"
              className={inputCls}
            />
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-medium text-slate-500">金額</span>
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
                  setError('')
                }}
                placeholder="0"
                className={`${inputCls} pl-7 font-semibold tabular-nums`}
              />
            </div>
          </label>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-medium text-slate-500">付款人</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="付款人">
            {members.map((m) => {
              const active = payerId === m.id
              return (
                <button
                  type="button"
                  key={m.id}
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPayerId(m.id)}
                  className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Avatar member={m} size="sm" className={active ? 'ring-2 ring-white' : ''} />
                  {m.name}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              分攤成員 <span className="text-slate-400">（{selected.length}/{members.length}）</span>
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {allSelected ? '取消全選' : '全選'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const active = participantIds.includes(m.id)
              return (
                <button
                  type="button"
                  key={m.id}
                  aria-pressed={active}
                  onClick={() => toggle(m.id)}
                  className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm ring-1 transition active:scale-95 ${
                    active
                      ? `${getColor(m.color).soft} font-medium`
                      : 'bg-white text-slate-400 ring-slate-200 hover:ring-slate-300'
                  }`}
                >
                  <span className="relative">
                    <Avatar member={m} size="sm" className={active ? '' : 'opacity-40 grayscale'} />
                    {active && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-white">
                        <Check className="h-2.5 w-2.5 text-emerald-600" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span>{m.name}</span>
                  {active && cents > 0 && (
                    <span className="text-xs font-semibold tabular-nums opacity-80">{formatMoney(shares.get(m.id))}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-indigo-50 px-4 py-3">
          <span className="text-sm text-indigo-700">每人分攤</span>
          <span className="text-lg font-bold tabular-nums text-indigo-700">
            {selected.length > 0 && cents > 0 ? (
              <>
                {uneven && <span className="mr-1 text-xs font-normal">約</span>}
                {formatMoney(Math.round(cents / selected.length))}
                <span className="ml-1 text-xs font-normal">× {selected.length} 人</span>
              </>
            ) : (
              <span className="text-sm font-normal text-indigo-400">—</span>
            )}
          </span>
        </div>

        {error && <p className="text-sm text-coral-600">{error}</p>}

        <div className="flex gap-2">
          {editing && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-medium text-slate-600 hover:bg-slate-200"
            >
              取消
            </button>
          )}
          <button
            type="submit"
            className="flex flex-[2] items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 active:scale-[0.98]"
          >
            {editing ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editing ? '儲存變更' : '新增消費'}
          </button>
        </div>
      </form>
    </Card>
  )
}

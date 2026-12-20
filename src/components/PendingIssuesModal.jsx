import { useState } from 'react'
import { AlertTriangle, Check, ClipboardList, EyeOff, Pencil, Undo2 } from 'lucide-react'
import { Avatar, Badge, Modal } from './ui.jsx'
import { btnOutlineSm, btnPrimarySm, btnSecondary, chipOff, chipOn, inputCls, labelCls } from './styles.js'
import { draftToExpense, resolveMemberId } from '../utils/importCsv.js'
import { pickColorIndex } from '../utils/colors.js'
import { uid } from '../utils/id.js'
import { formatMoney, toCents } from '../utils/money.js'

const NEW = '__new__'
const SKIP = '__skip__'
const REASON_LABEL = {
  unknown_member: '未知成員',
  missing_payer: '缺付款人',
  missing_participants: '缺參與者',
  bad_amount: '金額異常',
  fee_unconfirmed: '服務費待確認',
  other: '其他',
}

/** 單筆待確認事項的修正表單。 */
function IssueEditor({ issue, members, onResolve, onIgnore }) {
  const d = issue.draft
  const [title, setTitle] = useState(d.title)
  const [amount, setAmount] = useState(d.amount != null ? String(d.amount) : d.amountRaw)
  const [feeRate, setFeeRate] = useState(d.feeRate ? String(d.feeRate) : '')
  const [note, setNote] = useState(d.note)
  const [payerSel, setPayerSel] = useState(() => resolveMemberId(d.payerName, members) ?? '')
  const [participants, setParticipants] = useState(
    () => new Set(d.participantNames.map((n) => resolveMemberId(n, members)).filter(Boolean)),
  )
  const [choices, setChoices] = useState({}) // 未知名稱 -> memberId | NEW | SKIP
  const [errors, setErrors] = useState([])

  const unknownNames = [
    ...new Set([d.payerName, ...d.participantNames].filter((n) => n && !resolveMemberId(n, members))),
  ]
  const payerIsUnknown = d.payerName && !resolveMemberId(d.payerName, members)

  const toggle = (id) =>
    setParticipants((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const submit = () => {
    const problems = []
    const missing = unknownNames.filter((n) => !choices[n])
    if (missing.length > 0) problems.push(`請為「${missing.join('、')}」選擇要對應既有成員、新增成員或略過`)

    // 為選擇「新增成員」的名稱建立成員
    const newMembers = []
    for (const n of unknownNames) {
      if (choices[n] === NEW) {
        newMembers.push({ id: uid(), name: n, color: pickColorIndex([...members, ...newMembers]), aliases: [] })
      }
    }
    const allMembers = [...members, ...newMembers]
    const idOfName = (n) => {
      const known = resolveMemberId(n, members)
      if (known) return known
      const c = choices[n]
      if (c === NEW) return newMembers.find((m) => m.name === n)?.id ?? null
      if (c && c !== SKIP) return c
      return null
    }

    const payerId = d.payerName ? (payerIsUnknown ? idOfName(d.payerName) : resolveMemberId(d.payerName, members)) : payerSel
    if (!payerId && problems.length === 0) problems.push(d.payerName ? '付款人未選擇對應成員（不可略過付款人）' : '請選擇付款人')

    const ids = new Set(participants)
    for (const n of d.participantNames) {
      const id = idOfName(n)
      if (id) ids.add(id)
    }

    const aliasUpdates = unknownNames
      .filter((n) => choices[n] && choices[n] !== NEW && choices[n] !== SKIP)
      .map((n) => ({ memberId: choices[n], alias: n }))

    if (problems.length === 0) {
      const { expense, errors: errs } = draftToExpense(
        { title, amount: Number(amount), feeRate: Number(feeRate) || 0, note },
        { payerId, participantIds: [...ids], members: allMembers },
      )
      problems.push(...errs)
      if (errs.length === 0) return onResolve(issue.id, { newMembers, aliasUpdates, expense })
    }
    setErrors(problems)
  }

  return (
    <li className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/50 dark:bg-amber-500/5">
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-medium text-slate-700 dark:text-slate-200">CSV 第 {issue.row} 列</span>
        {issue.reasons.map((r, i) => (
          <Badge key={i} tone="amber">
            {REASON_LABEL[r.type] ?? r.type}
          </Badge>
        ))}
      </div>
      <ul className="mb-3 list-inside list-disc text-xs text-amber-800 dark:text-amber-200">
        {issue.reasons.map((r, i) => (
          <li key={i}>{r.message}</li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
        <label className="sm:col-span-3">
          <span className={labelCls}>項目名稱</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </label>
        <label className="sm:col-span-2">
          <span className={labelCls}>小計（元）</span>
          <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
        </label>
        <label className="sm:col-span-1">
          <span className={labelCls}>服務費 %</span>
          <input type="number" min="0" max="100" step="0.1" value={feeRate} onChange={(e) => setFeeRate(e.target.value)} className={inputCls} />
        </label>
      </div>

      {unknownNames.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className={labelCls}>未知成員處理</p>
          {unknownNames.map((n) => (
            <div key={n} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">「{n}」</span>
              <select value={choices[n] ?? ''} onChange={(e) => setChoices((c) => ({ ...c, [n]: e.target.value }))} className={`${inputCls.replace('w-full', 'w-auto')} min-w-40`}>
                <option value="">請選擇…</option>
                <option value={NEW}>新增為新成員</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    對應到「{m.name}」（記住為別名）
                  </option>
                ))}
                {n !== d.payerName && <option value={SKIP}>略過這個人</option>}
              </select>
            </div>
          ))}
        </div>
      )}

      {!d.payerName && (
        <div className="mt-3">
          <p className={labelCls}>付款人</p>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <button
                type="button"
                key={m.id}
                aria-pressed={payerSel === m.id}
                onClick={() => setPayerSel(m.id)}
                className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm ring-1 ${payerSel === m.id ? chipOn : chipOff}`}
              >
                <Avatar member={m} size="sm" />
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">分攤者（平均分攤）</p>
          <button
            type="button"
            className="text-xs font-medium text-teal-700 dark:text-teal-200"
            onClick={() => setParticipants(participants.size === members.length ? new Set() : new Set(members.map((m) => m.id)))}
          >
            {participants.size === members.length ? '取消全選' : '全選'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => {
            const on = participants.has(m.id)
            return (
              <button
                type="button"
                key={m.id}
                aria-pressed={on}
                onClick={() => toggle(m.id)}
                className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm ring-1 ${on ? chipOn : chipOff}`}
              >
                <Avatar member={m} size="sm" />
                {m.name}
              </button>
            )
          })}
        </div>
      </div>

      <label className="mt-3 block">
        <span className={labelCls}>備註</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
      </label>

      {errors.length > 0 && (
        <ul role="alert" className="mt-3 list-inside list-disc text-sm text-rose-600 dark:text-rose-300">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button onClick={() => onIgnore(issue.id)} className={btnOutlineSm}>
          <EyeOff className="h-3.5 w-3.5" />
          忽略此列
        </button>
        <button onClick={submit} className={btnPrimarySm}>
          <Check className="h-3.5 w-3.5" />
          確認修正並新增
        </button>
      </div>
    </li>
  )
}

function PendingBody({ onClose, issues, members, expenses, skippedExpenses, warnings, onResolve, onIgnore, onRestore, onEditExpense }) {
  const open = issues.filter((i) => i.status === 'open')
  const done = issues.filter((i) => i.status !== 'open')
  const expenseExists = (id) => expenses.some((e) => e.id === id)

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={ClipboardList}
      title="待確認事項"
      subtitle="處理或忽略都不會影響其他記帳功能"
      footer={
        <button onClick={onClose} className={btnSecondary}>
          關閉
        </button>
      }
    >
      <div className="space-y-6">
        <section>
          <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">匯入待確認（{open.length}）</h3>
          {open.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">沒有待確認的匯入資料。</p>
          ) : members.length === 0 ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">請先新增成員，才能修正這些資料。</p>
          ) : (
            <ul className="space-y-3">
              {open.map((i) => (
                <IssueEditor key={i.id} issue={i} members={members} onResolve={onResolve} onIgnore={onIgnore} />
              ))}
            </ul>
          )}
        </section>

        {skippedExpenses.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">未計入結算的消費（{skippedExpenses.length}）</h3>
            <ul className="space-y-2">
              {skippedExpenses.map(({ expense, reasons }) => (
                <li key={expense.id} className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-sm dark:border-amber-900/50 dark:bg-amber-500/5">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {expense.title} <span className="tabular-nums text-slate-500">{formatMoney(toCents(expense.amount) || 0)}</span>
                    </p>
                    <p className="text-xs text-amber-800 dark:text-amber-200">{reasons.join('；')}</p>
                  </div>
                  <button
                    onClick={() => {
                      onClose()
                      onEditExpense(expense)
                    }}
                    className={btnOutlineSm}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    修正
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {warnings.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">警告（{warnings.length}）</h3>
            <ul className="space-y-1.5 text-sm text-amber-800 dark:text-amber-200">
              {warnings.map((w, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  {w.message}
                </li>
              ))}
            </ul>
          </section>
        )}

        {done.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">已忽略／已處理（{done.length}）</h3>
            <ul className="space-y-1.5">
              {done.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                  <span className="min-w-0 flex-1 truncate">
                    第 {i.row} 列　{i.draft.title || '（無品項）'}
                  </span>
                  {i.status === 'resolved' ? <Badge tone="teal">已新增為消費</Badge> : <Badge>已忽略</Badge>}
                  <button onClick={() => onRestore(i.id)} className="flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-900/30">
                    <Undo2 className="h-3 w-3" />
                    復原
                    {i.status === 'resolved' && i.resolvedExpenseId && expenseExists(i.resolvedExpenseId) && '（刪除該筆消費）'}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {open.length + skippedExpenses.length + warnings.length + done.length === 0 && (
          <p className="text-center text-sm text-slate-500">目前沒有任何待處理項目 🎉</p>
        )}
      </div>
    </Modal>
  )
}

export default function PendingIssuesModal({ open, ...props }) {
  return open ? <PendingBody {...props} /> : null
}

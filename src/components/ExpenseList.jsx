import { ListOrdered, Pencil, ReceiptText, Trash2 } from 'lucide-react'
import { Avatar, Card, CardHeader, EmptyState } from './ui.jsx'
import { formatMoney, toCents } from '../utils/money.js'

export default function ExpenseList({ expenses, members, editingId, onEdit, onDelete }) {
  const byId = new Map(members.map((m) => [m.id, m]))

  return (
    <Card>
      <CardHeader icon={ListOrdered} title="消費紀錄" subtitle={`共 ${expenses.length} 筆`} />

      {expenses.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="還沒有任何消費"
          description="新增第一筆消費後，系統會自動幫你算出誰該付多少錢。"
        />
      ) : (
        <ul className="divide-y divide-slate-100">
          {[...expenses].reverse().map((e) => {
            const payer = byId.get(e.payerId)
            const participants = e.participantIds.map((id) => byId.get(id)).filter(Boolean)
            const isEditing = editingId === e.id
            return (
              <li
                key={e.id}
                className={`-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 transition ${isEditing ? 'bg-indigo-50' : ''}`}
              >
                <Avatar member={payer} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-medium text-slate-800">{e.title}</p>
                    <p className="shrink-0 font-semibold tabular-nums text-slate-800">{formatMoney(toCents(e.amount))}</p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-slate-500">
                      <span className="font-medium text-slate-600">{payer?.name}</span> 先付・
                      {participants.length === members.length ? '全員' : `${participants.length} 人`}分攤
                    </p>
                    <div className="flex shrink-0 -space-x-1.5">
                      {participants.slice(0, 5).map((m) => (
                        <Avatar key={m.id} member={m} size="sm" className="ring-2 ring-white" />
                      ))}
                      {participants.length > 5 && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
                          +{participants.length - 5}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <button
                    onClick={() => onEdit(e)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                    aria-label={`編輯 ${e.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onDelete(e)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-coral-50 hover:text-coral-600"
                    aria-label={`刪除 ${e.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

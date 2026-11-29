import { useState } from 'react'
import { UserPlus, Users, X } from 'lucide-react'
import { Avatar, Card, CardHeader, EmptyState } from './ui.jsx'
import { getColor } from '../utils/colors.js'

export default function MembersCard({ members, onAdd, onRemove }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('請輸入成員名稱')
    if (members.some((m) => m.name === trimmed)) return setError('已經有同名的成員囉')
    onAdd(trimmed)
    setName('')
    setError('')
  }

  return (
    <Card>
      <CardHeader icon={Users} title="成員" subtitle={`共 ${members.length} 人`} />

      <form onSubmit={submit} className="flex gap-2">
        <input
          value={name}
          maxLength={20}
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
          placeholder="輸入名字，按 Enter 新增"
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-4 focus:ring-indigo-100"
          aria-label="成員名稱"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 active:scale-95"
        >
          <UserPlus className="h-4 w-4" />
          <span className="hidden sm:inline">新增</span>
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-coral-600">{error}</p>}

      <div className="mt-4">
        {members.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="還沒有成員"
            description="先把一起出遊、聚餐的朋友加進來吧！至少需要 2 位成員才能分帳。"
          />
        ) : (
          <ul className="flex flex-wrap gap-2">
            {members.map((m) => (
              <li
                key={m.id}
                className={`group flex items-center gap-2 rounded-full py-1 pl-1 pr-2 ring-1 ${getColor(m.color).soft}`}
              >
                <Avatar member={m} size="sm" />
                <span className="text-sm font-medium">{m.name}</span>
                <button
                  onClick={() => onRemove(m)}
                  className="rounded-full p-0.5 opacity-60 transition hover:bg-white hover:opacity-100"
                  aria-label={`移除 ${m.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Check, Pencil, Wallet } from 'lucide-react'

export default function ActivityHeader({ title, onChange, actions }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(title)
  const inputRef = useRef(null)

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  const save = () => {
    const next = draft.trim()
    onChange(next || '我的揪團活動')
    setDraft(next || '我的揪團活動')
    setEditing(false)
  }

  return (
    <header className="flex flex-wrap items-center gap-3 sm:gap-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-200 dark:shadow-teal-950">
        <Wallet className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-xs font-medium tracking-wide text-teal-700 dark:text-teal-300">揪團分帳小幫手</p>
        {editing ? (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              maxLength={40}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={save}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setDraft(title)
                  setEditing(false)
                }
              }}
              className="w-full min-w-0 rounded-xl border border-teal-200 bg-white px-3 py-1 text-xl font-bold text-slate-800 outline-none ring-4 ring-teal-100 dark:border-teal-700 dark:bg-slate-800 dark:text-slate-100 dark:ring-teal-900/50 sm:text-2xl"
              aria-label="活動標題"
            />
            <button type="submit" className="rounded-xl bg-teal-600 p-2 text-white" aria-label="儲存標題">
              <Check className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <button
            onClick={() => {
              setDraft(title)
              setEditing(true)
            }}
            className="group flex max-w-full items-center gap-2 text-left"
            title="點擊編輯活動標題"
          >
            <h1 className="truncate text-xl font-bold text-slate-800 dark:text-slate-100 sm:text-2xl">{title}</h1>
            <Pencil className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-teal-600" />
          </button>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

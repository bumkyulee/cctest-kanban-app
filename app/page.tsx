'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase, Board } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'

export default function Home() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [boards, setBoards] = useState<Board[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [addError, setAddError] = useState('')

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) { router.push('/login'); return }
      setUser(data.user)
      fetchBoards()
    })
  }, [])

  async function getToken() {
    const { data: { session } } = await supabase.auth.getSession()
    return session?.access_token ?? ''
  }

  async function fetchBoards() {
    const token = await getToken()
    const res = await fetch('/api/boards', { headers: { Authorization: `Bearer ${token}` } })
    if (res.ok) setBoards(await res.json())
    setLoading(false)
  }

  async function addBoard() {
    const trimmed = input.trim()
    if (!trimmed || !user) return
    setAddError('')

    const token = await getToken()
    const res = await fetch('/api/boards', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: trimmed }),
    })
    const data = await res.json()
    if (!res.ok) { setAddError('보드 생성 실패: ' + (data.error ?? res.status)); return }
    setBoards([data, ...boards])
    setInput('')
  }

  async function deleteBoard(id: number) {
    const token = await getToken()
    await fetch(`/api/boards/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    setBoards(boards.filter(b => b.id !== id))
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <main className="min-h-screen bg-gray-50 py-16 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Kanban 보드</h1>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">{user?.email}</span>
            <button onClick={handleLogout} className="text-sm text-red-400 hover:text-red-600 transition">로그아웃</button>
          </div>
        </div>

        {addError && <p className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2 mb-4">{addError}</p>}

        <div className="flex gap-2 mb-8">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addBoard()}
            placeholder="새 보드 이름을 입력하세요"
            className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <button onClick={addBoard} className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition">생성</button>
        </div>

        {loading ? (
          <p className="text-center text-gray-400">불러오는 중...</p>
        ) : boards.length === 0 ? (
          <p className="text-center text-gray-400">보드가 없습니다.</p>
        ) : (
          <ul className="space-y-3">
            {boards.map(board => (
              <li key={board.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-lg px-4 py-3 shadow-sm">
                <Link href={`/board/${board.id}`} className="text-blue-600 font-medium hover:underline flex-1">
                  {board.title}
                  {board.owner_id === user?.id && <span className="ml-2 text-xs text-gray-400">(내 보드)</span>}
                </Link>
                {board.owner_id === user?.id && (
                  <button onClick={() => deleteBoard(board.id)} className="text-red-400 hover:text-red-600 transition text-sm ml-4">삭제</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}

'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'

type Card = { id: number; column_id: number; content: string; position: number; created_at: string }
type Column = { id: number; board_id: number; title: string; position: number; created_at: string; cards: Card[] }
type Board = { id: number; title: string; owner_id: string; created_at: string }
type Member = { id: number; board_id: number; user_id: string; role: 'owner' | 'member'; created_at: string; profiles?: { email: string } }

export default function BoardPage() {
  const { id } = useParams()
  const router = useRouter()
  const boardId = Number(id)

  const [user, setUser] = useState<User | null>(null)
  const [board, setBoard] = useState<Board | null>(null)
  const [columns, setColumns] = useState<Column[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [myRole, setMyRole] = useState<'owner' | 'member' | null>(null)
  const [loading, setLoading] = useState(true)
  const [cardInputs, setCardInputs] = useState<Record<number, string>>({})
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteError, setInviteError] = useState('')
  const [showMembers, setShowMembers] = useState(false)

  async function getToken() {
    const { data: { session } } = await supabase.auth.getSession()
    return session?.access_token ?? ''
  }

  function authHeader(token: string) {
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  }

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) { router.push('/login'); return }
      setUser(data.user)
      const token = await getToken()
      const res = await fetch(`/api/boards/${boardId}`, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) { router.push('/'); return }
      const json = await res.json()
      setBoard(json.board)
      setColumns(json.columns)
      setMembers(json.members)
      setMyRole(json.myRole)
      setLoading(false)
    })
  }, [boardId])

  const isOwner = myRole === 'owner'

  async function addCard(columnId: number) {
    const content = (cardInputs[columnId] ?? '').trim()
    if (!content) return
    const position = columns.find(c => c.id === columnId)?.cards.length ?? 0
    const token = await getToken()
    const res = await fetch('/api/cards', {
      method: 'POST',
      headers: authHeader(token),
      body: JSON.stringify({ column_id: columnId, content, position, board_id: boardId }),
    })
    if (!res.ok) return
    const card = await res.json()
    setColumns(columns.map(col => col.id === columnId ? { ...col, cards: [...col.cards, card] } : col))
    setCardInputs({ ...cardInputs, [columnId]: '' })
  }

  async function deleteCard(columnId: number, cardId: number) {
    const token = await getToken()
    await fetch(`/api/cards/${cardId}`, {
      method: 'DELETE',
      headers: authHeader(token),
      body: JSON.stringify({ board_id: boardId }),
    })
    setColumns(columns.map(col => col.id === columnId ? { ...col, cards: col.cards.filter(c => c.id !== cardId) } : col))
  }

  async function moveCard(card: Card, direction: 'left' | 'right') {
    const currentIndex = columns.findIndex(col => col.id === card.column_id)
    const targetIndex = direction === 'left' ? currentIndex - 1 : currentIndex + 1
    if (targetIndex < 0 || targetIndex >= columns.length) return
    const targetColumn = columns[targetIndex]
    const token = await getToken()
    await fetch(`/api/cards/${card.id}`, {
      method: 'PATCH',
      headers: authHeader(token),
      body: JSON.stringify({ column_id: targetColumn.id, position: targetColumn.cards.length, board_id: boardId }),
    })
    const updated = { ...card, column_id: targetColumn.id, position: targetColumn.cards.length }
    setColumns(columns.map(col => {
      if (col.id === card.column_id) return { ...col, cards: col.cards.filter(c => c.id !== card.id) }
      if (col.id === targetColumn.id) return { ...col, cards: [...col.cards, updated] }
      return col
    }))
  }

  async function inviteMember() {
    setInviteError('')
    const email = inviteEmail.trim()
    if (!email) return
    const token = await getToken()
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: authHeader(token),
      body: JSON.stringify({ board_id: boardId, email }),
    })
    const data = await res.json()
    if (!res.ok) { setInviteError(data.error ?? '초대 실패'); return }
    setMembers([...members, data])
    setInviteEmail('')
  }

  async function removeMember(memberId: number) {
    const token = await getToken()
    await fetch('/api/members', {
      method: 'DELETE',
      headers: authHeader(token),
      body: JSON.stringify({ member_id: memberId, board_id: boardId }),
    })
    setMembers(members.filter(m => m.id !== memberId))
  }

  if (loading) return <p className="text-center py-16 text-gray-400">불러오는 중...</p>

  return (
    <main className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/')} className="text-gray-500 hover:text-gray-700 text-sm">← 목록으로</button>
            <h1 className="text-2xl font-bold text-gray-800">{board?.title}</h1>
            <span className={`text-xs px-2 py-1 rounded-full ${myRole === 'owner' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-600'}`}>
              {myRole === 'owner' ? '소유자' : '멤버'}
            </span>
          </div>
          <button onClick={() => setShowMembers(!showMembers)} className="text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg px-3 py-1">
            멤버 관리 ({members.length})
          </button>
        </div>

        {showMembers && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6 shadow-sm">
            <h2 className="font-semibold text-gray-700 mb-3">멤버 목록</h2>
            <ul className="space-y-2 mb-4">
              {members.map(m => (
                <li key={m.id} className="flex items-center justify-between text-sm">
                  <span className="text-gray-700">
                    {m.profiles?.email ?? m.user_id}
                    <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${m.role === 'owner' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'}`}>
                      {m.role === 'owner' ? '소유자' : '멤버'}
                    </span>
                  </span>
                  {isOwner && m.role !== 'owner' && (
                    <button onClick={() => removeMember(m.id)} className="text-red-400 hover:text-red-600 text-xs">제거</button>
                  )}
                </li>
              ))}
            </ul>
            {isOwner && (
              <div className="flex gap-2">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && inviteMember()}
                  placeholder="초대할 이메일 입력"
                  className="flex-1 text-sm border border-gray-300 rounded px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
                <button onClick={inviteMember} className="bg-blue-500 text-white text-sm px-3 py-1.5 rounded hover:bg-blue-600 transition">초대</button>
              </div>
            )}
            {inviteError && <p className="text-xs text-red-500 mt-2">{inviteError}</p>}
          </div>
        )}

        <div className="flex gap-4 overflow-x-auto pb-4">
          {columns.map((col, colIndex) => (
            <div key={col.id} className="bg-gray-100 rounded-xl p-4 min-w-[260px] w-[260px] flex-shrink-0">
              <h2 className="font-semibold text-gray-700 mb-4">{col.title} <span className="text-gray-400 font-normal text-sm">({col.cards.length})</span></h2>
              <div className="space-y-2 mb-4">
                {col.cards.map(card => (
                  <div key={card.id} className="bg-white rounded-lg px-3 py-2 shadow-sm border border-gray-200">
                    <p className="text-gray-700 text-sm mb-2">{card.content}</p>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        {colIndex > 0 && <button onClick={() => moveCard(card, 'left')} className="text-xs text-gray-400 hover:text-blue-500 px-1">◀</button>}
                        {colIndex < columns.length - 1 && <button onClick={() => moveCard(card, 'right')} className="text-xs text-gray-400 hover:text-blue-500 px-1">▶</button>}
                      </div>
                      <button onClick={() => deleteCard(col.id, card.id)} className="text-xs text-red-300 hover:text-red-500">삭제</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-1">
                <input
                  type="text"
                  value={cardInputs[col.id] ?? ''}
                  onChange={e => setCardInputs({ ...cardInputs, [col.id]: e.target.value })}
                  onKeyDown={e => e.key === 'Enter' && addCard(col.id)}
                  placeholder="카드 추가..."
                  className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
                <button onClick={() => addCard(col.id)} className="bg-blue-500 text-white text-sm px-2 py-1 rounded hover:bg-blue-600">+</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}

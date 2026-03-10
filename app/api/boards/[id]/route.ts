import { NextRequest, NextResponse } from 'next/server'
import { adminClient, getAuthUser } from '@/lib/supabase-admin'

// GET /api/boards/[id] - 보드 상세 (컬럼 + 카드 + 멤버)
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const boardId = Number(id)

  // 멤버 여부 확인
  const { data: membership } = await adminClient
    .from('board_members').select('role').eq('board_id', boardId).eq('user_id', user.id).single()
  if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const [boardRes, colRes, cardRes, memberRes] = await Promise.all([
    adminClient.from('boards').select('*').eq('id', boardId).single(),
    adminClient.from('columns').select('*').eq('board_id', boardId).order('position'),
    adminClient.from('cards').select('*').order('position'),
    adminClient.from('board_members').select('*, profiles(email)').eq('board_id', boardId),
  ])

  const cols = (colRes.data ?? [])
  const allCards = (cardRes.data ?? [])
  const columnsWithCards = cols.map(col => ({
    ...col,
    cards: allCards.filter(c => c.column_id === col.id),
  }))

  return NextResponse.json({
    board: boardRes.data,
    columns: columnsWithCards,
    members: memberRes.data ?? [],
    myRole: membership.role,
  })
}

// DELETE /api/boards/[id] - 보드 삭제 (owner만)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const boardId = Number(id)

  const { data: board } = await adminClient.from('boards').select('owner_id').eq('id', boardId).single()
  if (!board || board.owner_id !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  await adminClient.from('boards').delete().eq('id', boardId)
  return NextResponse.json({ ok: true })
}

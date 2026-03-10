import { NextRequest, NextResponse } from 'next/server'
import { adminClient, getAuthUser } from '@/lib/supabase-admin'

// GET /api/boards - 내 보드 목록
export async function GET(req: NextRequest) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: members } = await adminClient
    .from('board_members').select('board_id').eq('user_id', user.id)
  const boardIds = (members ?? []).map(m => m.board_id)
  if (boardIds.length === 0) return NextResponse.json([])

  const { data: boards } = await adminClient
    .from('boards').select('*').in('id', boardIds).order('created_at', { ascending: false })
  return NextResponse.json(boards ?? [])
}

// POST /api/boards - 보드 생성
export async function POST(req: NextRequest) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { title } = await req.json()
  if (!title?.trim()) return NextResponse.json({ error: 'Title required' }, { status: 400 })

  const { data: board, error } = await adminClient
    .from('boards').insert({ title: title.trim(), owner_id: user.id }).select().single()
  if (error || !board) return NextResponse.json({ error: error?.message }, { status: 500 })

  await adminClient.from('board_members').insert({ board_id: board.id, user_id: user.id, role: 'owner' })
  await adminClient.from('columns').insert([
    { board_id: board.id, title: '할 일', position: 0 },
    { board_id: board.id, title: '진행 중', position: 1 },
    { board_id: board.id, title: '완료', position: 2 },
  ])
  return NextResponse.json(board, { status: 201 })
}

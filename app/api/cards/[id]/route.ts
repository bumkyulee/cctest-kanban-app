import { NextRequest, NextResponse } from 'next/server'
import { adminClient, getAuthUser } from '@/lib/supabase-admin'

// PATCH /api/cards/[id] - 카드 이동
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const { column_id, position, board_id } = await req.json()

  const { data: membership } = await adminClient
    .from('board_members').select('role').eq('board_id', board_id).eq('user_id', user.id).single()
  if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { error } = await adminClient.from('cards').update({ column_id, position }).eq('id', Number(id))
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

// DELETE /api/cards/[id] - 카드 삭제
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const { board_id } = await req.json()

  const { data: membership } = await adminClient
    .from('board_members').select('role').eq('board_id', board_id).eq('user_id', user.id).single()
  if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  await adminClient.from('cards').delete().eq('id', Number(id))
  return NextResponse.json({ ok: true })
}

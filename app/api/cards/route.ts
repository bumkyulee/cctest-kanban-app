import { NextRequest, NextResponse } from 'next/server'
import { adminClient, getAuthUser } from '@/lib/supabase-admin'

// POST /api/cards - 카드 추가
export async function POST(req: NextRequest) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { column_id, content, position, board_id } = await req.json()

  const { data: membership } = await adminClient
    .from('board_members').select('role').eq('board_id', board_id).eq('user_id', user.id).single()
  if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: card, error } = await adminClient
    .from('cards').insert({ column_id, content, position }).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(card, { status: 201 })
}

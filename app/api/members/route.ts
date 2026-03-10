import { NextRequest, NextResponse } from 'next/server'
import { adminClient, getAuthUser } from '@/lib/supabase-admin'

// POST /api/members - 멤버 초대
export async function POST(req: NextRequest) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { board_id, email } = await req.json()

  // owner만 초대 가능
  const { data: myMembership } = await adminClient
    .from('board_members').select('role').eq('board_id', board_id).eq('user_id', user.id).single()
  if (myMembership?.role !== 'owner') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: profile, error } = await adminClient
    .from('profiles').select('id, email').eq('email', email).single()
  if (error || !profile) return NextResponse.json({ error: '해당 이메일의 유저를 찾을 수 없습니다.' }, { status: 404 })

  const { data: existing } = await adminClient
    .from('board_members').select('id').eq('board_id', board_id).eq('user_id', profile.id).single()
  if (existing) return NextResponse.json({ error: '이미 멤버입니다.' }, { status: 409 })

  const { data: member, error: insertError } = await adminClient
    .from('board_members').insert({ board_id, user_id: profile.id, role: 'member' }).select().single()
  if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 })

  return NextResponse.json({ ...member, profiles: { email: profile.email } }, { status: 201 })
}

// DELETE /api/members - 멤버 제거
export async function DELETE(req: NextRequest) {
  const user = await getAuthUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { member_id, board_id } = await req.json()

  const { data: myMembership } = await adminClient
    .from('board_members').select('role').eq('board_id', board_id).eq('user_id', user.id).single()
  if (myMembership?.role !== 'owner') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  await adminClient.from('board_members').delete().eq('id', member_id)
  return NextResponse.json({ ok: true })
}

import { createClient } from '@supabase/supabase-js'
import { NextRequest } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// DB 작업용 service role 클라이언트 (RLS 우회)
export const adminClient = createClient(supabaseUrl, serviceKey)

// 요청에서 유저 인증 (Supabase Auth API 직접 호출 - ES256 지원)
export async function getAuthUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return null
  const anonClient = createClient(supabaseUrl, anonKey)
  const { data: { user } } = await anonClient.auth.getUser(token)
  return user ?? null
}

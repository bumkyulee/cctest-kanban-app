import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Board = {
  id: number
  title: string
  owner_id: string
  created_at: string
}

export type Column = {
  id: number
  board_id: number
  title: string
  position: number
  created_at: string
}

export type Card = {
  id: number
  column_id: number
  content: string
  position: number
  created_at: string
}

export type BoardMember = {
  id: number
  board_id: number
  user_id: string
  role: 'owner' | 'member'
  created_at: string
  profiles?: { email: string }
}

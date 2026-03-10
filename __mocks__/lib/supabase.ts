const mockFrom = jest.fn()
const mockAuth = {
  getUser: jest.fn(),
  signInWithPassword: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(),
}

export const supabase = {
  from: (...args: unknown[]) => mockFrom(...args),
  auth: mockAuth,
}

export type Board = { id: number; title: string; owner_id: string; created_at: string }
export type Column = { id: number; board_id: number; title: string; position: number; created_at: string }
export type Card = { id: number; column_id: number; content: string; position: number; created_at: string }
export type BoardMember = { id: number; board_id: number; user_id: string; role: 'owner' | 'member'; created_at: string; profiles?: { email: string } }

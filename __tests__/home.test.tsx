import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Home from '@/app/page'

const mockFrom = jest.fn()
const mockGetUser = jest.fn()
const mockSignOut = jest.fn()

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    auth: {
      getUser: () => mockGetUser(),
      signOut: () => mockSignOut(),
    },
  },
}))

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}))

const testUser = { id: 'user-1', email: 'test@example.com' }
const board1 = { id: 1, title: '테스트 보드', owner_id: 'user-1', created_at: '2024-01-01' }
const board2 = { id: 2, title: '공유 보드', owner_id: 'user-2', created_at: '2024-01-02' }

// board_members 쿼리 mock
function mockMembersQuery(boards: typeof board1[]) {
  mockFrom.mockReturnValueOnce({
    select: jest.fn().mockReturnValue({
      eq: jest.fn().mockResolvedValue({
        data: boards.map(b => ({ board_id: b.id })),
        error: null,
      }),
    }),
  })
}

// boards 쿼리 mock
function mockBoardsQuery(boards: typeof board1[]) {
  mockFrom.mockReturnValueOnce({
    select: jest.fn().mockReturnValue({
      in: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: boards, error: null }),
      }),
    }),
  })
}

function setupBoardsMock(boards: typeof board1[]) {
  mockGetUser.mockResolvedValue({ data: { user: testUser } })
  mockMembersQuery(boards)
  if (boards.length > 0) mockBoardsQuery(boards)
}

beforeEach(() => jest.resetAllMocks())

describe('Auth - 인증 상태', () => {
  test('로그인된 사용자의 이메일이 표시된다', async () => {
    setupBoardsMock([])
    render(<Home />)
    await waitFor(() => expect(screen.getByText('test@example.com')).toBeInTheDocument())
  })

  test('로그아웃 버튼이 표시된다', async () => {
    setupBoardsMock([])
    render(<Home />)
    await waitFor(() => expect(screen.getByText('로그아웃')).toBeInTheDocument())
  })
})

describe('Boards Read - 보드 목록 조회', () => {
  test('내 보드 목록이 렌더링된다', async () => {
    setupBoardsMock([board1, board2])
    render(<Home />)
    await waitFor(() => {
      expect(screen.getByText('테스트 보드')).toBeInTheDocument()
      expect(screen.getByText('공유 보드')).toBeInTheDocument()
    })
  })

  test('보드가 없을 때 안내 메시지가 표시된다', async () => {
    setupBoardsMock([])
    render(<Home />)
    await waitFor(() => expect(screen.getByText('보드가 없습니다.')).toBeInTheDocument())
  })

  test('내 보드에는 (내 보드) 표시가 된다', async () => {
    setupBoardsMock([board1, board2])
    render(<Home />)
    await waitFor(() => expect(screen.getByText('(내 보드)')).toBeInTheDocument())
  })
})

describe('Boards Create - 보드 생성', () => {
  test('보드 이름 입력 후 생성 버튼 클릭 시 boards + columns + board_members에 insert된다', async () => {
    setupBoardsMock([])
    const newBoard = { id: 3, title: '새 보드', owner_id: 'user-1', created_at: '2024-01-03' }

    mockFrom
      .mockReturnValueOnce({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: newBoard, error: null }),
          }),
        }),
      })
      .mockReturnValueOnce({
        insert: jest.fn().mockResolvedValue({ error: null }),
      })
      .mockReturnValueOnce({
        insert: jest.fn().mockResolvedValue({ error: null }),
      })

    render(<Home />)
    await waitFor(() => expect(screen.getByText('보드가 없습니다.')).toBeInTheDocument())

    const user = userEvent.setup()
    await user.type(screen.getByPlaceholderText('새 보드 이름을 입력하세요'), '새 보드')
    await user.click(screen.getByRole('button', { name: '생성' }))

    await waitFor(() => expect(screen.getByText('새 보드')).toBeInTheDocument())
  })

  test('Enter 키로도 보드를 생성할 수 있다', async () => {
    setupBoardsMock([])
    const newBoard = { id: 4, title: 'Enter 보드', owner_id: 'user-1', created_at: '2024-01-04' }

    mockFrom
      .mockReturnValueOnce({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: newBoard, error: null }),
          }),
        }),
      })
      .mockReturnValueOnce({ insert: jest.fn().mockResolvedValue({ error: null }) })
      .mockReturnValueOnce({ insert: jest.fn().mockResolvedValue({ error: null }) })

    render(<Home />)
    await waitFor(() => expect(screen.getByText('보드가 없습니다.')).toBeInTheDocument())

    const user = userEvent.setup()
    await user.type(screen.getByPlaceholderText('새 보드 이름을 입력하세요'), 'Enter 보드{Enter}')

    await waitFor(() => expect(screen.getByText('Enter 보드')).toBeInTheDocument())
  })
})

describe('Boards Delete - 보드 삭제', () => {
  test('owner는 삭제 버튼이 보이고, 삭제 시 목록에서 제거된다', async () => {
    setupBoardsMock([board1])

    mockFrom.mockReturnValueOnce({
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockResolvedValue({ error: null }),
      }),
    })

    render(<Home />)
    await waitFor(() => expect(screen.getByText('테스트 보드')).toBeInTheDocument())

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '삭제' }))

    await waitFor(() => expect(screen.queryByText('테스트 보드')).not.toBeInTheDocument())
  })

  test('owner가 아닌 보드에는 삭제 버튼이 없다', async () => {
    setupBoardsMock([board2])
    render(<Home />)
    await waitFor(() => expect(screen.getByText('공유 보드')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument()
  })
})

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BoardPage from '@/app/board/[id]/page'

const mockFrom = jest.fn()
const mockGetUser = jest.fn()

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    auth: { getUser: () => mockGetUser() },
  },
}))

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: '1' }),
  useRouter: () => ({ push: jest.fn() }),
}))

const testUser = { id: 'user-1', email: 'test@example.com' }
const board = { id: 1, title: '테스트 보드', owner_id: 'user-1', created_at: '2024-01-01' }
const col1 = { id: 10, board_id: 1, title: '할 일', position: 0, created_at: '2024-01-01' }
const col2 = { id: 11, board_id: 1, title: '진행 중', position: 1, created_at: '2024-01-01' }
const col3 = { id: 12, board_id: 1, title: '완료', position: 2, created_at: '2024-01-01' }
const card1 = { id: 100, column_id: 10, content: '할 일 카드', position: 0, created_at: '2024-01-01' }
const ownerMember = { id: 1, board_id: 1, user_id: 'user-1', role: 'owner' as const, created_at: '2024-01-01', profiles: { email: 'test@example.com' } }

function setupBoardMock(cards = [card1], members = [ownerMember]) {
  mockGetUser.mockResolvedValue({ data: { user: testUser } })
  // boards
  mockFrom.mockReturnValueOnce({
    select: jest.fn().mockReturnValue({
      eq: jest.fn().mockReturnValue({
        single: jest.fn().mockResolvedValue({ data: board, error: null }),
      }),
    }),
  })
  // columns
  mockFrom.mockReturnValueOnce({
    select: jest.fn().mockReturnValue({
      eq: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [col1, col2, col3], error: null }),
      }),
    }),
  })
  // cards
  mockFrom.mockReturnValueOnce({
    select: jest.fn().mockReturnValue({
      order: jest.fn().mockResolvedValue({ data: cards, error: null }),
    }),
  })
  // board_members
  mockFrom.mockReturnValueOnce({
    select: jest.fn().mockReturnValue({
      eq: jest.fn().mockResolvedValue({ data: members, error: null }),
    }),
  })
}

beforeEach(() => jest.resetAllMocks())

describe('Board Read - 보드 조회', () => {
  test('보드 제목과 3개 컬럼이 렌더링된다', async () => {
    setupBoardMock()
    render(<BoardPage />)
    await waitFor(() => {
      expect(screen.getByText('테스트 보드')).toBeInTheDocument()
      expect(screen.getByText('할 일')).toBeInTheDocument()
      expect(screen.getByText('진행 중')).toBeInTheDocument()
      expect(screen.getByText('완료')).toBeInTheDocument()
    })
  })

  test('카드 목록이 렌더링된다', async () => {
    setupBoardMock()
    render(<BoardPage />)
    await waitFor(() => expect(screen.getByText('할 일 카드')).toBeInTheDocument())
  })

  test('owner 역할 배지가 표시된다', async () => {
    setupBoardMock()
    render(<BoardPage />)
    await waitFor(() => expect(screen.getByText('소유자')).toBeInTheDocument())
  })
})

describe('Cards Create - 카드 추가', () => {
  test('카드 입력 후 + 버튼으로 카드가 추가된다', async () => {
    setupBoardMock([])
    const newCard = { id: 200, column_id: 10, content: '새 카드', position: 0, created_at: '2024-01-02' }
    mockFrom.mockReturnValueOnce({
      insert: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: newCard, error: null }),
        }),
      }),
    })

    render(<BoardPage />)
    await waitFor(() => expect(screen.getByText('테스트 보드')).toBeInTheDocument())

    const user = userEvent.setup()
    const inputs = screen.getAllByPlaceholderText('카드 추가...')
    await user.type(inputs[0], '새 카드')
    await user.click(screen.getAllByRole('button', { name: '+' })[0])

    await waitFor(() => expect(screen.getByText('새 카드')).toBeInTheDocument())
  })

  test('Enter 키로 카드를 추가할 수 있다', async () => {
    setupBoardMock([])
    const newCard = { id: 201, column_id: 10, content: 'Enter 카드', position: 0, created_at: '2024-01-02' }
    mockFrom.mockReturnValueOnce({
      insert: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: newCard, error: null }),
        }),
      }),
    })

    render(<BoardPage />)
    await waitFor(() => expect(screen.getByText('테스트 보드')).toBeInTheDocument())

    const user = userEvent.setup()
    const inputs = screen.getAllByPlaceholderText('카드 추가...')
    await user.type(inputs[0], 'Enter 카드{Enter}')

    await waitFor(() => expect(screen.getByText('Enter 카드')).toBeInTheDocument())
  })
})

describe('Cards Delete - 카드 삭제', () => {
  test('삭제 버튼 클릭 시 카드가 목록에서 제거된다', async () => {
    setupBoardMock()
    mockFrom.mockReturnValueOnce({
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockResolvedValue({ error: null }),
      }),
    })

    render(<BoardPage />)
    await waitFor(() => expect(screen.getByText('할 일 카드')).toBeInTheDocument())

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '삭제' }))

    await waitFor(() => expect(screen.queryByText('할 일 카드')).not.toBeInTheDocument())
  })
})

describe('Cards Move - 카드 이동', () => {
  test('▶ 버튼 클릭 시 update가 호출된다', async () => {
    setupBoardMock()
    const updateMock = jest.fn().mockReturnValue({
      eq: jest.fn().mockResolvedValue({ error: null }),
    })
    mockFrom.mockReturnValueOnce({ update: updateMock })

    render(<BoardPage />)
    await waitFor(() => expect(screen.getByText('할 일 카드')).toBeInTheDocument())

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '▶' }))

    await waitFor(() => expect(updateMock).toHaveBeenCalled())
  })
})

describe('Members - 멤버 관리', () => {
  test('멤버 관리 버튼 클릭 시 멤버 패널이 열린다', async () => {
    setupBoardMock()
    render(<BoardPage />)
    await waitFor(() => expect(screen.getByText(/멤버 관리/)).toBeInTheDocument())

    const user = userEvent.setup()
    await user.click(screen.getByText(/멤버 관리/))

    await waitFor(() => expect(screen.getByText('멤버 목록')).toBeInTheDocument())
  })

  test('멤버 목록에 owner 이메일이 표시된다', async () => {
    setupBoardMock()
    render(<BoardPage />)
    const user = userEvent.setup()
    await waitFor(() => expect(screen.getByText(/멤버 관리/)).toBeInTheDocument())
    await user.click(screen.getByText(/멤버 관리/))
    await waitFor(() => expect(screen.getByText('test@example.com')).toBeInTheDocument())
  })

  test('owner는 초대 입력창이 보인다', async () => {
    setupBoardMock()
    render(<BoardPage />)
    const user = userEvent.setup()
    await waitFor(() => expect(screen.getByText(/멤버 관리/)).toBeInTheDocument())
    await user.click(screen.getByText(/멤버 관리/))
    await waitFor(() => expect(screen.getByPlaceholderText('초대할 이메일 입력')).toBeInTheDocument())
  })

  test('member 역할은 초대 입력창이 없다', async () => {
    const memberOnly = [{ ...ownerMember, role: 'member' as const }]
    setupBoardMock([card1], memberOnly)
    render(<BoardPage />)
    const user = userEvent.setup()
    await waitFor(() => expect(screen.getByText(/멤버 관리/)).toBeInTheDocument())
    await user.click(screen.getByText(/멤버 관리/))
    await waitFor(() => expect(screen.queryByPlaceholderText('초대할 이메일 입력')).not.toBeInTheDocument())
  })

  test('초대 성공 시 멤버 목록에 추가된다', async () => {
    setupBoardMock()
    const inviteProfile = { id: 'user-2', email: 'invite@example.com' }
    mockFrom
      .mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: inviteProfile, error: null }),
          }),
        }),
      })
      .mockReturnValueOnce({
        insert: jest.fn().mockResolvedValue({ error: null }),
      })

    render(<BoardPage />)
    const user = userEvent.setup()
    await waitFor(() => expect(screen.getByText(/멤버 관리/)).toBeInTheDocument())
    await user.click(screen.getByText(/멤버 관리/))
    await waitFor(() => expect(screen.getByPlaceholderText('초대할 이메일 입력')).toBeInTheDocument())
    await user.type(screen.getByPlaceholderText('초대할 이메일 입력'), 'invite@example.com')
    await user.click(screen.getByRole('button', { name: '초대' }))
    await waitFor(() => expect(screen.getByText('invite@example.com')).toBeInTheDocument())
  })

  test('존재하지 않는 이메일 초대 시 에러 메시지가 표시된다', async () => {
    setupBoardMock()
    mockFrom.mockReturnValueOnce({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: null, error: { message: 'not found' } }),
        }),
      }),
    })

    render(<BoardPage />)
    const user = userEvent.setup()
    await waitFor(() => expect(screen.getByText(/멤버 관리/)).toBeInTheDocument())
    await user.click(screen.getByText(/멤버 관리/))
    await waitFor(() => expect(screen.getByPlaceholderText('초대할 이메일 입력')).toBeInTheDocument())
    await user.type(screen.getByPlaceholderText('초대할 이메일 입력'), 'nobody@example.com')
    await user.click(screen.getByRole('button', { name: '초대' }))
    await waitFor(() => expect(screen.getByText('해당 이메일의 유저를 찾을 수 없습니다.')).toBeInTheDocument())
  })
})

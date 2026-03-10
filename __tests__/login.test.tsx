import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginPage from '@/app/login/page'

const mockSignIn = jest.fn()
const mockSignUp = jest.fn()
const mockRouterPush = jest.fn()
const mockRouterRefresh = jest.fn()

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
      signUp: (...args: unknown[]) => mockSignUp(...args),
    },
  },
}))

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush, refresh: mockRouterRefresh }),
}))

beforeEach(() => jest.resetAllMocks())

describe('Auth Login - 로그인', () => {
  test('로그인 폼이 렌더링된다', () => {
    render(<LoginPage />)
    expect(screen.getByRole('heading', { name: '로그인' })).toBeInTheDocument()
    expect(screen.getByLabelText('이메일')).toBeInTheDocument()
    expect(screen.getByLabelText('비밀번호')).toBeInTheDocument()
  })

  test('로그인 성공 시 홈으로 리다이렉트된다', async () => {
    mockSignIn.mockResolvedValue({ error: null })
    render(<LoginPage />)

    const user = userEvent.setup()
    await user.type(screen.getByLabelText('이메일'), 'test@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'password123')
    await user.click(screen.getByRole('button', { name: '로그인' }))

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith({ email: 'test@example.com', password: 'password123' })
      expect(mockRouterPush).toHaveBeenCalledWith('/')
    })
  })

  test('로그인 실패 시 에러 메시지가 표시된다', async () => {
    mockSignIn.mockResolvedValue({ error: { message: 'Invalid credentials' } })
    render(<LoginPage />)

    const user = userEvent.setup()
    await user.type(screen.getByLabelText('이메일'), 'wrong@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'wrongpass')
    await user.click(screen.getByRole('button', { name: '로그인' }))

    await waitFor(() => expect(screen.getByText('Invalid credentials')).toBeInTheDocument())
  })
})

describe('Auth SignUp - 회원가입', () => {
  test('회원가입 링크 클릭 시 폼이 전환된다', async () => {
    render(<LoginPage />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '회원가입' }))
    expect(screen.getByRole('button', { name: '가입하기' })).toBeInTheDocument()
  })

  test('회원가입 성공 시 이메일 확인 안내 메시지가 표시된다', async () => {
    mockSignUp.mockResolvedValue({ error: null })
    render(<LoginPage />)

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '회원가입' }))
    await user.type(screen.getByLabelText('이메일'), 'new@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'password123')
    await user.click(screen.getByRole('button', { name: '가입하기' }))

    await waitFor(() =>
      expect(screen.getByText(/가입 확인 이메일을 발송했습니다/)).toBeInTheDocument()
    )
  })

  test('회원가입 실패 시 에러 메시지가 표시된다', async () => {
    mockSignUp.mockResolvedValue({ error: { message: 'User already registered' } })
    render(<LoginPage />)

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '회원가입' }))
    await user.type(screen.getByLabelText('이메일'), 'existing@example.com')
    await user.type(screen.getByLabelText('비밀번호'), 'password123')
    await user.click(screen.getByRole('button', { name: '가입하기' }))

    await waitFor(() => expect(screen.getByText('User already registered')).toBeInTheDocument())
  })
})

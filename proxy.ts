import { NextResponse, type NextRequest } from 'next/server'

// 인증 체크는 각 페이지 컴포넌트에서 처리
export async function proxy(request: NextRequest) {
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

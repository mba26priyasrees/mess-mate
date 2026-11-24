import { NextRequest, NextResponse } from 'next/server';
const MANAGER = process.env.NEXT_PUBLIC_APP_MODE === 'manager';
export function middleware(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (p.startsWith('/api/')) return NextResponse.next();
  const onMgr = p === '/manager' || p.startsWith('/manager/');
  if (MANAGER && !onMgr) return NextResponse.redirect(new URL('/manager', req.url));
  if (!MANAGER && onMgr) return NextResponse.redirect(new URL('/', req.url));
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next/|.*\\..*).*)'] };

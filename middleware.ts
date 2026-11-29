import { NextResponse, type NextRequest } from "next/server";

// Optional: set SITE_PASSWORD in Vercel to keep your lecture material private.
// Visit /?key=<password> once; a cookie remembers this browser.
export function middleware(req: NextRequest) {
  const pass = process.env.SITE_PASSWORD;
  if (!pass) return NextResponse.next();
  const key = req.nextUrl.searchParams.get("key");
  if (key === pass) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("key");
    const res = NextResponse.redirect(url);
    res.cookies.set("study-key", pass, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
    return res;
  }
  if (req.cookies.get("study-key")?.value === pass) return NextResponse.next();
  return new NextResponse("Private study space.", { status: 401 });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

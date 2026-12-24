import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const origin = process.env.RENDER_EXTERNAL_URL || request.nextUrl.origin
  const next = searchParams.get("next") === "/protected" ? "/protected" : "/dashboard"
  const code = searchParams.get("code")
  const redirect = (path: string) => {
    const response = NextResponse.redirect(new URL(path, origin))
    response.headers.set("Cache-Control", "private, no-store")
    response.headers.set("Referrer-Policy", "no-referrer")
    return response
  }
  if (code && !searchParams.has("error")) {
    try {
      const supabase = await createClient()
      const { data, error } = await supabase.auth.exchangeCodeForSession(code)
      if (!error && data.session) return redirect(next)
    } catch {
      // Never put confirmation codes or provider responses in browser history.
    }
  }
  return redirect("/auth/auth-code-error")
}

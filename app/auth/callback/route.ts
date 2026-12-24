import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const error_description = searchParams.get("error_description")
  
  // if "next" is in param, use it as the redirect URL
  const requested = searchParams.get("next")
  const next = requested === "/protected" ? requested : "/dashboard"

  // Handle OAuth errors
  if (error) {
    return NextResponse.redirect(`${origin}/auth/auth-code-error?error=${encodeURIComponent(error_description || error)}`)
  }

  if (code) {
    const supabase = await createClient()
    
    try {
      const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
      
      if (exchangeError) {
        return NextResponse.redirect(`${origin}/auth/auth-code-error?error=${encodeURIComponent(exchangeError.message)}`)
      }

      if (data.user) {
        return NextResponse.redirect(new URL(next, origin))
      }
    } catch (err) {
      return NextResponse.redirect(`${origin}/auth/auth-code-error?error=${encodeURIComponent("An unexpected error occurred")}`)
    }
  }

  // No code provided or other issues
  return NextResponse.redirect(`${origin}/auth/auth-code-error?error=${encodeURIComponent("No authentication code provided")}`)
}

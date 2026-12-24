"use client"

import type React from "react"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useEffect, useState } from "react"

export default function Page() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(true) }, [])
  const [isLoading, setIsLoading] = useState(false)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready || isLoading) return
    setIsLoading(true)
    setError(null)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      
      if (error) throw error
      
      if (!data.session) throw new Error("Please sign in again.")
      const next = new URLSearchParams(window.location.search).get("redirectedFrom")
      window.location.replace(next === "/protected" ? "/protected" : "/dashboard")
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ""
      if (/fetch|network|timeout/i.test(message)) {
        setError("Account services are temporarily unavailable. Try again or browse recipes as a guest.")
      } else if (/sending confirmation|email.*limit|not authorized|email address.*invalid/i.test(message)) {
        setError("We couldn't send a confirmation. Check your email address or browse recipes as a guest.")
      } else {
        setError(message || "Please try again.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-gradient-to-br from-background to-muted/20">
      <div className="w-full max-w-md">
        <div className="flex flex-col gap-8">
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-bold text-primary tracking-tight">PantryIQ</h1>
            <p className="text-muted-foreground text-lg">Recipe Navigator</p>
          </div>

          <Card className="shadow-lg border-0 bg-card/80 backdrop-blur-sm">
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-2xl font-semibold text-center">Welcome back</CardTitle>
              <CardDescription className="text-center text-base">Sign in to discover amazing recipes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form method="post" onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium">
                    Email
                  </Label>
                  <Input disabled={!ready}
                    id="email"
                    type="email" autoComplete="email"
                    placeholder="chef@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-medium">
                    Password
                  </Label>
                  <Input disabled={!ready}
                    id="password"
                    type="password" autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11"
                  />
                </div>
                {error && (
                  <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
                    {error}
                  </div>
                )}
                <Button type="submit" className="w-full h-11 text-base font-medium" disabled={!ready || isLoading}>
                  {isLoading ? "Signing in..." : "Sign in"}
                </Button>
              </form>
              {error && /not confirmed|unverified/i.test(error) && (
                <Link href="/auth/sign-up-success" className="block text-center text-sm underline">Request a new confirmation link</Link>
              )}
              <Link className="block text-sm text-center underline underline-offset-4" href="/">Browse recipes as a guest</Link>

              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  New to PantryIQ?{" "}
                  <Link
                    href="/auth/sign-up"
                    className="font-medium text-primary hover:text-primary/80 transition-colors"
                  >
                    Create an account
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

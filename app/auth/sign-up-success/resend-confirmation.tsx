"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function ResendConfirmation() {
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [notice, setNotice] = useState("")
  const [wait, setWait] = useState(0)
  useEffect(() => { setReady(true) }, [])
  useEffect(() => {
    if (wait < 1) return
    const timer = window.setTimeout(() => setWait(wait - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [wait])

  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium">Need a new confirmation link?</summary>
      <form method="post" className="mt-4 space-y-3" onSubmit={async event => {
        event.preventDefault()
        if (!ready || busy || wait) return
        const email = String(new FormData(event.currentTarget).get("email") || "").trim()
        setBusy(true)
        setNotice("")
        try {
          const { error } = await createClient().auth.resend({
            email, type: "signup", options: { emailRedirectTo: window.location.origin + "/auth/callback" }
          })
          if (error) throw error
          setNotice("If the account is waiting for confirmation, check your inbox and spam folder.")
        } catch {
          setNotice("We couldn't send a new link right now. Please try again later.")
        } finally {
          setWait(60)
          setBusy(false)
        }
      }}>
        <label htmlFor="confirm-email">Email used at sign-up</label>
        <Input name="email" id="confirm-email" type="email" autoComplete="email" required disabled={!ready || busy} />
        <Button variant="outline" disabled={!ready || busy || wait > 0} type="submit">
          {busy ? "Requesting link..." : wait ? "Try again in " + wait + "s" : "Resend confirmation"}
        </Button>
        <p role="status">{notice}</p>
      </form>
    </details>
  )
}

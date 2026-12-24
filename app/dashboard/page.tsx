import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { searchCatalog } from "@/lib/catalog.mjs"
import RecipeDashboard from "./recipe-dashboard"

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect("/auth/login")

  // Keep the first screen independent of the recipe API's cold start.
  return <RecipeDashboard initial={searchCatalog("", "name")} />
}

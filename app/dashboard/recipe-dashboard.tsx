'use client'

import { useState, useRef } from "react"
import { RecipeCard } from "@/components/recipe-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
// Using emoji alternatives to avoid Lucide React TypeScript issues
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"

import { findRecipes } from "@/lib/find-recipes"

const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "")
const localOnly = !apiUrl || (process.env.NODE_ENV === "production" &&
  !apiUrl.startsWith("https://"))

async function fetchRemote(mode: "ingredients" | "name", query: string, signal: AbortSignal) {
  if (mode === "name") {
    return fetch(apiUrl + "/api/recipes/search?limit=12&query=" + encodeURIComponent(query), { signal })
  }
  return fetch(apiUrl + "/api/recipes/suggest", {
    method: "POST", headers: { "Content-Type": "application/json" }, signal,
    body: JSON.stringify({ available_ingredients: query.split(",").map(s => s.trim()).filter(Boolean), max_recipes: 12 })
  })
}

interface Recipe {
  id: string
  name: string
  description: string
  ingredients: Array<{ name: string; quantity?: number; unit?: string }>
  instructions: string[]
  prep_time?: number
  cook_time?: number
  servings?: number
  difficulty?: string
  cuisine?: string
  image_url?: string
  match_score?: number
  match_percentage?: number
  matched_ingredients?: string[]
  missing_ingredients?: string[]
  total_matched?: number
  total_user_ingredients?: number
  substitution_suggestions?: Record<string, string[]>
  algorithm_used?: string
}

export default function RecipeDashboard({ initial }: { initial: Recipe[] }) {
  const [recipes, setRecipes] = useState(initial)
  const [searching, setSearching] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [ingredients, setIngredients] = useState("")
  const [source, setSource] = useState("Built-in catalogue")
  const [heading, setHeading] = useState("Featured Recipes")
  const active = useRef(0)
  const { toast } = useToast()

  function loadInitialRecipes() {
    active.current++
    setSearching(false)
    setSearchQuery("")
    setIngredients("")
    setRecipes(initial)
    setSource("Built-in catalogue")
    setHeading("Featured Recipes")
  }

  async function search(mode: "name" | "ingredients") {
    const query = (mode === "name" ? searchQuery : ingredients).trim()
    if (!query || query.length > 200) {
      toast({ title: "Enter a recipe name or ingredients (up to 200 characters)." })
      return
    }
    const terms = query.split(",").map(s => s.trim()).filter(Boolean)
    if (mode === "ingredients" && (!terms.length || terms.length > 12 || terms.some(t => t.length > 40))) {
      toast({ title: "Use up to 12 ingredients, each 40 characters or fewer." })
      return
    }
    const id = ++active.current
    setSearching(true)
    let rows: Recipe[] | undefined
    try {
      if (!localOnly) {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 4000)
        try {
          const res = await fetchRemote(mode, query, controller.signal)
          if (res.ok) {
            const data = await res.json()
            const matches = Array.isArray(data) ? data : data?.recipes
            if (Array.isArray(matches) && matches.length) rows = matches
          }
        } catch {
          // Cold starts and network failures fall back to the local catalogue.
        } finally {
          clearTimeout(timer)
        }
      }
      if (id !== active.current) return
      const results = rows ?? await findRecipes(query, mode)
      if (id !== active.current) return
      setRecipes(results)
      setSource(rows ? "Recipe API" : "Built-in catalogue")
      setHeading(mode === "name" ? "Search results" : "Recommended Recipes")
    } catch {
      if (id === active.current) toast({ title: "Could not load recipes. Please try again.", variant: "destructive" })
    } finally {
      if (id === active.current) setSearching(false)
    }
  }

  const searchRecipesByIngredients = () => search("ingredients")
  const searchRecipesByQuery = () => search("name")

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            PantryIQ Dashboard
          </h1>
          <p className="text-muted-foreground">
            Find a recipe by name or start with what you have in the kitchen.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{source}</Badge>
          <Button
            className="w-fit"
            onClick={() => {
              // Focus on the ingredients input to help user start searching
              const input = document.querySelector('input[placeholder*="Enter ingredients"]') as HTMLInputElement
              if (input) {
                input.focus()
                toast({
                  title: "Find Recipes",
                  description: "Enter ingredients you have (e.g., chicken, rice, onion) and click 'Find Recipes' button!",
                })
              }
            }}
          >
            Find Recipes
          </Button>
        </div>
      </div>


      {/* Ingredient Search */}
      <Card>
        <CardHeader>
          <CardTitle>
            Recipe Search
          </CardTitle>
          <CardDescription>
            Search by ingredients or recipe name to find matching recipes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="Enter ingredients (comma-separated): chicken, tomato, onion..."
              className="flex-1"
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              maxLength={200} onKeyDown={(e) => e.key === 'Enter' && searchRecipesByIngredients()}
            />
            <Button onClick={searchRecipesByIngredients} disabled={searching} className="min-w-[140px]">
              {searching ? '🔍 Searching...' : '🔍 Find Recipes'}
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="Or search by recipe name (e.g., biryani, dosa)..."
              className="flex-1"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              maxLength={200} onKeyDown={(e) => e.key === 'Enter' && searchRecipesByQuery()}
            />
            <Button variant="outline" onClick={searchRecipesByQuery} disabled={searching} className="min-w-[100px]">
              {searching ? '🔍...' : '🔍 Search'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recipe Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-semibold">
            {heading} ({recipes.length})
          </h2>
          {(heading !== "Featured Recipes" || searching) && (
            <Button variant="outline" onClick={loadInitialRecipes}>
              Reset
            </Button>
          )}
        </div>

        {recipes.length === 0 ? (
          <Card className="p-8 text-center">
            <div className="text-muted-foreground">
              <p className="text-lg mb-2">No recipes found</p>
              <p>Try searching with different ingredients or recipe names</p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

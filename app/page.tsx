import Link from "next/link"
import { Button } from "@/components/ui/button"

import { searchCatalog, type Match } from "@/lib/catalog.mjs"

export default async function Index({ searchParams }: {
  searchParams: Promise<{ pantry?: string }>
}) {
  const input = (await searchParams).pantry
  const query = typeof input === "string" ? input.trim() : ""
  let results: Match[] = []
  let message = ""
  if (query) {
    try {
      results = searchCatalog(query, "ingredients").slice(0, 6)
      if (!results.length) message = "No matches. Try a simpler name or a different ingredient."
    } catch (error) {
      message = error instanceof RangeError ? error.message : "The catalogue is temporarily unavailable."
    }
  }
  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center text-center p-6 bg-background">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="space-y-6">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary tracking-tight">
            What can you cook today?
          </h1>
          <p className="text-muted-foreground">Check the Indian recipe catalogue without signing in.</p>
        </div>
        <form action="/" method="get" className="mx-auto max-w-xl text-left space-y-2">
          <label htmlFor="pantry" className="font-medium">Ingredients you have</label>
          <div className="flex gap-2">
            <input id="pantry" name="pantry" key={query} defaultValue={query.slice(0, 200)} required
              maxLength={200} placeholder="rice, onion, tomato"
              className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-base" />
            <Button type="submit" size="lg">Find recipes</Button>
          </div>
          <p className="text-sm text-muted-foreground">Separate up to 12 ingredients with commas.</p>
        </form>
        {message && <p role="status">{message}</p>}
        {results.length > 0 && <section className="text-left space-y-3">
          <h2 className="text-xl font-semibold">Recipes using your ingredients</h2>
          <p className="text-sm text-muted-foreground">Expand a recipe for quantities and preparation. Check all ingredients for allergies.</p>
          {results.map(recipe => <details key={recipe.id} className="rounded-xl border p-4">
            <summary className="cursor-pointer font-medium">
              {recipe.name}
              <span className="block text-sm font-normal text-muted-foreground mt-1">
                Uses {recipe.total_matched} of {recipe.total_user_ingredients} pantry items
                {" / "}{recipe.missing_ingredients.length} other ingredient entries
              </span>
            </summary>
            <p className="mt-4 text-sm">{recipe.description}</p>
            <ul className="my-3 list-disc pl-5 text-sm">
              {recipe.ingredients.map(item => <li key={item.name}>{item.name}</li>)}
            </ul>
            {recipe.instructions.map((step, index) => <p className="mb-2" key={index}>{step}</p>)}
          </details>)}
        </section>}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/dashboard">
            <Button size="lg" className="text-lg px-8 py-3">
              My dashboard
            </Button>
          </Link>
          <Link href="/about">
            <Button variant="outline" size="lg" className="text-lg px-8 py-3">
              Learn More
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

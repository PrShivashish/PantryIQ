interface Recipe {
  id: string
  name: string
  description: string
  cuisine: string
  ingredients: { name: string }[]
  instructions: string[]
  prep_time: number
  cook_time: number
  servings: number
}

interface Match extends Recipe {
  matched_ingredients: string[]
  missing_ingredients: string[]
  total_matched: number
  total_user_ingredients: number
  match_score: number
  match_percentage: number
  algorithm_used: string
}

export function searchCatalog(query: string, mode: "ingredients"): Match[]
export function searchCatalog(query: string, mode: "name" | "ingredients"): Recipe[]

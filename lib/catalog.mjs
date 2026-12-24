import { parse } from "csv-parse/sync"
import { readFileSync } from "node:fs"
import { join } from "node:path"

let index
function normalize(text) {
  return text.trim().toLowerCase().replace(/\s+/gu, " ")
}

function catalog() {
  if (index) return index
  const path = join(process.cwd(), "backend", "services", "IndianFoodDatasetCSV.csv")
  const rows = parse(readFileSync(path), { columns: true, bom: true, skip_empty_lines: true })
  const byTerm = new Map()
  const items = rows.map((row, id) => {
    const parts = [...new Set((row.TranslatedIngredients || row.Ingredients).split(",")
      .map(t => t.trim()).filter(Boolean))]
    const normalized = parts.map(normalize)
    for (const word of new Set(normalized.join(" ").match(/[\p{L}\p{N}_]+/gu) || [])) {
      if (!byTerm.has(word)) byTerm.set(word, [])
      byTerm.get(word).push(id)
    }
    return { row, parts, normalized, name: row.TranslatedRecipeName || row.RecipeName }
  })
  index = { items, byTerm }
  return index
}

function format(item) {
  const { row, parts, name } = item
  return {
    id: row.Srno, name, cuisine: row.Cuisine, description: [row.Course, row.Diet, row.Cuisine].filter(Boolean).join(" / "),
    ingredients: parts.map(name => ({ name })),
    instructions: (row.TranslatedInstructions || row.Instructions || "").split(/\n+/).map(t => t.trim()).filter(Boolean),
    prep_time: Number(row.PrepTimeInMins), cook_time: Number(row.CookTimeInMins), servings: Number(row.Servings)
  }
}

export function searchCatalog(query, mode) {
  if (typeof query !== "string" || query.length > 200 || !["name", "ingredients"].includes(mode)) {
    throw new RangeError("Enter up to 200 characters.")
  }
  const { items, byTerm } = catalog()
  if (mode === "name") {
    const text = normalize(query)
    return items.filter(item => normalize(item.name).includes(text)).slice(0, 12).map(format)
  }
  const terms = [...new Set(query.split(",").map(normalize).filter(Boolean))].sort()
  if (!terms.length || terms.length > 12 || terms.some(t => t.length > 40 || !/[\p{L}\p{N}]/u.test(t))) {
    throw new RangeError("Enter 1 to 12 ingredients, separated by commas.")
  }
  const matches = new Map()
  for (const term of terms) {
    const token = term.match(/[\p{L}\p{N}_]+/u)[0]
    const pattern = new RegExp("(?<![\\p{L}\\p{N}_])" + term.replace(/[.*+?^$()|[\]\\]/g, "\\$&") + "(?:es|s)?(?![\\p{L}\\p{N}_])", "u")
    for (const suffix of ["", "s", "es"]) {
      for (const id of byTerm.get(token + suffix) || []) {
        const item = items[id]
        for (let i = 0; i < item.parts.length; i++) {
          if (!pattern.test(item.normalized[i])) continue
          if (!matches.has(id)) matches.set(id, { item, hits: new Set(), covered: new Set() })
          const match = matches.get(id)
          match.hits.add(term)
          match.covered.add(i)
        }
      }
    }
  }
  const missing = m => m.item.parts.length - m.covered.size
  return [...matches.values()].sort((a, b) =>
    b.hits.size - a.hits.size || missing(a) - missing(b) ||
    (a.item.row.Srno < b.item.row.Srno ? -1 : a.item.row.Srno > b.item.row.Srno ? 1 : 0)
  ).slice(0, 12).map(({ item, hits, covered }) => ({
    ...format(item), matched_ingredients: [...hits], total_matched: hits.size,
    missing_ingredients: item.parts.filter((_, i) => !covered.has(i)),
    total_user_ingredients: terms.length, match_score: hits.size / terms.length,
    match_percentage: Math.round(1000 * hits.size / terms.length) / 10, algorithm_used: "pantry-coverage-v1"
  }))
}

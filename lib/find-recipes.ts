"use server"

import { searchCatalog } from "./catalog.mjs"

export async function findRecipes(query: string, mode: "name" | "ingredients") {
  return searchCatalog(query, mode)
}

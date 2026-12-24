"""
FAST Indian Recipe Service - No API calls, instant results
Uses curated image URLs for accurate recipe images
"""

import csv
import re
import os
from typing import List, Dict, Optional
import logging
from difflib import SequenceMatcher
from services.image_service import get_image_service

logger = logging.getLogger(__name__)

class IndianRecipeService:
    """Fast service with curated recipe images"""
    
    def __init__(self):
        self.recipes = []
        self.csv_path = os.path.join(os.path.dirname(__file__), "__pycache__", "IndianFoodDatasetCSV.csv")
        self.image_service = get_image_service()
        self._load_recipes()
    
    def _load_recipes(self):
        """Load recipes from CSV file"""
        try:
            if not os.path.exists(self.csv_path):
                self.csv_path = os.path.join(os.path.dirname(__file__), "IndianFoodDatasetCSV.csv")
            
            if not os.path.exists(self.csv_path):
                logger.error(f"❌ CSV file not found at {self.csv_path}")
                return
            
            with open(self.csv_path, 'r', encoding='utf-8-sig') as file:
                csv_reader = csv.DictReader(file)
                for row in csv_reader:
                    self.recipes.append(row)
            
            logger.info(f"✅ Loaded {len(self.recipes)} Indian recipes from CSV")
        except Exception as e:
            logger.error(f"❌ Error loading CSV: {e}")
    
    def search_by_ingredients(self, ingredients: List[str], limit: int = 20,
                              diets=(), cuisine=None) -> List[Dict]:
        """Rank by the fraction of distinct pantry items used, then shopping effort."""
        pantry = sorted({" ".join(term.casefold().split()) for term in ingredients if term.strip()})
        if not pantry or limit < 1:
            return []
        patterns = {term: re.compile(r"(?<!\w)" + re.escape(term) + r"(?:es|s)?(?!\w)")
                    for term in pantry}
        labels = {
            "vegetarian": {"Vegetarian", "High Protein Vegetarian", "Vegan"},
            "vegan": {"Vegan"}, "gluten-free": {"Gluten Free"},
        }
        ranked = []
        for row in self.recipes:
            if any(row.get("Diet") not in labels.get(diet, set()) for diet in diets):
                continue
            if cuisine and cuisine.casefold() not in row.get("Cuisine", "").casefold().split():
                continue
            source = row.get("TranslatedIngredients") or row.get("Ingredients") or ""
            parts = list(dict.fromkeys(t.strip() for t in source.split(",") if t.strip()))
            matched = set()
            missing = []
            for part in parts:
                text = " ".join(part.casefold().split())
                hits = [term for term, regex in patterns.items() if regex.search(text)]
                if hits:
                    matched.update(hits)
                else:
                    missing.append(part)
            if matched:
                ranked.append((row, sorted(matched), missing))
        ranked.sort(key=lambda item: (-len(item[1]), len(item[2]), item[0].get("Srno","")))
        results = []
        for row, hits, missing in ranked[:limit]:
            score = len(hits) / len(pantry)
            results.append({**self._format_recipe(row),
                "match_score": score, "match_percentage": round(score * 100, 1),
                "matched_ingredients": hits, "missing_ingredients": missing,
                "total_matched": len(hits), "total_user_ingredients": len(pantry),
                "algorithm_used": "pantry-coverage-v1"})
        return results

    def _fuzzy_match(self, str1: str, str2: str, threshold: float = 0.8) -> bool:
        """Check if two strings are similar enough"""
        if len(str1) < 3 or len(str2) < 3:
            return False
        ratio = SequenceMatcher(None, str1, str2).ratio()
        return ratio >= threshold
    
    def search_by_name(self, query: str, limit: int = 20) -> List[Dict]:
        """Search recipes by name"""
        if not query or not self.recipes:
            return []
        
        query_lower = query.strip().lower()
        matched_recipes = []
        
        for recipe in self.recipes:
            recipe_name = recipe.get('TranslatedRecipeName', recipe.get('RecipeName', '')).lower()
            
            if (query_lower in recipe_name or 
                any(word in recipe_name for word in query_lower.split() if len(word) > 2)):
                
                formatted = self._format_recipe(recipe)
                formatted['algorithm_used'] = 'indian_dataset_name_search'
                
                # Calculate relevance score
                if recipe_name.startswith(query_lower):
                    formatted['match_score'] = 100
                elif query_lower in recipe_name:
                    formatted['match_score'] = 80
                else:
                    formatted['match_score'] = 60
                
                # Boost Indian recipes
                cuisine = recipe.get('Cuisine', '')
                if any(word in cuisine.lower() for word in ['indian', 'south', 'north']):
                    formatted['match_score'] *= 5
                
                matched_recipes.append(formatted)
        
        matched_recipes.sort(key=lambda r: r.get('match_score', 0), reverse=True)
        
        logger.info(f"✅ Found {len(matched_recipes)} recipes for '{query}'")
        return matched_recipes[:limit]
    
    def get_random_recipes(self, count: int = 20) -> List[Dict]:
        """Get featured famous Indian recipes"""
        if not self.recipes:
            return []
        
        # Famous Indian recipes to prioritize
        famous_keywords = [
            'biryani', 'butter chicken', 'tandoori', 'paneer tikka', 
            'masala dosa', 'idli', 'samosa', 'dal makhani', 'rogan josh',
            'palak paneer', 'chole bhature', 'vada pav', 'pav bhaji',
            'chicken tikka', 'naan', 'gulab jamun', 'rasgulla'
        ]
        
        # Find famous recipes first
        famous_recipes = []
        for recipe in self.recipes:
            recipe_name = recipe.get('TranslatedRecipeName', recipe.get('RecipeName', '')).lower()
            if any(keyword in recipe_name for keyword in famous_keywords):
                famous_recipes.append(recipe)
                if len(famous_recipes) >= count:
                    break
        
        # If not enough famous recipes, add more Indian recipes
        if len(famous_recipes) < count:
            indian_recipes = [r for r in self.recipes if 'indian' in r.get('Cuisine', '').lower()]
            remaining = count - len(famous_recipes)
            famous_recipes.extend(indian_recipes[:remaining])
        
        formatted_recipes = []
        for recipe in famous_recipes[:count]:
            formatted = self._format_recipe(recipe)
            formatted['algorithm_used'] = 'indian_dataset_featured'
            formatted_recipes.append(formatted)
        
        return formatted_recipes
    
    def _format_recipe(self, recipe: Dict) -> Dict:
        """Format recipe with curated image"""
        
        # Parse ingredients
        ingredients_str = recipe.get('TranslatedIngredients', recipe.get('Ingredients', ''))
        ingredients = []
        for ing in ingredients_str.split(','):
            ing = ing.strip()
            if ing:
                ingredients.append({
                    'name': ing,
                    'quantity': 1,
                    'unit': ''
                })
        
        # Parse instructions
        instructions_str = recipe.get('TranslatedInstructions', recipe.get('Instructions', ''))
        instructions = [s.strip() for s in instructions_str.split('.') if s.strip() and len(s.strip()) > 10][:15]
        
        # Get cuisine
        cuisine = recipe.get('Cuisine', 'Indian')
        recipe_name = recipe.get('TranslatedRecipeName', recipe.get('RecipeName', 'Unknown Recipe'))
        
        # Get accurate image using image service
        image_url = self.image_service.get_recipe_image(recipe_name, ingredients_str)
        
        return {
            'id': recipe.get('Srno', '0'),
            'name': recipe_name,
            'description': f"{recipe.get('Course', 'Main Course')} - {recipe.get('Diet', 'Vegetarian')} - {cuisine} Cuisine",
            'ingredients': ingredients,
            'instructions': instructions,
            'prep_time': int(recipe.get('PrepTimeInMins', 15)),
            'cook_time': int(recipe.get('CookTimeInMins', 30)),
            'servings': int(recipe.get('Servings', 4)),
            'difficulty': 'medium',
            'cuisine': cuisine,
            'image_url': image_url,
            'course': recipe.get('Course', 'Main Course'),
            'diet': recipe.get('Diet', 'Vegetarian'),
            'source_url': recipe.get('URL', '')
        }

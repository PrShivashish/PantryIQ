from services.indian_recipe_service import IndianRecipeService


def test_catalog_ids_and_bounded_coverage():
    service = IndianRecipeService()
    rows = service.search_by_ingredients(["rice"," Rice ","onion"], 12)
    assert len(rows) == 12
    assert len({r["id"] for r in rows}) == 12
    assert all(r["total_user_ingredients"] == 2 and 0 < r["match_score"] <= 1 for r in rows)
    assert all(a["match_score"] >= b["match_score"] for a,b in zip(rows, rows[1:]))


def test_filters_and_no_substring_hits():
    service = IndianRecipeService()
    service.recipes = [dict(Srno="1", Diet="Vegetarian", Cuisine="Indian",
                            TranslatedIngredients="2 tomatoes, eggplant, 1 onion")]
    assert not service.search_by_ingredients(["egg"])
    assert not service.search_by_ingredients(["tomato"], diets=["vegan"])
    assert not service.search_by_ingredients(["tomato"], cuisine="italian")
    item, = service.search_by_ingredients(["Tomato"], diets=["vegetarian"])
    assert item["matched_ingredients"] == ["tomato"]
    assert item["missing_ingredients"] == ["eggplant", "1 onion"]


def test_suggestion_endpoint():
    from fastapi.testclient import TestClient
    from main import app
    client = TestClient(app)
    url = "/api/recipes/suggest"
    response = client.post(url, json={"available_ingredients": ["rice", "onion"], "max_recipes": 3})
    assert response.status_code == 200
    assert len(response.json()) == 3
    assert all(0 < row["match_score"] <= 1 for row in response.json())
    assert client.post(url, json={"available_ingredients": [" "]}).status_code == 422

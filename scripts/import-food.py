"""Rebuild the small nutrient reference from the unzipped USDA SR Legacy CSV."""
import csv
import json
import sys
from pathlib import Path

source = Path(sys.argv[1])
target = Path(__file__).resolve().parents[1] / "backend"


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as handle:
        yield from csv.DictReader(handle)


foods = {}
for row in rows(target / "market.csv"):
    foods[row["fdc_id"]] = dict(name=row["name"], unit=row["unit"],
                                grams=float(row["grams"]), cents=int(row["price_cents"]),
                                aisle=row["aisle"], fdc_id=int(row["fdc_id"]))
for row in rows(source / "food.csv"):
    if row["fdc_id"] in foods:
        foods[row["fdc_id"]]["reference"] = row["description"]
fields = {"1008": "kcal", "1003": "protein", "1004": "fat", "1005": "carbs", "1079": "fiber"}
for row in rows(source / "food_nutrient.csv"):
    food = foods.get(row["fdc_id"])
    if food and row["nutrient_id"] in fields:
        food.setdefault("per100g", {})[fields[row["nutrient_id"]]] = float(row["amount"])
for food in foods.values():
    if not all(k in food["per100g"] for k in ("kcal", "protein", "fat", "carbs")):
        raise ValueError(food["name"])
    print(food["name"], food["reference"], food["per100g"]["kcal"])
data = {food.pop("name"): food for food in foods.values()}
(target / "foods.json").write_text(json.dumps(data, indent=2, ensure_ascii=True) + "\n")

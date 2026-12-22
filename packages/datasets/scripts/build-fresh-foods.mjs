// Writes data/fresh-foods.json from data/fresh-foods.tsv and USDA's SR Legacy download.
//
// Usage: node packages/datasets/scripts/build-fresh-foods.mjs <FoodData_Central_sr_legacy_food_json_*.json>
// The download is on https://fdc.nal.usda.gov/download-datasets (SR Legacy, JSON).

import { readFileSync, writeFileSync } from "node:fs";

const NUTRIENTS = {
  203: "protein",
  204: "fat",
  205: "carbohydrate",
  208: "energy",
  269: "sugars",
  291: "fibre",
  301: "calcium",
  303: "iron",
  304: "magnesium",
  305: "phosphorus",
  306: "potassium",
  307: "sodium",
  309: "zinc",
  312: "copper",
  317: "selenium",
  320: "vitamin-a",
  323: "vitamin-e",
  328: "vitamin-d",
  401: "vitamin-c",
  404: "vitamin-b1",
  405: "vitamin-b2",
  406: "vitamin-b3",
  415: "vitamin-b6",
  417: "folate",
  418: "vitamin-b12",
  430: "vitamin-k",
  601: "cholesterol",
  605: "trans-fat",
  606: "saturated-fat",
  645: "monounsaturated-fat",
  646: "polyunsaturated-fat",
};

const DATA = new URL("../data/", import.meta.url);
const [source] = process.argv.slice(2);
if (!source) throw new Error("Pass the SR Legacy JSON file.");

const foods = new Map(
  JSON.parse(readFileSync(source, "utf8")).SRLegacyFoods.map((food) => [food.fdcId, food])
);
const rows = readFileSync(new URL("fresh-foods.tsv", DATA), "utf8").trimEnd().split("\n").slice(1);
const selected = rows.map((row) => {
  const [id, category, name, aliases] = row.split("\t");
  const food = foods.get(Number(id));
  if (!food) throw new Error(`SR Legacy has no food ${id} (${name}).`);
  const amounts = {};
  for (const { nutrient, amount } of food.foodNutrients) {
    const code = NUTRIENTS[nutrient.number];
    if (code && amount !== undefined) amounts[code] = amount;
  }
  return {
    fdcId: food.fdcId,
    description: food.description.replace(/ \(Includes foods for USDA's .*\)$/, ""),
    category,
    name,
    aliases: aliases ? aliases.split(", ") : [],
    amounts: Object.fromEntries(Object.entries(amounts).sort(([a], [b]) => a.localeCompare(b))),
  };
});
const lines = selected.map((food) => JSON.stringify(food)).join(",\n");
writeFileSync(new URL("fresh-foods.json", DATA), `[\n${lines}\n]\n`);

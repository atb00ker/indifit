import { expect, test } from "@rstest/core";
import { splitIngredients } from "@web/products/ingredients";

test("keeps what is in brackets with its ingredient", () => {
  expect(splitIngredients("Wheat flour, thickeners (INS 508, INS 412), salt.")).toEqual([
    "Wheat flour",
    "thickeners (INS 508, INS 412)",
    "salt",
  ]);
});

test("does not split a number", () => {
  expect(splitIngredients("Cocoa 1,5%, milk")).toEqual(["Cocoa 1,5%", "milk"]);
});

test("shows a list with an open bracket as it is printed", () => {
  expect(splitIngredients("Oil (palm, salt, sugar")).toEqual(["Oil (palm, salt, sugar"]);
});

test("finds nothing in an empty text", () => {
  expect(splitIngredients(" ")).toEqual([]);
});

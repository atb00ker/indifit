import { expect, test } from "@rstest/core";
import { serverAddress } from "@ui/server";

test("reads a server's address", () => {
  expect(serverAddress(" food.example.com ")).toBe("https://food.example.com");
  expect(serverAddress("https://food.example.com:8443/products?q=1")).toBe(
    "https://food.example.com:8443"
  );
  expect(serverAddress("http://localhost:4000")).toBe("http://localhost:4000");
});

test("refuses what is not safe or not an address", () => {
  for (const text of ["", "http://food.example.com", "ftp://food.example.com", "two words"]) {
    expect(serverAddress(text)).toBeUndefined();
  }
});

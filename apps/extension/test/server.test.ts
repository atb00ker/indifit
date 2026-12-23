import { permissionFor } from "@extension/server";
import { expect, test } from "@rstest/core";

test("asks for the host of a server without its port", () => {
  expect(permissionFor("https://food.example.com:8443")).toBe("https://food.example.com/*");
  expect(permissionFor("http://localhost:3000")).toBe("http://localhost/*");
});

// Answers what the first screens of the app ask, like an empty Indifit server.
import { createServer } from "node:http";

const HEADERS = {
  "Access-Control-Allow-Origin": "http://tauri.localhost",
  "Access-Control-Allow-Headers": "*",
  "Content-Type": "application/json",
};
const nutrients = [{ nutrient: "energy", unit: "kcal", isMacro: true }];

createServer((request, response) => {
  const items = request.url?.startsWith("/api/v1/nutrients") ? nutrients : [];
  response.writeHead(200, HEADERS).end(JSON.stringify({ items, total: items.length }));
}).listen(3000, "127.0.0.1");

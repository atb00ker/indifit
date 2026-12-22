/**
 * The ingredients of a printed list. A comma inside brackets belongs to its ingredient, and one
 * between digits is part of a number.
 */
export function splitIngredients(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index++) {
    const symbol = text.charAt(index);
    if ("([{".includes(symbol)) depth++;
    else if (")]}".includes(symbol)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && (symbol === "," || symbol === ";")) {
      if (/^\d,\d$/.test(text.slice(index - 1, index + 2))) continue;
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  // A bracket that never closes would hide the rest of the list.
  if (depth > 0) return [text.trim()];
  parts.push(text.slice(start));
  return parts.map((part) => part.trim().replace(/\.$/, "")).filter(Boolean);
}

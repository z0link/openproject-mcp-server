/**
 * HAL+JSON response transformation utilities.
 *
 * Strips HAL metadata (_links, _type) and flattens _embedded data
 * to reduce token usage when returning responses to the LLM.
 */

/** Keys to remove from HAL+JSON objects */
const HAL_KEYS = new Set(["_links", "_type"]);

/** Detect Formattable fields ({ format, raw, html }) and return only raw */
function isFormattable(value: unknown): value is { format: string; raw: string; html: string } {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.format === "string" &&
    typeof obj.raw === "string" &&
    typeof obj.html === "string"
  );
}

/**
 * Recursively strip HAL metadata from an API response.
 *
 * - Removes `_links` and `_type`
 * - Flattens `_embedded` (merges its properties into the parent)
 * - Simplifies Formattable fields to just the raw string
 * - Preserves pagination metadata (total, count, pageSize, offset)
 */
export function stripHal(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(stripHal);
  if (typeof obj !== "object") return obj;

  const source = obj as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(source)) {
    // Skip HAL metadata keys
    if (HAL_KEYS.has(key)) continue;

    // Flatten _embedded: merge its properties into result
    if (key === "_embedded") {
      if (typeof value === "object" && value !== null) {
        for (const [embeddedKey, embeddedValue] of Object.entries(value as Record<string, unknown>)) {
          result[embeddedKey] = stripHal(embeddedValue);
        }
      }
      continue;
    }

    // Simplify Formattable fields to raw string
    if (isFormattable(value)) {
      result[key] = value.raw;
      continue;
    }

    // Recurse into nested objects/arrays
    result[key] = stripHal(value);
  }

  return result;
}

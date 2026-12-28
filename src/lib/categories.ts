import type { CategoryMeta } from "./types";

export const DEFAULT_CATEGORIES: CategoryMeta[] = [
  { key: "training", label: "Training & planning" },
  { key: "activities", label: "Activities" },
  { key: "recovery", label: "Recovery & wellness" },
  { key: "ai-coach", label: "AI Coach" },
  { key: "integrations", label: "Integrations" },
  { key: "messages", label: "Messages & crew" },
  { key: "progress", label: "Progress" },
  { key: "new-feature", label: "New feature" },
  { key: "bug-report", label: "Bug reports" },
  { key: "other", label: "Something else" },
];

const NAMED_TONES = new Set([
  "training",
  "activities",
  "recovery",
  "ai-coach",
  "integrations",
  "messages",
  "progress",
  "new-feature",
  "bug-report",
  "other",
]);

const CUSTOM_TONE_COUNT = 9;

/** CSS tone class for a category dot or chip. Built-in keys keep their own color. */
export function categoryTone(key: string): string {
  if (NAMED_TONES.has(key)) return key;
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return `tone-${hash % CUSTOM_TONE_COUNT}`;
}

export function isKnownCategory(
  key: string,
  categories: CategoryMeta[],
): boolean {
  return categories.some((category) => category.key === key);
}

function labelFromKey(key: string): string {
  const words = key.replace(/[-_]+/g, " ").trim();
  if (!words) return "Something else";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function getCategory(
  key: string,
  categories: CategoryMeta[] = DEFAULT_CATEGORIES,
): CategoryMeta {
  return (
    categories.find((category) => category.key === key) ??
    DEFAULT_CATEGORIES.find((category) => category.key === key) ?? {
      key,
      label: labelFromKey(key),
    }
  );
}

export function normalizeCategories(value: unknown): CategoryMeta[] {
  if (!Array.isArray(value)) return DEFAULT_CATEGORIES;
  const seen = new Set<string>();
  const result: CategoryMeta[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const key = typeof record.key === "string" ? record.key.trim() : "";
    const label = typeof record.label === "string" ? record.label.trim() : "";
    if (!key || !label || seen.has(key)) continue;
    seen.add(key);
    result.push({ key, label });
  }
  return result.length > 0 ? result : DEFAULT_CATEGORIES;
}

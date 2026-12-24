import type { CategoryKey } from "./types";

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { key: "training", label: "Training & planning" },
  { key: "activities", label: "Activities" },
  { key: "recovery", label: "Recovery & wellness" },
  { key: "ai-coach", label: "AI Coach" },
  { key: "integrations", label: "Integrations" },
  { key: "messages", label: "Messages & crew" },
  { key: "progress", label: "Progress" },
  { key: "bug-report", label: "Bug reports" },
  { key: "other", label: "Something else" },
];

export const CATEGORY_BY_KEY = Object.fromEntries(
  CATEGORIES.map((category) => [category.key, category]),
) as Record<CategoryKey, CategoryMeta>;

export function isCategoryKey(value: string | null): value is CategoryKey {
  return value !== null && value in CATEGORY_BY_KEY;
}

export function getCategory(key: string): CategoryMeta {
  return CATEGORY_BY_KEY[key as CategoryKey] ?? CATEGORY_BY_KEY.other;
}

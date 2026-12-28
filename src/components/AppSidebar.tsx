import { useState } from "react";
import { categoryTone } from "../lib/categories";
import type { CategoryFilter, CategoryMeta, SortMode } from "../lib/types";
import {
  ChevronDownIcon,
  ClockIcon,
  ExternalLinkIcon,
  FlameIcon,
  GridIcon,
} from "./Icons";

interface AppSidebarProps {
  category: CategoryFilter;
  categories: CategoryMeta[];
  sort: SortMode;
  categoryCounts: Record<string, number>;
  onSelectCategory: (category: CategoryFilter) => void;
  onSelectSort: (sort: SortMode) => void;
}

const STORAGE_KEY = "z2_rail_categories_open";

function readCategoriesOpen(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "closed";
  } catch {
    return true;
  }
}

export function AppSidebar({
  category,
  categories,
  sort,
  categoryCounts,
  onSelectCategory,
  onSelectSort,
}: AppSidebarProps) {
  const [categoriesOpen, setCategoriesOpen] = useState(readCategoriesOpen);

  function toggleCategories() {
    setCategoriesOpen((open) => {
      const next = !open;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "open" : "closed");
      } catch {
        // The toggle still works when browser storage is blocked.
      }
      return next;
    });
  }

  return (
    <aside className="app-rail" aria-label="Board navigation">
      <div className="app-rail__inner">
        <a className="brand app-rail__brand" href="/" aria-label="zone2 feature board, home">
          <img
            className="brand__mark"
            src="/brand-mark.webp"
            width={32}
            height={32}
            alt=""
            draggable={false}
          />
          <span className="brand__name">zone2.fyi</span>
        </a>
        <nav className="rail-nav" aria-label="Sort requests">
          <button
            type="button"
            className={`rail-item ${sort === "top" ? "is-active" : ""}`}
            aria-pressed={sort === "top"}
            onClick={() => onSelectSort("top")}
          >
            <FlameIcon size={18} strokeWidth={1.8} />
            <span className="rail-item__label">Top voted</span>
          </button>
          <button
            type="button"
            className={`rail-item ${sort === "newest" ? "is-active" : ""}`}
            aria-pressed={sort === "newest"}
            onClick={() => onSelectSort("newest")}
          >
            <ClockIcon size={18} strokeWidth={1.8} />
            <span className="rail-item__label">Newest</span>
          </button>
        </nav>

        <button
          type="button"
          className="rail-section-toggle"
          aria-expanded={categoriesOpen}
          aria-controls="rail-categories"
          onClick={toggleCategories}
        >
          <span>Categories</span>
          <ChevronDownIcon
            className={`rail-section-toggle__chevron ${categoriesOpen ? "is-open" : ""}`}
            size={15}
            strokeWidth={2}
          />
        </button>
        <div id="rail-categories" className="rail-collapse" hidden={!categoriesOpen}>
          <nav className="rail-nav" aria-label="Filter by category">
            <button
              type="button"
              className={`rail-item ${category === "all" ? "is-active" : ""}`}
              aria-pressed={category === "all"}
              onClick={() => onSelectCategory("all")}
            >
              <GridIcon size={18} strokeWidth={1.8} />
              <span className="rail-item__label">All requests</span>
              <span className="rail-item__count">{categoryCounts.all ?? 0}</span>
            </button>
            {categories.map((item) => (
              <button
                type="button"
                key={item.key}
                className={`rail-item ${category === item.key ? "is-active" : ""}`}
                aria-pressed={category === item.key}
                onClick={() => onSelectCategory(item.key)}
              >
                <span
                  className={`category-dot category-dot--${categoryTone(item.key)}`}
                  aria-hidden="true"
                />
                <span className="rail-item__label">{item.label}</span>
                <span className="rail-item__count">
                  {categoryCounts[item.key] ?? 0}
                </span>
              </button>
            ))}
          </nav>
        </div>

        <div className="app-rail__foot">
          <a
            className="rail-link"
            href="https://zone2.fyi"
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLinkIcon size={15} strokeWidth={1.8} />
            zone2.fyi
          </a>
          <a
            className="rail-link"
            href="https://github.com/NOTAM-bobk/forum.zone2.fyi"
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLinkIcon size={15} strokeWidth={1.8} />
            GitHub
          </a>
        </div>
      </div>
    </aside>
  );
}

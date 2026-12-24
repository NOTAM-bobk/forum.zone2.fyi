import { CATEGORIES } from "../lib/categories";
import type { CategoryFilter, SortMode } from "../lib/types";
import { ClockIcon, ExternalLinkIcon, FlameIcon, GridIcon } from "./Icons";

interface AppSidebarProps {
  category: CategoryFilter;
  sort: SortMode;
  categoryCounts: Record<CategoryFilter, number>;
  onSelectCategory: (category: CategoryFilter) => void;
  onSelectSort: (sort: SortMode) => void;
}

export function AppSidebar({
  category,
  sort,
  categoryCounts,
  onSelectCategory,
  onSelectSort,
}: AppSidebarProps) {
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
        <span className="app-rail__badge">Feature board</span>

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

        <p className="rail-label">Categories</p>
        <nav className="rail-nav" aria-label="Filter by category">
          <button
            type="button"
            className={`rail-item ${category === "all" ? "is-active" : ""}`}
            aria-pressed={category === "all"}
            onClick={() => onSelectCategory("all")}
          >
            <GridIcon size={18} strokeWidth={1.8} />
            <span className="rail-item__label">All requests</span>
            <span className="rail-item__count">{categoryCounts.all}</span>
          </button>
          {CATEGORIES.map((item) => (
            <button
              type="button"
              key={item.key}
              className={`rail-item ${category === item.key ? "is-active" : ""}`}
              aria-pressed={category === item.key}
              onClick={() => onSelectCategory(item.key)}
            >
              <span
                className={`category-dot category-dot--${item.key}`}
                aria-hidden="true"
              />
              <span className="rail-item__label">{item.label}</span>
              <span className="rail-item__count">{categoryCounts[item.key]}</span>
            </button>
          ))}
        </nav>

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

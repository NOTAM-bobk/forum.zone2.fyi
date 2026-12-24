import { CATEGORIES, getCategory } from "../lib/categories";
import { pluralize } from "../lib/format";
import type {
  CategoryFilter,
  FeatureRequest,
  SortMode,
} from "../lib/types";
import {
  AlertIcon,
  ArrowUpIcon,
  PlusIcon,
  RefreshIcon,
} from "./Icons";
import { RequestCard } from "./RequestCard";

interface BoardProps {
  category: CategoryFilter;
  sort: SortMode;
  query: string;
  totalCount: number;
  categoryCounts: Record<CategoryFilter, number>;
  visibleRequests: FeatureRequest[];
  loading: boolean;
  error: string | null;
  pendingVotes: Set<string>;
  highlightedId: string | null;
  onCategoryChange: (category: CategoryFilter) => void;
  onSortChange: (sort: SortMode) => void;
  onVote: (id: string) => void;
  onOpen: (id: string) => void;
  onShare: () => void;
  onShareIdea: (title: string) => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

function EmptyMark() {
  return (
    <div className="empty-mark" aria-hidden="true">
      <span />
      <span />
      <span />
      <span className="empty-mark__dot" />
    </div>
  );
}

function BoardSkeleton() {
  return (
    <section
      id="board"
      className="board"
      aria-labelledby="board-loading-heading"
      aria-busy="true"
    >
      <h2 id="board-loading-heading" className="sr-only">
        Loading feature requests
      </h2>
      <div className="category-row category-row--skeleton" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((item) => (
          <div className="skeleton skeleton--chip" key={item} />
        ))}
      </div>
      <div className="board-toolbar" aria-hidden="true">
        <div>
          <div className="skeleton skeleton--heading" />
          <div className="skeleton skeleton--sub" />
        </div>
        <div className="skeleton skeleton--sort" />
      </div>
      <div className="request-list" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div className="skeleton-card" key={item}>
            <div className="skeleton skeleton--vote" />
            <div className="skeleton-card__lines">
              <div className="skeleton skeleton--line skeleton--line-sm" />
              <div className="skeleton skeleton--line skeleton--line-lg" />
              <div className="skeleton skeleton--line skeleton--line-md" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Board({
  category,
  sort,
  query,
  totalCount,
  categoryCounts,
  visibleRequests,
  loading,
  error,
  pendingVotes,
  highlightedId,
  onCategoryChange,
  onSortChange,
  onVote,
  onOpen,
  onShare,
  onShareIdea,
  onClearFilters,
  onRetry,
}: BoardProps) {
  const trimmedQuery = query.trim();

  if (loading) return <BoardSkeleton />;

  if (error) {
    return (
      <section id="board" className="board" aria-labelledby="board-heading">
        <div className="board-message board-message--error" role="alert">
          <span className="board-message__icon" aria-hidden="true">
            <AlertIcon size={24} />
          </span>
          <h2 id="board-heading">The board did not load.</h2>
          <p>{error}</p>
          <button type="button" className="btn btn--primary" onClick={onRetry}>
            <RefreshIcon size={17} />
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (totalCount === 0) {
    return (
      <section id="board" className="board" aria-labelledby="board-heading">
        <div className="board-message board-message--empty">
          <EmptyMark />
          <h2 id="board-heading">No requests yet. Start the board.</h2>
          <p>
            Have an idea that would make zone2 better? Share it. Your request
            starts with one vote from you, and others can add theirs.
          </p>
          <button type="button" className="btn btn--primary btn--lg" onClick={onShare}>
            <PlusIcon size={18} />
            Share a request
          </button>
        </div>
      </section>
    );
  }

  const isFiltered = trimmedQuery.length > 0 || category !== "all";
  const boardTitle = trimmedQuery
    ? category === "all"
      ? "Search results"
      : getCategory(category).label
    : category !== "all"
      ? getCategory(category).label
      : sort === "top"
        ? "Most wanted"
        : "Newest requests";

  const subtitle = trimmedQuery
    ? visibleRequests.length === 0
      ? `No requests match “${trimmedQuery}”.`
      : `Requests that match “${trimmedQuery}”.`
    : category !== "all"
      ? sort === "top"
        ? "Ranked by community votes."
        : "Fresh ideas in this category."
      : sort === "top"
        ? "Ranked by community votes. The top request leads the board."
        : "Fresh ideas, newest first.";

  const canFeature =
    sort === "top" && category === "all" && trimmedQuery.length === 0;
  const featuredRequest =
    canFeature && visibleRequests.length > 0 ? visibleRequests[0] : null;
  const remainingRequests = featuredRequest
    ? visibleRequests.slice(1)
    : visibleRequests;
  const firstRank = featuredRequest ? 2 : 1;

  return (
    <section id="board" className="board" aria-labelledby="board-heading">
      <div className="category-block">
        <h2 id="category-heading" className="section-label">
          Browse by category
        </h2>
        <div
          className="category-row"
          role="group"
          aria-labelledby="category-heading"
        >
          <button
            type="button"
            className={`filter-chip ${category === "all" ? "is-active" : ""}`}
            aria-pressed={category === "all"}
            onClick={() => onCategoryChange("all")}
          >
            All requests
            <span className="filter-chip__count">{categoryCounts.all}</span>
          </button>
          {CATEGORIES.map((item) => (
            <button
              type="button"
              key={item.key}
              className={`filter-chip ${
                category === item.key ? "is-active" : ""
              }`}
              aria-pressed={category === item.key}
              onClick={() => onCategoryChange(item.key)}
            >
              {item.label}
              <span className="filter-chip__count">
                {categoryCounts[item.key]}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="board-toolbar">
        <div className="board-toolbar__heading">
          <h2 id="board-heading" className="board-title">
            {boardTitle}
          </h2>
          <p className="board-subtitle">{subtitle}</p>
        </div>
        <div className="board-toolbar__right">
          <span className="result-count" aria-live="polite">
            {visibleRequests.length === totalCount
              ? `${totalCount} ${pluralize(totalCount, "request")}`
              : `${visibleRequests.length} of ${totalCount}`}
          </span>
          <div className="sort-control" role="group" aria-label="Sort requests">
            <button
              type="button"
              className={sort === "top" ? "is-active" : ""}
              aria-pressed={sort === "top"}
              onClick={() => onSortChange("top")}
            >
              <ArrowUpIcon size={14} strokeWidth={2.4} />
              Top voted
            </button>
            <button
              type="button"
              className={sort === "newest" ? "is-active" : ""}
              aria-pressed={sort === "newest"}
              onClick={() => onSortChange("newest")}
            >
              Newest
            </button>
          </div>
        </div>
      </div>

      {visibleRequests.length === 0 ? (
        <div className="board-message board-message--empty">
          <EmptyMark />
          <h3 id="empty-heading">
            {trimmedQuery
              ? `No requests match “${trimmedQuery}”.`
              : `Nothing in ${getCategory(category).label} yet.`}
          </h3>
          <p>
            {trimmedQuery
              ? "Try another word, check a different category, or share this idea if it is new."
              : "Be the first to share an idea in this category."}
          </p>
          <div className="board-message__actions">
            {isFiltered && (
              <button type="button" className="btn btn--ghost" onClick={onClearFilters}>
                Clear filters
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => onShareIdea(trimmedQuery)}
            >
              <PlusIcon size={17} />
              {trimmedQuery ? "Share this idea" : "Share a request"}
            </button>
          </div>
        </div>
      ) : (
        <div className="request-list">
          {featuredRequest && (
            <RequestCard
              request={featuredRequest}
              rank={1}
              featured
              pending={pendingVotes.has(featuredRequest.id)}
              highlighted={highlightedId === featuredRequest.id}
              onVote={onVote}
              onOpen={onOpen}
            />
          )}
          {remainingRequests.map((request, index) => (
            <RequestCard
              key={request.id}
              request={request}
              rank={sort === "top" ? firstRank + index : undefined}
              pending={pendingVotes.has(request.id)}
              highlighted={highlightedId === request.id}
              onVote={onVote}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
    </section>
  );
}

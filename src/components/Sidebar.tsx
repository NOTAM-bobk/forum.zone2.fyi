import { getCategory } from "../lib/categories";
import { timeAgo } from "../lib/format";
import type { FeatureRequest } from "../lib/types";
import { ArrowUpIcon, RefreshIcon } from "./Icons";

interface SidebarProps {
  recentRequests: FeatureRequest[];
  loading: boolean;
  error: string | null;
  onSelectRequest: (id: string) => void;
  onRetry: () => void;
}

export function Sidebar({
  recentRequests,
  loading,
  error,
  onSelectRequest,
  onRetry,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Recent requests and voting guide">
      <section className="side-card recent-card" aria-labelledby="recent-heading">
        <div className="side-card__head">
          <h2 id="recent-heading">Recent requests</h2>
          <span className="side-card__hint">Newest first</span>
        </div>

        {loading ? (
          <div className="recent-skeleton" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => (
              <div className="skeleton skeleton--recent" key={item} />
            ))}
          </div>
        ) : error && recentRequests.length === 0 ? (
          <div className="side-error">
            <p>Recent requests are unavailable right now.</p>
            <button type="button" className="text-btn" onClick={onRetry}>
              <RefreshIcon size={14} />
              Try again
            </button>
          </div>
        ) : recentRequests.length === 0 ? (
          <div className="recent-empty">
            <p className="recent-empty__title">Nothing here yet.</p>
            <p>Your idea could be the first one on the board.</p>
          </div>
        ) : (
          <ol className="recent-list">
            {recentRequests.map((request) => {
              const category = getCategory(request.category);
              return (
                <li key={request.id}>
                  <button
                    type="button"
                    className="recent-item"
                    onClick={() => onSelectRequest(request.id)}
                  >
                    <span
                      className={`category-dot category-dot--${category.key}`}
                      aria-hidden="true"
                    />
                    <span className="recent-item__body">
                      <span className="recent-item__title">{request.title}</span>
                      <span className="recent-item__meta">
                        <span>{category.label}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={request.createdAt}>
                          {timeAgo(request.createdAt)}
                        </time>
                      </span>
                    </span>
                    <span
                      className="recent-item__votes"
                      aria-label={`${request.voteCount} ${request.voteCount === 1 ? "vote" : "votes"}`}
                    >
                      <ArrowUpIcon size={11} strokeWidth={2.5} />
                      {request.voteCount}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="side-card guide-card" aria-labelledby="guide-heading">
        <h2 id="guide-heading">How the board works</h2>
        <ol className="guide-list">
          <li>
            <span className="guide-step__num" aria-hidden="true">
              1
            </span>
            <div>
              <strong>Share one clear idea.</strong>
              <p>Search first, then describe the feature and the problem it solves.</p>
            </div>
          </li>
          <li>
            <span className="guide-step__num" aria-hidden="true">
              2
            </span>
            <div>
              <strong>Vote for what matters.</strong>
              <p>Each request starts with one vote from the person who posted it.</p>
            </div>
          </li>
          <li>
            <span className="guide-step__num" aria-hidden="true">
              3
            </span>
            <div>
              <strong>Top ideas rise.</strong>
              <p>The most voted requests move to the top of the board.</p>
            </div>
          </li>
        </ol>
        <p className="guide-note">
          Votes are linked to this browser. One vote per request, and you can
          remove it at any time.
        </p>
      </section>
    </aside>
  );
}

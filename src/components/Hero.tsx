import { ArrowDownIcon, PlusIcon } from "./Icons";
import { pluralize } from "../lib/format";

interface HeroProps {
  requestCount: number;
  voteCount: number;
  onShare: () => void;
  onSeeTop: () => void;
}

export function Hero({
  requestCount,
  voteCount,
  onShare,
  onSeeTop,
}: HeroProps) {
  const hasRequests = requestCount > 0;

  return (
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero__content">
        <p className="hero__kicker">Feature board</p>
        <h1 id="hero-heading" className="hero__title">
          What should zone2 build next?
        </h1>
        <p className="hero__copy">
          Share the feature that would make your training week easier. Vote for
          the ideas you want most, and watch the highest-voted requests rise to
          the top of the board.
        </p>
        <div className="hero__actions">
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={onShare}
          >
            <PlusIcon size={18} strokeWidth={2.1} />
            Share a request
          </button>
          {hasRequests && (
            <button
              type="button"
              className="btn btn--ghost btn--lg"
              onClick={onSeeTop}
            >
              See top voted
              <ArrowDownIcon size={16} strokeWidth={1.9} />
            </button>
          )}
        </div>
        <p className="hero__meta">
          {hasRequests
            ? `${requestCount} ${pluralize(requestCount, "request")} from the community. ${voteCount} ${pluralize(voteCount, "vote")} cast so far.`
            : "No requests yet. Yours could be the first."}
        </p>
      </div>

      <dl className="hero__stats">
        <div className="hero-stat">
          <dt>Requests</dt>
          <dd>{requestCount}</dd>
        </div>
        <div className="hero-stat">
          <dt>Votes cast</dt>
          <dd>{voteCount}</dd>
        </div>
      </dl>
    </section>
  );
}

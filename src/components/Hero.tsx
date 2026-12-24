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
        <p className="hero__kicker">For runners, riders, and triathletes</p>
        <h1 id="hero-heading" className="hero__title">
          <span className="hero__line">What should</span>
          <span className="hero__line">zone2 build next?</span>
        </h1>
        <p className="hero__copy">
          Share the feature that would make your training week easier. Vote for
          the ideas you want most, and watch the highest-voted requests rise to
          the top of the board.
        </p>
        <div className="hero__actions">
          <button
            type="button"
            className="btn btn--signal btn--lg"
            onClick={onShare}
          >
            <PlusIcon size={19} />
            Share a request
          </button>
          {hasRequests && (
            <button
              type="button"
              className="btn btn--on-dark btn--lg"
              onClick={onSeeTop}
            >
              See top voted
              <ArrowDownIcon size={17} />
            </button>
          )}
        </div>
        <p className="hero__meta">
          {hasRequests
            ? `${requestCount} ${pluralize(requestCount, "request")} from the community. ${voteCount} ${pluralize(voteCount, "vote")} cast so far.`
            : "No requests yet. Yours could be the first."}
        </p>
      </div>
    </section>
  );
}

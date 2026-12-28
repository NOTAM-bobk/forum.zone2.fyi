import type { Viewer } from "../lib/types";
import { CheckIcon, ShareIcon } from "./Icons";

interface HeroProps {
  viewer: Viewer | null;
  onShare: () => void;
}

const RULES = [
  "Share one unique request",
  "Vote for the features you want",
  "Most voted request rises",
];

export function Hero({ viewer, onShare }: HeroProps) {
  return (
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero__content">
        <h1 id="hero-heading" className="hero__title">
          Feature requests for zone2
        </h1>
        <div className="hero__actions">
          {viewer ? (
            <>
              <p className="hero__signed-in" title={`Signed in as ${viewer.name}`}>
                <span className="hero__check" aria-hidden="true">
                  <CheckIcon size={13} strokeWidth={2.8} />
                </span>
                <span>Signed in as</span>
                <strong>{viewer.name}</strong>
              </p>
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={onShare}
              >
                <ShareIcon size={17} strokeWidth={1.9} />
                Share
              </button>
            </>
          ) : (
            <>
              <a
                className="btn btn--primary btn--lg"
                href="https://zone2.fyi/login"
              >
                Sign in / Sign up
              </a>
              <button
                type="button"
                className="btn btn--ghost btn--lg"
                onClick={onShare}
              >
                <ShareIcon size={17} strokeWidth={1.9} />
                Share
              </button>
            </>
          )}
        </div>
        <ul className="hero__rules" aria-label="How the board works">
          {RULES.map((rule) => (
            <li key={rule} className="hero__rule">
              <span className="hero__check" aria-hidden="true">
                <CheckIcon size={13} strokeWidth={2.8} />
              </span>
              {rule}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

import type { Viewer } from "../lib/types";
import { CheckIcon, ShareIcon } from "./Icons";

interface HeroProps {
  viewer: Viewer | null;
  onShare: () => void;
}

export function Hero({ viewer, onShare }: HeroProps) {
  return (
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero__glow" aria-hidden="true" />
      <div className="hero__content">
        <h1 id="hero-heading" className="hero__title">
          Share an idea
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
      </div>
    </section>
  );
}

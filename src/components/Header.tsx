import type { RefObject } from "react";
import { ExternalLinkIcon, PlusIcon, SearchIcon, XIcon } from "./Icons";

interface HeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
  onShare: () => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

export function Header({
  query,
  onQueryChange,
  onShare,
  searchInputRef,
}: HeaderProps) {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <a className="brand topbar__brand" href="/" aria-label="zone2 feature board, home">
          <img
            className="brand__mark"
            src="/brand-mark.webp"
            width={28}
            height={28}
            alt=""
            draggable={false}
          />
          <span className="brand__name">zone2.fyi</span>
          <span className="brand__slash" aria-hidden="true">
            /
          </span>
          <span className="brand__tag">feature board</span>
        </a>

        <form
          className="search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <SearchIcon className="search__icon" size={17} strokeWidth={1.9} />
          <input
            ref={searchInputRef}
            id="board-search"
            className="search__input"
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search requests, features, or people"
            aria-label="Search feature requests"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {query ? (
            <button
              type="button"
              className="search__clear"
              aria-label="Clear search"
              onClick={() => {
                onQueryChange("");
                searchInputRef.current?.focus();
              }}
            >
              <XIcon size={15} />
            </button>
          ) : (
            <kbd className="search__kbd" aria-hidden="true">
              /
            </kbd>
          )}
        </form>

        <div className="topbar__actions">
          <a
            className="header-link"
            href="https://zone2.fyi"
            target="_blank"
            rel="noreferrer"
            aria-label="zone2.fyi"
          >
            <span className="header-link__label">zone2.fyi</span>
            <ExternalLinkIcon size={13} strokeWidth={1.9} />
          </a>
          <button
            type="button"
            className="btn btn--primary btn--sm btn--header"
            onClick={onShare}
          >
            <PlusIcon size={16} strokeWidth={2.1} />
            <span className="btn__label-long">Share an idea</span>
            <span className="btn__label-short">Share</span>
          </button>
        </div>
      </div>
    </header>
  );
}

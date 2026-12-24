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
    <header className="site-header">
      <div className="site-header__inner">
        <a className="brand" href="/" aria-label="zone2 feature board, home">
          <span className="brand__mark" aria-hidden="true">
            2
          </span>
          <span className="brand__name">zone2</span>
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
          <SearchIcon className="search__icon" size={19} />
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
              <XIcon size={16} />
            </button>
          ) : (
            <kbd className="search__kbd" aria-hidden="true">
              /
            </kbd>
          )}
        </form>

        <div className="site-header__actions">
          <a
            className="header-link"
            href="https://zone2.fyi"
            target="_blank"
            rel="noreferrer"
          >
            zone2.fyi
            <ExternalLinkIcon size={13} />
          </a>
          <button
            type="button"
            className="btn btn--primary btn--sm btn--header"
            onClick={onShare}
          >
            <PlusIcon size={17} />
            <span className="btn__label-long">Share an idea</span>
            <span className="btn__label-short">Share</span>
          </button>
        </div>
      </div>
    </header>
  );
}

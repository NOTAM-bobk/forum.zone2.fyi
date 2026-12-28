import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppSidebar } from "./components/AppSidebar";
import { Board } from "./components/Board";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { RequestComposer } from "./components/RequestComposer";
import { RequestDetail } from "./components/RequestDetail";
import { Toast, type ToastMessage } from "./components/Toast";
import { ArrowUpIcon, ExternalLinkIcon } from "./components/Icons";
import {
  addComment,
  createRequest,
  errorMessage,
  fetchBoard,
  toggleVote,
} from "./lib/api";
import {
  DEFAULT_CATEGORIES,
  getCategory,
  isKnownCategory,
} from "./lib/categories";
import type {
  CategoryFilter,
  CategoryKey,
  CategoryMeta,
  FeatureRequest,
  NewCommentInput,
  NewRequestInput,
  RequestComment,
  SortMode,
  Viewer,
} from "./lib/types";

interface InitialState {
  query: string;
  category: CategoryFilter;
  sort: SortMode;
  requestId: string | null;
}

function readInitialState(): InitialState {
  const params = new URLSearchParams(window.location.search);
  const categoryParam = params.get("category");
  const requestParam = params.get("request");
  return {
    query: params.get("q") ?? "",
    category:
      categoryParam && categoryParam.length > 0 && categoryParam.length <= 40
        ? categoryParam
        : "all",
    sort: params.get("sort") === "newest" ? "newest" : "top",
    requestId:
      requestParam && requestParam.length <= 64 ? requestParam : null,
  };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export default function App() {
  const initialStateRef = useRef<InitialState | null>(null);
  if (initialStateRef.current === null) {
    initialStateRef.current = readInitialState();
  }
  const initialState = initialStateRef.current;

  const [requests, setRequests] = useState<FeatureRequest[] | null>(null);
  const [categories, setCategories] = useState<CategoryMeta[]>(DEFAULT_CATEGORIES);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState(initialState.query);
  const [category, setCategory] = useState<CategoryFilter>(initialState.category);
  const [sort, setSort] = useState<SortMode>(initialState.sort);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialState.requestId,
  );
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerSeed, setComposerSeed] = useState<{
    title: string;
    category: CategoryKey | "";
  } | null>(null);
  const [pendingVotes, setPendingVotes] = useState<Set<string>>(
    () => new Set(),
  );
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const requestsRef = useRef<FeatureRequest[] | null>(null);
  const pendingVotesRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const lastRefreshRef = useRef(0);
  const canRefreshRef = useRef(true);

  canRefreshRef.current =
    !composerOpen && selectedId === null && pendingVotesRef.current.size === 0;

  useEffect(() => {
    requestsRef.current = requests;
  }, [requests]);

  const loadBoard = useCallback(
    async (mode: "initial" | "retry" | "silent" = "initial") => {
      if (mode === "silent") {
        if (!canRefreshRef.current) return;
        const now = Date.now();
        if (now - lastRefreshRef.current < 4000) return;
        lastRefreshRef.current = now;
      }

      if (mode !== "silent") {
        setLoading(true);
        setLoadError(null);
      }

      try {
        const board = await fetchBoard();
        lastRefreshRef.current = Date.now();
        setRequests(board.requests);
        setCategories(board.categories);
        setViewer(board.viewer);
        setLoadError(null);
      } catch (error) {
        if (mode === "silent" && requestsRef.current) return;
        setRequests(null);
        setLoadError(
          errorMessage(
            error,
            "Could not reach the board. Check your connection and try again.",
          ),
        );
      } finally {
        if (mode !== "silent") setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadBoard("initial");
  }, [loadBoard]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void loadBoard("silent");
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [loadBoard]);

  useEffect(() => {
    if (loading || !requests || !selectedId) return;
    if (!requests.some((request) => request.id === selectedId)) {
      setSelectedId(null);
    }
  }, [loading, requests, selectedId]);

  useEffect(() => {
    if (loading) return;
    if (category !== "all" && !isKnownCategory(category, categories)) {
      setCategory("all");
    }
  }, [loading, category, categories]);

  useEffect(() => {
    const params = new URLSearchParams();
    const trimmedQuery = query.trim();
    if (trimmedQuery) params.set("q", trimmedQuery);
    if (category !== "all") params.set("category", category);
    if (sort !== "top") params.set("sort", sort);
    if (selectedId) params.set("request", selectedId);

    const search = params.toString();
    const next = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) window.history.replaceState(null, "", next);
  }, [query, category, sort, selectedId]);

  const showToast = useCallback(
    (tone: ToastMessage["tone"], message: string) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      const nextToast: ToastMessage = { id: Date.now(), tone, message };
      setToast(nextToast);
      toastTimerRef.current = window.setTimeout(
        () => {
          setToast((current) =>
            current?.id === nextToast.id ? null : current,
          );
        },
        tone === "error" ? 6500 : 4200,
      );
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target !== null &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      const isQuickOpen =
        (event.key === "/" &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey) ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k");

      if (!isQuickOpen || isTyping) return;
      if (document.querySelector("dialog[open]")) return;

      event.preventDefault();
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const allRequests = useMemo(() => requests ?? [], [requests]);

  const deferredQuery = useDeferredValue(query);
  const normalizedQuery = deferredQuery.trim().toLowerCase();

  const searchMatched = useMemo(() => {
    if (!normalizedQuery) return allRequests;
    const terms = normalizedQuery.split(/\s+/).filter(Boolean);
    return allRequests.filter((request) => {
      const haystack =
        `${request.title} ${request.description} ${request.useCase} ${request.authorName} ${getCategory(request.category, categories).label}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [allRequests, normalizedQuery, categories]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: searchMatched.length };
    for (const item of categories) counts[item.key] = 0;
    for (const request of searchMatched) {
      counts[request.category] = (counts[request.category] ?? 0) + 1;
    }
    return counts;
  }, [searchMatched, categories]);

  const visibleRequests = useMemo(() => {
    const base =
      category === "all"
        ? searchMatched
        : searchMatched.filter((request) => request.category === category);

    return [...base].sort((a, b) => {
      if (sort === "newest") {
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }
      return (
        b.voteCount - a.voteCount ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt)
      );
    });
  }, [searchMatched, category, sort]);

  const selectedRequest = selectedId
    ? allRequests.find((request) => request.id === selectedId) ?? null
    : null;

  const openComposer = useCallback(
    (seed?: { title?: string; category?: CategoryKey | "" }) => {
      setComposerSeed({
        title: (seed?.title ?? "").slice(0, 70),
        category:
          seed?.category !== undefined
            ? seed.category
            : category === "all"
              ? ""
              : category,
      });
      setComposerOpen(true);
    },
    [category],
  );

  const closeComposer = useCallback(() => {
    setComposerOpen(false);
    setComposerSeed(null);
  }, []);

  const handleViewFromComposer = useCallback((id: string) => {
    setComposerOpen(false);
    setComposerSeed(null);
    setSelectedId(id);
  }, []);

  const handleCreate = useCallback(
    async (input: NewRequestInput): Promise<FeatureRequest> => {
      const created = await createRequest(input);
      setRequests((previous) => [
        created,
        ...(previous ?? []).filter((request) => request.id !== created.id),
      ]);
      const createdLabel = created.categoryLabel;
      if (createdLabel) {
        setCategories((previous) =>
          previous.some((item) => item.key === created.category)
            ? previous
            : [...previous, { key: created.category, label: createdLabel }],
        );
      }
      setQuery("");
      setCategory("all");
      setSort("newest");
      setComposerOpen(false);
      setComposerSeed(null);
      setHighlightedId(created.id);
      showToast("success", "Request posted. It is on the board.");
      return created;
    },
    [showToast],
  );

  useEffect(() => {
    if (!highlightedId || composerOpen) return;

    const scrollTimer = window.setTimeout(() => {
      const element = document.getElementById(`request-${highlightedId}`);
      if (!element) return;
      element.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center",
      });
    }, 140);
    const clearTimer = window.setTimeout(() => setHighlightedId(null), 5200);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightedId, composerOpen]);

  const voteRequest = useCallback(async (id: string) => {
    if (pendingVotesRef.current.has(id)) return;
    const current = requestsRef.current?.find((request) => request.id === id);
    if (!current) return;

    const previousVoteCount = current.voteCount;
    const previousHasVoted = current.hasVoted;

    const nextPending = new Set(pendingVotesRef.current);
    nextPending.add(id);
    pendingVotesRef.current = nextPending;
    setPendingVotes(new Set(nextPending));

    setRequests((previous) =>
      previous
        ? previous.map((request) =>
            request.id === id
              ? {
                  ...request,
                  voteCount: Math.max(
                    0,
                    request.voteCount + (request.hasVoted ? -1 : 1),
                  ),
                  hasVoted: !request.hasVoted,
                }
              : request,
          )
        : previous,
    );

    try {
      const result = await toggleVote(id);
      setRequests((previous) =>
        previous
          ? previous.map((request) =>
              request.id === id
                ? {
                    ...request,
                    voteCount: result.voteCount,
                    hasVoted: result.hasVoted,
                  }
                : request,
            )
          : previous,
      );
    } catch (error) {
      setRequests((previous) =>
        previous
          ? previous.map((request) =>
              request.id === id
                ? {
                    ...request,
                    voteCount: previousVoteCount,
                    hasVoted: previousHasVoted,
                  }
                : request,
            )
          : previous,
      );
      throw error;
    } finally {
      const remaining = new Set(pendingVotesRef.current);
      remaining.delete(id);
      pendingVotesRef.current = remaining;
      setPendingVotes(new Set(remaining));
    }
  }, []);

  const handleBoardVote = useCallback(
    async (id: string) => {
      try {
        await voteRequest(id);
      } catch (error) {
        showToast(
          "error",
          errorMessage(error, "Your vote could not be saved. Please try again."),
        );
      }
    },
    [voteRequest, showToast],
  );

  const handleClearFilters = useCallback(() => {
    setQuery("");
    setCategory("all");
  }, []);

  const handleBoardSort = useCallback((next: SortMode) => {
    setSort(next);
  }, []);

  const handleAddComment = useCallback(
    async (
      requestId: string,
      input: NewCommentInput,
    ): Promise<RequestComment> => {
      const comment = await addComment(requestId, input);
      setRequests((previous) =>
        previous
          ? previous.map((request) =>
              request.id === requestId
                ? {
                    ...request,
                    comments: [...(request.comments ?? []), comment],
                  }
                : request,
            )
          : previous,
      );
      showToast("success", "Comment posted.");
      return comment;
    },
    [showToast],
  );

  const handleScrollToTop = useCallback(() => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, []);

  const handleRetry = useCallback(() => {
    void loadBoard("retry");
  }, [loadBoard]);

  return (
    <div className="app-shell">
      <div className="ambient" aria-hidden="true">
        <span className="ambient__blob ambient__blob--teal" />
        <span className="ambient__blob ambient__blob--lime" />
        <span className="ambient__blob ambient__blob--warm" />
      </div>

      <a className="skip-link" href="#board">
        Skip to requests
      </a>

      <AppSidebar
        category={category}
        categories={categories}
        sort={sort}
        categoryCounts={categoryCounts}
        onSelectCategory={setCategory}
        onSelectSort={handleBoardSort}
      />

      <div className="app-frame">
        <Header
          query={query}
          onQueryChange={setQuery}
          onShare={() => openComposer()}
          searchInputRef={searchInputRef}
        />

        <main className="page">
          <div className="layout">
            <div className="layout__main">
              <Hero viewer={viewer} onShare={() => openComposer()} />
              <Board
                category={category}
                categories={categories}
                sort={sort}
                query={deferredQuery}
                totalCount={allRequests.length}
                categoryCounts={categoryCounts}
                visibleRequests={visibleRequests}
                loading={loading}
                error={loadError}
                pendingVotes={pendingVotes}
                highlightedId={highlightedId}
                onCategoryChange={setCategory}
                onSortChange={setSort}
                onVote={(id) => {
                  void handleBoardVote(id);
                }}
                onOpen={setSelectedId}
                onShare={() => openComposer()}
                onShareIdea={(title) => openComposer({ title })}
                onClearFilters={handleClearFilters}
                onRetry={handleRetry}
              />
            </div>
          </div>

          <footer className="site-footer">
            <div className="site-footer__brand">
              <img
                className="brand__mark brand__mark--small"
                src="/brand-mark.webp"
                width={30}
                height={30}
                alt=""
                draggable={false}
              />
              <span className="site-footer__text">
                <strong>zone2 feature board</strong>
                <span>Ideas and bug reports for zone2.fyi.</span>
              </span>
            </div>
            <nav className="site-footer__links" aria-label="Footer links">
              <a href="https://zone2.fyi">
                zone2.fyi
                <ExternalLinkIcon size={13} strokeWidth={1.9} />
              </a>
              <a
                href="https://github.com/NOTAM-bobk/forum.zone2.fyi"
                target="_blank"
                rel="noreferrer"
              >
                GitHub
                <ExternalLinkIcon size={13} strokeWidth={1.9} />
              </a>
              <button
                type="button"
                className="site-footer__top"
                onClick={handleScrollToTop}
              >
                Back to top
                <ArrowUpIcon size={13} strokeWidth={2.2} />
              </button>
            </nav>
          </footer>
        </main>
      </div>

      {composerOpen && (
        <RequestComposer
          initialTitle={composerSeed?.title ?? ""}
          initialCategory={composerSeed?.category ?? ""}
          categories={categories}
          viewer={viewer}
          requests={allRequests}
          onClose={closeComposer}
          onSubmit={handleCreate}
          onViewRequest={handleViewFromComposer}
        />
      )}

      {selectedRequest && (
        <RequestDetail
          request={selectedRequest}
          categories={categories}
          viewer={viewer}
          pending={pendingVotes.has(selectedRequest.id)}
          onVote={voteRequest}
          onAddComment={(input) => handleAddComment(selectedRequest.id, input)}
          onClose={() => setSelectedId(null)}
        />
      )}

      {toast && (
        <Toast
          key={toast.id}
          toast={toast}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../lib/api";
import { categoryTone, getCategory } from "../lib/categories";
import { copyToClipboard } from "../lib/clipboard";
import { formatFullDate, timeAgo } from "../lib/format";
import type { CategoryMeta, FeatureRequest } from "../lib/types";
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  XIcon,
} from "./Icons";
import { Modal } from "./Modal";
import { VoteButton } from "./VoteButton";

interface RequestDetailProps {
  request: FeatureRequest;
  categories: CategoryMeta[];
  pending: boolean;
  onVote: (id: string) => Promise<void>;
  onClose: () => void;
}

export function RequestDetail({
  request,
  categories,
  pending,
  onVote,
  onClose,
}: RequestDetailProps) {
  const [voteError, setVoteError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const copyTimer = useRef<number | null>(null);
  const category = getCategory(request.category, categories);
  const isBug = request.category === "bug-report";
  const postedBy =
    request.authorName === "Anonymous athlete"
      ? "Posted anonymously"
      : `Posted by ${request.authorName}`;

  useEffect(() => {
    setVoteError(null);
    setCopyState("idle");
  }, [request.id]);

  useEffect(() => {
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    };
  }, []);

  async function handleVote() {
    setVoteError(null);
    try {
      await onVote(request.id);
    } catch (error) {
      setVoteError(
        errorMessage(error, "Your vote could not be saved. Please try again."),
      );
    }
  }

  async function handleCopy() {
    const url = `${window.location.origin}${window.location.pathname}?request=${request.id}`;
    const copied = await copyToClipboard(url);
    setCopyState(copied ? "copied" : "failed");
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyState("idle"), 2400);
  }

  return (
    <Modal open onClose={onClose} labelledBy="request-detail-title" variant="center">
      <div className="detail">
        <div className="detail__top">
          <span className={`category-chip category-chip--${categoryTone(category.key)}`}>
            {category.label}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close request details"
            onClick={onClose}
          >
            <XIcon size={20} />
          </button>
        </div>

        <p className="detail__meta">
          {postedBy}
          <span aria-hidden="true">·</span>
          <time dateTime={request.createdAt} title={formatFullDate(request.createdAt)}>
            {formatFullDate(request.createdAt)}
          </time>
          <span aria-hidden="true">·</span>
          <span>{timeAgo(request.createdAt)}</span>
        </p>

        <h2 id="request-detail-title" className="detail__title">
          {request.title}
        </h2>

        <div className="detail__actions">
          <VoteButton
            voteCount={request.voteCount}
            hasVoted={request.hasVoted}
            pending={pending}
            title={request.title}
            size="lg"
            onVote={handleVote}
          />
          <button
            type="button"
            className={`btn btn--ghost btn--sm detail__copy ${
              copyState === "copied" ? "is-copied" : ""
            }`}
            onClick={handleCopy}
          >
            {copyState === "copied" ? (
              <CheckIcon size={16} />
            ) : (
              <CopyIcon size={16} />
            )}
            {copyState === "copied"
              ? "Link copied"
              : copyState === "failed"
                ? "Could not copy"
                : "Copy link"}
          </button>
          <span className="sr-only" role="status">
            {copyState === "copied" ? "Link copied to clipboard." : ""}
          </span>
        </div>

        {voteError && (
          <p className="form-alert" role="alert">
            {voteError}
          </p>
        )}

        <section className="detail__section" aria-labelledby="detail-idea-heading">
          <h3 id="detail-idea-heading">
            {isBug ? "What goes wrong" : "The idea"}
          </h3>
          <p>{request.description}</p>
        </section>

        <section className="detail__section" aria-labelledby="detail-why-heading">
          <h3 id="detail-why-heading">
            {isBug ? "How it affects you" : "Why it matters"}
          </h3>
          <p>{request.useCase}</p>
        </section>

        <div className="detail__footer">
          <p>One vote per request. Click the vote button again to remove your vote.</p>
          <button type="button" className="read-link" onClick={onClose}>
            Back to the board
            <ArrowRightIcon size={14} />
          </button>
        </div>
      </div>
    </Modal>
  );
}

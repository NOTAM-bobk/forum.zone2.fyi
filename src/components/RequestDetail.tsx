import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ApiError, errorMessage } from "../lib/api";
import { categoryTone, getCategory } from "../lib/categories";
import { copyToClipboard } from "../lib/clipboard";
import { formatFullDate, timeAgo } from "../lib/format";
import type {
  CategoryMeta,
  FeatureRequest,
  NewCommentInput,
  RequestComment,
  Viewer,
} from "../lib/types";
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
  viewer: Viewer | null;
  pending: boolean;
  onVote: (id: string) => Promise<void>;
  onAddComment: (input: NewCommentInput) => Promise<RequestComment>;
  onClose: () => void;
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]!.charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : "";
  return `${first}${last}`.toUpperCase();
}

export function RequestDetail({
  request,
  categories,
  viewer,
  pending,
  onVote,
  onAddComment,
  onClose,
}: RequestDetailProps) {
  const [voteError, setVoteError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [commentBody, setCommentBody] = useState("");
  const [commentName, setCommentName] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentFields, setCommentFields] = useState<Record<string, string>>({});
  const [posting, setPosting] = useState(false);
  const [newCommentId, setNewCommentId] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);
  const commentsEndRef = useRef<HTMLDivElement>(null);

  const category = getCategory(request.category, categories);
  const isBug = request.category === "bug-report";
  const comments = request.comments ?? [];
  const postedBy =
    request.authorName === "Anonymous athlete"
      ? "Posted anonymously"
      : `Posted by ${request.authorName}`;

  useEffect(() => {
    setVoteError(null);
    setCopyState("idle");
    setCommentError(null);
    setCommentFields({});
    setNewCommentId(null);
    setCommentBody("");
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

  function clearCommentField(name: string) {
    setCommentFields((previous) => {
      if (!(name in previous)) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  }

  async function handleCommentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (posting) return;

    const body = commentBody.trim();
    if (body.length < 2) {
      setCommentFields({ body: "Write a comment first." });
      return;
    }

    setPosting(true);
    setCommentError(null);
    setCommentFields({});
    try {
      const comment = await onAddComment({
        body,
        authorName: viewer ? viewer.name : commentName.trim(),
      });
      setCommentBody("");
      setNewCommentId(comment.id);
      window.requestAnimationFrame(() => {
        commentsEndRef.current?.scrollIntoView({ block: "nearest" });
      });
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        setCommentFields(error.fields);
      } else {
        setCommentError(
          errorMessage(error, "Your comment could not be posted. Please try again."),
        );
      }
    } finally {
      setPosting(false);
    }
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

        <section
          className="detail__section comments"
          aria-labelledby="detail-comments-heading"
        >
          <h3 id="detail-comments-heading" className="comments__heading">
            <span>Comments</span>
            <span className="comments__count" aria-live="polite">
              {comments.length}
            </span>
          </h3>

          {comments.length === 0 ? (
            <p className="comments__empty">No comments yet. Start the conversation.</p>
          ) : (
            <ul className="comments__list">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  id={`comment-${comment.id}`}
                  className={`comment ${comment.id === newCommentId ? "is-new" : ""}`}
                >
                  <span className="comment__avatar" aria-hidden="true">
                    {initialsFor(comment.authorName)}
                  </span>
                  <div className="comment__content">
                    <p className="comment__meta">
                      <strong>{comment.authorName}</strong>
                      <time
                        dateTime={comment.createdAt}
                        title={formatFullDate(comment.createdAt)}
                      >
                        {timeAgo(comment.createdAt)}
                      </time>
                    </p>
                    <p className="comment__body">{comment.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div ref={commentsEndRef} aria-hidden="true" />

          <form className="comment-form" onSubmit={handleCommentSubmit} noValidate>
            <label className="sr-only" htmlFor="comment-body">
              Write a comment
            </label>
            <textarea
              id="comment-body"
              className="input textarea comment-form__input"
              value={commentBody}
              onChange={(event) => {
                setCommentBody(event.target.value);
                clearCommentField("body");
              }}
              maxLength={600}
              rows={3}
              placeholder="Add a comment…"
              aria-invalid={Boolean(commentFields.body)}
              aria-describedby={commentFields.body ? "comment-body-error" : undefined}
            />
            {commentFields.body && (
              <p id="comment-body-error" className="field__error">
                {commentFields.body}
              </p>
            )}

            <div className="comment-form__row">
              {viewer ? (
                <span className="comment-form__who">
                  <span className="composer-account__icon" aria-hidden="true">
                    <CheckIcon size={12} strokeWidth={2.8} />
                  </span>
                  {viewer.name}
                </span>
              ) : (
                <div className="comment-form__name">
                  <label className="sr-only" htmlFor="comment-name">
                    Your name (optional)
                  </label>
                  <input
                    id="comment-name"
                    className="input comment-form__name-input"
                    type="text"
                    value={commentName}
                    onChange={(event) => {
                      setCommentName(event.target.value);
                      clearCommentField("authorName");
                    }}
                    maxLength={32}
                    placeholder="Name (optional)"
                    autoComplete="name"
                    aria-invalid={Boolean(commentFields.authorName)}
                    aria-describedby={
                      commentFields.authorName ? "comment-name-error" : undefined
                    }
                  />
                </div>
              )}
              <span className="comment-form__count" aria-hidden="true">
                {commentBody.length}/600
              </span>
              <button
                type="submit"
                className="btn btn--primary btn--sm comment-form__submit"
                aria-busy={posting || undefined}
                disabled={posting}
              >
                {posting && <span className="spinner" aria-hidden="true" />}
                {posting ? "Posting…" : "Post comment"}
              </button>
            </div>
            {!viewer && commentFields.authorName && (
              <p id="comment-name-error" className="field__error">
                {commentFields.authorName}
              </p>
            )}
            {commentError && (
              <div className="form-alert" role="alert">
                {commentError}
              </div>
            )}
          </form>
        </section>

        <div className="detail__footer">
          <button type="button" className="read-link" onClick={onClose}>
            Back to the board
            <ArrowRightIcon size={14} />
          </button>
        </div>
      </div>
    </Modal>
  );
}

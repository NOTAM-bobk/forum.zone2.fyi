import { categoryTone, getCategory } from "../lib/categories";
import { formatFullDate, pluralize, timeAgo } from "../lib/format";
import type { CategoryMeta, FeatureRequest } from "../lib/types";
import { ArrowRightIcon, CommentIcon } from "./Icons";
import { VoteButton } from "./VoteButton";

interface RequestCardProps {
  request: FeatureRequest;
  categories: CategoryMeta[];
  rank?: number;
  featured?: boolean;
  pending: boolean;
  highlighted?: boolean;
  onVote: (id: string) => void;
  onOpen: (id: string) => void;
}

export function RequestCard({
  request,
  categories,
  rank,
  featured = false,
  pending,
  highlighted = false,
  onVote,
  onOpen,
}: RequestCardProps) {
  const category = getCategory(request.category, categories);
  const commentCount = request.comments?.length ?? 0;
  const classes = [
    "request-card",
    featured ? "request-card--featured" : "",
    highlighted ? "is-highlighted" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      id={`request-${request.id}`}
      className={classes}
      aria-labelledby={`request-title-${request.id}`}
    >
      <div className="request-card__body">
        {rank !== undefined && (
          <span className="sr-only">Rank {rank}. </span>
        )}
        <div className="request-card__eyebrow">
          {featured && <span className="featured-badge">Most wanted</span>}
          <span className={`category-chip category-chip--${categoryTone(category.key)}`}>
            {category.label}
          </span>
        </div>

        <h3
          id={`request-title-${request.id}`}
          className="request-card__title"
        >
          <button
            type="button"
            className="request-card__title-btn"
            onClick={() => onOpen(request.id)}
          >
            {request.title}
          </button>
        </h3>

        <p className="request-card__desc">{request.description}</p>

        {featured && (
          <p className="request-card__why">
            <strong>Why it matters</strong>
            <span>{request.useCase}</span>
          </p>
        )}

        <div className="request-card__footer">
          <span className="request-card__byline">
            by {request.authorName}
            <span aria-hidden="true">·</span>
            <time dateTime={request.createdAt} title={formatFullDate(request.createdAt)}>
              {timeAgo(request.createdAt)}
            </time>
          </span>
          <div className="request-card__footer-actions">
            <button
              type="button"
              className={`comment-link ${commentCount > 0 ? "has-comments" : ""}`}
              onClick={() => onOpen(request.id)}
              aria-label={`${commentCount} ${pluralize(commentCount, "comment")} on ${request.title}. Open to read or add a comment.`}
            >
              <CommentIcon size={15} strokeWidth={1.9} />
              <span>{commentCount}</span>
            </button>
            <button
              type="button"
              className="read-link"
              onClick={() => onOpen(request.id)}
              aria-label={`Read details for ${request.title}`}
            >
              Read details
              <ArrowRightIcon size={14} />
            </button>
          </div>
        </div>
      </div>

      {rank !== undefined && (
        <div className="request-card__rank" aria-hidden="true">
          {rank}
        </div>
      )}

      <div className="request-card__vote">
        <VoteButton
          voteCount={request.voteCount}
          hasVoted={request.hasVoted}
          pending={pending}
          title={request.title}
          size={featured ? "lg" : "md"}
          onVote={() => onVote(request.id)}
        />
      </div>
    </article>
  );
}

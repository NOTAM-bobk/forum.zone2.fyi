import { ArrowUpIcon } from "./Icons";

interface VoteButtonProps {
  voteCount: number;
  hasVoted: boolean;
  pending: boolean;
  title: string;
  size?: "md" | "lg";
  onVote: () => void;
}

export function VoteButton({
  voteCount,
  hasVoted,
  pending,
  title,
  size = "md",
  onVote,
}: VoteButtonProps) {
  const voteWord = voteCount === 1 ? "vote" : "votes";
  const action = hasVoted
    ? `Remove your vote from ${title}`
    : `Vote for ${title}`;
  const classes = [
    "vote-btn",
    `vote-btn--${size}`,
    hasVoted ? "is-voted" : "",
    pending ? "is-pending" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={classes}
      aria-pressed={hasVoted}
      aria-label={`${action}. ${voteCount} ${voteWord}.`}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      onClick={() => {
        if (!pending) onVote();
      }}
    >
      <ArrowUpIcon size={size === "lg" ? 22 : 18} strokeWidth={2.5} />
      <span className="vote-btn__count">{voteCount}</span>
      {size === "lg" && <span className="vote-btn__word">{voteWord}</span>}
    </button>
  );
}

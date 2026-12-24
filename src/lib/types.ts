export type CategoryKey =
  | "training"
  | "activities"
  | "recovery"
  | "ai-coach"
  | "integrations"
  | "messages"
  | "progress"
  | "bug-report"
  | "other";

export type CategoryFilter = "all" | CategoryKey;

export type SortMode = "top" | "newest";

export interface FeatureRequest {
  id: string;
  title: string;
  description: string;
  useCase: string;
  category: CategoryKey;
  authorName: string;
  createdAt: string;
  voteCount: number;
  hasVoted: boolean;
}

export interface VoteResult {
  requestId: string;
  voteCount: number;
  hasVoted: boolean;
}

export interface NewRequestInput {
  title: string;
  description: string;
  useCase: string;
  category: CategoryKey;
  authorName: string;
  contactEmail: string;
  isNewRequest: boolean;
}

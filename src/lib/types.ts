export type CategoryKey = string;

export type CategoryFilter = string;

export type SortMode = "top" | "newest";

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
}

export interface Viewer {
  name: string;
}

export interface RequestComment {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
}

export interface NewCommentInput {
  body: string;
  authorName: string;
}

export interface FeatureRequest {
  id: string;
  title: string;
  description: string;
  useCase: string;
  category: CategoryKey;
  categoryLabel?: string;
  authorName: string;
  createdAt: string;
  voteCount: number;
  hasVoted: boolean;
  comments: RequestComment[];
}

export interface BoardData {
  requests: FeatureRequest[];
  categories: CategoryMeta[];
  viewer: Viewer | null;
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
  category: CategoryKey | "";
  newCategory: string;
  authorName: string;
  contactEmail: string;
  isNewRequest: boolean;
}

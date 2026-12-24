import type { FeatureRequest } from "./types";

const STOP_WORDS = new Set([
  "about",
  "after",
  "allow",
  "also",
  "before",
  "between",
  "could",
  "feature",
  "from",
  "have",
  "into",
  "just",
  "like",
  "make",
  "more",
  "much",
  "need",
  "needs",
  "option",
  "over",
  "request",
  "should",
  "some",
  "than",
  "that",
  "them",
  "then",
  "this",
  "under",
  "used",
  "using",
  "very",
  "want",
  "what",
  "when",
  "with",
  "would",
  "your",
]);

export function findSimilarRequests(
  title: string,
  requests: FeatureRequest[],
  limit = 3,
): FeatureRequest[] {
  const phrase = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (phrase.length < 3) return [];

  const tokens = phrase
    .split(" ")
    .filter((token) => token.length >= 4 && !STOP_WORDS.has(token));

  if (tokens.length === 0 && phrase.length < 4) return [];

  return requests
    .map((request) => {
      const titleText = request.title.toLowerCase();
      const fullText =
        `${request.title} ${request.description} ${request.useCase}`.toLowerCase();
      let score = 0;

      if (phrase.length >= 4 && titleText.includes(phrase)) score += 6;
      for (const token of tokens) {
        if (titleText.includes(token)) score += 3;
        else if (fullText.includes(token)) score += 1;
      }

      return { request, score };
    })
    .filter((entry) => entry.score >= 3)
    .sort(
      (a, b) =>
        b.score - a.score || b.request.voteCount - a.request.voteCount,
    )
    .slice(0, limit)
    .map((entry) => entry.request);
}

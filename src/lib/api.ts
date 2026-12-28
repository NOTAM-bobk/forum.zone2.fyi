import { normalizeCategories } from "./categories";
import type {
  BoardData,
  FeatureRequest,
  NewCommentInput,
  NewRequestInput,
  RequestComment,
  Viewer,
  VoteResult,
} from "./types";

interface ErrorPayload {
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
  };
}

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string>;

  constructor(
    message: string,
    status = 0,
    code = "unknown_error",
    fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function readJson<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

async function throwResponseError(response: Response): Promise<never> {
  const payload = await readJson<ErrorPayload>(response);
  throw new ApiError(
    payload?.error?.message ?? "Something went wrong. Please try again.",
    response.status,
    payload?.error?.code ?? "request_failed",
    payload?.error?.fields ?? {},
  );
}

export function errorMessage(
  error: unknown,
  fallback: string,
): string {
  if (error instanceof ApiError) return error.message;
  return fallback;
}

function normalizeComments(value: unknown): RequestComment[] {
  if (!Array.isArray(value)) return [];
  const comments: RequestComment[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (
      typeof record.id !== "string" ||
      typeof record.body !== "string" ||
      typeof record.createdAt !== "string"
    ) {
      continue;
    }
    comments.push({
      id: record.id,
      body: record.body,
      authorName:
        typeof record.authorName === "string" && record.authorName.trim()
          ? record.authorName.trim()
          : "Anonymous athlete",
      createdAt: record.createdAt,
    });
  }
  return comments;
}

function assertBoardRequest(value: unknown): FeatureRequest {
  if (!value || typeof value !== "object") {
    throw new ApiError("The server returned an unexpected response.");
  }
  const request = value as FeatureRequest;
  return { ...request, comments: normalizeComments(request.comments) };
}

function normalizeViewer(value: unknown): Viewer | null {
  if (!value || typeof value !== "object") return null;
  const name = (value as { name?: unknown }).name;
  return typeof name === "string" && name.trim().length > 0
    ? { name: name.trim() }
    : null;
}

export async function fetchBoard(signal?: AbortSignal): Promise<BoardData> {
  let response: Response;
  try {
    response = await fetch("/api/board", {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "Could not reach the board. Check your connection and try again.",
    );
  }

  if (!response.ok) await throwResponseError(response);
  const payload = await readJson<{
    requests?: unknown;
    categories?: unknown;
    viewer?: unknown;
  }>(response);
  if (!payload || !Array.isArray(payload.requests)) {
    throw new ApiError("The board returned an unexpected response.");
  }
  return {
    requests: (payload.requests as unknown[]).map(assertBoardRequest),
    categories: normalizeCategories(payload.categories),
    viewer: normalizeViewer(payload.viewer),
  };
}

export async function createRequest(
  input: NewRequestInput,
): Promise<FeatureRequest> {
  let response: Response;
  try {
    response = await fetch("/api/requests", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      credentials: "same-origin",
      body: JSON.stringify(input),
    });
  } catch {
    throw new ApiError(
      "Could not reach the board. Check your connection and try again.",
    );
  }

  if (!response.ok) await throwResponseError(response);
  const payload = await readJson<{ request?: unknown }>(response);
  return assertBoardRequest(payload?.request);
}

export async function toggleVote(requestId: string): Promise<VoteResult> {
  let response: Response;
  try {
    response = await fetch(`/api/requests/${encodeURIComponent(requestId)}/vote`, {
      method: "POST",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(
      "Could not reach the board. Check your connection and try again.",
    );
  }

  if (!response.ok) await throwResponseError(response);
  const payload = await readJson<{ vote?: unknown }>(response);
  if (!payload?.vote || typeof payload.vote !== "object") {
    throw new ApiError("The server returned an unexpected response.");
  }
  return payload.vote as VoteResult;
}

export async function addComment(
  requestId: string,
  input: NewCommentInput,
): Promise<RequestComment> {
  let response: Response;
  try {
    response = await fetch(
      `/api/requests/${encodeURIComponent(requestId)}/comments`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify(input),
      },
    );
  } catch {
    throw new ApiError(
      "Could not reach the board. Check your connection and try again.",
    );
  }

  if (!response.ok) await throwResponseError(response);
  const payload = await readJson<{ comment?: unknown }>(response);
  const comment = payload?.comment;
  if (!comment || typeof comment !== "object") {
    throw new ApiError("The server returned an unexpected response.");
  }
  const record = comment as Record<string, unknown>;
  return {
    id: typeof record.id === "string" ? record.id : "",
    body: typeof record.body === "string" ? record.body : input.body.trim(),
    authorName:
      typeof record.authorName === "string" && record.authorName.trim()
        ? record.authorName.trim()
        : input.authorName.trim() || "Anonymous athlete",
    createdAt:
      typeof record.createdAt === "string"
        ? record.createdAt
        : new Date().toISOString(),
  };
}

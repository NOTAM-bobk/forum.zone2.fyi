interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS?: Fetcher;
  PAGES_ORIGIN?: string;
  ZONE2_ORIGIN?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

type FieldErrors = Record<string, string>;

interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fields?: FieldErrors;
  };
}

interface SupabaseFailure {
  message: string;
  code?: string;
}

const COOKIE_NAME = "z2_voter";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const DEFAULT_PAGES_ORIGIN = "https://forum-zone2-fyi.pages.dev";
const DEFAULT_ZONE2_ORIGIN = "https://zone2.fyi";
const MAX_BODY_BYTES = 20_000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Cookies set by zone2.fyi sign-in (Better Auth with the "zone2" prefix).
const ZONE2_COOKIE_PATTERN = /^(?:__Secure-|__Host-)?zone2\./;
const CATEGORY_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CATEGORY_KEY_LIMITS = { min: 2, max: 40 };
const CATEGORY_LABEL_LIMITS = { min: 2, max: 30 };
const VIEWER_NAME_MAX = 60;

const LIMITS = {
  title: { min: 4, max: 70 },
  description: { min: 20, max: 400 },
  useCase: { min: 10, max: 300 },
  authorName: { min: 2, max: 32 },
  email: { max: 254 },
  commentBody: { min: 2, max: 600 },
};

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: HeadersInit = {},
): Response {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(JSON.stringify(body), { status, headers });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  fields?: FieldErrors,
  extraHeaders: HeadersInit = {},
): Response {
  const body: ApiErrorBody = { error: { code, message } };
  if (fields && Object.keys(fields).length > 0) {
    body.error.fields = fields;
  }
  return jsonResponse(body, status, extraHeaders);
}

function logError(event: string, detail: unknown): void {
  const message = detail instanceof Error ? detail.message : String(detail);
  console.error(JSON.stringify({ level: "error", event, message }));
}

function readVoterId(request: Request): string | null {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (name !== COOKIE_NAME) continue;

    try {
      const value = decodeURIComponent(part.slice(separator + 1).trim());
      return UUID_PATTERN.test(value) ? value.toLowerCase() : null;
    } catch {
      return null;
    }
  }

  return null;
}

function voterCookie(request: Request, voterId: string): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE_NAME}=${voterId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}${secure}`;
}

interface Zone2Viewer {
  id: string;
  name: string;
}

function readZone2Cookies(request: Request): string | null {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) return null;

  const parts: string[] = [];
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    const name = trimmed.slice(0, separator).trim();
    if (ZONE2_COOKIE_PATTERN.test(name)) parts.push(trimmed);
  }

  return parts.length > 0 ? parts.join("; ") : null;
}

function parseZone2Viewer(payload: unknown): Zone2Viewer | null {
  if (!payload || typeof payload !== "object") return null;
  const user = (payload as { user?: unknown }).user;
  if (!user || typeof user !== "object") return null;
  const record = user as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  if (!id || id.length > 64) return null;
  const displayName = cleanLine(record.displayName);
  const fullName = cleanLine(record.name);
  const name = (displayName || fullName || "Zone2 member").slice(
    0,
    VIEWER_NAME_MAX,
  );
  return { id, name };
}

/**
 * Resolve the signed-in zone2.fyi account from the shared zone2 login cookies.
 * The cookies go to zone2.fyi's Better Auth session endpoint; the browser
 * never sends its own name or account id.
 */
async function readZone2Viewer(
  request: Request,
  env: Env,
): Promise<Zone2Viewer | null> {
  const cookie = readZone2Cookies(request);
  if (!cookie) return null;

  const origin = (env.ZONE2_ORIGIN ?? DEFAULT_ZONE2_ORIGIN).replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(`${origin}/api/auth/get-session`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Cookie: cookie,
        Origin: origin,
        Referer: `${origin}/`,
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return parseZone2Viewer(await response.json());
  } catch (error) {
    logError("zone2_session_check_failed", error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function hashClient(request: Request): Promise<string | null> {
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return null;

  const userAgent = request.headers.get("User-Agent") ?? "";
  const day = new Date().toISOString().slice(0, 10);
  const data = new TextEncoder().encode(`${day}|${ip}|${userAgent}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 48);
}

type RpcResult =
  | { ok: true; data: unknown }
  | { ok: false; error: SupabaseFailure };

async function callRpc(
  env: Env,
  functionName: string,
  body: Record<string, unknown>,
): Promise<RpcResult> {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return { ok: false, error: { message: "server_not_configured" } };
  }

  let response: Response;
  try {
    response = await fetch(
      `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/${functionName}`,
      {
        method: "POST",
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      },
    );
  } catch (error) {
    logError("supabase_fetch_failed", error);
    return { ok: false, error: { message: "upstream_unreachable" } };
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const failure = (parsed ?? {}) as { message?: unknown; code?: unknown };
    return {
      ok: false,
      error: {
        message:
          typeof failure.message === "string"
            ? failure.message
            : `upstream_${response.status}`,
        code: typeof failure.code === "string" ? failure.code : undefined,
      },
    };
  }

  return { ok: true, data: parsed };
}

function cleanLine(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim()
    : "";
}

function cleanParagraph(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/\r\n/g, "\n").trim()
    : "";
}

interface RequestInput {
  title: string;
  description: string;
  useCase: string;
  category: string;
  newCategory: string;
  authorName: string;
  contactEmail: string;
  isNewRequest: boolean;
}

function parseCreateInput(
  raw: unknown,
  viewer: Zone2Viewer | null,
): {
  input: RequestInput;
  fields: FieldErrors;
} {
  const payload =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const input: RequestInput = {
    title: cleanLine(payload.title),
    description: cleanParagraph(payload.description),
    useCase: cleanParagraph(payload.useCase),
    category: cleanLine(payload.category),
    newCategory: cleanLine(payload.newCategory),
    authorName: viewer ? viewer.name : cleanLine(payload.authorName),
    contactEmail: viewer ? "" : cleanLine(payload.contactEmail).toLowerCase(),
    isNewRequest: payload.isNewRequest === true,
  };
  const fields: FieldErrors = {};

  if (input.title.length < LIMITS.title.min) {
    fields.title = `Use at least ${LIMITS.title.min} characters.`;
  } else if (input.title.length > LIMITS.title.max) {
    fields.title = `Keep the name to ${LIMITS.title.max} characters or fewer.`;
  }

  if (input.description.length < LIMITS.description.min) {
    fields.description = `Add at least ${LIMITS.description.min} characters so others understand the request.`;
  } else if (input.description.length > LIMITS.description.max) {
    fields.description = `Keep the description to ${LIMITS.description.max} characters or fewer.`;
  }

  if (input.useCase.length < LIMITS.useCase.min) {
    fields.useCase = "Tell us what this would help you do.";
  } else if (input.useCase.length > LIMITS.useCase.max) {
    fields.useCase = `Keep this to ${LIMITS.useCase.max} characters or fewer.`;
  }

  if (input.newCategory.length > 0) {
    if (input.newCategory.length < CATEGORY_LABEL_LIMITS.min) {
      fields.newCategory = `Use at least ${CATEGORY_LABEL_LIMITS.min} characters for the category name.`;
    } else if (input.newCategory.length > CATEGORY_LABEL_LIMITS.max) {
      fields.newCategory = `Keep the category name to ${CATEGORY_LABEL_LIMITS.max} characters or fewer.`;
    }
  } else if (
    input.category.length < CATEGORY_KEY_LIMITS.min ||
    input.category.length > CATEGORY_KEY_LIMITS.max ||
    !CATEGORY_KEY_PATTERN.test(input.category)
  ) {
    fields.category = "Pick the category that fits best, or add a new one.";
  }

  if (!viewer) {
    if (
      input.authorName.length > 0 &&
      (input.authorName.length < LIMITS.authorName.min ||
        input.authorName.length > LIMITS.authorName.max)
    ) {
      fields.authorName = `Use ${LIMITS.authorName.min} to ${LIMITS.authorName.max} characters, or leave it blank.`;
    }

    if (
      input.contactEmail.length > 0 &&
      (input.contactEmail.length > LIMITS.email.max ||
        !EMAIL_PATTERN.test(input.contactEmail))
    ) {
      fields.contactEmail = "Enter a valid email address, or leave it blank.";
    }
  }

  if (!input.isNewRequest) {
    fields.confirmed =
      "Please confirm this is a new request and not a duplicate.";
  }

  return { input, fields };
}

function fieldForRpcError(
  token: string,
  creatingCategory: boolean,
): keyof FieldErrors | null {
  switch (token) {
    case "invalid_title":
    case "duplicate_title":
      return "title";
    case "invalid_description":
      return "description";
    case "invalid_use_case":
      return "useCase";
    case "invalid_category":
      return creatingCategory ? "newCategory" : "category";
    case "invalid_author":
      return "authorName";
    case "invalid_email":
      return "contactEmail";
    case "duplicate_check_required":
      return "confirmed";
    default:
      return null;
  }
}

async function handleGetBoard(request: Request, env: Env): Promise<Response> {
  const voterId = readVoterId(request);
  const [result, viewer] = await Promise.all([
    callRpc(env, "forum_get_board", {
      p_voter_id: voterId,
    }),
    readZone2Viewer(request, env),
  ]);

  if (!result.ok) {
    logError("board_load_failed", result.error.message);
    return errorResponse(
      502,
      "board_unavailable",
      "The board could not be loaded. Please try again.",
    );
  }

  const data = result.data;
  const body =
    data && typeof data === "object" && !Array.isArray(data)
      ? { ...(data as Record<string, unknown>), viewer }
      : data;
  return jsonResponse(body);
}

async function handleCreateRequest(
  request: Request,
  env: Env,
): Promise<Response> {
  const declaredLength = Number(request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return errorResponse(
      413,
      "payload_too_large",
      "That request is too large to send.",
    );
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return errorResponse(
      413,
      "payload_too_large",
      "That request is too large to send.",
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return errorResponse(400, "invalid_json", "The request body is not valid JSON.");
  }

  const viewer = await readZone2Viewer(request, env);
  const { input, fields } = parseCreateInput(parsedBody, viewer);
  if (Object.keys(fields).length > 0) {
    return errorResponse(
      422,
      "validation_failed",
      "Check the highlighted fields and try again.",
      fields,
    );
  }

  const existingVoterId = readVoterId(request);
  const voterId = existingVoterId ?? crypto.randomUUID();
  const clientHash = await hashClient(request);
  const creatingCategory = input.newCategory.length > 0;

  const result = await callRpc(env, "forum_create_request", {
    p_title: input.title,
    p_description: input.description,
    p_use_case: input.useCase,
    p_category: creatingCategory ? "" : input.category,
    p_author_name: input.authorName || null,
    p_contact_email: input.contactEmail || null,
    p_voter_id: voterId,
    p_client_hash: clientHash,
    p_is_new_request: true,
    p_author_account_id: viewer ? viewer.id : null,
    p_new_category: creatingCategory ? input.newCategory : null,
  });

  if (!result.ok) {
    const token = result.error.message;

    if (token === "duplicate_title" || result.error.code === "23505") {
      return errorResponse(
        409,
        "duplicate_title",
        "A request with this name is already on the board.",
        {
          title:
            "A request with this name is already on the board. Search the board and add your vote to it instead.",
        },
      );
    }

    if (token === "rate_limited") {
      return errorResponse(
        429,
        "rate_limited",
        "You have shared a few requests already. Please wait a few minutes before posting another.",
      );
    }

    const field = fieldForRpcError(token, creatingCategory);
    if (field) {
      return errorResponse(
        422,
        "validation_failed",
        "Check the highlighted fields and try again.",
        { [field]: "Please check this field." },
      );
    }

    logError("request_create_failed", token);
    return errorResponse(
      502,
      "create_failed",
      "Your request could not be posted. Please try again.",
    );
  }

  const headers: HeadersInit = existingVoterId
    ? {}
    : { "Set-Cookie": voterCookie(request, voterId) };

  return jsonResponse({ request: result.data }, 201, headers);
}

async function handleToggleVote(
  request: Request,
  env: Env,
  requestId: string,
): Promise<Response> {
  if (!UUID_PATTERN.test(requestId)) {
    return errorResponse(404, "request_not_found", "That request does not exist.");
  }

  const existingVoterId = readVoterId(request);
  const voterId = existingVoterId ?? crypto.randomUUID();

  const result = await callRpc(env, "forum_toggle_vote", {
    p_request_id: requestId.toLowerCase(),
    p_voter_id: voterId,
  });

  if (!result.ok) {
    if (result.error.message === "request_not_found") {
      return errorResponse(
        404,
        "request_not_found",
        "That request does not exist.",
      );
    }

    logError("vote_toggle_failed", result.error.message);
    return errorResponse(
      502,
      "vote_failed",
      "Your vote could not be saved. Please try again.",
    );
  }

  const headers: HeadersInit = existingVoterId
    ? {}
    : { "Set-Cookie": voterCookie(request, voterId) };

  return jsonResponse({ vote: result.data }, 200, headers);
}

interface CommentInput {
  body: string;
  authorName: string;
}

function parseCommentInput(
  raw: unknown,
  viewer: Zone2Viewer | null,
): { input: CommentInput; fields: FieldErrors } {
  const payload =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const input: CommentInput = {
    body: cleanParagraph(payload.body),
    authorName: viewer ? viewer.name : cleanLine(payload.authorName),
  };
  const fields: FieldErrors = {};

  if (input.body.length < LIMITS.commentBody.min) {
    fields.body = "Write a comment first.";
  } else if (input.body.length > LIMITS.commentBody.max) {
    fields.body = `Keep the comment to ${LIMITS.commentBody.max} characters or fewer.`;
  }

  if (
    !viewer &&
    input.authorName.length > 0 &&
    (input.authorName.length < LIMITS.authorName.min ||
      input.authorName.length > LIMITS.authorName.max)
  ) {
    fields.authorName = `Use ${LIMITS.authorName.min} to ${LIMITS.authorName.max} characters, or leave it blank.`;
  }

  return { input, fields };
}

async function handleAddComment(
  request: Request,
  env: Env,
  requestId: string,
): Promise<Response> {
  if (!UUID_PATTERN.test(requestId)) {
    return errorResponse(404, "request_not_found", "That request does not exist.");
  }

  const declaredLength = Number(request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return errorResponse(
      413,
      "payload_too_large",
      "That comment is too large to send.",
    );
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return errorResponse(
      413,
      "payload_too_large",
      "That comment is too large to send.",
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return errorResponse(400, "invalid_json", "The request body is not valid JSON.");
  }

  const viewer = await readZone2Viewer(request, env);
  const { input, fields } = parseCommentInput(parsedBody, viewer);
  if (Object.keys(fields).length > 0) {
    return errorResponse(
      422,
      "validation_failed",
      "Check the highlighted fields and try again.",
      fields,
    );
  }

  const existingVoterId = readVoterId(request);
  const voterId = existingVoterId ?? crypto.randomUUID();
  const clientHash = await hashClient(request);

  const result = await callRpc(env, "forum_add_comment", {
    p_request_id: requestId.toLowerCase(),
    p_body: input.body,
    p_author_name: input.authorName || null,
    p_author_account_id: viewer ? viewer.id : null,
    p_voter_id: voterId,
    p_client_hash: clientHash,
  });

  if (!result.ok) {
    const token = result.error.message;

    if (token === "request_not_found") {
      return errorResponse(
        404,
        "request_not_found",
        "That request does not exist.",
      );
    }

    if (token === "rate_limited") {
      return errorResponse(
        429,
        "rate_limited",
        "You have posted a few comments already. Please wait a few minutes and try again.",
      );
    }

    if (token === "invalid_body") {
      return errorResponse(
        422,
        "validation_failed",
        "Check the highlighted fields and try again.",
        { body: "Write a comment of 2 to 600 characters." },
      );
    }

    if (token === "invalid_author") {
      return errorResponse(
        422,
        "validation_failed",
        "Check the highlighted fields and try again.",
        { authorName: "Use 2 to 32 characters, or leave your name blank." },
      );
    }

    logError("comment_create_failed", token);
    return errorResponse(
      502,
      "comment_failed",
      "Your comment could not be posted. Please try again.",
    );
  }

  const headers: HeadersInit = existingVoterId
    ? {}
    : { "Set-Cookie": voterCookie(request, voterId) };

  return jsonResponse({ comment: result.data }, 201, headers);
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === "/api/health") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return errorResponse(405, "method_not_allowed", "Method not allowed.");
    }
    return jsonResponse({ ok: true });
  }

  if (pathname === "/api/board") {
    if (request.method !== "GET") {
      return errorResponse(405, "method_not_allowed", "Method not allowed.", undefined, {
        Allow: "GET",
      });
    }
    return handleGetBoard(request, env);
  }

  if (pathname === "/api/requests") {
    if (request.method !== "POST") {
      return errorResponse(405, "method_not_allowed", "Method not allowed.", undefined, {
        Allow: "POST",
      });
    }
    return handleCreateRequest(request, env);
  }

  const voteMatch = /^\/api\/requests\/([^/]+)\/vote$/.exec(pathname);
  if (voteMatch) {
    if (request.method !== "POST") {
      return errorResponse(405, "method_not_allowed", "Method not allowed.", undefined, {
        Allow: "POST",
      });
    }
    let requestId: string;
    try {
      requestId = decodeURIComponent(voteMatch[1]);
    } catch {
      return errorResponse(404, "request_not_found", "That request does not exist.");
    }
    return handleToggleVote(request, env, requestId);
  }

  const commentsMatch = /^\/api\/requests\/([^/]+)\/comments$/.exec(pathname);
  if (commentsMatch) {
    if (request.method !== "POST") {
      return errorResponse(405, "method_not_allowed", "Method not allowed.", undefined, {
        Allow: "POST",
      });
    }
    let requestId: string;
    try {
      requestId = decodeURIComponent(commentsMatch[1]);
    } catch {
      return errorResponse(404, "request_not_found", "That request does not exist.");
    }
    return handleAddComment(request, env, requestId);
  }

  return errorResponse(404, "not_found", "API route not found.");
}

async function proxyToPages(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed.", {
      status: 405,
      headers: { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const url = new URL(request.url);
  const origin = (env.PAGES_ORIGIN ?? DEFAULT_PAGES_ORIGIN).replace(/\/+$/, "");
  const headers = new Headers();
  for (const name of ["Accept", "Accept-Language", "User-Agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    return await fetch(`${origin}${url.pathname}${url.search}`, {
      method: request.method,
      headers,
      redirect: "follow",
    });
  } catch (error) {
    logError("pages_proxy_failed", error);
    return new Response("The app could not be loaded. Please try again.", {
      status: 502,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (error) {
        logError("unhandled_api_error", error);
        return errorResponse(
          500,
          "internal_error",
          "Something went wrong. Please try again.",
        );
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return proxyToPages(request, env);
  },
};

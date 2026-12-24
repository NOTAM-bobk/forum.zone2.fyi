import worker from "../../worker/index";

interface PagesContext {
  request: Request;
  env: Parameters<typeof worker.fetch>[1];
}

// Pages routes every /api/* request here; the shared worker handler serves it.
export function onRequest(context: PagesContext): Promise<Response> {
  return worker.fetch(context.request, context.env);
}

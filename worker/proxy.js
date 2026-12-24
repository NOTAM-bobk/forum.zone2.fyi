// Edge proxy deployed to the `forum-zone2-fyi` Worker so the custom domain
// (forum.zone2.fyi) serves the Pages site and its /api/* Pages Functions from
// one origin. The full API lives in worker/index.ts and functions/api/.
const ORIGIN = "https://forum-zone2-fyi.pages.dev";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const headers = new Headers();
    for (const [name, value] of request.headers) {
      if (
        name !== "host" &&
        !name.startsWith("cf-") &&
        !name.startsWith("x-forwarded-") &&
        name !== "x-real-ip"
      ) {
        headers.set(name, value);
      }
    }

    const method = request.method;
    const hasBody = method !== "GET" && method !== "HEAD";
    const response = await fetch(`${ORIGIN}${url.pathname}${url.search}`, {
      method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: "manual",
    });

    const location = response.headers.get("location");
    if (location && location.startsWith(ORIGIN)) {
      const rewritten = new Headers(response.headers);
      rewritten.set("location", location.slice(ORIGIN.length) || "/");
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: rewritten,
      });
    }

    return response;
  },
};

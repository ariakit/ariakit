import { highlight } from "@ariakit/ui/utils/highlight.server";

const source = `const startedAt = Date.now();

function getHealth() {
  return {
    status: "ok",
    uptime: Date.now() - startedAt,
  };
}

function getEcho(request: Request, url: URL) {
  return {
    method: request.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
  };
}

export default {
  async fetch(request: Request) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json(getHealth());
    }
    return Response.json(getEcho(request, url));
  },
};`;

export function load() {
  return { code: highlight(source, "ts") };
}

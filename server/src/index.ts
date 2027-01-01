/** What the runtime gives to the server, as named in wrangler.jsonc. */
interface Env {
  readonly DB: D1Database;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && pathname === "/health") {
      // A real query, so that the answer also says that the database works.
      await env.DB.prepare("SELECT 1").run();
      return Response.json({ ok: true });
    }
    return Response.json({ error: "not-found" }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;

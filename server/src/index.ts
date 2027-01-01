import { changeMaker, deleteGroup, makeGroup } from "./groups";
import { Refusal } from "./refusal";
import {
  readBody,
  readGroupCode,
  readPhoneKey,
  readRecoveryCode,
} from "./requests";

/** What the runtime gives to the server, as named in wrangler.jsonc. */
interface Env {
  readonly DB: D1Database;
}

/** The sites whose pages may use the API: the app, and localhost during development. */
const allowedOrigin =
  /^(https:\/\/chrismyrants\.github\.io|https?:\/\/localhost(:\d+)?)$/;

export default {
  async fetch(request, env) {
    const response = await answer(request, env);
    // On every answer. Without them the app could not even read an error.
    for (const [name, value] of commonHeaders(request)) {
      response.headers.set(name, value);
    }
    return response;
  },
} satisfies ExportedHandler<Env>;

async function answer(request: Request, env: Env): Promise<Response> {
  // Before a request with special headers, the browser asks for permission with OPTIONS. The
  // permission is in the common headers.
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  try {
    await handle(request, env.DB);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Refusal) {
      return Response.json({ error: error.code }, { status: error.status });
    }
    // No details, neither here nor in the answer: they could contain a part of the request.
    console.error("A request failed because of a problem in the server.");
    return Response.json({ error: "server-error" }, { status: 500 });
  }
}

/** Does what the request asks. Throws a Refusal if it may not be done. */
async function handle(request: Request, db: D1Database): Promise<void> {
  const { pathname } = new URL(request.url);
  const body = await readBody(request);
  switch (`${request.method} ${pathname}`) {
    case "GET /health":
      // A real query, so that the answer also says that the database works.
      await db.prepare("SELECT 1").run();
      return;
    case "POST /groups":
      return makeGroup(
        db,
        readGroupCode(request),
        readPhoneKey(request),
        readRecoveryCode(body),
      );
    case "DELETE /group":
      return deleteGroup(db, readGroupCode(request), readPhoneKey(request));
    case "PUT /group/maker":
      return changeMaker(
        db,
        readGroupCode(request),
        readPhoneKey(request),
        readRecoveryCode(body),
      );
    default:
      throw new Refusal(404, "not-found");
  }
}

function commonHeaders(request: Request): Headers {
  const headers = new Headers({
    "Cache-Control": "no-store",
    // The answer depends on the site that asks.
    Vary: "Origin",
  });
  const origin = request.headers.get("Origin");
  if (origin !== null && allowedOrigin.test(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    if (request.method === "OPTIONS") {
      headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
      headers.set(
        "Access-Control-Allow-Headers",
        "Authorization, Komanda-Phone, Content-Type",
      );
    }
  }
  return headers;
}

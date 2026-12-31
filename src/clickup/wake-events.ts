// ClickUp personal attention event extension. No polling; only signed ingress enqueues.
import type { OAuthEnv } from "../auth/env.js";
import type { ReadGrant } from "./policy.js";

type Obj = Record<string, unknown>;
type SqlValue = string | number | null;
type Row = Record<string, SqlValue> & {
  id: string;
  subject: string;
  client: string;
  consumer: string;
  url: string;
  cipher: string;
  created: number;
  expires: number;
  verified: number;
  sub: string;
  task_id: string;
  kind: string;
  observed: number;
  state: string;
  attempts: number;
  next_at: number;
  ack: number | null;
  last_status: number | null;
};
type Meta = Record<string, string | number | string[]>;
type Hint = {
  key: string;
  taskId: string;
  event: string;
  receivedAt: number;
  metadata?: Meta;
  wakeIdentity?: string;
};
type Auth = { clientId: string; scopes: readonly string[]; extra: { subject: string } };
type GrantFn = (auth: unknown, env: unknown) => Promise<ReadGrant>;
type CheckTask = (grant: ReadGrant, transport: typeof fetch, taskId: string) => Promise<unknown>;
const EVENT = "clickup.attention.assigned_or_mentioned";
const TTL = 86400000,
  WEEK = 7 * TTL;
const enc = new TextEncoder();
const object = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
const hex = (b: ArrayBuffer | Uint8Array) =>
  Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
const hash = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const un64 = (s: string) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
const validID = (s: unknown): s is string => typeof s === "string" && /^[1-9]\d{0,23}$/.test(s);
const validConsumer = (s: unknown): s is string =>
  typeof s === "string" && /^[a-z][a-z0-9_-]{0,63}$/.test(s);
const validEvent = (s: unknown): s is string =>
  typeof s === "string" && /^evt_[a-f0-9]{64}$/.test(s);
const validIdentity = (s: unknown): s is string =>
  typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const validClient = (s: unknown): s is string =>
  typeof s === "string" && s.length > 0 && s.length <= 256;
const fail = (code: number, message: string) =>
  Object.assign(new Error(message), { rpcCode: code });
const safeError = (e: unknown) => {
  const x = e as { rpcCode?: number; message?: string };
  return {
    code: x?.rpcCode ?? -32000,
    message: x?.rpcCode ? x.message : "ClickUp wake operation unavailable",
  };
};
function ownerID(env: OAuthEnv, subject: string): string | null {
  const target = env.CLICKUP_WAKE_USER_ID;
  if (
    !validID(target) ||
    env.CLICKUP_WEBHOOK_ENABLED !== "true" ||
    env.CLICKUP_LIVE_ENABLED !== "true" ||
    typeof subject !== "string" ||
    !/^github:[1-9]\d{0,15}$/.test(subject)
  )
    return null;
  const gh = subject.slice(7);
  if (
    ![env.ALLOWED_GITHUB_IDS, env.CLICKUP_READ_GITHUB_IDS, env.CLICKUP_WORKSPACE_GITHUB_IDS].every(
      (s) =>
        typeof s === "string" &&
        s
          .split(",")
          .map((x) => x.trim())
          .includes(gh),
    )
  )
    return null;
  try {
    return JSON.parse(env.CLICKUP_STAFF_USER_MAP ?? "{}")[gh] === target ? target : null;
  } catch {
    return null;
  }
}
export function wakeKind(meta: Meta | undefined, owner: string): "assignment" | "mention" | null {
  if (meta?.["field"] === "assignee_add" && meta["assignee_user_id"] === owner) return "assignment";
  if (Array.isArray(meta?.["mentioned_user_ids"]) && meta["mentioned_user_ids"].includes(owner))
    return "mention";
  return null;
}
function callbackUrl(v: unknown) {
  if (typeof v !== "string" || v.length > 2048) throw fail(-32602, "Invalid callback URL");
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    throw fail(-32602, "Invalid callback URL");
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.hash ||
    u.port ||
    !["openai.com", "openai.org", "chatgpt.com"].some(
      (h) => u.hostname === h || u.hostname.endsWith("." + h),
    )
  )
    throw fail(-32602, "Callback must be an OpenAI or ChatGPT HTTPS endpoint");
  return u.href;
}
function signingSecret(v: unknown) {
  if (typeof v !== "string" || !/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(v) || v.length > 100)
    throw fail(-32602, "Invalid signing secret");
  let b: Uint8Array;
  try {
    b = un64(v.slice(6));
  } catch {
    throw fail(-32602, "Invalid signing secret");
  }
  if (b.length < 24 || b.length > 64) throw fail(-32602, "Invalid signing secret");
  return new Uint8Array(b);
}
async function signedHeaders(secret: string, id: string, body: string, sub: string) {
  const t = String(Math.floor(Date.now() / 1000));
  const k = await crypto.subtle.importKey(
    "raw",
    signingSecret(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = b64(
    new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(id + "." + t + "." + body))),
  );
  return {
    "Content-Type": "application/json",
    "webhook-id": id,
    "webhook-timestamp": t,
    "webhook-signature": "v1," + sig,
    "X-MCP-Subscription-Id": sub,
  };
}
const definition = {
  name: EVENT,
  description:
    "New ClickUp assignment to your authenticated account or explicit structured mention. Metadata only; no ordinary task updates.",
  delivery: ["webhook"],
  inputSchema: {
    type: "object",
    properties: {
      consumer: {
        type: "string",
        description:
          "The exact stable activity_consumer name used by your existing scheduled monitor, to share handled-event receipts.",
        pattern: "^[a-z][a-z0-9_-]{0,63}$",
      },
    },
    required: ["consumer"],
    additionalProperties: false,
  },
  payloadSchema: {
    type: "object",
    properties: {
      kind: { type: "string", enum: ["assignment", "mention"] },
      observedAt: { type: "string" },
    },
    required: ["kind", "observedAt"],
    additionalProperties: false,
  },
};
const emptySchema = { type: "object", properties: {}, additionalProperties: false };
const idSchema = {
  type: "object",
  properties: { eventId: { type: "string", pattern: "^evt_[a-f0-9]{64}$" } },
  required: ["eventId"],
  additionalProperties: false,
};
const wakeTools = [
  {
    name: "clickup_wake_status",
    description:
      "Read your own attention-event subscription and bounded delivery status; no ClickUp changes.",
    inputSchema: emptySchema,
    annotations: { readOnlyHint: true, destructiveHint: false },
  },
  {
    name: "clickup_get_wake_context",
    description:
      "Resolve the exact received event ID into its currently authorized ClickUp task ID and independent consumer receipt. If already_handled, do not notify again. Fetch current task/comments separately.",
    inputSchema: idSchema,
    annotations: { readOnlyHint: true, destructiveHint: false },
  },
  {
    name: "clickup_acknowledge_wake_event",
    description:
      "Acknowledge the exact event after handling; records the same consumer receipt as the scheduled monitor. Does not modify ClickUp.",
    inputSchema: idSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    securitySchemes: [{ type: "oauth2", scopes: ["mcp:write"] }],
  },
];
// Each actor's existing internal webhook DO owns this outbox. All IDs and credentials
// are scoped to that actor. All normal events bypass outbox SQL.
export class ClickUpWakeOutbox {
  private chain: Promise<unknown> = Promise.resolve();
  constructor(
    private state: DurableObjectState,
    private env: OAuthEnv,
  ) {
    this.exec(
      "CREATE TABLE IF NOT EXISTS wake_sub (slot INTEGER PRIMARY KEY CHECK(slot=1), id TEXT NOT NULL UNIQUE, subject TEXT NOT NULL, client TEXT NOT NULL, consumer TEXT NOT NULL, url TEXT NOT NULL, cipher TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL, verified INTEGER NOT NULL)",
    );
    this.exec(
      "CREATE TABLE IF NOT EXISTS wake_outbox (id TEXT PRIMARY KEY, sub TEXT NOT NULL, client TEXT NOT NULL, consumer TEXT NOT NULL, task_id TEXT NOT NULL, kind TEXT NOT NULL, observed INTEGER NOT NULL, state TEXT NOT NULL, attempts INTEGER NOT NULL, next_at INTEGER NOT NULL, ack INTEGER, last_status INTEGER)",
    );
    this.exec("CREATE INDEX IF NOT EXISTS wake_outbox_due ON wake_outbox(state,next_at)");
    this.exec("CREATE INDEX IF NOT EXISTS wake_outbox_retention ON wake_outbox(state,observed)");
    this.exec("CREATE INDEX IF NOT EXISTS wake_outbox_sub ON wake_outbox(sub,state)");
    this.exec(
      "CREATE TABLE IF NOT EXISTS wake_links (event_id TEXT NOT NULL, event_key TEXT NOT NULL, PRIMARY KEY(event_id,event_key))",
    );
    this.exec(
      "CREATE TRIGGER IF NOT EXISTS wake_outbox_delete AFTER DELETE ON wake_outbox BEGIN DELETE FROM wake_links WHERE event_id=OLD.id; END",
    );
  }
  private exec(q: string, ...args: (string | number | null)[]) {
    return this.state.storage.sql.exec<Row>(q, ...args);
  }
  private one(q: string, ...args: (string | number | null)[]): Row | undefined {
    return this.exec(q, ...args).toArray()[0];
  }
  private serial<T>(f: () => Promise<T>): Promise<T> {
    const p = this.chain.then(f);
    this.chain = p.catch(() => undefined);
    return p;
  }
  private async key() {
    const k = this.env.CLICKUP_TOKEN_KEY;
    if (!k || !/^[A-Za-z0-9+/]{43}=$/.test(k)) throw Error("key unavailable");
    return crypto.subtle.importKey("raw", un64(k), { name: "AES-GCM" }, false, [
      "encrypt",
      "decrypt",
    ]);
  }
  private async seal(s: string, id: string) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return (
      b64(iv) +
      "." +
      b64(
        new Uint8Array(
          await crypto.subtle.encrypt(
            { name: "AES-GCM", iv, additionalData: enc.encode("clickup-wake:" + id) },
            await this.key(),
            enc.encode(s),
          ),
        ),
      )
    );
  }
  private async unseal(row: Row) {
    const [iv, c] = String(row.cipher).split(".");
    if (!iv || !c) throw Error("invalid sealed secret");
    return new TextDecoder().decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: un64(iv), additionalData: enc.encode("clickup-wake:" + row.id) },
        await this.key(),
        un64(c),
      ),
    );
  }
  private async post(
    url: string,
    secret: string,
    id: string,
    body: string,
    sub: string,
    verify = false,
  ) {
    const r = await fetch(callbackUrl(url), {
      method: "POST",
      headers: await signedHeaders(secret, id, body, sub),
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const retry = r.headers.get("Retry-After");
    if (!verify) {
      await r.body?.cancel();
      return { status: r.status, retry, body: "" };
    }
    let total = 0;
    const reader = r.body?.getReader(),
      chunks: Uint8Array[] = [];
    try {
      if (reader)
        for (;;) {
          const x = await reader.read();
          if (x.done) break;
          total += x.value.length;
          if (total > 16384) {
            void reader.cancel();
            throw Error("oversize challenge");
          }
          chunks.push(x.value);
        }
    } finally {
      reader?.releaseLock();
    }
    const bytes = new Uint8Array(total);
    let pos = 0;
    for (const x of chunks) {
      bytes.set(x, pos);
      pos += x.length;
    }
    return { status: r.status, retry, body: new TextDecoder().decode(bytes) };
  }
  private cancel(id: string) {
    this.state.storage.transactionSync(() => {
      this.exec("UPDATE wake_outbox SET state='cancelled' WHERE sub=? AND state='pending'", id);
      this.exec("DELETE FROM wake_sub WHERE slot=1 AND id=?", id);
    });
  }
  private active(now: number) {
    return this.one("SELECT * FROM wake_sub WHERE slot=1 AND expires>?", now);
  }
  private handled(id: string, consumer: string) {
    return !!this.one(
      "SELECT 1 AS n FROM wake_links l JOIN consumer_processed p ON p.consumer=? AND p.event_key=l.event_key WHERE l.event_id=? LIMIT 1",
      consumer,
      id,
    );
  }
  private receipt(id: string, consumer: string, now: number) {
    this.exec(
      "INSERT OR IGNORE INTO consumer_processed(consumer,event_key,processed_at) SELECT ?,l.event_key,? FROM wake_links l JOIN hints h ON h.event_key=l.event_key WHERE l.event_id=?",
      consumer,
      now,
      id,
    );
  }
  // Called within the original ingest transaction: no read of history, no
  // asynchronous gap between persistence and outbox enqueue.
  enqueue(subject: string, hint: Hint, eventKey: string, inserted: boolean, now: number) {
    const owner = ownerID(this.env, subject);
    if (!owner || !validIdentity(hint.wakeIdentity)) return;
    const kind = wakeKind(hint.metadata, owner);
    if (!kind) return;
    const s = this.active(now);
    if (!s || s.subject !== subject || hint.receivedAt < Number(s.created)) return;
    const occurred = hint.metadata?.["occurred_at"];
    if (typeof occurred === "number" && occurred < Number(s.created)) return;
    const id = "evt_" + hint.wakeIdentity;
    const old = this.one("SELECT sub,consumer,ack,state FROM wake_outbox WHERE id=?", id);
    if (old && old.sub !== s.id) return;
    if (!old && !inserted) return;
    if (!old)
      this.exec(
        "INSERT INTO wake_outbox VALUES(?,?,?,?,?,?,?,'pending',0,?,NULL,NULL)",
        id,
        String(s.id),
        String(s.client),
        String(s.consumer),
        hint.taskId,
        kind,
        hint.receivedAt,
        now,
      );
    this.exec("INSERT OR IGNORE INTO wake_links VALUES(?,?)", id, eventKey);
    if (old && (old.ack !== null || old.state === "handled_fallback"))
      this.receipt(id, String(old.consumer), now);
  }
  nextDue(): number | null {
    const r = this.one(
      "SELECT next_at FROM wake_outbox WHERE state='pending' ORDER BY next_at LIMIT 1",
    );
    return r ? Number(r.next_at) : null;
  }
  private async arm() {
    const due = this.nextDue();
    if (due === null) return;
    const at = Math.max(Date.now() + 1000, due),
      old = await this.state.storage.getAlarm();
    if (old === null || old > at) await this.state.storage.setAlarm(at);
  }
  async rpc(body: unknown): Promise<Response> {
    return this.serial(async () => {
      try {
        const p = object(body),
          auth = object(p?.["auth"]),
          subject = auth?.["subject"],
          client = auth?.["client"],
          method = p?.["method"],
          a = object(p?.["params"]) ?? {};
        if (typeof subject !== "string" || !ownerID(this.env, subject) || !validClient(client))
          throw fail(-32001, "Owner authorization required");
        const now = Date.now();
        let result: Obj;
        if (method === "events/subscribe") {
          const args = object(a["arguments"]),
            delivery = object(a["delivery"]);
          if (
            a["name"] !== EVENT ||
            !args ||
            Object.keys(args).length !== 1 ||
            !validConsumer(args["consumer"]) ||
            delivery?.["mode"] !== "webhook" ||
            a["cursor"] != null
          )
            throw fail(
              -32602,
              "Invalid attention event subscription; exact monitor consumer required",
            );
          const url = callbackUrl(delivery["url"]),
            secret = delivery["secret"];
          signingSecret(secret);
          const ttl = a["ttlMs"];
          if (ttl != null && (typeof ttl !== "number" || !Number.isSafeInteger(ttl) || ttl <= 0))
            throw fail(-32602, "Invalid ttlMs");
          const id = "sub_" + (await hash(JSON.stringify([client, EVENT, url]))).slice(0, 40);
          let prior = this.one("SELECT * FROM wake_sub WHERE slot=1");
          if (prior && Number(prior.expires) <= now) {
            this.cancel(String(prior.id));
            prior = undefined;
          }
          if (
            prior &&
            (prior.client !== client || prior.id !== id || prior.consumer !== args["consumer"])
          )
            throw fail(
              -32015,
              "An attention subscription already exists; unsubscribe it before replacing it",
            );
          const reuse =
            prior &&
            now - Number(prior.verified) < 3600000 &&
            (await this.unseal(prior)) === secret;
          let verified = Number(prior?.verified ?? 0);
          if (!reuse) {
            const challenge = hex(crypto.getRandomValues(new Uint8Array(32))),
              eid = "msg_verification_" + crypto.randomUUID();
            const r = await this.post(
              url,
              String(secret),
              eid,
              JSON.stringify({ type: "verification", challenge }),
              id,
              true,
            );
            if (r.status < 200 || r.status >= 300 || JSON.parse(r.body).challenge !== challenge)
              throw fail(-32015, "Callback verification failed");
            verified = Date.now();
          }
          const cipher = await this.seal(String(secret), id),
            expires = Date.now() + Math.min(TTL, typeof ttl === "number" ? ttl : TTL);
          this.exec(
            "INSERT INTO wake_sub VALUES(1,?,?,?,?,?,?,?,?,?) ON CONFLICT(slot) DO UPDATE SET cipher=excluded.cipher,expires=excluded.expires,verified=excluded.verified",
            id,
            subject,
            client,
            String(args["consumer"]),
            url,
            cipher,
            Number(prior?.created ?? Date.now()),
            expires,
            verified,
          );
          result = {
            id,
            refreshBefore: new Date(expires).toISOString(),
            cursor: null,
            truncated: false,
          };
        } else if (method === "events/unsubscribe") {
          const delivery = object(a["delivery"]);
          if (a["name"] !== EVENT || delivery?.["mode"] !== "webhook")
            throw fail(-32602, "Invalid attention event");
          const id =
            "sub_" +
            (await hash(JSON.stringify([client, EVENT, callbackUrl(delivery["url"])]))).slice(
              0,
              40,
            );
          if (this.one("SELECT id FROM wake_sub WHERE slot=1 AND id=? AND client=?", id, client))
            this.cancel(id);
          result = {};
        } else if (method === "clickup_wake_status") {
          const s = this.active(now);
          result = {
            activeSubscriptions: s?.client === client ? 1 : 0,
            consumer: s?.client === client ? s.consumer : null,
            pendingDeliveries: !!(
              s?.client === client &&
              this.one(
                "SELECT 1 AS n FROM wake_outbox WHERE sub=? AND state='pending' LIMIT 1",
                String(s.id),
              )
            ),
            liveEventSupported: true,
            event: EVENT,
            transport: "cloudflare",
            pollInterval: null,
          };
        } else if (
          method === "clickup_get_wake_context" ||
          method === "clickup_acknowledge_wake_event"
        ) {
          const id = a["eventId"];
          if (!validEvent(id)) throw fail(-32602, "Invalid event ID");
          const r = this.one("SELECT * FROM wake_outbox WHERE id=? AND client=?", id, client);
          if (!r) throw fail(-32004, "Unknown event ID");
          const handled =
            r.ack !== null ||
            r.state === "handled_fallback" ||
            this.handled(id, String(r.consumer));
          if (method === "clickup_get_wake_context")
            result = {
              eventId: id,
              task_id: r.task_id,
              kind: r.kind,
              observedAt: new Date(Number(r.observed)).toISOString(),
              already_handled: handled,
              consumer: r.consumer,
            };
          else {
            this.state.storage.transactionSync(() => {
              this.receipt(id, String(r.consumer), now);
              this.exec(
                "UPDATE wake_outbox SET state='accepted',ack=COALESCE(ack,?) WHERE id=? AND client=?",
                now,
                id,
                client,
              );
            });
            result = { eventId: id, acknowledged: true, already_handled: handled };
          }
        } else throw fail(-32601, "Unknown event operation");
        await this.arm();
        return Response.json(
          { ok: true, value: result },
          { headers: { "Cache-Control": "no-store" } },
        );
      } catch (e) {
        return Response.json(
          { ok: false, ...safeError(e) },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
    });
  }
  // Native DO alarm, driven exclusively by an actual pending delivery. One
  // attempt per invocation, persistent next_at, no catch-up loops.
  async deliver(authorize: (subject: string) => Promise<boolean>) {
    return this.serial(async () => {
      const now = Date.now(),
        s = this.one("SELECT * FROM wake_sub WHERE slot=1");
      if (s && Number(s.expires) <= now) this.cancel(String(s.id));
      const job = this.one(
        "SELECT * FROM wake_outbox WHERE state='pending' AND next_at<=? ORDER BY next_at LIMIT 1",
        now,
      );
      if (job) {
        const active = this.active(now),
          id = String(job.id),
          attempts = Number(job.attempts) + 1;
        if (attempts > 6) {
          this.exec("UPDATE wake_outbox SET state='failed' WHERE id=?", id);
        } else if (!active || active.id !== job.sub || !ownerID(this.env, String(active.subject))) {
          this.exec("UPDATE wake_outbox SET state='cancelled' WHERE id=?", id);
        } else if (this.handled(id, String(job.consumer))) {
          this.state.storage.transactionSync(() => {
            this.receipt(id, String(job.consumer), now);
            this.exec("UPDATE wake_outbox SET state='handled_fallback' WHERE id=?", id);
          });
        } else {
          let code = 0,
            retryAfter: string | null = null;
          // Reserve the next retry before an external action, so a runtime
          // interruption cannot cause a tight retry loop. Same ID on retry.
          const retryAt = now + Math.min(300000, 30000 * 2 ** (attempts - 1));
          this.exec(
            "UPDATE wake_outbox SET attempts=?,next_at=? WHERE id=?",
            attempts,
            retryAt,
            id,
          );
          try {
            if (!(await authorize(String(active.subject)))) throw Error("grant unavailable");
            const observedAt = new Date(Number(job.observed)).toISOString();
            const payload = JSON.stringify({
              eventId: id,
              name: EVENT,
              timestamp: observedAt,
              data: { kind: job.kind, observedAt },
              cursor: null,
            });
            const r = await this.post(
              String(active.url),
              await this.unseal(active),
              id,
              payload,
              String(active.id),
            );
            code = r.status;
            retryAfter = r.retry;
          } catch {
            /* use persisted bounded retry */
          }
          const transient = code === 0 || [408, 425, 429].includes(code) || code >= 500;
          const state =
            code >= 200 && code < 300
              ? "accepted"
              : transient && attempts < 6
                ? "pending"
                : "failed";
          const retryMs =
            retryAfter && /^\d{1,8}$/.test(retryAfter)
              ? Number(retryAfter) * 1000
              : retryAfter
                ? Math.max(0, Date.parse(retryAfter) - now)
                : 0;
          const nextAt = Math.max(retryAt, Number.isFinite(retryMs) ? now + retryMs : retryAt);
          this.exec(
            "UPDATE wake_outbox SET state=?,next_at=?,last_status=? WHERE id=? AND state='pending'",
            state,
            nextAt,
            code,
            id,
          );
          if (code === 410) this.cancel(String(active.id));
        }
      }
      for (const state of ["accepted", "handled_fallback", "failed", "cancelled"])
        this.exec("DELETE FROM wake_outbox WHERE state=? AND observed<?", state, now - WEEK);
    });
  }
}
// Intercept only the custom native extension and append metadata to SDK
// legacy initialize, modern server/discover and tools/list responses. OAuthProvider remains the sole auth gate.
async function readSmallMessage(request: Request): Promise<Obj | null> {
  if (
    request.method !== "POST" ||
    !request.headers.get("Content-Type")?.includes("application/json") ||
    Number(request.headers.get("content-length") ?? 0) > 65536
  )
    return null;
  const reader = request.clone().body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let len = 0;
  try {
    for (;;) {
      const r = await reader.read();
      if (r.done) break;
      len += r.value.length;
      if (len > 65536) {
        void reader.cancel();
        return null;
      }
      chunks.push(r.value);
    }
    const all = new Uint8Array(len);
    let p = 0;
    for (const c of chunks) {
      all.set(c, p);
      p += c.length;
    }
    return object(JSON.parse(new TextDecoder().decode(all)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
const MODERN_WAKE_PROTOCOL = "2026-07-28";
const wakeServerInfo = {
  name: "clickup-serviteur-mcp",
  version: "0.3.0-beta.1",
};
const wakeCapabilities = { tools: { listChanged: false }, events: {} };
function modernWakeRequest(request: Request, message: Obj): boolean {
  const header = request.headers.get("MCP-Protocol-Version");
  const meta = object(object(message["params"])?.["_meta"]);
  const version = meta?.["io.modelcontextprotocol/protocolVersion"];
  return (
    (header ?? version) === MODERN_WAKE_PROTOCOL &&
    (header === null || version === undefined || header === version)
  );
}
function wakeResult(value: Obj, modern: boolean, cacheable = false): Obj {
  if (!modern) return value;
  return {
    ...value,
    resultType: "complete",
    ...(cacheable ? { ttlMs: 0, cacheScope: "private" } : {}),
  };
}
// Public, static metadata only. No OAuth identity, task data, tool catalogue,
// subscription state or Durable Object access is available through this path.
// The Worker validates its normal origin/configuration before reaching it.
export async function publicWakeDiscovery(
  request: Request,
  env: Pick<
    OAuthEnv,
    | "CLICKUP_COMPANY_PROFILE"
    | "CLICKUP_WEBHOOK_ENABLED"
    | "CLICKUP_LIVE_ENABLED"
    | "CLICKUP_WAKE_USER_ID"
  >,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (
    url.pathname !== "/mcp" ||
    url.search ||
    request.method !== "POST" ||
    request.headers.has("Authorization") ||
    !/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type") ?? "") ||
    env.CLICKUP_COMPANY_PROFILE !== "true" ||
    env.CLICKUP_WEBHOOK_ENABLED !== "true" ||
    env.CLICKUP_LIVE_ENABLED !== "true" ||
    !validID(env.CLICKUP_WAKE_USER_ID)
  )
    return null;
  const msg = await readSmallMessage(request);
  if (!msg || msg["jsonrpc"] !== "2.0") return null;
  const method = msg["method"];
  const id = msg["id"];
  const result = (value: unknown) =>
    Response.json(
      { jsonrpc: "2.0", id, result: value },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  // Notifications carry no request ID and cannot perform operations.
  if (method === "notifications/initialized" && id === undefined) {
    return new Response(null, {
      status: 202,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (typeof id !== "string" && (typeof id !== "number" || !Number.isFinite(id))) return null;
  if (method === "initialize") {
    const requested = object(msg["params"])?.["protocolVersion"];
    const supported = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05", "2024-10-07"];
    if (typeof requested !== "string") return null;
    return result({
      protocolVersion: supported.includes(requested) ? requested : "2025-11-25",
      capabilities: wakeCapabilities,
      serverInfo: wakeServerInfo,
    });
  }
  if (method === "server/discover") {
    return result(
      wakeResult(
        {
          supportedVersions: [MODERN_WAKE_PROTOCOL],
          capabilities: wakeCapabilities,
          _meta: { "io.modelcontextprotocol/serverInfo": wakeServerInfo },
        },
        true,
        true,
      ),
    );
  }
  const modern = modernWakeRequest(request, msg);
  if (method === "events/list") return result(wakeResult({ events: [definition] }, modern, true));
  if (method === "ping") return result(wakeResult({}, modern));
  // GET /mcp, tools/list, tools/call, events/subscribe, events/unsubscribe,
  // bad bearer headers, and any other request still use OAuthProvider.
  return null;
}

async function extendResponse(response: Response, method: string): Promise<Response> {
  if (!response.ok || !response.body) return response;
  const edit = (v: unknown) => {
    const m = object(v),
      result = object(m?.["result"]);
    if (result && (method === "initialize" || method === "server/discover")) {
      const cap = object(result["capabilities"]);
      if (cap) cap["events"] = {};
    }
    if (result && method === "tools/list" && Array.isArray(result["tools"])) {
      const names = new Set(result["tools"].map((t) => object(t)?.["name"]));
      result["tools"].push(...wakeTools.filter((t) => !names.has(t.name)));
    }
    return v;
  };
  const h = new Headers(response.headers);
  h.delete("content-length");
  h.delete("content-encoding");
  const ct = h.get("Content-Type") ?? "";
  if (ct.includes("application/json"))
    return new Response(JSON.stringify(edit(await response.json())), {
      status: response.status,
      headers: h,
    });
  if (ct.includes("text/event-stream")) {
    let buf = "";
    const transform = new TransformStream<string, string>({
      transform(chunk, c) {
        buf += chunk;
        let n;
        while ((n = buf.indexOf("\n")) >= 0) {
          let line = buf.slice(0, n + 1);
          buf = buf.slice(n + 1);
          if (line.startsWith("data:")) {
            try {
              line = "data: " + JSON.stringify(edit(JSON.parse(line.slice(5)))) + "\n";
            } catch {
              /* preserve non-JSON SSE */
            }
          }
          c.enqueue(line);
        }
      },
      flush(c) {
        if (buf) c.enqueue(buf);
      },
    });
    return new Response(
      response.body
        .pipeThrough(new TextDecoderStream())
        .pipeThrough(transform)
        .pipeThrough(new TextEncoderStream()),
      { status: response.status, headers: h },
    );
  }
  return response;
}
export async function wakeMcp(
  request: Request,
  env: OAuthEnv,
  auth: Auth,
  next: () => Promise<Response>,
  grantFn: GrantFn,
  checkTask: CheckTask,
): Promise<Response> {
  if (!ownerID(env, auth.extra.subject)) return next();
  const msg = await readSmallMessage(request);
  if (!msg || msg["jsonrpc"] !== "2.0") return next();
  const method = msg["method"],
    params = object(msg["params"]) ?? {},
    id = msg["id"] ?? null;
  if (
    method === "initialize" ||
    method === "server/discover" ||
    (method === "tools/list" && !params["cursor"])
  )
    return extendResponse(await next(), String(method));
  const modern = modernWakeRequest(request, msg);
  const result = (value: Obj) =>
    Response.json(
      {
        jsonrpc: "2.0",
        id,
        result: wakeResult(value, modern, method === "events/list"),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  const err = (code: number, message: string | undefined) =>
    Response.json(
      { jsonrpc: "2.0", id, error: { code, message } },
      { headers: { "Cache-Control": "no-store" } },
    );
  if (method === "events/list") return result({ events: [definition] });
  const name = method === "tools/call" ? params["name"] : method;
  const isTool = method === "tools/call" && wakeTools.some((t) => t.name === name);
  if (!isTool && name !== "events/subscribe" && name !== "events/unsubscribe") return next();
  if (!validClient(auth.clientId)) return err(-32001, "Owner OAuth required");
  if (
    !auth.scopes.includes("mcp:read") ||
    (["events/subscribe", "events/unsubscribe", "clickup_acknowledge_wake_event"].includes(
      String(name),
    ) &&
      !auth.scopes.includes("mcp:write"))
  )
    return err(-32001, "Applicable OAuth scope required");
  try {
    const grant = await grantFn(auth, env);
    if (
      grant.clickupUserId !== ownerID(env, auth.extra.subject) ||
      grant.resourceScope !== "workspace" ||
      !grant.webhookEvents
    )
      throw fail(-32001, "Verified owner Workspace authority required");
    const stub = grant.webhookEvents.get(
      grant.webhookEvents.idFromName(grant.workspaceId + ":" + grant.subject) as never,
    );
    const response = await stub.fetch(
      new Request("https://internal/wake/rpc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auth: { subject: grant.subject, client: auth.clientId },
          method: name,
          params: isTool ? (params["arguments"] ?? {}) : params,
        }),
      }),
    );
    if (!response.ok) throw Error("wake store unavailable");
    const x = (await response.json()) as {
      ok: boolean;
      value: Obj;
      code?: number;
      message?: string;
    };
    if (!x.ok) throw fail(x.code ?? -32000, x.message ?? "Wake operation failed");
    if (name === "clickup_get_wake_context") {
      if (typeof x.value["task_id"] !== "string") throw Error("missing task");
      // Current ClickUp authority is checked before exposing a task identifier.
      await checkTask(grant, fetch, x.value["task_id"]);
    }
    return result(
      isTool
        ? {
            content: [{ type: "text", text: JSON.stringify(x.value) }],
            structuredContent: x.value,
          }
        : x.value,
    );
  } catch (e) {
    const x = safeError(e);
    if (isTool)
      return result({
        isError: true,
        content: [{ type: "text", text: JSON.stringify(x) }],
      });
    return err(x.code, x.message);
  }
}

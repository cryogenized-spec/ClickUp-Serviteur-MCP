import { describe, expect, it, vi } from "vitest";
import { OPERATIONAL_CATALOG_NAMES, runCatalogOperation } from "../src/clickup/catalog-runtime.js";
import { COMPANY_SAFE_WRITE_OPERATIONS, type ReadGrant } from "../src/clickup/policy.js";
import { CLICKUP_MODEL_TOOL_CATALOG } from "../src/mcp/tool-catalog.js";

const grant = (scope: "workspace" | "list" = "workspace"): ReadGrant => ({
  subject: "github:11",
  clickupUserId: "707",
  workspaceId: "555",
  listId: "12345",
  resourceScope: scope,
  apiToken: "test-only-token",
  quota: {
    idFromName: (name: string) => name,
    get: () => ({ fetch: async () => Response.json({ allowed: true }) }),
  },
});

interface Tag {
  name: string;
  tag_fg?: string;
  tag_bg?: string;
}
function fakeApi(
  options: {
    existing?: Tag[];
    denyCreate?: boolean;
    omitReadback?: boolean;
    postedNameOverride?: string;
    noAccessibleSpaces?: boolean;
    nativeSpaceStatus?: number;
    nativeSpace?: { id: string; name?: string; access?: boolean };
  } = {},
) {
  const tags = [...(options.existing ?? [])];
  const requests: Array<{ method: string; path: string; body: unknown }> = [];
  let created = false;
  const fetcher = vi.fn(
    async (request: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(request));
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
      requests.push({ method, path: url.pathname, body });
      if (url.pathname === "/api/v2/team/555/space" && method === "GET")
        return Response.json({ spaces: options.noAccessibleSpaces ? [] : [{ id: "777" }] });
      if (method === "GET" && url.pathname === "/api/v2/space/888")
        return Response.json({ error: "forbidden" }, { status: 403 });
      if (method === "GET" && url.pathname === "/api/v2/space/90120550022")
        return Response.json({ id: "90120550022", name: "Shared with me", access: false });
      if (method === "GET" && url.pathname === "/api/v2/space/777") {
        if (options.nativeSpaceStatus)
          return Response.json({ error: "not allowed" }, { status: options.nativeSpaceStatus });
        return Response.json(
          options.nativeSpace ?? { id: "777", name: "Real Space", access: true },
        );
      }
      if (url.pathname === "/api/v2/space/777/tag") {
        if (method === "GET") {
          if (created && options.omitReadback) return Response.json({ tags: [] });
          return Response.json({ tags });
        }
        if (method === "POST") {
          if (options.denyCreate) return Response.json({}, { status: 403 });
          const t = (body as { tag: Tag }).tag;
          // Match the documented nested Create Space Tag API contract.
          if (!t.name || !t.tag_fg || !t.tag_bg)
            return Response.json({ error: "missing colours" }, { status: 400 });
          tags.push({ ...t, name: options.postedNameOverride ?? t.name });
          created = true;
          return Response.json({});
        }
      }
      throw Error("Unexpected API request " + method + " " + url.pathname);
    },
  );
  return { fetcher, requests, tags };
}
const args = {
  space_id: "777",
  tag_name: "WORKSHOP COMPLETE",
  tag_bg: "#22A06B",
  tag_fg: "#FFFFFF",
};

describe("Create coloured ClickUp Space Tag", () => {
  it("advertises a scoped additive write with exact declarative fields", () => {
    const matches = CLICKUP_MODEL_TOOL_CATALOG.filter(
      (tool) => tool.name === "clickup_create_space_tag",
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.effect).toBe("write");
    expect(matches[0]?.inputSchema.required).toEqual(["space_id", "tag_name", "tag_fg", "tag_bg"]);
    expect(Object.keys(matches[0]!.inputSchema.properties)).toEqual([
      "space_id",
      "tag_name",
      "tag_fg",
      "tag_bg",
    ]);
    expect(COMPANY_SAFE_WRITE_OPERATIONS.has("clickup_create_space_tag")).toBe(true);
    expect(OPERATIONAL_CATALOG_NAMES).toContain("clickup_create_space_tag");
  });

  it("creates the exact green tag in the approved Space and confirms it with GET", async () => {
    const api = fakeApi();
    const result = await runCatalogOperation(
      "clickup_create_space_tag",
      args,
      grant(),
      api.fetcher as typeof fetch,
    );
    expect(result).toMatchObject({
      source: "clickup-api-v2",
      space_id: "777",
      tag: { name: "WORKSHOP COMPLETE", tag_bg: "#22A06B", tag_fg: "#FFFFFF" },
      created: true,
      verified_by_readback: true,
    });
    expect(api.requests.map((r) => r.method + " " + r.path)).toEqual([
      "GET /api/v2/team/555/space",
      "GET /api/v2/space/777/tag",
      "POST /api/v2/space/777/tag",
      "GET /api/v2/space/777/tag",
    ]);
    expect(api.requests[2]?.body).toEqual({
      tag: { name: "WORKSHOP COMPLETE", tag_fg: "#FFFFFF", tag_bg: "#22A06B" },
    });
  });

  it("is idempotent on an existing matching tag without issuing another POST", async () => {
    const api = fakeApi({
      existing: [{ name: "WORKSHOP COMPLETE", tag_fg: "#FFFFFF", tag_bg: "#22A06B" }],
    });
    const result = await runCatalogOperation(
      "clickup_create_space_tag",
      args,
      grant(),
      api.fetcher as typeof fetch,
    );
    expect(result).toMatchObject({
      created: false,
      already_exists: true,
      verified_by_readback: true,
    });
    expect(api.requests.every((r) => r.method === "GET")).toBe(true);
  });

  it("refuses a duplicate tag with a conflicting colour", async () => {
    const api = fakeApi({
      existing: [{ name: "WORKSHOP COMPLETE", tag_fg: "#FFFFFF", tag_bg: "#B91C1C" }],
    });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_TAG_ALREADY_EXISTS");
    expect(api.requests.every((r) => r.method === "GET")).toBe(true);
  });

  it("does not accept case-only tag-name collisions as a successful reuse", async () => {
    const api = fakeApi({
      existing: [{ name: "workshop complete", tag_fg: "#FFFFFF", tag_bg: "#22A06B" }],
    });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_TAG_ALREADY_EXISTS");
    expect(api.requests.filter((r) => r.method === "POST")).toHaveLength(0);
  });

  it("does not verify a tag with the wrong case after an accepted POST", async () => {
    const api = fakeApi({ postedNameOverride: "workshop complete" });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_WRITE_OUTCOME_UNKNOWN");
    expect(api.requests.filter((r) => r.method === "POST")).toHaveLength(1);
  });

  it("denies a shared-List virtual Space when the Workspace has no accessible Spaces", async () => {
    const api = fakeApi({ noAccessibleSpaces: true });
    await expect(
      runCatalogOperation(
        "clickup_create_space_tag",
        { ...args, space_id: "90120550022" },
        grant(),
        api.fetcher as typeof fetch,
      ),
    ).rejects.toThrow("CLICKUP_SCOPE_OR_SCHEMA_REJECTED");
    expect(api.requests.map((r) => r.path)).toEqual([
      "/api/v2/team/555/space",
      "/api/v2/space/90120550022",
    ]);
  });

  it("creates a tag in a natively readable Space even if the discovery listing omits it", async () => {
    const api = fakeApi({ noAccessibleSpaces: true });
    const result = await runCatalogOperation(
      "clickup_create_space_tag",
      args,
      grant(),
      api.fetcher as typeof fetch,
    );
    expect(result).toMatchObject({
      created: true,
      verified_by_readback: true,
      tag: { name: "WORKSHOP COMPLETE" },
    });
    expect(api.requests.map((r) => r.method + " " + r.path)).toEqual([
      "GET /api/v2/team/555/space",
      "GET /api/v2/space/777",
      "GET /api/v2/space/777/tag",
      "POST /api/v2/space/777/tag",
      "GET /api/v2/space/777/tag",
    ]);
  });

  it("does not treat direct native read permission as tag-create permission", async () => {
    const api = fakeApi({ noAccessibleSpaces: true, denyCreate: true });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_UPSTREAM_DENIED");
    expect(api.requests.filter((r) => r.method === "POST")).toHaveLength(1);
  });

  it("denies native Space read failure before any tag operations", async () => {
    const api = fakeApi({ noAccessibleSpaces: true, nativeSpaceStatus: 403 });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_UPSTREAM_DENIED");
    expect(api.requests.map((r) => r.path)).toEqual([
      "/api/v2/team/555/space",
      "/api/v2/space/777",
    ]);
  });

  it("rejects a different ID returned by a native Space read", async () => {
    const api = fakeApi({ noAccessibleSpaces: true, nativeSpace: { id: "888", name: "Other" } });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_SCOPE_OR_SCHEMA_REJECTED");
    expect(api.requests.some((r) => r.method === "POST")).toBe(false);
  });

  it("reads tags through the same native OAuth Space fallback without creating them", async () => {
    const api = fakeApi({ noAccessibleSpaces: true });
    const result = await runCatalogOperation(
      "clickup_get_space_tags",
      { space_id: "777", max_results: 10 },
      grant(),
      api.fetcher as typeof fetch,
    );
    expect(result).toMatchObject({ space_id: "777", tags: [], tags_in_response: 0 });
    expect(api.requests.map((r) => r.method + " " + r.path)).toEqual([
      "GET /api/v2/team/555/space",
      "GET /api/v2/space/777",
      "GET /api/v2/space/777/tag",
    ]);
  });

  it("requires both native API colour fields before any network request", async () => {
    const api = fakeApi();
    for (const input of [
      { space_id: args.space_id, tag_name: args.tag_name },
      { space_id: args.space_id, tag_name: args.tag_name, tag_fg: args.tag_fg },
      { space_id: args.space_id, tag_name: args.tag_name, tag_bg: args.tag_bg },
    ]) {
      await expect(
        runCatalogOperation(
          "clickup_create_space_tag",
          input,
          grant(),
          api.fetcher as typeof fetch,
        ),
      ).rejects.toThrow("CLICKUP_INVALID_ARGUMENT");
    }
    expect(api.requests).toHaveLength(0);
  });

  it("denies List-only grants before any upstream API calls", async () => {
    const api = fakeApi();
    await expect(
      runCatalogOperation(
        "clickup_create_space_tag",
        args,
        grant("list"),
        api.fetcher as typeof fetch,
      ),
    ).rejects.toThrow("CLICKUP_WORKSPACE_SCOPE_REQUIRED");
    expect(api.requests).toHaveLength(0);
  });

  it("denies a Space outside the OAuth-approved Workspace without posting", async () => {
    const api = fakeApi();
    await expect(
      runCatalogOperation(
        "clickup_create_space_tag",
        { ...args, space_id: "888" },
        grant(),
        api.fetcher as typeof fetch,
      ),
    ).rejects.toThrow("CLICKUP_UPSTREAM_DENIED");
    expect(api.requests.some((r) => r.method === "POST")).toBe(false);
  });

  it("rejects malformed colours and whitespace-only tag names", async () => {
    const api = fakeApi();
    for (const invalid of [
      { ...args, tag_bg: "green" },
      { ...args, tag_fg: "#FFF" },
      { ...args, tag_name: " " },
    ]) {
      await expect(
        runCatalogOperation(
          "clickup_create_space_tag",
          invalid,
          grant(),
          api.fetcher as typeof fetch,
        ),
      ).rejects.toThrow("CLICKUP_INVALID_ARGUMENT");
    }
    expect(api.requests.some((r) => r.method === "POST")).toBe(false);
  });

  it("preserves definitive upstream authorization failures without writing again", async () => {
    const api = fakeApi({ denyCreate: true });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_UPSTREAM_DENIED");
    expect(api.requests.filter((r) => r.method === "POST")).toHaveLength(1);
  });

  it("does not claim success or retry if post-write verification fails", async () => {
    const api = fakeApi({ omitReadback: true });
    await expect(
      runCatalogOperation("clickup_create_space_tag", args, grant(), api.fetcher as typeof fetch),
    ).rejects.toThrow("CLICKUP_WRITE_OUTCOME_UNKNOWN");
    expect(api.requests.filter((r) => r.method === "POST")).toHaveLength(1);
  });
});

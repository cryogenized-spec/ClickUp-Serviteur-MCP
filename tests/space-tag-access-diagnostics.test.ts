import { describe, expect, it, vi } from "vitest";
import { OPERATIONAL_CATALOG_NAMES, runCatalogOperation } from "../src/clickup/catalog-runtime.js";
import type { ReadGrant } from "../src/clickup/policy.js";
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

function fakeApi(
  options: {
    spaces?: Array<{ id: string }>;
    parent?: { id: string; name: string; access: boolean };
    shared?: boolean;
    probeStatus?: number;
    probeId?: string;
    probeName?: string;
    probeAccess?: boolean;
    listId?: string;
  } = {},
) {
  const calls: string[] = [];
  const fetcher = vi.fn(
    async (request: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(request));
      const method = init?.method ?? "GET";
      calls.push(method + " " + url.pathname);
      if (method !== "GET") throw Error("Unexpected mutation during diagnostic");
      if (url.pathname === "/api/v2/team/555/space")
        return Response.json({ spaces: options.spaces ?? [] });
      if (url.pathname === "/api/v2/list/12345")
        return Response.json({
          id: options.listId ?? "12345",
          space: options.parent ?? { id: "90120550022", name: "Shared with me", access: false },
        });
      if (url.pathname === "/api/v2/team/555/shared")
        return Response.json({
          shared: { lists: options.shared === false ? [] : [{ id: "12345" }] },
        });
      if (url.pathname === "/api/v2/space/90120550022") {
        if (options.probeStatus)
          return Response.json({ error: "not available" }, { status: options.probeStatus });
        return Response.json({
          id: options.probeId ?? "90120550022",
          ...(options.probeName === undefined ? {} : { name: options.probeName }),
          ...(options.probeAccess === undefined ? {} : { access: options.probeAccess }),
        });
      }
      if (url.pathname === "/api/v2/space/90120550022/tag")
        return Response.json({ tags: [] });
      throw Error("Unexpected path " + url.pathname);
    },
  );
  return { fetcher, calls };
}

const diagnose = (api: ReturnType<typeof fakeApi>, scope: "workspace" | "list" = "workspace") =>
  runCatalogOperation(
    "clickup_diagnose_space_tag_access",
    {},
    grant(scope),
    api.fetcher as typeof fetch,
  );

describe("Shared-List Space access diagnostics", () => {
  it("advertises an OAuth-scoped, parameter-free read operation", () => {
    const tools = CLICKUP_MODEL_TOOL_CATALOG.filter(
      (tool) => tool.name === "clickup_diagnose_space_tag_access",
    );
    expect(tools).toHaveLength(1);
    expect(tools[0]?.effect).toBe("read");
    expect(tools[0]?.inputSchema.required).toEqual([]);
    expect(Object.keys(tools[0]!.inputSchema.properties)).toEqual([]);
    expect(OPERATIONAL_CATALOG_NAMES).toContain("clickup_diagnose_space_tag_access");
  });

  it("reports real Workspace-listed parent Spaces without probing or writing", async () => {
    const api = fakeApi({
      spaces: [{ id: "90120550022" }],
      parent: { id: "90120550022", name: "Authorized Space", access: true },
    });
    const result = await diagnose(api);
    expect(result).toMatchObject({
      workspace_visible_space_count: 1,
      parent_space_in_workspace_listing: true,
      tag_creation_space_preflight: "satisfied",
      clickup_tag_write_permission_tested: false,
      native_space_read_probe: "not_attempted",
    });
    expect(api.calls).toEqual([
      "GET /api/v2/team/555/space",
      "GET /api/v2/list/12345",
      "GET /api/v2/team/555/shared",
    ]);
  });

  it("shows a directly shared List's virtual parent is not proof of tag-write access", async () => {
    const api = fakeApi({ probeStatus: 403 });
    const result = await diagnose(api);
    expect(result).toMatchObject({
      workspace_visible_space_count: 0,
      shared_list_verified: true,
      list_parent_space_id: "90120550022",
      list_parent_space_access: false,
      list_parent_is_shared_placeholder: true,
      parent_space_in_workspace_listing: false,
      native_space_read_probe: "not_readable",
      tag_creation_space_preflight: "not_satisfied",
      clickup_tag_write_permission_tested: false,
      reason: "SHARED_WITH_ME_IS_NOT_VERIFIED_SPACE_ACCESS",
    });
    expect(api.calls).toEqual([
      "GET /api/v2/team/555/space",
      "GET /api/v2/list/12345",
      "GET /api/v2/team/555/shared",
      "GET /api/v2/space/90120550022",
    ]);
  });

  it("reports a missing native Space separately from a permission denial", async () => {
    const api = fakeApi({ probeStatus: 404 });
    const result = await diagnose(api);
    expect(result).toMatchObject({
      native_space_read_probe: "not_found",
      tag_creation_space_preflight: "not_satisfied",
      clickup_tag_write_permission_tested: false,
    });
    expect(api.calls.every((call) => call.startsWith("GET "))).toBe(true);
  });

  it("aligns native Space access with tag discovery without claiming write authorization", async () => {
    const api = fakeApi();
    const result = await diagnose(api);
    expect(result).toMatchObject({
      native_space_read_probe: "readable",
      tag_creation_space_preflight: "satisfied",
      reason: "NATIVE_SPACE_READABLE_BUT_NOT_WORKSPACE_LISTED",
      clickup_tag_write_permission_tested: false,
    });
    expect(api.calls.every((call) => call.startsWith("GET "))).toBe(true);
  });

  it("marks a real unlisted parent Space eligible using the same native check as tag retrieval", async () => {
    const api = fakeApi({
      parent: { id: "90120550022", name: "Workshop", access: true },
      probeName: "Workshop",
      probeAccess: true,
    });
    const diagnostic = await diagnose(api);
    expect(diagnostic).toMatchObject({
      shared_list_verified: true,
      parent_space_in_workspace_listing: false,
      native_space_read_probe: "readable",
      tag_creation_space_preflight: "satisfied",
      reason: "NATIVE_SPACE_READABLE_BUT_NOT_WORKSPACE_LISTED",
      clickup_tag_write_permission_tested: false,
    });
    const tags = await runCatalogOperation(
      "clickup_get_space_tags",
      { space_id: "90120550022" },
      grant(),
      api.fetcher as typeof fetch,
    );
    expect(tags).toMatchObject({ space_id: "90120550022", tags: [] });
    expect(api.calls.every((call) => call.startsWith("GET "))).toBe(true);
  });

  it.each([
    ["explicit denied access", { probeAccess: false }],
    ["a synthetic Shared with me response", { probeName: "Shared with me" }],
  ])("never claims eligibility for %s", async (_label, options) => {
    const api = fakeApi(options);
    const diagnostic = await diagnose(api);
    expect(diagnostic).toMatchObject({
      native_space_read_probe: "not_eligible",
      tag_creation_space_preflight: "not_satisfied",
      clickup_tag_write_permission_tested: false,
    });
    await expect(
      runCatalogOperation(
        "clickup_get_space_tags",
        { space_id: "90120550022" },
        grant(),
        api.fetcher as typeof fetch,
      ),
    ).rejects.toThrow("CLICKUP_SCOPE_OR_SCHEMA_REJECTED");
    expect(api.calls.some((call) => call.includes("/tag"))).toBe(false);
  });

  it("does not probe any parent of a List not verified in the Workspace shared hierarchy", async () => {
    const api = fakeApi({ shared: false });
    const result = await diagnose(api);
    expect(result).toMatchObject({
      shared_list_verified: false,
      native_space_read_probe: "not_attempted",
      tag_creation_space_preflight: "not_satisfied",
    });
    expect(api.calls).toHaveLength(3);
  });

  it("denies List-only grants without contacting ClickUp", async () => {
    const api = fakeApi();
    await expect(diagnose(api, "list")).rejects.toThrow("CLICKUP_WORKSPACE_SCOPE_REQUIRED");
    expect(api.calls).toHaveLength(0);
  });

  it("denies a mismatched configured List before probing its Space", async () => {
    const api = fakeApi({ listId: "88888" });
    await expect(diagnose(api)).rejects.toThrow("CLICKUP_SCOPE_OR_SCHEMA_REJECTED");
    expect(api.calls).toEqual(["GET /api/v2/team/555/space", "GET /api/v2/list/12345"]);
  });

  it("does not accept a mismatched native Space response as proof of access", async () => {
    const api = fakeApi({ probeId: "99999" });
    const result = await diagnose(api);
    expect(result).toMatchObject({
      native_space_read_probe: "inconsistent_response",
      tag_creation_space_preflight: "not_satisfied",
    });
  });
});

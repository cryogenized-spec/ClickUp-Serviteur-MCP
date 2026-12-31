import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { describe, expect, it, vi } from "vitest";
import { publicWakeDiscovery, wakeMcp } from "../src/clickup/wake-events.js";

const env = {
  CLICKUP_COMPANY_PROFILE: "true",
  CLICKUP_WEBHOOK_ENABLED: "true",
  CLICKUP_LIVE_ENABLED: "true",
  CLICKUP_WAKE_USER_ID: "74510260",
};

function post(method: string, headers: Record<string, string> = {}): Request {
  return new Request("https://company.example/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: { protocolVersion: "2025-11-25" },
    }),
  });
}

describe("public native event discovery", () => {
  it("exposes only static, non-user-specific event metadata", async () => {
    const init = await publicWakeDiscovery(post("initialize"), env);
    expect(init?.status).toBe(200);
    expect(await init?.json()).toMatchObject({
      result: { capabilities: { events: {} }, protocolVersion: "2025-11-25" },
    });
    const response = await publicWakeDiscovery(post("events/list"), env);
    const body = await response?.text();
    expect(response?.status).toBe(200);
    expect(response?.headers.get("Cache-Control")).toBe("no-store");
    expect(body).toContain("clickup.attention.assigned_or_mentioned");
    expect(body).not.toContain(env.CLICKUP_WAKE_USER_ID);
    expect(JSON.parse(body ?? "{}")).toMatchObject({
      result: {
        events: [
          {
            inputSchema: { required: ["consumer"] },
            payloadSchema: { type: "object" },
          },
        ],
      },
    });
  });

  it("never handles protected methods or bearer credentials", async () => {
    for (const method of [
      "tools/list",
      "tools/call",
      "events/subscribe",
      "events/unsubscribe",
      "clickup_get_wake_context",
      "clickup_acknowledge_wake_event",
      "clickup_wake_status",
    ]) {
      expect(await publicWakeDiscovery(post(method), env)).toBeNull();
    }
    for (const Authorization of ["Bearer invalid", "Basic invalid", ""]) {
      const request = post("events/list", { Authorization });
      expect(await publicWakeDiscovery(request, env)).toBeNull();
    }
    const disabled = { ...env, CLICKUP_LIVE_ENABLED: "false" };
    expect(await publicWakeDiscovery(post("events/list"), disabled)).toBeNull();
  });
});

describe("modern native event discovery", () => {
  const modernHeader = { "MCP-Protocol-Version": "2026-07-28" };
  const ownerEnv = {
    ...env,
    ALLOWED_GITHUB_IDS: "123",
    CLICKUP_READ_GITHUB_IDS: "123",
    CLICKUP_WORKSPACE_GITHUB_IDS: "123",
    CLICKUP_STAFF_USER_MAP: '{"123":"74510260"}',
  } as Parameters<typeof wakeMcp>[1];
  const owner = {
    clientId: "synthetic",
    scopes: ["mcp:read"],
    extra: { subject: "github:123" },
  };

  it("advertises the event on the modern handshake with uncached static metadata only", async () => {
    const response = await publicWakeDiscovery(post("server/discover", modernHeader), env);
    expect(response?.headers.get("Cache-Control")).toBe("no-store");
    const body = await response?.json();
    expect(body).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: {
        resultType: "complete",
        ttlMs: 0,
        cacheScope: "private",
        supportedVersions: ["2026-07-28"],
        capabilities: { tools: { listChanged: false }, events: {} },
        _meta: {
          "io.modelcontextprotocol/serverInfo": {
            name: "clickup-serviteur-mcp",
            version: "0.3.0-beta.1",
          },
        },
      },
    });
    expect(JSON.stringify(body)).not.toContain(env.CLICKUP_WAKE_USER_ID);
    const list = await publicWakeDiscovery(post("events/list", modernHeader), env);
    expect(await list?.json()).toMatchObject({
      result: {
        resultType: "complete",
        ttlMs: 0,
        cacheScope: "private",
        events: [{ name: "clickup.attention.assigned_or_mentioned" }],
      },
    });
    for (const method of ["tools/list", "tools/call", "events/subscribe", "events/unsubscribe"]) {
      expect(await publicWakeDiscovery(post(method, modernHeader), env)).toBeNull();
    }
    expect(
      await publicWakeDiscovery(
        post("server/discover", {
          ...modernHeader,
          Authorization: "Bearer invalid",
        }),
        env,
      ),
    ).toBeNull();
    expect(
      await publicWakeDiscovery(post("server/discover", modernHeader), {
        ...env,
        CLICKUP_COMPANY_PROFILE: "false",
      }),
    ).toBeNull();
  });

  it("adds the event capability to genuine SDK modern discovery only for the designated owner", async () => {
    const handler = createMcpHandler(() => new McpServer({ name: "synthetic", version: "1.0.0" }));
    const discover = () =>
      new Request("https://company.example/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          ...modernHeader,
          "Mcp-Method": "server/discover",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "server/discover",
          params: {
            _meta: {
              "io.modelcontextprotocol/protocolVersion": "2026-07-28",
              "io.modelcontextprotocol/clientCapabilities": {},
              "io.modelcontextprotocol/clientInfo": { name: "synthetic-test", version: "1" },
            },
          },
        }),
      });
    const next = () => handler.fetch(discover());
    const grant = vi.fn(async () => {
      throw new Error("Unexpected grant lookup");
    });
    const checkTask = vi.fn(async () => {
      throw new Error("Unexpected task lookup");
    });
    const response = await wakeMcp(discover(), ownerEnv, owner, next, grant, checkTask);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      result: { resultType: "complete", capabilities: { events: {} } },
    });
    const denied = await wakeMcp(
      discover(),
      ownerEnv,
      { ...owner, extra: { subject: "github:456" } },
      next,
      grant,
      checkTask,
    );
    const deniedBody = await denied.json();
    expect(denied.status).toBe(200);
    expect(deniedBody).toMatchObject({ result: { capabilities: {} } });
    expect(deniedBody).not.toHaveProperty("result.capabilities.events");
    const list = await wakeMcp(
      post("events/list", modernHeader),
      ownerEnv,
      owner,
      next,
      grant,
      checkTask,
    );
    expect(await list.json()).toMatchObject({
      result: {
        resultType: "complete",
        ttlMs: 0,
        cacheScope: "private",
        events: [{ name: "clickup.attention.assigned_or_mentioned" }],
      },
    });
    expect(grant).not.toHaveBeenCalled();
    expect(checkTask).not.toHaveBeenCalled();
    await handler.close();
  });
});

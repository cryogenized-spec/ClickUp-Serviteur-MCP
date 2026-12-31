import { describe, expect, it } from "vitest";
import { publicWakeDiscovery } from "../src/clickup/wake-events.js";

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

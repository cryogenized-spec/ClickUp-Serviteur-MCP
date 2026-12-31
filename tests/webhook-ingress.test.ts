import { describe, expect, it, vi } from "vitest";
import {
  receiveClickUpWebhook,
  type WebhookIngressDependencies,
} from "../src/clickup/webhook-ingress.js";

const webhookId = "7689a169-a000-4985-8676-6902b96d6627";
const registration = { workspaceId: "555", subject: "github:11", secret: "test-secret" };
const body = JSON.stringify({
  webhook_id: webhookId,
  event: "taskCommentPosted",
  task_id: "abc123",
  history_items: [{ id: "history1", comment: { text: "private comment" } }],
});

async function signedRequest(content: string, secret = registration.secret): Promise<Request> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(content));
  const signature = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return new Request("https://example.test/clickup/webhook", {
    method: "POST",
    headers: { "X-Signature": signature },
    body: content,
  });
}

describe("ClickUp webhook ingress", () => {
  it("persists only minimal actor-scoped change hints with stable replay keys", async () => {
    const persist = vi.fn(async () => {});
    const deps = { resolve: async () => registration, persist };
    for (const now of [1000, 2000]) {
      const result = await receiveClickUpWebhook(await signedRequest(body), deps, now);
      expect(result.status).toBe(204);
    }
    expect(persist).toHaveBeenNthCalledWith(1, registration, [
      {
        key: expect.stringMatching(/^[a-f0-9-]{36}:[a-f0-9]{64}$/),
        taskId: "abc123",
        event: "taskCommentPosted",
        receivedAt: 1000,
      },
    ]);
    expect(persist).toHaveBeenNthCalledWith(2, registration, [
      {
        key: expect.stringMatching(/^[a-f0-9-]{36}:[a-f0-9]{64}$/),
        taskId: "abc123",
        event: "taskCommentPosted",
        receivedAt: 2000,
      },
    ]);
    expect(JSON.stringify(persist.mock.calls)).not.toContain("private comment");
  });

  it("shares history identity across subscriptions but preserves different event types", async () => {
    const persist = vi.fn<WebhookIngressDependencies["persist"]>(async () => {});
    const deps = { resolve: async () => registration, persist };
    const alternate = "8769a169-a000-4985-8676-6902b96d6627";
    const payloads = [
      body,
      body.replace(webhookId, alternate),
      body.replace("taskCommentPosted", "taskUpdated"),
      body.replace("abc123", "other"),
    ];
    for (const payload of payloads)
      expect((await receiveClickUpWebhook(await signedRequest(payload), deps, 1000)).status).toBe(
        204,
      );
    const keys = persist.mock.calls.map((call) => call[1][0]!.key);
    expect(keys[0]!.slice(37)).toBe(keys[1]!.slice(37));
    expect(keys[0]!.slice(37)).not.toBe(keys[2]!.slice(37));
    expect(keys[0]!.slice(37)).not.toBe(keys[3]!.slice(37));
    expect(keys[1]!.startsWith(alternate + ":")).toBe(true);
  });

  it("deduplicates exact historyless replays but not different subscriptions", async () => {
    const persist = vi.fn<WebhookIngressDependencies["persist"]>(async () => {});
    const deps = { resolve: async () => registration, persist };
    const payload = JSON.stringify({
      webhook_id: webhookId,
      event: "taskCreated",
      task_id: "abc123",
    });
    const alternate = payload.replace(webhookId, "8769a169-a000-4985-8676-6902b96d6627");
    for (const value of [payload, payload, alternate])
      expect((await receiveClickUpWebhook(await signedRequest(value), deps, 1000)).status).toBe(
        204,
      );
    const keys = persist.mock.calls.map((call) => call[1][0]!.key);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]!.slice(37)).not.toBe(keys[2]!.slice(37));
  });

  it("retains only documented routing metadata, never raw comment content", async () => {
    const persist = vi.fn(async () => {});
    const payload = JSON.stringify({
      webhook_id: webhookId,
      event: "taskCommentPosted",
      task_id: "abc123",
      history_items: [
        {
          id: "history2",
          date: "1642737045116",
          field: "comment",
          parent_id: "162641285",
          user: { id: 183, email: "private@example.invalid" },
          after: "648893191",
          comment: {
            id: "648893191",
            comment: [
              { text: "private comment @Fake" },
              { type: "tag", user: { id: 707 }, text: "private name" },
              { type: "tag", user: { id: 707 } },
            ],
          },
        },
      ],
    });
    const result = await receiveClickUpWebhook(
      await signedRequest(payload),
      { resolve: async () => registration, persist },
      1000,
    );
    expect(result.status).toBe(204);
    expect(persist).toHaveBeenCalledWith(registration, [
      {
        key: expect.stringMatching(/^[a-f0-9-]{36}:[a-f0-9]{64}$/),
        taskId: "abc123",
        event: "taskCommentPosted",
        receivedAt: 1000,
        wakeIdentity: "a4ce63c9becea29dcdf9946879c1e95164795a28495bae91d68b0491223107d4",
        metadata: {
          actor_user_id: "183",
          comment_id: "648893191",
          list_id: "162641285",
          occurred_at: 1642737045116,
          field: "comment",
          mentioned_user_ids: ["707"],
        },
      },
    ]);
    expect(JSON.stringify(persist.mock.calls)).not.toContain("private");
  });

  it("distinguishes actor from assignment recipient without copying before or after", async () => {
    const persist = vi.fn(async () => {});
    const payload = JSON.stringify({
      webhook_id: webhookId,
      event: "taskAssigneeUpdated",
      task_id: "abc123",
      history_items: [
        {
          id: "assignment",
          field: "assignee_add",
          user: { id: 183 },
          after: { id: 707, username: "private name" },
        },
      ],
    });
    const result = await receiveClickUpWebhook(
      await signedRequest(payload),
      { resolve: async () => registration, persist },
      1000,
    );
    expect(result.status).toBe(204);
    expect(persist).toHaveBeenCalledWith(registration, [
      {
        key: expect.stringMatching(/^[a-f0-9-]{36}:[a-f0-9]{64}$/),
        taskId: "abc123",
        event: "taskAssigneeUpdated",
        receivedAt: 1000,
        wakeIdentity: "5a4fe638a0affab70904876b0a45668dc9f38b77dc8fa10470e4046a894a0de5",
        metadata: { actor_user_id: "183", assignee_user_id: "707", field: "assignee_add" },
      },
    ]);
  });

  it("rejects unknown registrations and invalid signatures before persistence", async () => {
    const persist = vi.fn(async () => {});
    const unknown = await receiveClickUpWebhook(await signedRequest(body), {
      resolve: async () => null,
      persist,
    });
    const invalid = await receiveClickUpWebhook(await signedRequest(body, "wrong"), {
      resolve: async () => registration,
      persist,
    });
    expect(unknown.status).toBe(401);
    expect(invalid.status).toBe(401);
    expect(persist).not.toHaveBeenCalled();
  });

  it("returns a retryable failure rather than acknowledging lost events", async () => {
    const result = await receiveClickUpWebhook(await signedRequest(body), {
      resolve: async () => registration,
      persist: async () => {
        throw Error("storage offline");
      },
    });
    expect(result.status).toBe(503);
  });
});

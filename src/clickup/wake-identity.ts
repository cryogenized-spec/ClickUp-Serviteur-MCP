type Meta = Record<string, string | number | string[]>;
const validID = (s: unknown): s is string => typeof s === "string" && /^[1-9]\d{0,23}$/.test(s);

// Same signed history item across generic/specialized webhook types; same comment
// mention is not emitted again for a routine comment edit.
export function wakeIdentityMaterial(task: string, history: string, meta: Meta): string | null {
  if (meta["field"] === "assignee_add" && validID(meta["assignee_user_id"]))
    return JSON.stringify(["assignment-v1", task, history]);
  if (Array.isArray(meta["mentioned_user_ids"]) && meta["mentioned_user_ids"].length)
    return JSON.stringify([
      "mention-v1",
      task,
      validID(meta["comment_id"]) ? meta["comment_id"] : history,
    ]);
  return null;
}

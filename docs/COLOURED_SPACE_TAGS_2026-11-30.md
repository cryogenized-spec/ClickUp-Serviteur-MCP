# Coloured Space Tag creation — 30 November 2026

## Owner request and scope
Enable the custom ClickUp Serviteur MCP to create a colour-coded Space tag through ClickUp's documented `POST /api/v2/space/{space_id}/tag`, then allow applying the resulting tag through the existing `clickup_add_tag_to_task` operation.

First intended tag: **WORKSHOP COMPLETE**, white text on green background (`tag_fg: #FFFFFF`, `tag_bg: #22A06B`). It indicates technician work has finished and is documented; it does **not** mean collected, invoiced, safe to release, customer notified, or task closed.

## Implementation contract
- New `clickup_create_space_tag({space_id,tag_name,tag_fg,tag_bg})` operation in the existing tags group, with explicit Workspace write scope and account-native OAuth.
- Validate name and both required six-digit hex colours before the write. These are required by ClickUp's native v2 create-tag payload; omitted values must fail before any network request. Never accept arbitrary REST paths, tokens or methods.
- Verify that the Space belongs to the signed-in user's approved Workspace via the existing `inWorkspace` preflight. In company mode, permit only its existing non-destructive write policy; do not grant List-only users Workspace-wide tag creation.
- Read existing tag names before creation. Reuse an exact-case tag name with matching colours only; refuse duplicate names with different colours or case-only collisions, without recolouring existing shared labels.
- Send one creation POST, then independently verify a matching tag from ClickUp's Space tag list. Return a truthful unknown-write result if readback fails; never retry a possibly persisted POST.
- Preserve ClickUp's native task history. Tag creation neither changes task assignment/status nor applies itself to any task; use the existing dedicated task-tag action for that separately approved step.

## Acceptance tests and limits
- Synthetic contract tests cover catalogue registration, exact POST payload, authorised Space preflight, List-only rejection, shared-List virtual Space denial, invalid/missing colours, exact-case reuse and collision handling, upstream denial, and post-write readback uncertainty.
- Required quality and security checks: strict CI on the exact PR SHA and relevant code review before production deployment.
- **Confirmed production access limitation (2026-11-30):** the company job cards are in a directly shared List (`901202442802`) reported by ClickUp under the virtual `Shared with me` Space (`90120550022`, `access:false`). The native Workspace Spaces listing returns an empty array. The authenticated user's List permission is `create` but **does not confer Space membership or tag-management permission**. The new Space-tag action must deny that virtual Space; do not convert this List access into a Space-wide write. A Workspace/Space owner must share the actual parent Space with the user's ClickUp account and verify `Manage Tags` permission, or an authorised Space member must create the green tag and allow the user to apply it to the shared task. The MCP cannot grant ClickUp role/Space access.
- No live ClickUp writes, task closure, automatic tagging, permissions expansion, or deployment are included in the source-change PR itself.

Official API: https://developer.clickup.com/reference/createspacetag

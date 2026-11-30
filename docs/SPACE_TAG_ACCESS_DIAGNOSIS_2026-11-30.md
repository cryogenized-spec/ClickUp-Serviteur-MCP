# Space tag access diagnosis in the native ClickUp MCP

## Why this is needed

An OAuth-authorized Workspace member can access a directly shared List but still receive no Spaces from `GET /api/v2/team/{workspace_id}/space`. The List and its tasks may expose a synthetic `Shared with me` parent with `access:false`. The shared hierarchy API proves direct List sharing but not authority over the real parent Space. A Space-wide tag-creation operation must not infer its authority from List access.

The native ClickUp API only provides Space-scoped tag creation through `POST /api/v2/space/{space_id}/tag`. There is no documented equivalent that creates a new tag only for a List. The hosted ClickUp MCP may implement its own discovery; do not claim identical authorization semantics without a live comparison.

## Single scope-limited addition

`clickup_diagnose_space_tag_access()` is a read-only, declarative, parameter-free diagnostic requiring an already approved Workspace grant. It uses the authenticated user's existing individual ClickUp OAuth credential and the server-configured home List. It calls bounded native GET endpoints:

1. `GET /api/v2/team/{workspace_id}/space?archived=false`: authoritative list of Workspace-visible Spaces.
2. `GET /api/v2/list/{configured_list_id}`: the exact List's reported parent.
3. `GET /api/v2/team/{workspace_id}/shared`: independent Workspace-scoped evidence that the configured List is shared.
4. Only when the parent is **not Workspace-listed**, the configured List is present in the shared hierarchy, and the parent ID is valid: `GET /api/v2/space/{reported_parent_id}`, to learn whether that parent is natively readable.

The result exposes only IDs/boolean predicates and categorical diagnostics. It must not return unrelated Spaces or resource content, create a tag, write to tasks, grant access, infer a real Space ID from a virtual placeholder, or attempt the Space-tag creation write. Native read success does **not** itself confer authorization for Space-wide mutations.

No additional product-level request limit, per-user artificial quota, approval layer or resource-scope reduction is introduced. Existing reasonable payload bounds, OAuth identity, ClickUp-owned permission checks and independently validated Workspace provenance remain intact.

## Important outcome boundary

This diagnostic can identify **where** the denied Space request fails, but cannot override ClickUp's own parent-visibility and role permissions. A future change may replace a too-strict `inWorkspace()` lookup only if a supported ClickUp endpoint supplies independent proof of the actual parent Space's identity, Workspace ancestry and authorization. For now the existing tag-creation code remains fail-closed. If a directly shared List continues to report only the synthetic parent, an authorized Space member will need to reveal/share the real Space or create the tag.

## Validation

Deterministic synthetic tests cover direct Workspace-visible parent, native 403 on a virtual parent, native successful read without grant escalation, absent shared-List proof, List-only grant denial, mismatched List IDs, and mismatched Space responses. Full Strict CI, CodeQL and exact-SHA Codex review are required before merge and production deployment.

Official references:
- https://developer.clickup.com/reference/sharedhierarchy
- https://developer.clickup.com/reference/getspaces
- https://developer.clickup.com/reference/getspace
- https://developer.clickup.com/reference/createspacetag

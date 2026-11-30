# Space tag access diagnosis in the native ClickUp MCP

## Why this is needed

An OAuth-authorized Workspace member can access a directly shared List but still receive no Spaces from `GET /api/v2/team/{workspace_id}/space`. The List and its tasks may expose a synthetic `Shared with me` parent with `access:false`. The shared hierarchy API proves direct List sharing but not authority over the real parent Space. A Space-wide tag-creation operation must not infer its authority from List access.

The native ClickUp API only provides Space-scoped tag creation through `POST /api/v2/space/{space_id}/tag`. There is no documented equivalent that creates a new tag only for a List. The hosted ClickUp MCP may implement its own discovery; do not claim identical authorization semantics without a live comparison.

## OAuth-grounded correction and diagnostic

`clickup_diagnose_space_tag_access()` is a read-only, declarative, parameter-free diagnostic requiring an already approved Workspace grant. It uses the authenticated user's existing individual ClickUp OAuth credential and the server-configured home List. It calls bounded native GET endpoints:

1. `GET /api/v2/team/{workspace_id}/space?archived=false`: authoritative list of Workspace-visible Spaces.
2. `GET /api/v2/list/{configured_list_id}`: the exact List's reported parent.
3. `GET /api/v2/team/{workspace_id}/shared`: independent Workspace-scoped evidence that the configured List is shared.
4. Only when the parent is **not Workspace-listed**, the configured List is present in the shared hierarchy, and the parent ID is valid: `GET /api/v2/space/{reported_parent_id}`, to learn whether that parent is natively readable.

The result exposes only IDs/boolean predicates and categorical diagnostics. It must not return unrelated Spaces or resource content, create a tag, write to tasks, grant access, infer a real Space ID from a virtual placeholder, or attempt the Space-tag creation write. Native read success does **not** itself confer authorization for Space-wide mutations.

No additional product-level request limit, per-user artificial quota, approval layer or resource-scope reduction is introduced. Existing reasonable payload bounds, OAuth identity, ClickUp-owned permission checks and independently validated Workspace provenance remain intact.

## Remove the redundant Space listing gate for tags

The OAuth connection already proves a credential is authorized to **exactly one approved Workspace** via ClickUp's native Get Authorized Workspaces result. The additional Serviteur requirement that a real Space must appear in a *discovery listing* is therefore unnecessarily restrictive for tag operations.

For the existing Get Space Tags and Create Coloured Space Tag operations, when the listing omits the requested numeric Space ID, the server now performs a native OAuth GET on that exact Space using the same verified Workspace-exclusive token. The returned Space ID must match, and synthetic Shared with me nodes and explicit access:false responses remain rejected. The native tag endpoint then decides whether the account has permission to read or create tags. Denied native reads and writes fail without granting privileges. List-only grants are rejected before network access.

Other Space operations retain their existing behavior. No alternative token, model-provided credentials, invented Space ID, arbitrary upstream path, artificial rate limit or extra approval rule is introduced.

The read-only diagnostic separately reports Workspace discovery, configured List sharing, and native parent read outcomes. Its `tag_creation_space_preflight` uses the **same native Space acceptance predicate** as the tag operations: an exact matching native Space ID, no explicit `access:false`, and no synthetic `Shared with me` name. If that succeeds for an unlisted real Space, `tag_creation_space_preflight` is `satisfied` even though the Space discovery listing was empty; `clickup_tag_write_permission_tested` remains `false` because only ClickUp's actual tag endpoint can establish permission to create tags. A native response indicating denied access or a synthetic Space cannot satisfy the preflight. This may fix legitimate tag access for real Spaces omitted from discovery, but the current shared List's synthetic parent remains unverified; a real Space ID or sharing adjustment may still be necessary.

## Validation

Deterministic synthetic tests cover direct Workspace-visible parent, native 403/404 on a virtual parent, native successful read without grant escalation, absent shared-List proof, List-only grant denial, mismatched List IDs, and mismatched Space responses. Full Strict CI, CodeQL and exact-SHA Codex review are required before merge and production deployment.

Official references:
- https://developer.clickup.com/reference/sharedhierarchy
- https://developer.clickup.com/reference/getspaces
- https://developer.clickup.com/reference/getspace
- https://developer.clickup.com/reference/createspacetag

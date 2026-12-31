# 31 December 2026 — Modern MCP native event discovery follow-up

**Production checkpoint:** PR #192 merged as `ee38b3ffc2166b6e831c23686776dbda715a27d2`; [manual company deploy](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/52957758164) passed. Worker version `02118264-13e0-458f-9998-f6cca267cca3` serves 100% traffic. Existing security bindings preserved. ChatGPT tool refresh succeeded; independent Dot verification confirmed the native registrar is still absent, zero active subscriptions, and the existing incremental fallback remains active. Independent HTTP probe blocked by Cloudflare edge; not weakened or bypassed.

**Candidate:** `fix/modern-mcp-attention-discovery-20261231`, core code `adb8551c381f780061da2e7cfeecea6ca418f2ba`, regression tests `f4a24f0b98ee2fe8727ea1a64e509e3d846762f3`. Working Watchlist supports modern `server/discover` event metadata; actual pinned SDK reproduced absence of events on ClickUp's modern discovery. Candidate supplements modern static negotiation and authenticated SDK response; does not publish tools/list, authorize subscriptions or change event routing. See [scope/acceptance](MODERN_NATIVE_DISCOVERY_2026-12-31.md).

**Local proof:** focused Vitest 4/4 including real official SDK modern discovery and owner/non-owner contrast, standalone legacy routing and public discovery smokes pass. Full exact-head CI/CodeQL/review pending. No production changes or additional subscriptions. Next: exact-head CI and focused Codex review, then owner review of the modern discovery method and explicit manual release prior to client registration. This reproduces a real protocol defect; final hosted client fix remains unverified.

---

# 31 December 2026 — Native event discovery compatibility candidate (D-027)

**Scope:** Existing company MCP only; static anonymous initialize/events/list (plus stateless ping/initialized acknowledgement) while tools/list, tools/call, subscribe/unsubscribe, wake context/acknowledgement and all ClickUp information remain OAuth-only. Explicit owner approval granted for static schema only. No new connector, subscriptions, historical replay, polling, mirror, credentials or webhook changes.

**Evidence:** Production version 49 (`3113733d-a7ec-4c5f-8061-6814cb8f2fce`), source base `8892e35295998a7640aecf3fadcc5630cff070e2`, has authenticated wake tools and live event support; status shows zero subscriptions. Comparison with deployed WhatsApp edge auth establishes that working event discovery publishes static initialization and event definitions before OAuth, unlike ClickUp's owner-gated discovery. Callback signing/registration fields match. This is a plausible discovery cause; native client registration has not yet been confirmed.

**Candidate:** branch `fix/native-attention-event-discovery-20261231`. Local Node 24 transform-types tests passed original 10 routing cases/outbox/auth/dedupe/receipt/backoff and new static discovery smoke (operations/headers/disabled config/query/GET/wrong path/malformed/batch/oversize all excluded). Full pinned CI, exact-head review, production deployment and live registration remain unverified. Existing fallback is unchanged. Next action: finish required CI/review before promotion; refresh the existing connector after deploy and verify Galatea's one subscription (`galatea-priority-watch`) and first genuine autonomous wake.

**Release dependency remediation (31 December):** PR #192 previously passed 744/744 tests across 66 test files, all strict TS profiles, formatting, lint, staging OAuth tests, reproducible build, isolated workerd security smoke and CodeQL; the immutable lockfile failed the final dependency audit (Vite critical advisory GHSA-p4f5-76q4-ffq7 plus ws and minimatch advisories). Regenerated the lockfile using pinned npm 10.9.2 with exact dev-dependency overrides for Vite 8.3.7 (Rolldown 1.2.19), minimatch 11.0.25 (glob-match 1.1.14), and Miniflare's ws 8.23.4. Retained Wrangler 4.172.1, Miniflare 5.20261207.1, and unchanged production dependencies; no audit waiver, workflow change or breaking downgrade. Local audit of regenerated lockfile found zero known vulnerabilities at time of check. Exact-head full CI and Codex specialist review are still required before owner review/merge and manual production release.
---

# 30 November 2026 — Native OAuth Space tag access correction and shared-List diagnosis (PR #182)

**Scope:** Investigate why tag creation is inaccessible despite successful company deployment of source PR #181. Remove one redundant Serviteur-only tag Space-visibility requirement: exclusive ClickUp OAuth Workspace membership is independently verified on consent, so an unlisted *real* Space can be checked via native `GET /space/{id}` before calling the existing native tag API, with exact-ID and synthetic-placeholder denials. Add a read-only Workspace-scoped `clickup_diagnose_space_tag_access()` for the configured shared List, comparing Workspace-visible Spaces, List parent, native shared-List proof and direct parent Space read. Exact design/risks: [Space-tag access diagnosis](SPACE_TAG_ACCESS_DIAGNOSIS_2026-11-30.md).

**Verified live before implementation:** OAuth connected with Workspace read/write scope; `GET /team/9005168750/space` reports `spaces:[]`; shared hierarchy confirms configured List `901202442802`; List's parent is synthetic `Shared with me`, Space `90120550022` with `access:false`; current Space actions fail local `CLICKUP_SCOPE_OR_SCHEMA_REJECTED` before any upstream native Space API call. Existing source feature PR #181 merged as `bea3c635d11bc3e1b542a56f4e172923e0d35069` and company workflow [46375194497](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/46375194497) succeeded; live tag creation is in catalogue. The remaining failure predates this new diagnostic.

**Acceptance and exclusion:** Diagnose upstream native read denial and allow existing tag create/get actions through a real native-readable Space omitted from the Workspace listing under an exclusive Workspace OAuth grant. Preserve exact authenticated user's ClickUp OAuth privileges, Workspace boundary, existing native write permission checks and no-retry guarantees. No artificial rate limit, extra approval, new database, live tag/task changes, role emulation, authentication bypass, production deployment or claim that a synthetic Space is real.

**Verification status:** [PR #182](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/182) on branch `fix/space-tag-shared-list-diagnostics-20261130`. Early CI revealed over-escaped numeric parent ID validation in the diagnostic; fixed. Added synthetic tests for native Space listing omission (valid native GET), native read/write 403, virtual parent denial, shared-List proof and List-only denial. Initial implementation passed Strict CI [46378732010](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/46378732010) and CodeQL [46378731979](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/46378731979) on `1da7b28`. An exact-head Codex review found one P2 discrepancy: a real, unlisted native-readable parent Space passed the tag operation's local access gate but the diagnostic falsely said `not_satisfied`. This was corrected by sharing the native Space acceptance predicate with the diagnostic, aligning the preflight and preserving `clickup_tag_write_permission_tested:false`. Added tests for real unlisted Spaces and native access false/synthetic denial. **Revalidate Strict CI, CodeQL, and exact-SHA Codex review on the corrected head before any merge or deployment.**

**Next action:** Resolve CI findings, complete exact-SHA focused Codex review and owner-controlled merge/deploy, then use read-only diagnostics to test whether the synthetic parent is also natively inaccessible; obtain a real ClickUp Space ID when necessary.

---

# 30 November 2026 — Coloured Space Tag creation (PR #181, source candidate)

Owner requested immediate addition of tag creation to the existing unified Serviteur MCP, then use of a green **WORKSHOP COMPLETE** tag on an already technically completed repair. The [feature PR #181](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/181) adds a guarded `clickup_create_space_tag` action based on ClickUp's official Space-tag v2 API. Existing `clickup_add_tag_to_task` is kept separate. The tag denotes **technician work completed**, not invoiced, released, collected, or administratively closed.

**Scope:** model tool contract, company non-destructive write classification, Workspace-only Space authorization, strict name/colour validation, duplicate avoidance, native POST followed by fresh GET verification and synthetic tests of denial/uncertain writes. See [dated design and acceptance scope](COLOURED_SPACE_TAGS_2026-11-30.md). No OAuth bypass, arbitrary API method or path, task status change, task closure, automatic tagging, or live ClickUp write.

**Verification status:** First reviewable code SHA `8bf9182` passed Strict CI [46367265202](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/46367265202) and CodeQL [46367265291](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/46367265291). A genuine Codex review reported two P2 correctness findings: case-insensitive tag-name matching could falsely verify a different spelling, and optional colour properties violated ClickUp's required native create-tag body. Both were corrected in a subsequent source increment, and new regressions now cover case collisions, missing colours and a shared-List pseudo Space. **CI, CodeQL and re-review must be repeated for the exact final corrected SHA.** The production Worker is unchanged.

**Production target limitation:** OAuth identity is a Workspace **member** (ClickUp role code `3`) with task/List write access, but `GET /team/{workspace_id}/space` yields `spaces:[]`, and the shared List's parent `space` and `folder` are ClickUp's virtual `Shared with me` with `access:false`. Native shared-hierarchy API lists the List, not its real parent Space. The connector correctly refuses to grant Space authority from List access alone. A genuine Space sharing change by a ClickUp administrator or an already-authorised Space member creating the tag is required; native role/Space permissions must be checked before a live create/apply. No task was tagged.

**Next action:** Verify Strict CI and CodeQL at final SHA, obtain exact-head review, follow owner-controlled merge and protected manual company deployment, refresh MCP client action discovery, then verify a real creatable Space before separately creating/applying the green tag to approved JB10550.

---

# 26 November 2026 — Opportunistic read-through index reconciliation (draft PR #172)

The owner directed continuation of the persistent ClickUp task intelligence work without a parallel application or database product. A separately reviewable [draft PR #172](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/172) extends the existing actor/Workspace SQLite task index and optional Durable Object sync developed in prerequisite draft [PR #170](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/170) and [PR #171](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/171).

**Scope:** Read-through reconciliation from existing native-OAuth-verified `clickup_filter_tasks` and `clickup_get_my_tasks` responses. Project only task IDs, primary List IDs and source update timestamps; compare them with complete persisted task revisions, enqueue missing/changed records in the existing bounded refresh queue, and preserve pending retry deadlines across repeated reads. Private Durable Object RPC only; no public cache-read tool, additional ClickUp GETs on source-list requests, new database, ClickUp writes or extra authorization layer. See [reconciliation specification](PERSISTENT_INDEX_READTHROUGH_2026-11-26.md).

**Evidence:** Exact code commit `5a3ed17059f78fc3020dce3b7783f81e14f033c8` passed Strict CI [45828257134](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45828257134) and CodeQL [45828257300](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45828257300). Tests include actual SQLite duplicate discovery/retry, denial-watermark behavior, private handler pending-only semantics, actor/List capture, minimal data and task/comment synchronization regressions. This documentation commit requires fresh exact-head checks; an independent Codex review is not yet complete.

**Limits:** This increment is opportunistic: it only identifies missed task changes encountered by existing authorized list queries. It cannot claim complete coverage of closed/deleted tasks, comments that do not change task revision or Lists never queried. Durable scheduled pagination and sampled comment auditing remain future increments. The prerequisite #171 remains under final Codex re-review following three further important consistency fixes; #170 already passed its focused review. All three PRs remain draft/unmerged; production is unchanged.

**One next action:** Verify fresh exact-head CI and CodeQL for #172, obtain focused specialist review, resolve actionable findings, then complete the sequenced owner-controlled release process without prematurely enabling production automatic refresh.

---

# 26 November 2026 — Event-driven persistent task index synchronization (draft PR #171)

After the owner directed continuation, first-stage [PR #170](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/170) incorporated the original four Codex P2 corrections, then two additional stale-comment/webhook-replay findings. Real SQLite regression tests were added. The reviewed index foundation is source-only: Strict CI SUCCESS [45818860624](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45818860624), CodeQL SUCCESS [45818860653](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45818860653), and Codex's final re-review of `baa101eed439129aacade0c551995ded8d7f3b58` found no major issues. PR #170 remains a draft, not merged or deployed.

The next source candidate is [draft PR #171](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/171) (`feat/webhook-task-index-auto-refresh`). It is **dependent on PR #170**. It adds an optional operator flag (OFF by default), signed-webhook-bound actor registration in the existing Durable Object, idempotent event invalidation, SQL-backed pending-refresh batches and backoff, native Durable Object alarms, current per-user OAuth/allowlist revalidation, authoritative ClickUp GET-based refreshes and grant-revocation snapshot invalidation. No ClickUp task/comment writes, new Worker/database product, public cache-reading endpoint or automatic P1–P4 curation. Design and limitations: [signed-event auto-sync spec](PERSISTENT_INDEX_AUTOSYNC_2026-11-26.md).

**Validation:** Strict CI [run 45823497417](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45823497417) and CodeQL [run 45823497435](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45823497435) succeeded on source SHA `942133a77e96f4c2e060b79d59205b66910e4481`. Following the first Codex review of `70c2dce`, three important issues were corrected: upstream 401/403 now invalidates inaccessible snapshots; rejected/older revisions report incomplete refresh rather than creating immediate retry loops; and full-fidelity task projection occurs before model-response clipping. Regression tests exercise native ClickUp ACL denial, 60 assignees and revision rejection. This documentation checkpoint itself requires new exact-head CI before the focused Codex re-review, and PR #171 remains draft, not merged or deployed.

**One next action:** Confirm exact-head strict CI and CodeQL on this documented candidate, request Codex to re-test the three P2 scenarios and the alarms, remedy any reproduced issues, then retain the existing owner-reviewed merge and protected deployment sequence (foundation first, sync second).

---

# 26 November 2026 — Persistent task index foundation (draft PR #170)

The owner asked to begin the existing Worker/SQLite persistent ClickUp task-index plan. Source changes are proposed on [draft PR #170](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/170), branch `feat/persistent-task-index-foundation`, against company-deployed baseline `0f9609ca3e160c22b73e12c075f2067e65664085`. Design and exclusions: [persistent task index foundation](PERSISTENT_TASK_INDEX_2026-11-26.md).

**Scope:** Add projected persistent task and comment snapshots, actor-partitioned in the existing webhook Durable Object, unique SQLite keys, task/comment-specific dirty markers on webhook ingestion, and best-effort capture after the caller's current OAuth-verified task/comment reads. Keep the ordinary MCP read authoritative; don't return cached content to users, create a new service/database, or modify ClickUp. Automatic refresh, reconciliation, full history, priority curation and scheduled-watch integration remain out of scope.

**Verification status:** Initial strict CI detected formatting differences, subsequently fixed with its exact corrections. The next run identified a Cloudflare-only type reference in the shared application module; the source now uses a provider-independent SQL port instead. Fresh strict CI and CodeQL for the final PR head remain required; no merged or deployed claim is made. No live customer data or production ClickUp tasks were modified.

**One next action:** Verify strict CI and CodeQL on the exact final PR SHA, remedy any remaining failures, then request the repository's focused Codex review before owner merge/deployment.

---

# 25 November 2026 — ChatGPT file-slot diagnostic and image-name compatibility (candidate)

After the merged task upload 404 fallback (PR #162, commit `3ba8413`), the company Worker was still serving prior commit `47fba6a`. Live file-slot testing of a previously attached user photo reported `CLICKUP_FILE_HOST_NOT_ALLOWED` with both file ID and mounted path, before any ClickUp write. Work in progress: emit a **hostname-only** diagnostic for rejected OpenAI file-source URLs (no signed path/query), allow explicit known OpenAI delivery origins, and normalize a genuine transcoded JPG-name/WebP-bytes mismatch. This is source-only pending exact-head CI, review and protected deployment. Storage remains a separate ClickUp-side `GBUSED_005` rejection.

**Acceptance:** strict CI, host mismatch/credential secrecy regression, transcoded filename regression, CodeQL, then a read-only/failed-before-write real file-slot check. **No live file or comment should be uploaded to production for testing until storage policy and task approval are addressed.**

---

# 25 November 2026 — Codex P1 remediation of v3 uploads (source branch)

PR [#158](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/158) received a genuine completed Codex review on `2b119230c15aba3ec3851ed99b26f6092b54f4a3`. It identified three P1 issues: shared Files-field attachment ID provenance, overlapping field association writes and company List-mode field-read policy. The topic branch now binds pending Files uploads to the verified OAuth principal/connection generation and exact task/field in existing SQLite-backed Durable Objects, atomically claims a field once before association and blocks cross-task or replayed IDs. The List-mode policy omission is corrected; targeted negative and concurrency tests added. See [the dated acceptance spec](V3_ATTACHMENT_UPLOAD_WORKFLOW_2026-11-25.md).

**Verified on remediation SHA `0a86180647eed51921bddef120d8ff7b49bf0c76`:** Strict CI success [run 45584962333](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45584962333), with 52 Vitest files / **598 passing tests**, strict TypeScript, lint, formatting, build, smoke and high/critical audit gate. CodeQL success [run 45584962292](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/45584962292). This documentation update introduces a newer HEAD and requires exact-head checks again.

**Safety and limitations:** The durable one-time claim prevents competing writes **through Serviteur**, but ClickUp's Custom Field API exposes no documented conditional-set/CAS for unrelated UI or third-party writers; do not promise an absolute external no-overwrite guarantee. New v3 features are **source-only**, not merged or deployed; no live task/file write, user-upload acceptance or storage-quota confirmation has been performed. Older ClickUp `GBUSED_005` quota error may still block uploading. The review and security scan need renewal on the final corrected SHA before merge. Keep conflicting PR #156 separate.

**One next action:** Let exact-head Strict CI and CodeQL pass after this checkpoint, then request Codex review/security review on the unchanged SHA; address any new findings, then merge, protected manual company deploy, schema refresh and explicitly approved disposable-file live test.

---

# 25 November 2026 — v3 attachment upload/retrieval source candidate

The current company Worker returned HTTP 404 for `clickup_get_task_attachments` on a verified real task with an attachment. ClickUp's published v3 path matches the source; the exact reason for the upstream 404 remains unverified. The new implementation falls back to bounded, authorized v2 task attachment metadata when this specific 404 occurs. A topic branch now implements the documented v3 task/File Custom Field upload and GET routes, explicit Files field association with readback, and a new bounded ChatGPT file-slot v3 uploader. Original v2 and ChatGPT upload adapters remain available. See [v3 upload design and acceptance](V3_ATTACHMENT_UPLOAD_WORKFLOW_2026-11-25.md). The company Workspace reports Free Forever; earlier upload errors included `GBUSED_005`. **Source only, not a live deployment or acceptance certificate.** No customer records or uploads were changed while developing this candidate.

**Verification still required:** exact-head Strict CI/CodeQL and review; user-approved merge, protected company deploy, refreshed ChatGPT tool schema, and positive disposable task/file acceptance subject to ClickUp storage capacity. The open pre-existing PR #156 conflicts with `main`; avoid blindly merging or overwriting newer source. Next action: obtain CI on this scoped upload PR and resolve all failures.

---

# 23 November 2026 — read-only task image reader (source candidate)

Owner-approved work on a branch adds one tool, \`clickup_read_task_image\`, to the **existing** unified Serviteur MCP. It verifies the connected user's task home-List/Workspace and exact attachment membership, downloads only the verified Workspace CDN URL without forwarding OAuth credentials, validates size/MIME/file header/dimensions, and returns an MCP image block rather than exposing signed links or base64 in text. PNG/JPEG/WebP are the supported formats. Synthetic acceptance tests and [design/gates](TASK_IMAGE_READER_2026-11.md) accompany the code.

**Evidence:** Source commits on \`feat/read-task-attachment-images\` have been pushed. Tests, CI/security review, internal staging delivery, private signed-URL behavior and client image rendering have **not yet been verified**; no company deployment or live customer image retrieval occurred. Do not claim this tool works in the currently connected company MCP until deployment and readback establish it.

**One next action:** Obtain exact-head strict CI/CodeQL results for the image-reader PR; correct any failures, then run a protected internal staging read with authorized test images before company promotion.

---

# 13 November 2026 — genuine ClickUp subtasks source candidate (issue #139)

The **one existing ClickUp Serviteur MCP** now has a source candidate adding three real hierarchy operations: `clickup_create_subtask`, `clickup_list_direct_subtasks` and `clickup_reparent_task`. The implementation uses official ClickUp task `parent` fields, not links/checklists; validates exact parent and same authorized List, cycle ancestry, stale expected title/parent and bounded duplicate preflight, with authoritative GET readback after each mutation. Existing assignee/status/description/due-date/priority draft support is reused for new child tasks. There is no automatic retry after ambiguous writes.

**Source only:** The live receiving-parent and Torcraft task from issue #139 have not been moved. Current worker deployment is unchanged. Official API explicitly documents creating children and moving a subtask to another parent; conversion of a *top-level* task into a subtask via the same PUT is subject to disposable live verification. See `docs/GENUINE_SUBTASKS_2026-11.md`.

**Next:** exact-head CI/CodeQL review, merge only if green; protected internal staging deployment, separate owner-approved disposable live test and manual company promotion. Keep issue #139 open until true live parent-child readback and existing-history preservation are verified.

---

# 13 November 2026 SAST — issue #135 read-only internal staging acceptance extension (PR candidate)

The unified ClickUp Serviteur MCP source now includes P0 verified private Chat and P1 message/reaction lifecycle features (merged PRs #136 and #137). Live company Worker and the older staging Worker have **not** been promoted to this source.

**This source PR** extends the existing optional **owner-operated**, staging-only acceptance tool without adding another ChatGPT connector. Optional `STAGING_VERIFY_CHAT_CATALOG=true` verifies 14 Chat tool names and exact read/write/destructive annotations in the **same MCP**. With an existing disposable staging self-DM channel ID it additionally reads channel details, exact own-member verification, up to 5 messages and (only when a real recent message ID is supplied) at most 5 reactions. No Chat write or channel creation; no private data printed. Tests include wrong Workspace/foreign-channel, incorrect self-DM member set, malformed flags and read/write enforcement. See `docs/STAGING_READONLY_PROBE.md`.

**Remaining gate:** CI review and merge; manual protected staging deploy from the new reviewed SHA; owner-run staging-only OAuth tests, then separately approved disposable Chat message lifecycle tests with real delivery readbacks. Issue #135 cannot be closed from synthetic source tests alone. Keep company deployment unchanged until acceptance and explicit authorization.

---

# 13 November 2026 SAST — issue #135 P1 own-message and reaction lifecycle candidate

**Candidate:** P1 source adds six named Chat operations to the same operational Serviteur MCP: verified replies, own-message edits, exact owner-confirmed deletes, read reactions, add own reaction, remove own reaction. Parent message must be read in an OAuth-authorized channel, with explicit cursor on older pages and DM recipient-set verification before mutation. Owner identity, original text, emoji name, readback and cleanup permissions are validated. No generic raw API executor. [Design and remaining gates](CHAT_LIFECYCLE_P1_2026-11.md).

**Status:** Source and synthetic tests only. No live message, reaction or deletion was performed, no company deployment. Issue #135 and #120 remain open pending staging provider response-shape acceptance, private self-DM send/readback and separate company promotion.

**Next:** Exact-head Strict CI/CodeQL, focused source review, owner-controlled merge; staged readback must precede any claim of feature delivery.

---

# 13 November 2026 SAST — issue #135 P0 verified DM identity source candidate

**Single MCP architecture:** One operational ClickUp Serviteur Company MCP with one unified catalogue, separate staging Worker strictly for internal QA. No second ChatGPT connector.

**P0 source candidate:** Four Chat tools add read-only channel details, channel-member pages and exact recipient preview plus a separately approved DM open-or-find action without posting text. Normalize both ClickUp v3 `data` envelopes and legacy response shapes for current Chat channel/message/reply reads, rejecting malformed or cross-Workspace responses. A private DM send now requires complete exact member verification, including authenticated owner, before POST. See `docs/CHAT_DM_P0_2026-11.md`, issue [#135](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/issues/135). **Source only:** no live staff messages or deployments.

**Acceptance next:** Exact-head Strict CI + CodeQL + human source/security review before merge. Separately complete internal staged self-DM and provider payload validation. P1 reply/edit/reaction/delete, #120 DM send verification and actual deployment are not yet done; do not close issue #135 prematurely.

---

# 12 November 2026 SAST — M4 Chat acknowledgement integrity candidate

**Owner direction:** Continue in the existing **one ClickUp Serviteur MCP** (D-026); the isolated staging Worker is internal validation infrastructure only.

**M4 source change (topic branch):** Only exact HTTP 201 with a usable message ID may be reported as a successfully acknowledged v3 Chat send. Unexpected successful 2xx responses, 201 malformed/missing ID or invalid body return `CLICKUP_WRITE_OUTCOME_UNKNOWN` with sanitized `endpoint_category`, HTTP status when received, and `write_outcome: "unknown"`. No blind repeat of a POST, new REST tool, channel scope expansion, or second MCP connection. Updated synthetic Markdown fixtures to HTTP 201 and added targeted tests for HTTP 200/202/204/205/206 and malformed 201 replies. See [M4 Chat acknowledgement documentation](M4_CHAT_SEND_ACK_2026-11.md).

**Live gates:** The most recent recorded staging deploy still predates PR #133's new public OAuth post-deployment probe; run the existing protected staging deploy workflow on reviewed `main` after source merge to exercise it. Staging authenticated Goals/Sprint and the self-DM delivery/readback issue #120 remain unverified. The live company Worker has not been deployed from this new source; no customer/staff Chat message was sent.

**Next:** Strict CI and CodeQL on exact head, manual source review, then merge only when green. Continue M4 performance/reliability after gated staging test evidence, without claiming Chat delivery acceptance prematurely.

---

# 12 November 2026 SAST — one user-facing MCP + staging post-deployment OAuth gate (PR pending)

**Architecture:** Owner reconfirmed one operational ClickUp Serviteur MCP in ChatGPT and one unified tool catalogue. An isolated Cloudflare staging Worker may exist for internal release testing, but must not be presented as an additional user-facing connector or require another ChatGPT plugin. Decision D-026 records this explicitly.

**Implemented on topic branch:** A credential-free `scripts/staging-public-oauth-probe.mjs` validates that the deployed staging Worker denies unauthenticated MCP access with 401, advertises same-origin protected-resource metadata and issuer, and supports `mcp:read`. Exact staging hostname is pinned; redirects, cross-origin URLs, invalid JSON, malformed status and unexpected public success fail closed. Up to three bounded GET-only propagation retries; no ClickUp access, user data or tokens. Added adversarial Node regression suite and wired the probe after Wrangler's staging deployment, with its tests in all protected deploy and CI workflows. **This is source work until exact-head CI, review and merge.**

**Verified context:** Prior isolated staging deployment [#43273896797](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/43273896797) completed successfully at merge `16fa1b94c58c77e370cb790e6839859946092140`. Public OAuth connectivity and authenticated Goals/Sprint/Chat live acceptance have **not** yet been recorded as passed. Company Worker remains on the earlier `f1dd7aa3759d584f6acf6f0eb4b96dbfc61a2a48` when last checked.

**Next:** Merge only after exact-head Strict CI and CodeQL succeed; on a separately approved staging deployment, verify the new public OAuth gate runs. Authenticated staging M3 and self-DM #120 require their own controlled tests. Do not deploy company prematurely.

---

# 12 November 2026 SAST — staging acceptance probe candidate (PR #132)

**New source-only capability:** Draft [PR #132](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/132) introduces an optional owner-operated, read-only staging MCP acceptance CLI. It validates only the pinned `clickup-serviteur-staging.cryogenized.workers.dev/mcp` origin, reviewed deployment `build_sha`, OAuth Workspace and dummy List identity, read-only MCP tool metadata, Goals replies and sampled Sprint/List snapshot. It never sends Chat messages, writes ClickUp tasks, or logs private response bodies. Node built-in synthetic regression cases verify wrong origin, credentials, access and response fail-closed behavior.

**Deployment integrity repair:** `scripts/generate-staging-config.mjs` now requires a valid reviewed `GITHUB_SHA` and stamps `MCP_BUILD_SHA` in the staging manifest, matching the existing company manifest's source/build identity check. Python manifest tests cover missing/invalid SHA and correct stamping. Both protected deploy workflows and Strict CI include the offline Node harness tests; this does not dispatch any workflow or deploy a Worker.

**Live blocker:** The connected company `service_info.build_sha` remained `f1dd7aa3759d584f6acf6f0eb4b96dbfc61a2a48` during the preceding inspection. A historical staging hostname is documented but live access was unavailable from this session (browser controller HTTP 429; unauthenticated source probe unavailable). New M3 Goals/Sprint reads have **not** yet passed live staging acceptance, and company source has not been promoted. Private Chat send issue [#120](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/issues/120) remains open pending disposable self-DM readback.

**Acceptance and next step:** Complete the exact final PR-head Strict CI, CodeQL and review; merge only on green. Later an approved staging client must independently invoke the read-only acceptance checks, and a separate manual workflow controls company promotion. No private OAuth token should be copied to GitHub or the chat.

---

# 11 November 2026 SAST — M3 Goals + Sprint/List read-only expansion (PR #131)

**Source:** [PR #131](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/131) adds three named REST reads to the public source candidate: `clickup_get_workspace_goals`, `clickup_get_goal_details`, and `clickup_get_sprint_task_snapshot`. These bring the reviewed operational catalogue from **71** to **74** REST operations; existing helper tools remain separate.

**Implemented boundaries:** Both Goals operations require explicit OAuth Workspace scope. Goal detail lookup first verifies its exact ID in the authorized Workspace's Goals listing, then validates the returned Goal and any explicit Workspace ancestry. Sprint/List snapshots preflight a verified List, fetch home-List tasks only, validate each returned home List, enforce page/offset bounds, and report **sampled** counts/points only. No Sprint velocity, burndown, commitment report, cross-List task expansion, generic HTTP executor or mutation was added. A Sprint designation cannot be proven by this task read alone.

**Independent evidence (synthetic only):** On reviewed functional commit `71a58c78201cd497a140411a2c18e058556a291d`, [Strict CI](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/43085141028) passed repository policy checks, formatting, ESLint, three TypeScript checks, unit/regression tests, reproducible build, isolated workerd HTTPS OAuth smoke and the high-severity dependency audit. [CodeQL](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/43085141075) passed Python, JavaScript/TypeScript and GitHub Actions analysis. This establishes source quality, **not** live ClickUp plan compatibility or staging acceptance.

**Deployment/blockers:** The company Worker is intentionally unchanged (last observed `service_info.build_sha=f1dd7aa3759d584f6acf6f0eb4b96dbfc61a2a48`). Live Goals availability and selected Sprint List behavior still require permissioned staging validation. Issue [#120](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/issues/120) remains open for a safe self-DM send/readback acceptance; no staff Chat posts were sent.

**Next action:** Complete final PR #131 review and merge only after the exact final-head security/quality gates. Then test approved, read-only Goals/List responses in staging; unblock company deployment separately after issue #120 staging acceptance.

---

# 7 November 2026 SAST — #88 genuine @mention readback normalization candidate

**Observed:** One owner-approved company task-comment test posted a structured mention. ClickUp's subsequent GET returned a positional `{"type":"tag"}` entry without `user.id`, while the persisted comment and author were present. Existing strict identity readback wrongly reported `CLICKUP_WRITE_OUTCOME_UNKNOWN`; the comment was already created and must not be reposted.

**Source candidate:** Draft [PR #99](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/99) modifies only the rich-comment readback check and synthetic mention tests. An ID-free tag may now be acknowledged as **structure-only**: `verified_tag_structure_by_readback:true`, `mention_identity_verified_by_readback:false`, `verified_by_readback:false`, `readback_status:"structure_only"`. The original verified requested IDs remain request metadata, not proof of persisted identities. Provided-but-mismatching IDs, missing tags, changed text, foreign author and uncertain writes remain errors without automatic retries. Existing exact-ID verification remains available.

**Next:** Obtain exact-head green CI and specialist review before owner-controlled merge and protected **manual** company Worker deployment; check the deployed SHA afterward. Do not treat source-only changes as a live fix, claim notifications from self-mentions, or re-post the earlier QA comment. Rich comment editing remains unsupported and #88 stays open.

---

# 5 November 2026 SAST — owner-only task comment editing prepared

A new `clickup_edit_task_comment` capability is being developed on branch `feat/edit-own-task-comments`. It requires an exact task ID, existing comment ID, and replacement text; verifies the task's home List under the authenticated person's grant, then confirms the comment belongs to that same ClickUp user before submitting an update. A post-write readback must confirm the replacement. The company profile permits this non-destructive edit while continuing to deny deleting tasks/comments, moving tasks and authorising cross-List edits. This is SOURCE work only until CI, review, merge, manual Cloudflare deployment and ChatGPT plugin refresh. No live ClickUp comment has been edited by this change.

---

# 3 November 2026 SAST — company read/write requested, destructive mutations blocked

**Updated requirement:** The operator explicitly requested read and write access but **no destructive actions**. PR #73 now prepares a dedicated `clickup-serviteur-company` Worker with `CLICKUP_COMPANY_PROFILE=true` and `CLICKUP_COMPANY_WRITE_MODE=non_destructive`. It advertises optional `mcp:write` only with explicit consent, and the MCP enforces named safe operations server-side before fetching a user credential. Delete/remove/move, document-content replacement, workspace-access expansion and retargeting are disabled in this company profile. Staging remains unchanged.

**Actual shared-List write reach:** The owner clarified that **editing existing tasks must work**. The company List-only profile now exposes single/bulk task editing, status, assignee, priority, due date, description, Custom Field and comment updates, tags, attachments, links and supported time tracking. The server reads and validates each task's exact home List before mutation, including shared-with-me Lists whose Space is not in ordinary hierarchy. A separate Workspace-exclusive OAuth grant is **not** required for these List-verified edits. Foreign-List updates are denied. Delete/remove/move actions and arbitrary Workspace-level writes remain disabled; the tool catalogue reflects which operations are actually enabled.

**Activation:** PR #73 is source-only; no company Worker is deployed and no company tasks have been changed. Complete exact-head CI and Codex review, protected Cloudflare/OAuth setup, a company MCP connection, read-only smoke and owner-approved disposable QA creation before any production work writes. The review and deployment checklist is in [company cutover](COMPANY_WORKSPACE_CUTOVER.md).

---

# 3 November 2026 SAST — company cutover code gates passed on PR #73

**Candidate:** PR #73 in the renamed public repository `cryogenized-spec/ClickUp-Serviteur-MCP`. A shared-List preflight inconsistency identified by Codex at original head `7d2c875` was addressed by centralizing `verifySharedListWorkspace` in `operations.ts` and calling it from catalogue List reads when direct Workspace Space ancestry is absent. The helper accepts **only the configured List ID** in the connected Workspace's `shared.lists`, not a task-only share or unrelated List. Positive and negative tests now cover catalogue List, task, full-text, type and tag reads, malformed and unrelated shares, and rejection before out-of-scope fetch.

**Verified prior code head:** `e44abd45a354c19fd77017f736db54982470f3de`; [Strict CI #41692442341](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/41692442341) **success**, 235/235 Vitest, format, lint, TypeScript, build, local OAuth/workerd smoke and npm audit all passed. [CodeQL #41692442224](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/41692442224) **success** for Python, Actions and JS/TS. Codex exact-head re-review requested in PR discussion, but new feedback has not yet been confirmed. This documentation commit moves HEAD, so it needs its own exact-head CI before merge.

**Deployment not started:** Company Workspace `[company Workspace ID: protected configuration]` and directly shared Team Serviteur List `[company List ID: protected configuration]` were independently read through the separate work ClickUp connector (work account user `[work user ID: protected configuration]`); this does not mean the custom company MCP is connected. Existing **dummy** staging stays on Workspace `9012707978`. PR #73 remains **draft/unmerged**. A dedicated Cloudflare company Worker, distinct KV/DO storage, company OAuth apps/callbacks and secrets, protected GitHub company environment, manual deployment and read-only company MCP OAuth/List smoke remain uncompleted owner-managed steps. The separate alternative PR #74 overlaps and fails Strict CI; do not merge it merely to clear the queue. No company ClickUp mutations or company MCP credentials have occurred.

**Next:** Complete exact-head CI and independent review of #73; configure isolated company cloud/OAuth infrastructure per [company cutover guide](COMPANY_WORKSPACE_CUTOVER.md), then deploy via the protected manual workflow and connect a **separate** ChatGPT company MCP in **List-only read-only** mode. No production writes authorized.

---

# 3 November 2026 SAST — isolated company ClickUp cutover candidate

The owner confirmed company Workspace and authorized preparing a company-specific MCP profile. A distinct first-party *work* ClickUp account (different user from the dummy account) positively resolves the Team Serviteur List under 'Shared with me'; normal Spaces hierarchy returns no visible Spaces for this user. The existing custom MCP's list ancestry would deny this case. Code candidate adds a fail-closed Workspace-scoped Shared Hierarchy fallback for explicitly shared Lists, a company-read-only server-side write gate, a separate Cloudflare company Worker manifest generator and manual GitHub deployment, plus positive/negative tests. No user token, company task write, company Worker, KV, OAuth secrets or company plugin has been created in this code-only step.

The existing personal dummy staging MCP remains independently connected and must not be repointed. Exact company configuration belongs in a protected GitHub 'company' environment and independent Cloudflare Worker secrets, with reviewed main and manual deployment only. The candidate needs exact-head CI, CodeQL, Codex and a real company read-only OAuth/List smoke before claiming ready. See [cutover instructions](COMPANY_WORKSPACE_CUTOVER.md) and issue #68.

---
# 3 November 2026 SAST — default target reset and ChatGPT discovery root cause

The selector pair `clickup_preview_target` / `clickup_select_target` is already registered in server source and covered by official MCP Streamable HTTP `tools/list`, positive List switch, independent readback, per-user isolation and denial tests. Successful protected staging deployment `41626361578` at main `51dc4295` is confirmed by new `selected_list_id` output. Yet this ChatGPT conversation has a **frozen, previously approved 58-tool snapshot**, excluding the three tool additions/changes. Per OpenAI's documented custom MCP mechanics, the app must be refreshed under Plugins, and any new actions enabled before use. No source-only patch can force ChatGPT to authorize missing actions. [User steps](TARGET_CONFIGURATION.md).

One genuine reset usability issue was addressed as an additive source repair: re-selecting the Worker default now **clears** the per-user List-target record instead of leaving a redundant override. The original Workspace/Space ancestry checks, exact List name, mcp:write scope, owner approval and OAuth connection generation are unchanged. Tests cover selection to another List and resetting to the default, including Vault SQL state and status readback. This code patch is **not live** until reviewed, merged and separately deployed.

---

# 3 November 2026 SAST — merged MCP maintenance and live read-only QA

**Current main baseline:** `fe0c8c8422cafa5dfb6539c8eda6cca1a9944584`, after three safe PR merges: **#28** (`@eslint/js`), **#29** (`eslint`), and **#51** (labelled historical smoke evidence). Both [Strict CI #41613957871](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/41613957871) and [CodeQL #41613957627](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/41613957627) passed on that exact commit.

**PR cleanup:** six initial open PRs reduced to **zero**. Old #37 was closed unmerged due to merge conflicts and newer reviewed fixes in #55–#67; unique contract tests must still be compared with current main before claiming complete coverage. Incompatible dependency PRs #30 (TypeScript 7 against `typescript-eslint@8.71.1`) and #26 (Wrangler 4.156 against older `workers-types`) were closed unmerged. [Issue #69](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/issues/69) tracks coordinated upgrades. **Never bypass npm peer checks** to satisfy a clean PR queue.

**Live approved dummy Workspace audit:** Using ONLY the connected custom `legacy ClickUp MCP`, independently checked its OAuth connection, scoped List, Workspace hierarchy, Workspace members, List metadata, tasks, task detail (both read routes), comments, task/list time entries, Folder metadata, Workspace text search, type/tag searches, current timer (empty), channels, member lookup, attention report and capability metadata. These read routes returned legitimate current results and incomplete flags where relevant. A foreign Workspace ID was rejected with `CLICKUP_SCOPE_OR_SCHEMA_REJECTED`; a foreign List was denied. No task, Doc, comment, Chat message, timer, credential, access grant or target setting was mutated in this session.

**Known live limits:** `clickup_get_task_time_in_status` returned `CLICKUP_UPSTREAM_DENIED`; `clickup_get_list_time_in_status` returned `CLICKUP_STATUS_TIME_DATA_UNAVAILABLE`. Treat these as unavailable with the present ClickUp plan/ClickApp, **not successful measurements**. Three positive fixture gates remain in [issue #65](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/issues/65): valid Custom Field write, user-supplied attachment, and populated threaded reply. Complete 48/48 live operational validation has **not** occurred.

**Deployment gap:** Source `main` includes per-user `clickup_preview_target` and `clickup_select_target` from [#67](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/67), but the last successful **manual** staging deployment [#41530699184](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/41530699184) used older source `6a997edcffb3`. The connected plugin still exposes **58** tools, not the updated source inventory (original expected 59 including workspace-access switch, plus two selector tools). Its connection status lacks selected target details. This is not a merged-code failure; **do not claim the new selector works live** until owner manually deploys reviewed main and reconnects/refetches tool definitions.

**Next precise action:** Owner-triggered [Deploy Serviteur MCP staging (manual)](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/workflows/deploy-staging.yml) on final reviewed main, then refresh ChatGPT's custom MCP connection, verify current 61 tool registrations and selector, read-only preview on a second approved dummy List, confirm/reverse a target switch with explicit owner approval, and continue [issue #65](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/issues/65) fixtures. Company cutover remains separately blocked by [issue #68](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/issues/68). Full observations: [MCP live audit](MCP_LIVE_AUDIT_2026-11-03.md).

---

# 24 October 2026 SAST — Client-aware OAuth consent branding (PR #32, draft)

**Owner clarification:** Consent diagrams must show the logo of the actual connecting client/vendor, not a fixed ChatGPT/Claude identity. The self-contained consent view now chooses between bundled ChatGPT/OpenAI and Claude marks using the matched client name, publisher domain, and OAuth redirect host. Unknown or mismatched clients receive a neutral placeholder; arbitrary client-supplied remote logo URLs are not fetched. Visual matching must not be mistaken for cryptographic client verification.

**Code:** Branch `feature/consent-client-aware-brand-20261024`, [draft PR #32](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/32); `src/auth/brand-assets.ts`, `src/auth/consent.ts`, and `tests/consent.test.ts`. Tests were added for ChatGPT, vendor mismatch and unknown fallback. No ClickUp task records, credentials, OAuth grants, production configuration or staging Worker have been changed by this PR.

**Security remediation and evidence (24 October):** Updated root and all nested Zod copies to 4.6.7 and the Miniflare-provided Undici to 7.30.1 using verified tarball SRI hashes and npm overrides; retained MCP SDK 2.3.1 and Wrangler 4.149.0. Code head `8c6e2a0eeabcf4653d9e44550975893609a83b49` passed [Strict CI #40121156676](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/40121156676), including all 168 Vitest, typecheck/lint/format, reproducible build, real local workerd OAuth smoke and mandatory npm audit, and [CodeQL #40121156689](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/40121156689) succeeded. Focused `@codex review` requested at that exact code head; completion/approval is **not** asserted. This documentation change advances HEAD and requires renewed exact-head CI before merge.

**Release boundary:** PR #32 is still a draft; no merged main, staging deployment, additional ClickUp permission, real task write, or connected-client acceptance is implied. **Next:** verify final exact-head CI and reviewer comments, then owner-authorised merge followed by manual main-branch staging deployment and live ChatGPT consent-page verification.

---

# 21 October 2026 SAST — PR #25 Workspace-bound security candidate

**Owner request:** Resolve the task-move check/use race without dropping any of the 48 tool registrations. The ClickUp API does not document atomic List-bound task-ID writes. Consequently, a strict single-List policy and unrestricted task-ID mutations cannot both be enforced by this MCP alone.

**Candidate code (unmerged):** Introduced server-only opt-in `CLICKUP_RESOURCE_SCOPE=workspace` policy; legacy List mode explicitly denies race-prone task-ID catalogue operations before external API calls, while preserving all 48 tool registrations. Workspace mode validates Lists against the connected Workspace and permits intra-Workspace cross-List operations; task search uses Workspace endpoint only in this mode. The per-user ClickUp OAuth callback now requires exactly one authorised Workspace to store an expanded-privilege credential, and the encrypted per-user Durable Object records that consent evidence transactionally. Existing credentials lack proof and require re-consent.

**Release decision:** D-025 is **PROPOSED**, not ACCEPTED. No expanded policy activated, Cloudflare deployment, ClickUp write, or owner-approved broader access. Live ClickUp verification of token access after external cross-Workspace task moves remains mandatory. See [the design/acceptance plan](PR25_WORKSPACE_SCOPE_PLAN.md) and [original review](PR25_SECURITY_GATE_2026-10-21.md).

**Evidence:** Strict CI and CodeQL are rerunning on the documentation-inclusive PR head. Earlier code-head CI failed formatting and then a test-typecheck issue; both were corrected, but those failures are not release passes. No final exact-head green status claimed until verified. Codex specialist review of the final SHA is also pending.

**Next action:** Obtain exact-HEAD green CI and independent Codex review; then present the broader Workspace boundary for explicit owner acceptance before any staging activation or live mutation.

---

# Security review checkpoint — 21 October 2026 SAST (PR #25 remains blocked)

**Reviewed PR head:** `17eb8df63552781a8559f9a210cbfb8a03e7352f` (prior to this documentation-only update). On that SHA GitHub Strict CI had succeeded, but the latest Codex review retained a P1 task-ID check-then-use race and a P2 cross-List tool semantics issue. The already-implemented home-List search restriction, complete bulk input prevalidation, and preservation of all 48 catalogue adapters remain intact.

**New evidence artifact:** [PR #25 security gate, threat scenario, live acceptance matrix and release options](PR25_SECURITY_GATE_2026-10-21.md), committed first as `f2a266a0572b3f7418448e6b0d0cca90e1158010`. This documents unresolved risk and **does not** claim a code remedy, a successful live ClickUp race test, any security waiver, or owner release approval.

**Release status:** NO MERGE / NO DEPLOY as security-cleared. No staging/production changes or ClickUp writes made. The new documentation commits must be checked against fresh exact-head CI before any specialist re-review or release assessment.

**Next action:** Verify ClickUp permission inheritance and perform controlled cross-List race tests on disposable tasks with independent OAuth accounts; retain all 48 tools and obtain an explicit resource-scope policy decision if single-List isolation cannot be enforced upstream.

---

# Owner correction — 15 October 2026 SAST (PR #25 pending)

**Owner directive:** Do not remove or disable the 22 task-related operations. Restore and retain all **48** operational ClickUp catalogue tool registrations, along with the associated regression tests. The previously proposed 26-tool allowlist and fail-closed dispatcher guard have been reverted on the PR branch. Keep the scoped-List search fix, single-List check and full-batch input validation in PR #25.

**Security status:** The task-ID preflight-to-mutation race remains unresolved. No verified atomic List-bound upstream precondition has been established. The current owner instruction is to preserve feature coverage, **not** an assertion that the race has been fixed or that the owner has approved staging or production exposure of the risk. Do not merge or deploy until independent review and a separately recorded release decision. The exact-head CI and any follow-up review must be repeated after reverting the tool removals.

**Next operational handoff:** The owner can inspect existing Cloudflare staging resources and configure GitHub/Worker secrets through CLI, without deploying or enabling live ClickUp writes. Do not transmit credentials in chat.

---

# Integration checkpoint — 12 October 2026 SAST

**Status: merged and CI-green on main.** Merged [Phase 7 PR #24](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/24), its Codex P1/P2 fixes, and Dependabot pinned GitHub Actions updates #9/#10. Final integration commit `46c834c714c08aa1b13e2f026351292c0fcc9315` passed [Strict CI #38225656102](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38225656102). Phase 7's reviewed prior head passed 155/155 Vitest tests (15 suites), lint, format, strict TypeScript, Worker build, local HTTPS/OAuth security smoke, policy checks and npm audit; these are **mocked/local tests, not real ClickUp runtime acceptance**.

**Operational tool coverage:** 48 ClickUp catalogue names now use REST-backed adapters, including the 500 KiB base64 task-attachment operation; each request requires the connected employee's individual OAuth identity and corresponding ClickUp permissions. The original eight Phase 7 Codex findings were patched before merging. A follow-up review was requested but no separate final reviewer approval is asserted here.

**Owner's accepted architecture:** ClickUp is the single task/activity record; Claude/ChatGPT handle their own per-tool prompts. **No separate action journal, rollback database, watchdog, additional tool-approval UI or staff-laptop hosting.** GitHub Actions runs CI/deployment; Cloudflare Workers hosts the remote HTTPS MCP.

**Remaining handoff:** Tonight's GitHub/Cloudflare CLI and configuration/deployment verification comes next (see [PHASE7_STAGING_ACCEPTANCE.md](PHASE7_STAGING_ACCEPTANCE.md)). After staging is updated, independently verify live per-employee ClickUp OAuth, real API route/response compatibility, native ClickUp attribution, Claude and ChatGPT tool discovery and reads/writes, and the official MCP conformance runner. Do not claim production readiness from CI alone. Existing older phase checkpoints below are historical.

---

# Codex P1/P2 remediation — 11 October 2026 SAST

**Current draft:** [PR #23](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/23) stacked on draft PR #22. Source: Codex's five findings on #22 (two P1, three P2). Not merged, deployed or tested against live ClickUp.

- **P1 cross-Workspace configuration:** `workspaceId` carried from the individual user's verified ClickUp OAuth grant; every operational tool preflights the configured List's actual Space against the Workspace-specific `GET /team/{workspace_id}/space`. Missing, mismatched or malformed hierarchy fails closed; no model-supplied tenant/list IDs.
- **P1 task move TOCTOU:** remove `update_scoped_task` and `comment_on_scoped_task` entirely from operational tool advertisement and native adapters. There is no documented atomic List-bound precondition on ClickUp task-ID writes, and a GET followed by PUT/POST would not be safe. `get_scoped_task_comments` is also removed due to a related read-after-move exposure risk. Leave ClickUp-native history in ClickUp.
- **P2 write OAuth:** official SDK `requireScopes("mcp:read","mcp:write")` scope challenge for the remaining create task tool, plus existing handler authorization. No server-side permission UI.
- **P2 destructive metadata:** the unsafe task update is no longer advertised or callable, so no false non-destructive annotation is exposed.
- **P2 rate-limit:** propagate bounded upstream write HTTP 429 reset into the same ClickUp-user quota Durable Object; no automatic retries.

**Available direct ClickUp task operations after this change:** read/list/attention report, List metadata, List-bound task creation. The 48 schema-only proposed tools remain inert; no independent audit journal or rollback is built.

**Residual limitations:** List ancestry is verified through upstream reads and is not an atomic lock against a concurrent *List* move; ClickUp's native authorization is the final authority. No task-ID write will be re-enabled without an upstream atomic condition or a proven restricted upstream credential. GitHub-only synthetic CI is not proof of real ClickUp attribution or account consent.

**Release checklist:** strict CI SUCCESS for exact PR #23 SHA, fresh Codex review of that SHA, owner-controlled merge of entire dependency stack, Cloudflare/GitHub secrets staging deployment, four-user OAuth/live List tests and tool response validation. All production mutations remain disabled until acceptance.

---

# Phase 6 native ClickUp tools checkpoint — 11 October 2026 SAST

**Owner-accepted scope:** No Serviteur action journal, rollback backend, duplicate activity UI or duplicate per-tool approval control. ClickUp handles task activity/attribution; AI clients handle allow/deny prompts. Native MCP OAuth `mcp:read` and optional `mcp:write` authenticate access to the MCP resource; individually consented ClickUp OAuth tokens grant actual upstream data rights. No shared ClickUp API token and no laptop-bound service.

**Branch:** `feature/phase6-native-clickup-tools-no-journal-20261011` on [draft PR #22](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/22), stacked on #21 → #20 → #18 → #17 → Phase 3. No merge/deploy/real ClickUp mutation. The former [PHASE6_AUDIT_ROLLBACK_CONTRACT.md] proposal has been deleted on this branch.

**Added operational adapters:** `get_scoped_list`, `get_scoped_task_comments`, `create_scoped_task`, `update_scoped_task`, `comment_on_scoped_task`. Each task mutation uses the authenticated staff member's ClickUp token and fixed configured home List, not an LLM-supplied token or arbitrary URL. The 48-model-schema catalogue remains explicitly nonoperational. `service_info` now reports runtime flags without claiming real connectivity.

**Latest full code-only Strict CI:** [run #38148621790](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38148621790) **SUCCESS** on `0bf390c5ae418bd381c4a71eef768a0f22cbe509`. Expected tests: 134/134, strict TypeScript, Prettier, ESLint, pinned Worker build, real local workerd HTTPS OAuth security smoke, 9 Python repository regressions and npm security audit. This documentation update advances HEAD, requiring an **exact-HEAD CI run** before specialist review.

**Not yet proven:** real ClickUp OAuth, permission attribution, REST response shapes, live staging, official MCP conformance, Claude/ChatGPT subscription integration, full 48-capability backend parity, or a clean human-reviewed merge stack. GitHub Actions deployment requires owner-provided Cloudflare GitHub Environment secrets and Worker secrets; none entered in chat.

---

# Owner update — 11 October 2026 SAST: ClickUp-native actions ONLY

Owner explicitly rejected an external action journal, a duplicate rollback system and a separate MCP tool-permission interface. **ClickUp records task history, the AI client controls tool allow/deny prompts, and the MCP merely validates OAuth identity and upstream ClickUp permissions.** The previous Phase 6 audit/rollback proposal is cancelled and deleted on the new feature branch. This branch adds core scoped task create/update/comment and reads, with explicit OAuth `mcp:write` scope. **No deployment, merge or real task mutation has occurred.**

---

# Phase 5 checkpoint — per-user ClickUp OAuth and GitHub-hosted CI/CD (11 October 2026 SAST)

**Owner directive:** Every staff member uses their own ClickUp OAuth. There is **no shared ClickUp API token** and **no laptop-bound service or deployment requirement**. GitHub Actions is the build/test/manual deployment runner; Cloudflare Workers is the actual HTTPS MCP host. Accepted in `docs/DECISIONS.md` D-022/D-023.

**Branch:** `feature/phase5-per-user-clickup-oauth-ci-20261011` on draft [PR #20](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/20), stacked on draft PR #18 and #17. No merge, production deployment, stage redeploy, user credentials, live ClickUp calls or task writes.

**Changes:** OAuth-backed `connect_clickup_account`, `get_clickup_connection_status`, `disconnect_clickup_account`, one-time HMAC-signed OAuth state, identity + Workspace check, required one-to-one GitHub-ID/ClickUp-user-ID owner map, AES-GCM-encrypted per-subject Durable Object, strictly per-user ClickUp task token authorization and token-scoped quota. Cloud-only manual main-branch/staging-environment deploy workflow with GitHub environment secrets for Wrangler. Key instructions: [PHASE5_USER_OAUTH_AND_CLOUD_CI.md](PHASE5_USER_OAUTH_AND_CLOUD_CI.md).

**Verification caveat:** A temporary GitHub-hosted formatter and test runner passed 119 OAuth/SDK tests on an earlier code revision. Follow-up security vault tests added 3 cases; initial CI exposed an expected-503 test harness bug, since fixed. **Final exact-HEAD Strict CI remains the authoritative gate**; do not claim green before its actual result. No secrets were added to GitHub.

**Agent action accountability:** ClickUp's native user attribution and signed webhooks remain the first source. Superseded: a separate journal or rollback feature will not be built. ClickUp-native task history remains authoritative.

**Next:** Green final exact-HEAD CI, focused security review of per-user OAuth callback and vault, then owner-managed GitHub/Cloudflare secrets and sandbox account acceptance. Production remains closed.

---

# Schema catalogue checkpoint — 11 October 2026 SAST

**Scope:** Draft [PR #18](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/18), `feature/phase4-complete-model-tool-schemas-20261011`, stacked on Phase 4 POC draft PR #17. No merge/deploy or new live ClickUp operation.

**Delivered:** `src/mcp/tool-catalog.ts` contains all **48** named capabilities from ClickUp's published [Supported Tools](https://developer.clickup.com/docs/mcp-tools) listing, with our own closed JSON input schemas, descriptions, examples, effect classes and `schema_only` status. An authenticated `clickup_tool_catalog` offers bounded read-only discovery; **no REST request**. Official MCP SDK registers all 48 only in injected in-process `schemaPreview: true` tests, where all calls fail `CLICKUP_SCHEMA_ONLY`. A normal Worker cannot activate preview through an environment flag. Existing three scoped reads and Phase 3 diagnostic remain unchanged in behavior. See [CLICKUP_TOOL_SCHEMA.md](CLICKUP_TOOL_SCHEMA.md) for the contract and limitations.

**Fresh mechanical evidence:** [Strict CI run #38131409280](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38131409280) **SUCCESS** for code SHA `f81e28c3b9fc249656658a25ddd2e1a7f0ae402e`: 115/115 Vitest in 11 files, 9 repository policy regressions, pinned npm install, Prettier, ESLint, triple TypeScript, Wrangler dry-run, local workerd OAuth security smoke and npm audit (0 reported vulnerabilities). **This added state documentation advances HEAD and requires its own CI**, not a reused green claim.

**What remains unverified:** True ClickUp hosted-MCP runtime JSON schema equivalence (not asserted), all 48 backends (not built), secrets and OAuth approval for ClickUp, dedicated stage deployment, real task reads and real external subscription clients, conformance and specialist review. Owner deferred API tokens. Never advertise `schema_only` entries as working ClickUp operations. No new write capability is authorized.

**Next action:** Obtain exact final HEAD green CI, request specialist reviewer on that unchanged SHA, then leave draft unmerged while owner handles secrets separately. Do not add write methods merely because schemas exist.

---

# Current checkpoint — Phase 4 read-only POC branch (11 October 2026 SAST)

**Branch:** `feature/phase4-clickup-readonly-poc-20261011` (draft [PR #17](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/17)); stacked on Phase 3 security test branch from [PR #16](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/16), **not merged**.

**Verified evidence:** [Strict CI #38129729291](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38129729291) passed on commit `ffe0d690dfb1c298d30ca8cbc4cf64e4cf363f65`: 108 Vitest tests, nine repository-policy tests, strict triple TypeScript, formatting, ESLint, Wrangler build, workerd OAuth smoke and npm audit (zero vulnerabilities). **Any later commits require fresh CI; this older run does not certify them.**

**Implemented under separate owner-authorized development:** official MCP SDK registrations for `find_scoped_tasks`, `get_scoped_task` and `get_attention_report`; separate GitHub-ID read grant, server-only List ID, GET-only ClickUp REST adapter, conservative shared SQLite Durable Object quota, bounded pagination, 48h SAST attention report and synthetic adversarial tests. See [Phase 4 POC runbook](PHASE4_POC_SETUP.md).

**Live truth:** Earlier Phase 3 staging was independently reported in PR #15 as successfully authenticated from Claude with `service_info`. This does not mean Phase 3 revocation/conformance/multi-staff gates passed. **Phase 4 is not deployed or enabled, has no live ClickUp credential, has not read a ClickUp task through this server and has performed no write.**

**Pending:** Fresh final SHA CI, focused security review, owner-approved single test List + staff READ grant, isolated Cloudflare staging Durable Object migration and secret provisioning, and actual Claude task read/denial. Keep `CLICKUP_LIVE_ENABLED` unset until these approvals. Do not touch the production Worker, merge Phase 3 or merge Phase 4.

---

## Earlier checkpoint (historical; superseded where inconsistent)


**Checkpoint:** 2026-10-10 SAST (time not independently captured). **Current Phase 3:** draft PR [#4](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/4), now based on **main**.
**Merged foundation:** PRs [#1](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/1), [#2](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/2), and [#3](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/3) are already merged into main at commit `914c5e69e7366b465f823787225861c3ac40ad29`. Phase 4 design-only PR [#8](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/8) remains stacked on #4. Unsafe Node/npm modernization PR #5 is CLOSED without merge.
**Live release status:** NO GO. There is no verified Cloudflare staging account/Worker public HTTPS hostname, real KV namespace, GitHub OAuth App callback/credentials, live personal ChatGPT/Claude connections, or four distinct real employee sign-ins. **No ClickUp reads or production writes.**
**Merge gate:** Maintainer-authorized code merge may be considered separately from release, but current Phase 3 OAuth **live acceptance** is not complete. Do not claim live readiness, deploy or enable ClickUp without the staging runbook tests.

## Latest Phase 3 workerd security smoke (2026-10-10)

- Executable `scripts/staging-local-smoke.mjs` starts the **actual pinned Wrangler/workerd** over loopback-only HTTPS with an ephemeral, self-signed test certificate and **fake nonfunctional** GitHub OAuth app values. In-memory/local KV binding ID is never a real Cloudflare resource. It does NOT contact production services or require runtime secrets.
- CI now runs it after Wrangler build. Missing local KV -> fail-closed **503**. Proper local KV -> unauthenticated **401 Bearer OAuth challenge**; RFC 9728 protected-resource metadata and RFC 8414 authorization-server metadata discoverable with correct issuer, audience and `mcp:read`; forged bearer, spoofed headers and query bypass remain unauthorized.
- Verified first all-green integrated test [run #38081428776](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38081428776), SHA `3edb5e9ccdc0646d4a4cf5a72fac6582881c9258`. **56/56 Vitest**, 9 Python policy regressions, isolated Workerd smoke, strict triple TS, formatting, lint, reproducible Wrangler build and project high-severity npm audit all SUCCESS.
- First smoke run [#38081351855](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38081351855) was RED because pinned Wrangler CLI did not support a newer documented flag; test code was corrected without relaxing expected OAuth results. No production source files were changed.
- **Next action:** Verify quality on this documentation's exact new SHA; request a focused specialist review of the local HTTPS smoke (if final green), then request operator-provisioned isolated Cloudflare/GitHub OAuth staging and actual independent account tests. Do NOT merge and declare Phase 3 operational based on local tests alone.
- Historical handoff notes below describe earlier work and earlier commit states; where those statements conflict with this checkpoint, this current section is authoritative.

## Verified implementation inventory

- **Phase 2 SDK base**: official `@modelcontextprotocol/server@2.3.1`, diagnostic `service_info`; stateless in-process SDK transport. No real ClickUp reads or writes.
- **Phase 3 OAuth provider**: official `@cloudflare/workers-oauth-provider@1.2.3` guards `/mcp`, resource metadata/client registration/PKCE grant lifecycle and token verification. `src/auth/oauth-runtime.ts` requires a verified `ctx.auth` matching the user ID in grant props and checks the current allowlist on every invocation.
- **Identity adapter**: GitHub OAuth App `/authorize` consent → PKCE-bound upstream GitHub login → `/github/callback` → authenticated `GET /user` immutable numeric ID → up to four unique `github:<id>` staff members. This is a POC identity choice: employees need separate GitHub logins in addition to their own ChatGPT/Claude subscriptions. No shared chatbot account.
- **Security**: browser-bound Cloudflare consent/upstream state helpers, escaping user-controlled client metadata, reject forged/expired IDs and missing/invalid token scope. `global_fetch_strictly_public` enables SSRF restrictions for CIMD. No `/mcp` when secrets/KV are unconfigured. No ClickUp keys, production changes, OAuth test backdoors or public deployments.
- **Build**: exact npm-generated lockfile, no temporary write-privileged workflow retained. Three compiler checks: `tsconfig.auth.json` and `tsconfig.mcp.json` each `skipLibCheck:false` plus full app `strict:true` with `skipLibCheck:true` **only to resolve colliding third-party Cloudflare and Node declarations**. Repository policy now requires all three checks and Phase 3 documents.
- **Testing**: 56 deterministic Vitest tests plus isolated real workerd HTTPS security smoke; includes 4 simultaneous staff identities, forged headers/bearers, expired scopes, missing KV, OAuth challenge/metadata and real SDK callbacks. No real OAuth token or multi-user subscription sessions.

## Fresh CI evidence (before last policy/documentation commit)

- [GitHub Actions #38061252610](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38061252610) at `2c91d62f2e4fc94b4cb6a359262fbf466f4ded08`: **quality SUCCESS**, 44/44 Vitest, npm ci, Prettier, ESLint, all three typechecks, Worker dry-run, npm audit 0 vulnerabilities and policy regression suite.
- After that run, additional README, specs, repository policy and checkpoint updates were made. They require **new CI on the final PR #4 HEAD**; the above run is not evidence of later commits. Policy TDD red: [run #38061621439](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38061621439) failed on the intentionally added Phase3 required-docs assertion, followed by repository policy implementation.
- **Unverified:** Actual Cloudflare KV bindings/secrets, deployed HTTPS Worker and 401 challenge, GitHub OAuth app and browser login, token revocation in a real environment, OAuth conformance test, ChatGPT personal Plugin and Claude remote connector invocations, 4 real signed-in staff, ClickUp API and shared request budget. Do not claim Phase 3 live acceptance or final MCP compliance.

## Phase 3 consent-scope adversarial hardening (2026-10-10 SAST)

- **Scope:** Separate PR #4 only; no edits to Phase 2 (#3) or other agent's modernization PR #5. The Phase 3 integration candidate includes the corrected Phase 2 protocol regressions; original Phase 3 is updated only following a verified conflict-free merge and safe coordination.
- **Root cause:** `submitConsent` previously forwarded all browser-submitted `scope` values directly to Cloudflare's consent helper, and Phase 3 advertised `offline_access` although it never issued that scope. A Node unit test importing the full handler also hit the Cloudflare-only `cloudflare:` module loader; testing was moved to a pure policy boundary.
- **RED evidence:** [Actions #38066101760](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38066101760), 5 expected failing scope-policy tests, 41 others passing. Earlier run #38066003572 failed at import boundary, **not** as evidence of a policy failure.
- **GREEN evidence before this checkpoint:** [Actions #38066186197](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38066186197) for commit `0cb51d69b2f295a124801a3630165a3a120bd708`: 46/46 Vitest, strict three-part TypeScript checks, Prettier, ESLint, Wrangler dry-run and `npm audit --audit-level=high` (0 vulnerabilities) all SUCCESS.
- **Fix:** `validatedReadOnlyScopes` rejects unknown, duplicated or empty browser scopes. `submitConsent` returns 400 **before consuming the browser-bound approval handle**. Provider currently advertises only `mcp:read`; refresh/offline authorization is deliberately not claimed in Phase 3.
- **Remaining warning:** Build emitted Node's `url.parse()` deprecation warning from a dependency/runtime path, despite a clean npm audit. Review with toolchain modernization; no waiver/suppression applied.
- **CI-only PR:** [#6](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/6) targeted main solely to trigger exact-SHA Actions. It must be closed **without merging** after the final checkpoint commit receives its own successful run.
- **Codex:** PR #4 previously received “create an environment for this repo”, not a completed review. Other agent handles Codex setup/remediation; do not consume duplicate pings. No production deployment or live OAuth checks.
- **Final checkpoint caveat:** This documentation change advances HEAD beyond the green SHA above. Verify **latest HEAD** against a new green Actions run before treating PR #4 as mechanically green.

## Canonical instructions and specifications

- `AGENTS.md` + `CLAUDE.md`: agent instructions and code/test commands.
- `docs/phases/ROADMAP.md`: phases 0–7 and review gates.
- `docs/MCP_COMPLIANCE.md`: MCP protocol requirements and nonclaims.
- `docs/superpowers/specs/2026-10-10-phase3-auth-design.md` and `docs/superpowers/plans/2026-10-10-phase3-auth.md`: Phase 3 design and test-first implementation plan.
- `docs/PHASE3_SETUP.md`: **manual** Cloudflare KV, GitHub OAuth App, Worker secret, custom hostname, account test and OAuth acceptance steps. No secrets in repository/chat.
- `docs/CODEX_REVIEW.md`: require green CI at exact current HEAD before **one** specialist `@codex review`; requesting a review is not completing it.

**GitHub Actions trigger note:** Previous formatter/workflow-bot commits may not trigger a new PR workflow automatically. This human-authorized connector commit intentionally requests fresh CI against the new HEAD. Do not cite any earlier green run as verifying it.

## Codex P1 remediation verified on code SHA (2026-10-10 SAST)

Review: https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/pull/4 (Codex reviewed merge `9b8d246e78`; two P1 findings).

1. **P1, OAuth provider does not initialize:** The pinned `@cloudflare/workers-oauth-provider@1.2.3` forbids using `requiredScopes` and legacy `resourceMetadata.scopes_supported` together. Removed the obsolete resource metadata scope; retain `scopesSupported: ["mcp:read"]` for the authorization server and `requiredScopes: ["mcp:read"]` for the resource. The first RED job, [#38071287920](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38071287920), reproduced the constructor conflict in an adapter fixture matching pinned provider behavior; the next RED [#38071356014](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38071356014) proved the configuration fix while exposing missing principal forwarding.
2. **P1, verified staff identity lost before tool dispatch:** `src/auth/oauth-runtime.ts` now consumes only `OAuthProvider`-verified `ctx.auth` and `ctx.props`, revalidates the active staff allowlist and `mcp:read`, and passes `authInfo` to the official SDK's `createMcpHandler().fetch(request, {authInfo})`. The per-request `AuthInfo` carries OAuth client ID, resource audience, expiry, least-privilege scope, bearer token and vetted `extra.subject` / `extra.githubId`. Forged headers are ignored; four concurrent user identities remain distinct. No global principal or fallback header identity.
3. **Additional expired-token defense:** An adversarial test proved that a stale context was incorrectly accepted ([RED #38071596569](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38071596569)). The Worker now checks expiry again before SDK dispatch. 
4. **Real SDK test:** A separate in-process official-MCP client/server integration verifies four concurrent tool callbacks see their own identities via `ctx.http.authInfo.extra["subject"]`. This **does not replace** real Cloudflare token verification or hosted ChatGPT/Claude subscriber tests.

**Last verified all-code CI (before this documentation commit):** [run #38072132875](https://github.com/cryogenized-spec/ClickUp-Serviteur-MCP/actions/runs/38072132875), SHA `f3be787042af1a458c63cbb5f94fa7e687ba3fc8`, **SUCCESS**: 56/56 Vitest tests across 7 files, 9 Python policy regressions, Prettier, ESLint, three strict TS profiles, Wrangler dry-run, `npm audit --audit-level=high` (0 reported project dependency vulnerabilities). Node deprecation warnings remain; globally installed package-manager security is a separate gate, and vulnerable npm 12 PR #5 remains closed without merge.

**Temporary formatter CI:** A tightly scoped GitHub Actions formatter ran to normalize newly added regression tests and was then removed from the branch. No elevated workflow remains and no credentials were introduced.

**This checkpoint advances the PR SHA.** A new exact-HEAD quality SUCCESS is REQUIRED before requesting one scoped Codex re-review. PR #4 remains draft, structurally mergeable but not accepted for production or deployment.

## Next exact action

1. Confirm a new `quality` success on the latest PR #4 SHA after this documentation commit.
2. Reply to both original Codex P1 threads with verified resolution and request **one** focused read-only specialist re-review on the final green SHA; do not claim Codex approval without its actual response.
3. Preserve PR stack #1 → #2 → #3 → #4 and owner-controlled merge gate. PR #5/npm 12 modernization stays CLOSED while its global npm bundle audit is RED.
4. Complete real Cloudflare Worker + KV + GitHub OAuth App staging, token audience/PKCE/revocation testing, four separate staff logins and ChatGPT/Claude integration, followed by official MCP conformance, **before** any live ClickUp access or production deployment.

## Phase 2 / Phase 3 conflict-resolution checkpoint (2026-10-10 SAST)

- Integration branch `integration/phase2-oauth-merge-20261010` uses **both** corrected Phase 2 parent `b62d3a438ee5816adc1ae730a94d7cae2e3f8fbf` and Phase 3 OAuth parent `1afe8498547d083a986c37d6e995a1ffc6bd65f0`. The merge retains all Phase 3 OAuth sources, scoped consent verification, Cloudflare Worker bindings, per-staff GitHub identity, and its test/toolchain manifests.
- Conflict resolution: `tests/mcp.test.ts` is restored verbatim from the reviewed Phase 2 foundation; this adds FOUR raw negative MCP transport regressions without deleting Phase 3's 46 authentication tests. This handoff doc retains the advanced Phase 3 checkpoints and adds the foundation resolution. No npm lockfile splicing, no runtime secrets.
- **Do not merge PR #5 here.** Its npm 12.2.0 CLI bundles have a confirmed upstream vulnerability and its supply-chain CI gate currently intentionally fails. OAuth integration stays on its approved npm 10/Node 22 base until the modernization branch is independently corrected and approved.
- The target architecture remains **2–4 independently authenticated staff members**, ChatGPT/Claude integration against one protected MCP backend, server-side ClickUp rights, shared token budget and manual approval before production writes. Real account OAuth/client-conformance checks and Cloudflare provisioning remain outstanding.
- Fresh normal CI on the **exact merge commit** is mandatory before any green/mergeability claim. Test completion alone does not approve deployment or human merge. PRs #1–#4 remain drafts.

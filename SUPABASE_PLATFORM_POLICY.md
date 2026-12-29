# MM BAZAAR Shared Supabase Platform Policy

**Status:** Owner-approved target standard for the Admin App, User App and Website.
**Applies to:** All three repositories and all agents/developers working on them.

## 1. Single shared Supabase project

All three applications must use the same Supabase project and shared backend:

- Organization: `mmbazaar-devlopar's org`
- Project: `mmbazaar-devlopar's Project`
- Project ref: `bxffcrmelmrtircrmipp`
- Region observed: `eu-west-1`
- Last connection check: 2026-12-29; project status was `ACTIVE_HEALTHY`.

Do not create or connect a separate Supabase project for one of these applications unless the owner explicitly changes this decision. Do not use the former project ref `xayxwilczioscmldqxxj` as the target for new integration work.

This is a shared backend, not shared unrestricted access. Each app and user role must receive only the permissions required for its work. Preserve sector ownership and business boundaries in the database.

## 2. Configuration and secret handling

- Keep the project URL and client-safe publishable/anon key in each app's environment-specific configuration.
- Never commit service-role keys, secret keys, database passwords, access tokens or other privileged credentials.
- Never place privileged keys in Android resources, browser bundles, public environment variables or client-side code.
- Privileged operations must run in a trusted server-side environment and must validate authorization.
- Do not copy credentials between repositories or document secret values. Configure each deployment environment securely.
- Before changing an app's Supabase configuration, inspect its current environment/configuration and deployment setup. Do not assume documentation updates have changed a live deployment.

## 3. Usage and quota conservation

Supabase usage is shared across all three applications and counts against the same project plan/quotas. Treat database, API, Auth, Storage, Realtime, Edge Function and bandwidth usage as a finite shared resource.

Required practices:

1. Fetch only required columns and rows. Never use unbounded table reads for normal screens.
2. Paginate or use cursor/keyset pagination for product lists, order history, admin tables and other growing datasets.
3. Debounce search input and avoid a network request for every keystroke. Apply a deliberate minimum query length where appropriate.
4. Cache stable, non-sensitive read data with a clear TTL and invalidation strategy. Reuse in-memory/query cache rather than refetching on every recomposition, navigation, render or tab switch.
5. Deduplicate concurrent identical requests and prevent duplicate submissions. Use idempotency protection for order/payment/financial writes where appropriate.
6. Do not poll aggressively. Refresh on meaningful user actions or lifecycle events; use Realtime only where a genuine live-update requirement exists.
7. Subscribe only to the necessary Realtime tables/rows/channels, filter subscriptions, and always unsubscribe when no longer needed.
8. Optimize images before upload, use appropriate formats and dimensions, avoid duplicate uploads, and use suitable caching/CDN behavior. Do not repeatedly download large original images for thumbnails.
9. Batch related writes where safe. Avoid N+1 query patterns and repeated round trips. Use RPC/Edge Functions only when they materially reduce work or enforce a required trusted operation, not by default.
10. Add indexes based on measured query patterns and inspect query plans for slow/high-volume queries. Do not add speculative indexes without considering write/storage costs.
11. Avoid unnecessary Auth session refreshes, repeated profile lookups and duplicate requests during app startup.
12. Do not fetch data that is already available in the current state/cache unless it may be stale under the defined invalidation policy.
13. Do not create duplicate tables, copies, shadow datasets or parallel sources of truth to work around inefficient queries.
14. Monitor project usage and logs, identify the source application and operation where possible, and investigate abnormal growth before adding more requests or features.

## 4. Security and data boundaries

- Enable and correctly configure RLS for every exposed table. Policies must enforce row-level ownership and role/sector access; authentication alone is not authorization.
- Do not rely on UI hiding or client-side checks as the security boundary.
- Keep Admin, Supplier, Reseller and customer data access separated according to approved business rules.
- Do not expose supplier financial information, admin-only records or another customer's private data to unauthorized clients.
- Use least-privilege grants and validate inputs on trusted boundaries.
- Do not weaken RLS or expose a privileged key to solve a client permission error.
- Any new table, view, RPC, trigger, Storage bucket or Edge Function requires a documented owner, access model, expected usage and verification.

## 5. Engineering and verification gates

Before implementing a feature that uses Supabase:

1. Inspect the current schema, existing queries/RPCs, indexes, RLS policies, Storage rules and callers.
2. Check whether an existing table, endpoint or cached result already provides the needed data.
3. Estimate request frequency, result size, write volume, Realtime usage and likely storage/bandwidth impact.
4. Choose the smallest safe query and narrowest access policy.
5. Add loading, empty, error and retry behavior without automatic retry storms.
6. Test authorization as permitted and unauthorized roles, plus pagination, duplicate-submit and cache invalidation behavior.
7. Review Supabase usage/logs after material changes when available.
8. Document schema/API changes and update all affected repositories' contracts.

Production schema, RLS, access, data deletion or other destructive changes require the applicable owner approval and a rollback/recovery plan.

## 6. Scope of this policy update

This document establishes the shared target project and engineering rules. It does **not** itself change application source code, environment variables, deployment secrets, Supabase integrations, database schema or live traffic routing. Those must be inspected and migrated/verified separately. Never claim all three applications are already connected solely because this policy is committed.


## Shared-backend client cutover checkpoint — 2026-12-29

The Admin App, User App and Website source configurations now target the owner-approved shared project `bxffcrmelmrtircrmipp`:

- Admin App: `app/build.gradle.kts` already injects the approved project URL and publishable key through Gradle properties/environment variables with target-project defaults.
- User App: `core/core-network/src/main/java/com/mmbazaar/user/core/network/Supabase.kt` now uses the approved project URL and client-safe publishable key.
- Website: `src/services/supabase.ts` now defaults to the approved project and accepts `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` deployment overrides.

This is a source-configuration cutover, not proof of a complete working store integration. The current target backend has zero rows in `public.products`, `public.categories`, `public.banners`, `public.settings`, `public.coupons` and `public.orders`. The User App and Website still call legacy customer-order RPCs (`place_order_with_guest_token`, `get_my_orders_safe`, `get_guest_orders_with_token`, `cancel_guest_order_with_token` and `track_order_by_phone_and_code`) that are not present in the target project. Do not claim checkout, order tracking or end-to-end synchronization works until the new secure contracts and data are implemented and verified.

No database schema, RLS, production data, deployment secrets or live hosting settings were changed in this cutover. Builds and tests remain paused by owner instruction; both source changes are therefore not build-verified.

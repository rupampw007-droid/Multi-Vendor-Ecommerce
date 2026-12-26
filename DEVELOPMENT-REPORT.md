# Development and verification report

26 December 2026 · GitHub main and local HEAD at `62fa3f5` before the working-tree changes.

## Scope and safeguards

- Fetched main twice. Both comparisons showed zero commits ahead and behind. No merge, stash, reset, commit, push or deployment was needed. Left the untracked Microsoft directory and all four ignored environment files alone.
- Inspected the project graph, app manifests, shared packages, Prisma schema and workflow code across 15 Nx projects. The workspace skill and Nx MCP were unavailable, so discovery and task execution used the installed Nx CLI through npm.
- Installed npm dependencies with lifecycle scripts disabled, then explicitly generated Prisma Client 6.19.3. Restored the original lockfile after confirming npm only reordered equivalent JSON. Reverted Next's generated dev-to-build route references after builds.
- Ran the 10 backend processes and three production-mode Next servers temporarily. Used a fresh local MongoDB replica set, Redis, a checksum-verified local Apache Kafka 4.4.0 broker, synthetic accounts, local mail capture and a simulated Stripe adapter. Test processes used loopback ports. No shared database or storage writes, external email, live charges or deployments. All QA listeners were stopped.
- The standalone Stripe test used the installed SDK with a test secret and a test-mode balance check before charging. Provider checks returned status information only.

## Changes by area

| Area | Changes |
| --- | --- |
| Auth controller and helpers | Corrected password recovery email arguments. Separated OTP keys by purpose, normalized lock, attempt and cleanup keys, and made successful code consumption atomic. Failed mail now returns an error before OTP storage. Reset requires a random email-bound token with a five-minute TTL, consumed once. Added an eight-character server minimum consistent with the UI. Prevented returning the seller password hash. Handled missing password hashes and missing Stripe configuration explicitly. Typed refresh and seller requests, removed a redundant request mutation, and decoupled profile reads from Kafka log delivery. Removed email addresses from that log. |
| Auth and order mail | Removed redundant SMTP verification before every message, raw delivery-error logging and recipient logging. Typed template inputs. |
| Auth regression tests | Added `apps/auth-service/src/utils/auth.helper.spec.ts` for delivery failure, purpose-specific normalized OTP keys, and missing, unmatched or consumed reset tokens. |
| Gateway and services | Typed gateway rate-limit handling and auth/product server errors. Removed unused lint directives from auth and both integration suites, including their Jest configuration and test setup. |
| Kafka service | Typed product and shop events, filtered malformed input, normalized JSON action timestamps, guarded optional shop IDs, and typed counter updates. Stored analytics history now retains object entries with string product IDs and actions. |
| Product service | Typed seller discount requests, required a seller identity, and typed image identifiers and custom Prisma JSON fields. |
| Order service | Shared the existing SAVE10 and FLAT100 calculations between cart preview and checkout. Preserved the previous product-coupon request format. Checkout recalculates charges from database prices. Typed coupon and order requests, checked user identity, and corrected the customer order-list response to HTTP 200. Removed an unused duplicate raw-body assignment while retaining Stripe signature verification on the original bytes. |
| Customer account and checkout | Passed the reset token in memory between recovery steps. Added a fallback for the existing public Stripe variable. Marked coupon preview as authenticated and invalidated stale previews when the subtotal changes. Updated the React Query login-state synchronization and removed unused login/signup exception bindings. |
| Customer catalog, cart and layout | Shared card types across home, offers, shop and product pages. Typed store tracking inputs and suppressed duplicate wishlist add/remove tracking. Made search, header actions, navigation and login form responsive. Replaced the empty Departments panel with a catalog link. Removed stale lint directives in the hero and Next config. |
| Seller UI | Typed registration fields, product form values, Axios error handling for product and discount forms, and SVG props. Removed unnecessary casts and a stale Next config lint directive. |

## Verification

- Uncached `npm exec -- nx run-many -t build typecheck lint test --parallel=3 --outputStyle=static` passed across the 15-project graph. No TypeScript errors or ESLint warnings were reported in the final run. Only configured targets run. Three new Jest tests passed. Node emitted an fs.Stats deprecation warning from the seed tooling.
- Both existing Nx integration suites passed against running isolated services. They cover auth service identity, notification service identity and rejection of unauthenticated requests for all three roles. The broader checks below used a temporary harness, separate from those suites.
- Customer and seller registration, captured OTP verification, login, password reset and login with the new password passed. The administrator was a synthetic user assigned the admin role in the test database. Seller shop creation, all three order lists, administrator catalog access, chat creation, two-way message writes and reads, notification lists, administrator broadcast and unread-count API calls succeeded.
- The local Kafka product-view event produced one user and one product analytics document. Kafka broker configuration was overridden in the harness. Chat checks used HTTP. WebSocket delivery and live log streaming were not measured.
- Trained PyTorch 2.14 CPU on the deterministic synthetic sample. Validation binary cross-entropy was 0.531538. Weights and bias matched the checked-in export within 0.000001. Kept the checked-in model unchanged. Seeding twice produced exactly 18 unique demo products. Catalog, detail, pagination, event, ranking and previously seen item checks passed.
- Store tests covered duplicate cart additions, minimum quantity, wishlist deduplication and clearing. In Edge, a seeded wishlist item moved through quantity selection, add to cart and wishlist removal. The authenticated cart showed quantity two after navigation at both widths. The harness routed profile reads to the isolated service and supplied an empty browser address list.
- Local checkout rejected an empty cart, applied SAVE10 consistently, created a payment session and simulated intent. Two deliveries of the same signed local success webhook produced one order and one stock decrement from 20 to 19. An administrator refund completed against the simulated transfer adapter. The repository refund smoke test also passed its partial reversal and retry scenario.
- A separate Stripe test-mode card payment for INR 100 and its full refund succeeded. No eligible Indian test seller with active transfer capability was found in the first 100 connected accounts. No actual Stripe Connect transfer or reversal was performed.

### Browser observations

Headless Edge on local production builds, with external requests blocked. Single navigation load-event times in milliseconds. These are smoke measurements, not production benchmarks or Core Web Vitals.

| Login page | 375 × 850 | 1440 × 850 |
| --- | ---: | ---: |
| Customer | 294 | 259 |
| Seller | 301 | 139 |
| Administrator | 205 | 164 |

Customer login initially occupied 714 pixels at 375 pixels. After the header changes all three login pages and the customer cart matched the viewport widths. Full dashboard, checkout and product-page accessibility and performance audits remain open.

## Outstanding access and decisions

| Integration | Result and next requirement |
| --- | --- |
| MongoDB and Redis | Configured remote names failed DNS resolution. Confirm the endpoints and private network or DNS access. Isolated local equivalents passed. |
| Kafka | Configured SASL broker exhausted connection retries. Check broker availability, network access and credentials. Local event processing passed. |
| SMTP | Configured provider rejected authentication with 535. Refresh the approved test mailbox credentials through the environment or secret manager. Actual inbox delivery remains unverified. |
| ImageKit | Authenticated read succeeded. Upload and deletion need a disposable test storage destination. |
| Stripe Connect | Provide an onboarded Indian sandbox seller with transfers and payouts enabled for a provider-backed end-to-end order, refund and reversal test. No live credentials are needed. |
| Coupons | Existing checkout supports the two platform promotions. Seller-defined discount redemption and payout allocation still need a business rule before enabling them at checkout. |

Deploy the auth API and customer recovery UI together. Existing in-flight OTPs use the old keys and must be requested again. Verify production readiness separately after the provider blockers are resolved.

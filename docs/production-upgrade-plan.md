# Apni Dukaan · Production upgrade plan

**Decision:** Keep the existing Next.js application and make billing recoverable before migrating shops. Redesign the storefront and prototype the counter in parallel. Release changes to storage, authentication, and checkout separately so each can be verified and rolled back.

This document records the original review and proposed phases. See [the release guide](../RELEASE.md) for the current local implementation and rollout steps. The suggested targets and reminder times below are starting points for a pilot.

## 1. What the recovery check established

The configured Atlas connection passed a ping after the cluster resumed. The application’s User model could read an existing record. The login route returned the expected 401 for a synthetic, nonexistent email. The users, parties and bills collections were nonempty. The app’s backupinventories collection returned no documents. This says nothing about Atlas snapshots, other deployments or copies kept by shop owners. No real password was used or changed.

**Keep the existing database named `test`.** The current connection omits the database path and resolves to that database. Make the selected database an explicit, validated deployment setting after checking the production environment and authentication source. A new name could silently send the app to empty collections. Keep the current origin, scheme and port for the same reason on the browser side. Verify production configuration separately from local environment files.

### What survives a lost register today?

| Data | Current location | Principal risk |
| --- | --- | --- |
| Accounts, suppliers, purchase bills | MongoDB Atlas | Application availability depends on this cluster. Attachments may require Cloudinary too. |
| Products, customers, sales, receipt counter | Browser LocalForage, normally IndexedDB | Another browser profile or computer may show an empty shop. The keys do not identify the account. |
| Expenses and liabilities | Browser localStorage | The backup page does not include these. |
| Held carts | React memory | A refresh can remove unfinished sales. |
| Manual backups | Separate email/password lookup in MongoDB | Missing fields, no version selector, destructive restore and inconsistent browser writes. |

Atlas can [pause an inactive Free cluster after 30 days](https://www.mongodb.com/docs/atlas/pause-terminate-cluster/). A shop can still be busy while most work happens on the register. Monitor database connectivity and backup freshness independently. Browser data is [origin-bound and subject to storage limits](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). A server snapshot cannot recover a sale that never left the device.

## 2. Release order and stop conditions

| Release | Scope | Evidence required before expansion |
| --- | --- | --- |
| A · Protect the current shop | Read-only local export, safe restore, outage alerts, original profile and database backups | A sample shop can be restored twice into isolated workspaces with matching totals. A failed restore leaves both source and destination untouched. |
| B · Separate accounts | Session verification, device enrollment, owner-confirmed shop mapping, roles, tenant-scoped storage | Two shops sharing a browser cannot see or change each other's records. An unclaimed register remains recoverable. |
| C · Make checkout durable | Single local transaction, durable held carts, idempotent sync, immutable receipts, reprints | Storage full, double-click, reload and lost network responses produce either one complete sale or a recoverable cart. |
| D · Pilot the new counter | New navigation, global search, mobile checkout, configured receipts, closing report | A cashier can bill, hold, resume, correct and reprint without developer help. Reconcile a full trading day with the owner. |
| E · Expand | More registers, server-side scheduled snapshots, optional notifications, supplier review, improved reports | Restore drill, monitoring and rollback rehearsal pass. Expand one shop at a time while the customer base is small. |

Ship an honest landing page separately. Avoid tying a design release to a change of database, domain or authentication format. Roll out a supported Next.js major version separately too. [Next.js 15 security maintenance ends January 31, 2027](https://nextjs.org/support-policy).

## 3. Protect current shops before moving records

1. **Inventory every register.** List device, browser profile, origin, owner, shop, open carts, data sources and last sale. Include offline machines. Close old tabs and finish or preserve carts. Keep a read-only copy of both legacy browser stores and a database backup before any automatic migration, normalization or account assignment.
2. **Ship an export-only update first.** On the original origin, read IndexedDB and old localStorage keys directly before mounting the current provider. Its migration can remove old keys. Include IDs, exact barcode strings, cost, units, HSN, quantities, dates, sale lines and customer links, counter, expenses, liabilities, legacy parties, settings and held carts where available. Exclude passwords, session tokens and secrets. Protect exports with encryption and owner-controlled access. Save a second copy outside the register and verify it is readable.
3. **Confirm ownership.** Existing shared keys are ambiguous. Never assign all browser data to the first user who signs in. Show a private owner-confirmed preview with counts, date range and register identity. Separate mixed shops with assisted review. Keep uncertain records in a protected, unassigned copy. An empty server response must never replace local data.
4. **Copy to a versioned shop workspace.** Preserve original IDs and dates. Record the source register, source record ID, migration version and checksum. Give missing IDs a stable mapping saved once. Import in resumable batches. Detect duplicate browser profiles and overlapping historical receipts before summing stock. An identical sale copied across devices counts once. Two different sales with the same printed number require review.
5. **Reconcile before activation.** Compare source and destination product counts, stock by SKU and unit, total sales in paise by day, receipt IDs and sequence, customer links, expenses, liabilities, supplier balances and attachment availability. Preserve unknown historical values as unknown. Run the import twice to prove it creates no duplicates. Require zero unexplained differences and explicit owner acceptance.
6. **Cut over one register at a time.** Use a short write pause or capture every change after the initial copy. Reject stale writers and coordinate tabs. Enable the new reader and writer together only after the final comparison. Keep the old data read-only for an agreed recovery window. Do not clear storage on sign-out, failed migration or rollback.
7. **Roll back safely.** Disable new writes on a mismatch, retain both datasets and export the post-cutover transaction log. Restore to a separate workspace, replay newer accepted sales once and reconcile before reopening. A code rollback must remain compatible with the written format. Restoring yesterday’s snapshot over today's sales is unsafe.

## 4. Backups and reminders people can trust

**Sync** carries current changes between registers and the server. **Backups** preserve history if a deletion, incorrect import or bad edit is synchronized. **Exports** give owners a portable copy. Each needs its own status and timestamp.

- **At the register:** Save each sale and its pending sync entry together. Retry on reconnect, reopening the app and while active. Surface the number awaiting upload and the oldest pending sale. Request persistent storage where supported and warn on low space. If a write fails, retain the cart, stop checkout and say what failed.
- **At the server:** Schedule encrypted, versioned snapshots of received data independently of the browser. Separate each shop and restrict restore, export and deletion to authorized roles. Include files or explicitly inventory their versioned storage. Keep a separate protected copy with independent access. A proposed retention policy is 30 daily and 12 monthly copies, subject to cost and applicable retention requirements.
- **At Atlas:** Check actual plan coverage. [Free-tier backups](https://www.mongodb.com/docs/atlas/backup/cloud-backup/free-cluster-backup/) are an optional preview with limited history. For paying shops, evaluate [dedicated snapshots and point-in-time recovery](https://www.mongodb.com/docs/atlas/backup/cloud-backup/dedicated-cluster-backup/). Verify that backups run and restore to a separate environment. Do not count a configured schedule as proof of recovery.
- **Restore:** Select a dated version, verify the owner again, validate schema and integrity, restore into staging and preview changes. Take a safety copy of the current shop, preserve pending sales and reconcile before switching. Keep the source snapshot. Log the actor, affected shop, date and outcome. Test recovery on a clean device monthly and before major migrations.
- **Reminders:** Show “Saved on this device”, “3 sales waiting to sync” and “Last verified backup · yesterday 9 pm” separately. Flag failed saves immediately. After 15 minutes of pending sales, show a quiet inline notice. At the owner's chosen closing time, flag unprotected registers. If there is no verified backup in 24 hours, alert the owner. Escalate after 48 hours. Deduplicate, respect quiet hours and clear alerts only on confirmation. Allow an optional weekly encrypted download reminder.
- **Channels:** Begin with in-app status and opt-in email. Keep amounts and customer details out of notifications. A server can flag a missed check-in while the app is closed but cannot read a closed browser’s unsynced sales. [Periodic browser background sync has limited availability](https://developer.mozilla.org/en-US/docs/Web/API/Web_Periodic_Background_Synchronization_API). Never show a green shop-wide status if a register is missing or pending.
- **Pilot targets:** Acknowledge online sales within 60 seconds at the 95th percentile. Measure recovery on a clean machine with a target under one hour. State the recovery window in plain language. With daily snapshots alone, a restore may lose up to a day of server changes. Offline sales remain exposed until copied elsewhere.

## 5. Shop experience

### Landing page and first run

Replace the centered slogan, “Trusted by 2+ users”, repeated sign-in buttons and generic feature tiles with a live sample counter. Lead with **“Scan a product. Print a bill. Know what’s left.”** Let the visitor scan a sample, change quantity and see the bill and remaining stock. Keep demo data isolated from the real shop. Offer **Try a sample sale**, **Create a shop** and **Sign in** as distinct destinations. Remove placeholder links, unverified testimonials, security guarantees and trial or GST claims that the shipped product cannot demonstrate.

Use a recognizable shop awning or receipt mark, an ink-and-paper palette, one accent for the primary action, tabular rupee amounts and restrained motion. Use the same name, type, control sizes and error language on the landing page, login, register and print preview. Onboarding should ask for the shop name, language, receipt details, units and first product. Existing shops should see **Continue this shop** and their last bill, not an empty setup wizard.

### Register, navigation and mobile

- **Desktop:** Start cashiers in Sell and owners in Today. Group navigation into Sell, Stock, Customers, Suppliers, Reports and Settings. Keep labels visible, put add-product and barcode printing inside Stock, and keep search, shop identity and sync status visible everywhere.
- **Counter:** One scan-or-type field, keyboard-friendly results and a pinned cart with a large total. Support walk-in checkout without collecting a phone number. Hold and resume carts after refresh. Record cash, UPI, split or credit explicitly. Keep manual UPI recording distinct from a verified payment. Show cash change, commit the sale, then offer print, reprint, return and next sale. A blocked printer must never trigger another charge.
- **Mobile:** Replace the fixed rail with Sell, Stock, Search and More. Keep the cart total and primary action reachable with one thumb. Use a full-screen cart on small phones, clear back navigation, visible focus, accessible labels and generous touch targets. Verify keyboard-only checkout, Android with a soft keyboard, scanner input and 58/80 mm receipts. Use [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) as the accessibility target.
- **Search:** Open with a visible field or Ctrl/Cmd+K. Prioritize exact barcode, SKU, receipt number or phone, then prefix, shop-specific aliases and tolerant name matches. Example queries include “atta”, “आटा”, “#1042”, a supplier invoice number and “low stock”. Group products, customers, sales, suppliers, purchase bills and actions. Let the result add an item, open a bill, reprint or call up a balance. Respect role permissions before returning results. Explicitly label unavailable online results while offline.
- **Stock and suppliers:** Record opening stock, purchases, sales, returns, damage and adjustments as dated movements with an actor and reason. Show per-product reorder thresholds, expiry where relevant, bulk import with preview and a duplicate report. Match purchases by stable product ID, barcode or approved supplier mapping. Use HSN as a hint. Require human approval of OCR matches, units, quantities and prices before posting a purchase once.
- **Reporting:** Present daily cash and UPI collected, sales, returns, expenses, credit due and discrepancies separately. Explain missing cost prices. Distinguish inventory at cost from expected selling value. Include drill-down to the original receipts. Replace hardcoded receipt branding with a saved shop profile captured at sale time. Have invoice templates reviewed before advertising tax compliance.

Useful product references include [myBillBook’s counter-specific POS flow](https://mybillbook.in/s/features/pos-billing/), [Shopify’s receipt lookup](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/order-management/search-orders), [Shopify's offline limitations](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/selling-offline/offline-features) and [Vyapar's owner-controlled backup option](https://vyaparapp.in/deeplinks).

## 6. Security and engineering gates

- Verify sessions before mounting private data. Use secure HttpOnly cookies with appropriate SameSite and CSRF protections. Revoke sessions on logout and credential reset. Add self-service expiring single-use recovery links, generic request responses, throttling, owner MFA and account-change notifications. Retire unverified reset paths outside isolated test fixtures. See [OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [password recovery](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
- Derive shop membership on the server for every request. Owner controls access, backup, restore and exports. Manager handles stock, purchasing and approved corrections. Cashier can bill and reprint within policy. Test each action against another shop and check local caches on account switch. Require device enrollment and a bounded offline unlock policy for trusted registers. Follow [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).
- Protect bill images with private access, short-lived links, size and type limits and ownership checks. Remove customer information from logs and analytics. Record sensitive actions without passwords, tokens or invoice contents. Scope database credentials separately for production, staging and recovery.
- Use one [IndexedDB transaction](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction) for the sale, counter, stock movement, customer link, cart and outgoing sync entry. Store amounts in paise and quantities in consistent base units. Use a stable sale ID and unique server constraint so retries return the original receipt. Give offline registers distinct series for new receipts. Preserve historic printed numbers. Decide how to resolve offline oversells before adding a second terminal.
- Keep UI, checkout rules and persistence separate. Split large Sell and Parties screens by workflow. Add automated tests for mixed units, rounding, cart recovery, refunds, invoice matching, search permissions and interrupted migrations. Separate staging and production. Run locked installs, dependency audits, JSX lint, tests and a production build in CI.
- Alert operators on database outages, login and reset errors, failed snapshots, queue age, duplicate bill numbers, stock drift and restore failures. Track no customer search text. Pilot search under 200 ms on a typical register with 10,000 products. Check [Core Web Vitals](https://web.dev/articles/vitals) on real devices.

## 7. Where to start in the repository

| Finding | Code to revisit |
| --- | --- |
| Landing claims and repeated destinations | [Landing page](../src/app/page.jsx) |
| Mobile menu state and passive search results | [Header](../src/app/components/layout/Header.jsx) and [Sidebar](../src/app/components/layout/Sidebar.jsx) |
| Portal guard and token handling | [Portal layout](../src/app/portal/layout.jsx) and [AuthContext](../src/context/AuthContext.jsx) |
| Shared storage, swallowed errors, fallback counter | [Storage](../src/utils/storage.js) |
| Separate checkout writes, stock matching and simplified accounting | [AppContext](../src/context/AppContext.jsx) |
| Required phone, printing and fixed shop details | [Sell](../src/app/portal/sell/page.jsx) |
| Missing fields, mismatched browser stores and deletion during restore | [Backup model](../src/models/BackupInventory.js), [restore API](../src/app/api/backup/restore/route.js) and [backup page](../src/app/portal/backup/page.jsx) |

**First acceptance test:** On a disposable copy of a shop, save a bill, disconnect mid-sync, reload the register, reconnect, recover onto a clean device and reprint. Compare the bill ID, printed number, amount, stock and customer history. Repeat the restore. Both attempts must produce one copy of the sale and leave the original backup available.

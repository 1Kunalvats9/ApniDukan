# Updating an existing shop

## Before deploying

- Use Node.js 22.13 or newer and the committed lockfile. Run `npm ci`, `npm audit`, `npm run typecheck`, `npm test` and `npm run build`. The production build compiles the TypeScript offline worker into `public/register-worker.js`. Include generated public assets in deployment. Check that your MongoDB server supports the [Mongoose 9 driver](https://mongoosejs.com/docs/compatibility.html).
- Verify the production project still points to the same MongoDB cluster **and database name** in `MONGODB_URI`. Keep the existing private `JWT_SECRET` for session continuity. If it was exposed or previously used a public default, rotate it and have users sign in again.
- Preserve Cloudinary settings for existing attachments and manual supplier bill uploads. Automated image processing is disabled. The optional legacy transfer endpoint is disabled unless `LEGACY_TRANSFER_USER_ID` is set to the authorized account's MongoDB ID. It also requires `MONGODB_URI2` and a signed-in user. Leave it disabled during a normal update.
- Take a restorable MongoDB snapshot. Separately back up each register's browser profile with the browser closed, including IndexedDB and localStorage. Protect these copies as sensitive customer data. The previous release’s in-app backup omitted accounting and other fields. Do not rely on that export alone.
- Finish open carts and close old tabs before switching versions. Old carts were held in memory. The new release keeps drafts in the current tab where possible. Closing that tab can discard unfinished carts. Use one selling tab per device.

## Deploy and verify

Keep the exact production origin (scheme, hostname and port), browser profile and device. A preview URL has separate browser storage. This upgrade requires no database migration, import, restore or counter reset.

1. Rehearse with a disposable database and sample data on a preview deployment. Verify sign-in, supplier bills, checkout and report downloads.
2. After deployment, compare product counts, stock, sales totals, customer history, expenses, liabilities and the next bill number on each original register before resuming sales. Check supplier records with the same account.
3. If records look missing, pause writes. Check the origin, browser profile, database and credentials first. Do not clear site data, import over existing records or run restore as a diagnostic. Keep snapshots intact. Roll back only to a security-patched build and reconcile any newer sales before restoring data.

Next.js 15 is on [maintenance support](https://nextjs.org/support-policy) through January 31, 2027. Plan the next major upgrade before then.

## Register continuity

- The app reads the existing `apni-dukaan` database and `inventory` store in LocalForage. Products, customers, sales, local parties, `current_bill_number`, `expenses_data` and `liabilities_data` keep their existing names. Opening the register does not rewrite these keys. Where both stores contain rows, the LocalForage list remains active. The raw older list is retained for export and can be reviewed under **Backups → Older data in this browser**.
- A previously unsigned register with data can use **Continue with saved register** on the original browser profile. Signed-in registers keep working locally if the cloud is unavailable. Older storage can be shared by accounts on the same profile. Keep one shop per profile and check ownership before uploading. Do not automatically claim mixed records for one account.
- Load the production site online over HTTPS and open the dashboard on each device. Wait for **Offline ready** before relying on offline reloads. The worker caches static app pages, fonts and scripts. API responses, credentials, shop records and uploaded images stay outside the worker cache. Cloud history, supplier records, new sign-ins and account recovery need a connection. The worker does not force a refresh during a sale. Close old tabs after finishing trading to let a pending release take over.
- Open **Receipt design** before printing. Review the shop name, contact and registration information, set the printer paper width and print a sample. Newly issued receipts default to the BILL- prefix with at least four digits and continue the register counter. Use distinct prefixes for multiple offline registers. Reprints use the saved bill number with the current design. Receipt preferences and reminder schedules are local to the browser.

## Backups and rollback

1. On each register, open **Backups**. Save an encrypted file with a unique passphrase of at least 12 characters. Keep the passphrase separately. Check the file exists outside the device and preview it. A download request alone cannot confirm that the file was saved.
2. Optional cloud copies are limited to 4 MB each. They include supplier records and attachment links. Files can include these records when online. Cloud copies use the signed-in shop and a new `registerbackups` collection. The browser reads each new cloud copy back and decrypts it before showing a verified status. Dashboard reminders can be daily, weekly or off. They do not upload automatically.
3. Compare counts, total sales and the next bill number before switching. Switching never merges sales. A local safety copy and a separate register are written and verified before the active register changes. The next receipt number respects the highest known counter. Supplier and bill archives can be exported separately. Switching does not change live supplier records or restore image files. Original legacy backups remain on the server.
4. Use **Safety copies** to return to a previous workspace. After a switch, older releases cannot see the new workspace. Export and reconcile all subsequent sales before any code rollback. Do not clear browser storage. Browser data can still be lost through device failure or eviction. Retain independent database snapshots and register files.

## Password recovery

The production login page links to `/forgot-password`. A valid sign-in on this browser authorizes a change only for the same account. For a signed-out owner, first confirm the person's identity through a trusted channel. On a trusted administrator machine with the production `MONGODB_URI` and `JWT_SECRET` already in the environment, run the following with the owner's email and the actual production origin.

```sh
node scripts/password-link.mjs owner@example.com https://your-site.example
```

Share the printed URL privately with that owner, including everything after the #. Anyone with the link and email can reset the password for 15 minutes. A successful password change invalidates all outstanding reset links. Previously issued sign-in tokens remain active until expiry. No email is sent automatically.

# Updating an existing shop

## Before deploying

- Use Node.js 22.13 or newer and the committed lockfile. Run `npm ci`, `npm audit` and `npm run build`. Check that your MongoDB server supports the [Mongoose 9 driver](https://mongoosejs.com/docs/compatibility.html).
- Verify the production project still points to the same MongoDB cluster **and database name** in `MONGODB_URI`. Keep the existing private `JWT_SECRET` for session continuity. If it was exposed or previously used a public default, rotate it and have users sign in again.
- Preserve Cloudinary, Vision and Gemini settings for invoice processing. The optional legacy transfer endpoint is disabled unless `LEGACY_TRANSFER_USER_ID` is set to the authorized account's MongoDB ID. It also requires `MONGODB_URI2` and a signed-in user. Leave it disabled during a normal update.
- Take a restorable MongoDB snapshot. Separately back up each register's browser profile with the browser closed, including IndexedDB and localStorage. Protect these copies as sensitive customer data. The in-app backup omits some fields and accounting records, and its restore operation deletes the server copy.
- Finish open carts and close old tabs before switching versions. Carts are held in memory. Avoid concurrent sales in multiple tabs.

## Deploy and verify

Keep the exact production origin (scheme, hostname and port), browser profile and device. A preview URL has separate browser storage. This upgrade requires no database migration, import, restore or counter reset.

1. Rehearse with a disposable database and sample data on a preview deployment. Verify sign-in, supplier bills, checkout and report downloads.
2. After deployment, compare product counts, stock, sales totals, customer history, expenses, liabilities and the next bill number on each original register before resuming sales. Check supplier records with the same account.
3. If records look missing, pause writes. Check the origin, browser profile, database and credentials first. Do not clear site data, import over existing records or run restore as a diagnostic. Keep snapshots intact. Roll back only to a security-patched build and reconcile any newer sales before restoring data.

Next.js 15 is on [maintenance support](https://nextjs.org/support-policy) through January 31, 2027. Plan the next major upgrade before then.

## Password recovery

The production login page links to `/forgot-password`. A valid sign-in on this browser authorizes a change only for the same account. For a signed-out owner, first confirm the person's identity through a trusted channel. On a trusted administrator machine with the production `MONGODB_URI` and `JWT_SECRET` already in the environment, run the following with the owner's email and the actual production origin.

```sh
node scripts/password-link.mjs owner@example.com https://your-site.example
```

Share the printed URL privately with that owner, including everything after the #. Anyone with the link and email can reset the password for 15 minutes. A successful password change invalidates all outstanding reset links. Previously issued sign-in tokens remain active until expiry. No email is sent automatically.

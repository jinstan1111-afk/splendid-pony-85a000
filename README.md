# Madam Kart Crafts menu and order tracking

## Before publishing

1. Open the deploy preview and submit a test cart. Confirm that the order is `Pending` in **My Orders** when you use the checkout phone number. The Telegram draft is not sent automatically; the customer still sends it to `@madamKartcrafts`.
2. Identity is already invite-only. Open Manage and search for 'Identity'. Invite the shop owner and grant their account the `admin` role. Customers do not need an account. If the invite opens the old live menu before this update is published, open the preview's `/admin/` page with the original `#invite_token=…` fragment still at the end of the address. Keep that link private.
3. Accept the invite and sign in at `/admin/` on the preview. Change the test order's status and confirm that **My Orders** shows the new status. Verify that a signed-out browser cannot view the admin list.

Netlify provisions the managed Postgres database and applies the committed migration before the preview or production deploy becomes available. No database URL, database password, or admin password needs to be added to the repository or site environment. Preview orders are isolated and do not carry over to production. Only orders placed through the upgraded menu are tracked; existing Telegram conversations are not imported.

## Local checks

Start `netlify dev --port 8889`, then run `env -u NETLIFY_DB_URL netlify db migrations apply` in a second terminal to apply the migration to the local database. The public order flow can be tested there; test Identity invitations and real admin sessions on the deploy preview.

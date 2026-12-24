# Database

Run these files in the Supabase SQL editor, one by one and in this order. New files are not applied automatically, also not on deploy.

| File | What it adds |
| --- | --- |
| `001_schema.sql` | Groups, members and transactions, locked by row level security, and the functions that access them |
| `002_currency.sql` | Expenses in foreign currencies |
| `003_auth_history.sql` | Group owners, archiving, new group links and the history of changes |
| `004_settlement.sql` | Category for transfers recorded from suggested payments |
| `005_group_color.sql` | Group color |
| `006_limits.sql` | Length and amount limits, matching `src/lib/limits.ts` |
| `007_versions.sql` | Group versions, so that the app downloads a group only when it has changed |
| `008_member_rename.sql` | Renaming members |
| `009_categories.sql` | Custom expense categories |
| `010_invites.sql` | Moving groups to another device with a short code |
| `011_cash.sql` | Cash withdrawals in a foreign currency |
| `012_member_iban.sql` | IBAN of members for settling up |
| `013_hardening.sql` | Stricter checks and limits, fewer rights for anonymous users, indexes |
| `014_photo_thumb.sql` | Position of the group photo thumbnail |
| `015_group_order.sql` | The same group order on all devices of one account |

## Upgrading an existing database

From `007` on, the app also works before a file has been applied. Only the related feature is missing:

- `007`: the app downloads whole groups on every check
- `008`, `009`, `012`: saving a new name, categories or an IBAN ends with a notice
- `011`: the server rejects withdrawals, which stay among the unsaved changes on the device
- `014`: the thumbnail is always taken from the center of the photo
- `015`: the group order is remembered only on the device

Run the verification queries from the header of `013_hardening.sql` before applying it.

## Sign-in email

The template for the sign-in link is in [`email-templates/magic-link.html`](email-templates/magic-link.html).

<p align="center">
  <img src="public/icon.svg" width="88" alt="Kwit logo">
</p>

<h1 align="center">Kwit</h1>

<p align="center">
  Free, open source app for splitting group expenses.<br>
  Restaurant bills, foreign cash and trips, with no account needed for group members.
</p>

<p align="center">
  <a href="https://kwit-split.vercel.app"><b>Open the app</b></a> ·
  <a href="https://kwit-split.vercel.app/demo"><b>Try the demo</b></a> ·
  <a href="https://kwit-split.vercel.app/en"><b>Product page</b></a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-157a57" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Next.js-16-16231d" alt="Next.js 16">
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Supabase-Postgres-3ecf8e" alt="Supabase Postgres">
</p>

![Four Kwit screens: group list with the total balance, balances as bubbles with suggested payments, a new expense, and a trip overview by category](docs/images/screens.png)

> [!NOTE]
> The app and the product page are available in English and Slovak. The app follows your browser language, and you can change it in Profile.

## Features

**Expenses**
- Split equally, by exact amounts, percentages or weights, always adding up to the cent
- Shared items on one bill, such as water or a tip, divided only among the people who had them
- Several payers for one expense and a calculator built into the amount field
- Custom categories for each group

**Money**
- Expenses in foreign currencies with the current exchange rate, which you can override
- ATM withdrawals: Kwit uses the real rate including the fee and tracks how much cash is left
- Suggested payments that settle the group, using the fewest possible transfers for up to 16 people with open balances
- IBAN and QR code payments ([PAY by square](https://www.bysquare.com), supported by Slovak banking apps)

**Groups**
- Members join through a secret link and pick their name, without signing up
- Switch between your own share and the whole group
- History of changes, trip overviews by category, CSV export and a summary table you can paste into Excel
- Installable as an app, and new expenses can be added offline

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, plain CSS |
| Backend | Supabase: Postgres functions and email magic links |
| Offline | Custom service worker, local copy of the data and a queue of unsent changes |
| Testing | Vitest, ESLint |
| Hosting and monitoring | Vercel, Speed Insights, Sentry |

## Getting started

You need Node.js 22 (22.12 or newer) or 24, and a free [Supabase](https://supabase.com) project.

1. Clone the repository and install the dependencies:

   ```bash
   git clone https://github.com/Onddrej/kwit.git
   cd kwit
   npm install
   ```

2. In the Supabase SQL editor, run the files from [`supabase/`](supabase/) in order, from `001` to `015`. What each one does is described in [supabase/README.md](supabase/README.md).

3. Create `.env.local` with the values from your Supabase project settings:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

   Both values are public by design. Access is controlled by the database functions.

4. In Supabase, open **Authentication → URL Configuration** and add `http://localhost:3000/profile` to the redirect URLs, so that sign-in links work locally.

5. Start the app at http://localhost:3000:

   ```bash
   npm run dev
   ```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm test` | Run the unit tests |
| `npm run lint` | Run ESLint |

## How it works

### Data and sync

Supabase is the source of truth. The browser keeps a local copy ([`src/lib/store.ts`](src/lib/store.ts)), so screens open without waiting for the network and work offline.

- **New expenses and transfers** are saved locally first and sent from a queue once the server is reachable. If the server rejects a change, it moves to a list of unsaved changes where the user can retry or discard it. Nothing is dropped silently.
- **Edits and deletions of sent entries, members and group settings** need a connection and are applied locally only after the server confirms them. An old offline edit can therefore never overwrite someone else's newer change.
- **Updates from others** are detected by a small version check every 15 seconds. A whole group is downloaded only when its version has changed.

### Security

- Every table has row level security enabled with no policies, so the public key cannot read or write tables directly. All access goes through Postgres functions that verify the group's secret link.
- Anyone with a group's link can view and edit that group. The owner can generate a new link at any time, which invalidates the old one.
- Creating, archiving and deleting groups requires signing in with an email link.
- A Content Security Policy limits the app to its own origin, Supabase, Sentry and the exchange rate service.

### Project structure

```text
src/app/                  Routes: app screens, demo, and the product page (/en, /o-kwite)
src/components/           UI components and their styles
src/components/landing/   Product page, one component for both languages
src/lib/                  Splitting, balances, sync, currencies and their tests
src/lib/i18n/             App texts in Slovak and English
public/sw.js              Service worker
supabase/                 Database migrations and the sign-in email template
```

When you add a new app screen, also add it to `ROUTES` in [`public/sw.js`](public/sw.js), otherwise it will not open offline.

## Deploying your own copy

Kwit runs on any host that supports Next.js. On Vercel, import the repository and set the two environment variables from above. Then change these values, which point to the original project:

- `SENTRY_DSN` in [`src/lib/sentry.ts`](src/lib/sentry.ts) and the Sentry organization in [`next.config.ts`](next.config.ts), so that errors are reported to your account
- the Supabase URL and key in [`.github/workflows/keepalive.yml`](.github/workflows/keepalive.yml), which keeps a free Supabase project from being paused
- `metadataBase` in [`src/app/layout.tsx`](src/app/layout.tsx), used for link previews

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/Onddrej/kwit/issues). For code changes, open a pull request and make sure that `npm test` and `npm run lint` pass. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org). Code comments are mostly in Slovak, but English is fine too.

## License

Released under the [MIT License](LICENSE).

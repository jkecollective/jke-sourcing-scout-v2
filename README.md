# JKE Sourcing Scout v2

A mobile-first reseller sourcing and listing workspace built for JKE Collective. It helps identify thrift finds, research eBay competition, make buy decisions, save closet inventory, generate cross-platform listing copy, and evaluate buyer offers.

## Features

- Dashboard with closet counts, listed/sold totals, inventory value, ready-to-list items, cross-list needs, and recent items.
- Mobile Safari and desktop camera/photo upload with client-side resizing and preview.
- OpenAI Vision identification for clothing, electronics, drinkware, sporting goods, toys, home goods, and other resale items.
- Server-side eBay OAuth and Browse API integration for active competition, price statistics, and sample listings.
- Honest sold-data behavior: the app says sold/completed data is unavailable when the configured API cannot provide it.
- BUY / MAYBE / PASS scoring.
- localStorage closet with editing, deletion, statuses, platform checklist, and platform prices.
- Listing generator for eBay, Depop, Mercari, Poshmark, and Vinted.
- Depop output includes exactly five hashtags and stays under 1,000 characters.
- Copy buttons for every generated title and description.
- Offer assistant with ACCEPT / COUNTER / DECLINE guidance.
- Saved pricing, fee, shipping, profit, and ROI settings.

## Local Setup

1. Install Node.js 20 or newer and pnpm.
2. Clone the repository.
3. Install dependencies:

```bash
pnpm install
```

4. Copy the environment example:

```bash
cp .env.example .env.local
```

5. Add any available credentials to `.env.local`.
6. Start the development server:

```bash
pnpm dev
```

7. Open `http://localhost:3000`.

## Environment Variables

```text
OPENAI_API_KEY=
EBAY_CLIENT_ID=
EBAY_CLIENT_SECRET=
```

All API credentials are read only in server routes. Do not place secrets in variables prefixed with `NEXT_PUBLIC_`.

**Never expose or commit `EBAY_CLIENT_SECRET`.** The included `.gitignore` excludes `.env` and `.env.local`.

## OpenAI Vision

The scan route requires an uploaded image and uses `OPENAI_API_KEY` only on the server. Missing keys and failed API requests produce clear user-facing setup errors; the app does not silently substitute a guessed clothing result.

## eBay Research

The eBay route exchanges the client credentials for an application token only on the server. Browse API results are labeled **Active Market Data** and include active listing count, price range, average, median, and sample listings. It does not fabricate sold/completed data; the UI explicitly states, "Sold comps unavailable from current API route."

## Vercel Deployment

1. Push the repository to GitHub.
2. Import the repository at [vercel.com](https://vercel.com).
3. Vercel should detect Next.js automatically.
4. Add `OPENAI_API_KEY`, `EBAY_CLIENT_ID`, and `EBAY_CLIENT_SECRET` under Project Settings > Environment Variables.
5. Deploy.
6. Open the Vercel URL on iPhone Safari and use Add to Home Screen if desired.

## Data Storage

Closet items and settings currently use browser localStorage. This is convenient for a first version but is tied to that browser/device and can be cleared. A future upgrade can move data to Supabase or Firebase for login, syncing, backups, and multi-device access.

## Verification

```bash
pnpm lint
pnpm build
```

## Future Upgrades

- Supabase/Firebase authentication and cloud closet storage.
- JKE Collective Resale OS / Google Sheets export.
- Brand database and BOLO list.
- Barcode scanning.
- Stronger eBay research integrations when sold-data access is available.

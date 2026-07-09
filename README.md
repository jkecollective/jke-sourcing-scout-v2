# JKE Sourcing Scout v2

Mobile-first sourcing decision app for Goodwill bins, thrift stores, and resale scouting.

The app is focused on one job: take/upload item photos or type a manual search, identify the item, research eBay market data, estimate profit/ROI, and return a fast BUY / MAYBE / PASS decision.

## Features

- Fast Scan / Bins Mode with mobile camera upload.
- Multiple photos per item: whole item, brand tag, size tag, style/SKU/model tag.
- Client-side image resizing/compression before OpenAI calls.
- Optional AI Vision. Turn AI off in Settings for manual-search-only mode.
- General resale item identification, not just clothing.
- Supports clothing, shoes, hats, bags, accessories, drinkware, electronics, headphones, sporting goods, golf gear, toys, home goods, and miscellaneous thrift finds.
- Server-side eBay OAuth using production client credentials.
- eBay Browse API active listing research with sample comp links.
- Honest sold-comp handling. The app does not fake sold data.
- Manual sold-comp fallback when official sold data is unavailable, with price, condition, and notes for each sold comp.
- Settings toggle for Active-only mode or Manual sold comps mode.
- Sourcing decision card with expected resale price, fees, shipping, cost, net profit, ROI, sell-through, max buy price, score, and reasons.
- Saved scan history with edit-style actions: delete, rescan, mark purchased, export notes.
- Settings for default cost, fee percent, target ROI, minimum profit, shipping, buyer-paid shipping, and AI on/off.

## Local Setup

1. Install Node.js 20 or newer and pnpm.
2. Clone this repository.
3. Install dependencies:

```bash
pnpm install
```

4. Copy the environment example:

```bash
cp .env.example .env.local
```

5. Add your keys to `.env.local`.
6. Run locally:

```bash
pnpm dev
```

7. Open `http://localhost:3000`.

## Environment Variables

```text
OPENAI_API_KEY=
OPENAI_VISION_MODEL=gpt-4.1-mini
EBAY_CLIENT_ID=
EBAY_CLIENT_SECRET=
```

All secrets are read only in server routes. Do not put secrets in `NEXT_PUBLIC_` variables.

Never expose or commit `EBAY_CLIENT_SECRET`. The `.gitignore` excludes `.env`, `.env.local`, `.next`, `.vercel`, and `node_modules`.

## OpenAI Notes

OpenAI API billing is separate from a ChatGPT subscription. If you see an insufficient quota error, add billing or credits in OpenAI Platform, then redeploy if the key was changed.

To reduce cost:

- Photos are resized/compressed before upload.
- Scan results are cached in localStorage.
- AI can be disabled in Settings.
- Manual text can be used instead of vision.

## eBay Notes

The app uses the official eBay OAuth client credentials flow and Browse API active listing search.

Active listing data is not the same as sold comps. Active prices are asking prices, not confirmed sale prices.

The current implemented official eBay route is Browse API active search, so the UI labels it **Active Market Data** and shows:

- active listing count
- active price range
- average active price
- median active price
- sample active comp links

Sold/completed comps are only shown if a real sold source is available. The app does not label active listings as sold listings. If sold comps are unavailable from the current API route, the app clearly says:

```text
Sold comps unavailable from current API route.
```

Use **Manual Sold Comps mode** when you manually find real sold results. Enter 3-10 sold comps with:

- price
- condition
- notes

Those manual sold prices calculate average sold, median sold, low sold, high sold, and sell-through estimate when active count is available. The BUY / MAYBE / PASS card then uses sold prices instead of active asking prices.

## Vercel Deployment

1. Push this repo to GitHub.
2. Import the repo into Vercel.
3. Add these environment variables in Vercel Project Settings:
   - `OPENAI_API_KEY`
   - `OPENAI_VISION_MODEL` optional
   - `EBAY_CLIENT_ID`
   - `EBAY_CLIENT_SECRET`
4. Deploy.
5. Open the Vercel URL on iPhone Safari.

## Data Storage

Saved scans, settings, and cached scan results use browser localStorage. This is simple and fast for a first sourcing tool, but it is device/browser-specific. A future version can move history to Supabase, Firebase, or the JKE Collective Resale OS spreadsheet.

## Verification

```bash
pnpm lint
pnpm build
```

## Future Upgrades

- Cloud synced scan history.
- Brand database / BOLO list.
- Google Sheets export.
- Barcode scan.
- Deeper eBay APIs if sold-data access becomes available.

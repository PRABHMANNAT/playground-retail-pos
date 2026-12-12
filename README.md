# Playground Retail POS

**Full-stack point of sale and multi-store inventory for specialty retail.**

Next.js and React · [TypeScript business rules](operations.ts) · [Python ledger audit](scripts/audit_ledger.py)

Prabhmannat built Playground Retail POS as a freelance portfolio project around Sydney Cigar House’s retail operations brief. The app brings in-store sales, stock across three locations, online order allocation, catalogue pricing and end-of-day settlement into one workspace.

[**Open the interactive demo**](https://playground-product-inventory-demo-c.vercel.app) · [Explore the workflows](#workflows) · [Run the full stack locally](#run-locally)

![Store overview showing daily sales, stock on hand, transfers and open exceptions across three stores](docs/screenshots/overview.webp)

## Workflows

| App page | What it handles |
| --- | --- |
| **Overview** | Compare in-store and online sales over 7 or 30 days. Spot low stock, transfers in transit and settlement exceptions. |
| **Point of sale** | Search or scan a SKU or barcode, sell singles or boxes, and deduct the right number of units from the selected store. The register records simulated card and cash payments. |
| **Stock by store** | Compare on-hand, reserved and available units. Find products below their location’s minimum and export stock balances. |
| **Transfers** | Preview both stores’ balances, dispatch stock from the sending store and add it to the receiving store when staff confirm receipt. |
| **Stocktakes** | Count singles and boxes separately, review the resulting variance and enter a reason for an adjustment. |
| **Products & pricing** | Maintain product classifications, pack sizes and SKUs. Preview bulk price changes by percentage or fixed AUD amount, then review each change before publishing. |
| **Online orders** | Reserve stock for a paid order, deduct it on dispatch or release it when the order is refunded. |
| **Reconciliation** | Compare register sales with counted cash and EFTPOS batches, investigate variances and export the daily report. |
| **Integrations** | Explore a simulated Cin7 inventory connection, website price mismatches, EFTPOS settlements and receipt email retries. |
| **Activity log · Staff guide** | Review and export actions from the shift. Follow opening and closing checklists and practise common workflows. |

## Screenshots

Click any screenshot to open the full-size view. All screens use sample data.

| Register | Inventory by location |
| --- | --- |
| [![Register with barcode lookup, single and box options and a two-item sale](docs/screenshots/point-of-sale.webp)](docs/screenshots/point-of-sale.webp) | [![Stock table showing availability across Market City, Bondi Junction and Strand Arcade](docs/screenshots/stock-by-store.webp)](docs/screenshots/stock-by-store.webp) |
| **Store-to-store transfers** | **Stocktakes** |
| [![Transfer form previewing stock at the sending and receiving stores](docs/screenshots/transfers.webp)](docs/screenshots/transfers.webp) | [![Stocktake history and product counts](docs/screenshots/stocktakes.webp)](docs/screenshots/stocktakes.webp) |
| **Bulk pricing** | **Online order allocation** |
| [![Bulk pricing dialog previewing a five percent increase on singles and boxes](docs/screenshots/products-and-pricing.webp)](docs/screenshots/products-and-pricing.webp) | [![Order list with reserved units, allocation history and dispatch controls](docs/screenshots/online-orders.webp)](docs/screenshots/online-orders.webp) |
| **Daily reconciliation** | **Cin7 and channel integrations** |
| [![Reconciliation page showing a 48 dollar EFTPOS variance at Bondi Junction](docs/screenshots/reconciliation.webp)](docs/screenshots/reconciliation.webp) | [![Simulated connections for Cin7, online store, EFTPOS and receipt email](docs/screenshots/integrations.webp)](docs/screenshots/integrations.webp) |
| **Activity log** | **Staff guide** |
| [![Searchable shift activity with export controls](docs/screenshots/activity-log.webp)](docs/screenshots/activity-log.webp) | [![Store shift checklist and practice workflows](docs/screenshots/staff-guide.webp)](docs/screenshots/staff-guide.webp) |

## Try four workflows

1. **Stock by store → Transfers.** Find `MON-002`, send 15 units from Bondi Junction to Market City, then receive the transfer. Market City’s available balance moves from 2 to 17 after receipt.
2. **Products & pricing → Adjust prices.** Select a few SKUs and preview a 5% increase for singles and boxes. Stage the updates, then open each pending change to review and publish it.
3. **Point of sale.** At Market City, enter `RYJ-002-B25` and press Enter. Complete the simulated card sale to see the receipt and the 25-unit stock deduction.
4. **Reconciliation → Investigate.** Open Bondi Junction’s $48 variance, apply the simulated late payment and settle the register.

## Architecture

| Layer | Implementation |
| --- | --- |
| **Frontend** | Next.js App Router and React 19, with Recharts for the dashboard and Lucide for interface icons. |
| **Backend** | A Next.js Route Handler on the Node.js runtime exposes the shop ledger at `GET /api/shop` and processes updates at `POST /api/shop`. The server saves the versioned ledger locally in `.data/shop.json`. |
| **Business rules** | Shared TypeScript logic validates stock reservations, transfers, pack conversions, price changes and settlements. Prices are handled in integer cents. Version checks reject stale writes. |
| **Hosted demo** | The Next.js deployment on Vercel runs business rules in the browser and persists each visitor’s ledger in IndexedDB. |
| **Tests** | Node’s test runner covers overselling, repeat receipts, pricing review, cash and card variances, and sales reporting. |

### Demo and deployment scope

This repository implements the full frontend and backend for a sample retail shift. The public build uses fictional records and simulated Cin7, online store, payment and email events. It opens directly into the manager workspace. A live rollout requires real service credentials and connectors, staff access controls and shared production storage.

## Run locally

Use Node.js 22.18 or later.

```bash
git clone https://github.com/PRABHMANNAT/playground-retail-pos.git
cd playground-retail-pos
npm ci
npm run dev
```

Open [http://localhost:8000](http://localhost:8000). Run `npm test` for the rule tests and `npm run typecheck` to check the TypeScript code. To run a local production build, use `npm run build` followed by `npm start`. **Reset demo** restores the sample shift and replaces the ledger for everyone using that local API.

### Audit a saved ledger

From the repository root, run `python scripts/audit_ledger.py` to check the local ledger for over-reserved stock, invalid stock records and closed registers with unmatched tenders. Pass a path as the first argument to audit an exported copy of `.data/shop.json`.

### Deploy the browser demo

Import the repository root into Vercel. The included [Vercel configuration](vercel.json) selects Next.js and sets `NEXT_PUBLIC_SHOP_STORAGE=browser` at build time, so no dashboard environment variables are required. The hosted build stores each ledger in IndexedDB and disables the file-backed API. For a local preview of browser storage, put `NEXT_PUBLIC_SHOP_STORAGE=browser` in `.env.local` and run `npm run dev`.

## Ownership

[Prabhmannat](https://github.com/PRABHMANNAT) created, owns and maintains the Playground Retail POS frontend and backend. The project source is publicly available. A reuse license has yet to be published. Sydney Cigar House branding appears in the demo, and third-party dependencies retain their own licenses.

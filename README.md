# Playground Retail · Sydney Cigar House demo

Run with Node.js 22 or later. From the repository root run `npm ci` and then `npm run dev`. Open [localhost on port 8000](http://localhost:8000). Run `npm test` to check the inventory and settlement rules.

This is a single-shift demonstration with fictional product, pricing, stock and transaction records. The stores follow the [Sydney Cigar House listing](https://au.indeed.com/viewjob?jk=f027fd2e70c69322). The Node server stores changes in `.data/shop.json` on this computer. Cin7, the online store, payments and email use simulated events. The app opens as a store manager with no login.

## Vercel demo

Import this repository in Vercel with the repository root as the project directory. The included `vercel.json` builds the static Vite version with `npm run build:vercel` and serves `dist-vercel`. It requires no database, secrets or environment variables. To preview that build locally, run `npm run build:vercel` followed by `npx vite preview --outDir dist-vercel`.

The hosted demo runs the same stock, pricing and settlement rules in the browser. IndexedDB persists changes across reloads on the same browser profile and site. Separate visitors get independent demo ledgers. Resetting affects that profile on that site, including other tabs.

## Five-minute walkthrough

1. In **Overview**, open the Bondi Junction payment mismatch. Apply the missing $48 capture, settle the register and check the updated totals.
2. In **Stock by store**, find MON-002. Market City has four on hand, two reserved. Send 15 from Bondi Junction. Open **Transfers**, receive that transfer and check the available balance of 17.
3. In **Point of sale**, use Market City. Enter RYJ-002-B25 and press Enter. Complete the card sale. Check the receipt, the 25-unit deduction and the new settlement total.
4. In **Products & pricing**, change a pack price. Review the conversion and publish. In **Online orders**, simulate a paid order and dispatch it to see the reservation become a stock movement.
5. In **Integrations**, review and retry the two exceptions. Open **Activity log** for a downloadable record. **Staff guide** has store checklists and practice workflows.

Use **Reset demo** to restore the original sample shift. On the local Node server, this resets the ledger for everyone connected to it.

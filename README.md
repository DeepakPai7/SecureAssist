# CivicFlow / IdentityVault

A secure government-form autofill prototype. Users keep their identity details in
a vault, and a Chrome extension fills them into badly built government portals.
The user always reviews and submits, and always types the OTP themselves.

## What is in this repo

| Path | What it is |
| --- | --- |
| `app/page.js` | Phase 1 — **User Profile Vault** dashboard (form, sidebar, documents, localStorage) |
| `contracts/IdentityVault.sol` | Phase 2 — Solidity contract mapping wallet → IPFS hash |
| `lib/ipfs.js`, `app/api/ipfs/route.js` | Phase 2 — Pinata upload through a server route (JWT stays server-side) |
| `lib/identityVault.js` | Phase 2 — ethers.js: connect MetaMask, upload to IPFS, call `setIdentityHash` |
| `extension/` | Phase 3 — Manifest V3 extension (`manifest.json`, `popup.html`, `popup.js`, `content.js`) |
| `mock-portal.html` | Phase 4 — intentionally ugly voter ID portal with terrible IDs for testing |
| `app/civicflow/page.js` | Standalone split-screen demo of the whole flow (no extension needed) |

## Run the web app

```bash
npm install
npm run dev
```

- Vault dashboard: <http://localhost:3000>
- **CivicFlow split-screen demo:** <http://localhost:3000/civicflow>

The vault saves to `localStorage` under `identityVault.profile`. Nothing is sent
anywhere until you press “Back up to IPFS + chain”.

### Optional: blockchain backup

1. Deploy `contracts/IdentityVault.sol` with Remix (Polygon Amoy or any EVM testnet).
2. Copy `.env.example` to `.env.local` and fill in:
   - `PINATA_JWT` — from <https://app.pinata.cloud/developers/api-keys>
   - `NEXT_PUBLIC_CONTRACT_ADDRESS` — the deployed contract address
3. Restart `npm run dev`, connect MetaMask, then use **Back up to IPFS + chain**.

Only the IPFS CID is stored on-chain. This prototype uploads the profile JSON
unencrypted to IPFS — add client-side encryption (for example AES-GCM with a key
derived from the wallet signature) before using real data.

## Test the Chrome extension

1. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**,
   and select the `extension/` folder.
2. Open the web app and click **Copy profile JSON for the extension**.
3. Open the extension → **Extension profile** → paste the JSON → **Save profile**.
4. Open `mock-portal.html` in Chrome (for `file://` pages, enable
   **Allow access to file URLs** on the extension's details page).
5. Click the extension → **Autofill Form**.

Field matching uses id / name / placeholder / label / table-cell text heuristics, so
`txt_fname_99`, `dob_val_abc`, `aadhaar_form_v2` and `mobNo_txt_x` are recognised.
The extension fills text inputs, selects and textareas only — it never clicks
Submit and never touches OTP fields. It also refuses to overwrite fields the user
already filled.

If the portal was already open before you loaded the extension, reload it (the
popup will also try to inject `content.js` on demand).

## Security notes

- This is a prototype. Do not enter real Aadhaar/PAN data into the public demo.
- The `localStorage` vault is not encrypted; encryption happens conceptually at
  the IPFS/chain step.
- `PINATA_JWT` is read only by the API route, never exposed to the browser.
- Keep submissions human: the extension deliberately has no submit capability.

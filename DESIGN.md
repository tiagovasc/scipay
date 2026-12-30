# From an invoice to a cost estimate

A cross-chain quote can be successful while a recipient still has trouble matching a deposit to an invoice. Treat a price estimate, a finalized transfer and a merchant credit as three separate facts. SciPay only covers the estimate and local invoice checks.

## What runs here

| Part | Responsibility |
| --- | --- |
| [invoice.py](invoice.py) | Match one exact QR URI, convert decimal strings to integer SCI units and check the time window. |
| [scipay.py](scipay.py) | Expose a JSON command for automation. No UI, wallet connection or history writes. |
| [server.py](server.py) | Serve an allowlist of assets on loopback, validate QR images and request optional estimates. |
| [app.js](app.js) | Display the four-step simulation, check preview budgets and store sample receipts locally. |

The browser defaults to 0.46 USDC per SCI plus a fictional 0.02 USDC fee. The AI agent's offline check returns no price. Only the explicit demo command returns a fictional CLI estimate.

## How a separate execution implementation works

There is no single account SDK behind this design. A reference execution flow uses the following components. They are **outside this repository** and are not dependencies of the preview.

| Task | Component |
| --- | --- |
| Select Polygon and request approval or deposit | Rabby's browser provider |
| Check the Relay order and recovered solver address | Python `eth-account` |
| Quote Polygon USDC to native SOL | Relay HTTP API |
| Generate a separate Solana keypair, build messages and sign | Python `solders` |
| Protect the key on Windows | Windows Data Protection API (DPAPI) |
| Price an exact-output purchase | Raydium HTTP API |
| Simulate transactions and check finalized balances | Solana JSON-RPC |

A separate signer is still a real account. Locally protected keys can persist and balances can remain after a payment. A wallet can also change fee settings before signing. An estimate or a limit displayed in a browser cannot enforce the final signed gas parameters.

## Adapt the pattern

1. Confirm the recipient, chain, token mint and decimals independently. Define a new validator for the new invoice format. Keep the existing validator strict.
2. Identify which fields the QR actually encodes. Keep the original issue time and exact amount separate if the merchant supplies them elsewhere.
3. Price the required output first. Budget network fees and temporary deposits separately. A fixed input quote can deliver less than a merchant requires.
4. Test wrong networks, other tokens with the same symbol, extra URI fields, stale timestamps, duplicate submissions and provider outages. Never retry a payment based on a missing site credit.

The current preview accepts a positive amount below 1,000 SCI with up to eight fractional digits. The window is 450 seconds from issue. A live estimate lasts up to 30 seconds, with a 4.10 USDC and 0.10 POL preview budget. Provider failures return an error. The external services may change their terms or availability.

## Testing

```sh
python -B -m unittest -v
node --check app.js
node --check art.js
```

Use Node 22 or later for the optional JavaScript checks. The Python tests generate synthetic QR images, use an in-memory database and mock live providers. No wallet or live invoice is needed.

Keep the local server on loopback. Before sharing changes, inspect the staged files, author metadata and commit history. Never include a local database, screenshot, private key, wallet configuration or real invoice.

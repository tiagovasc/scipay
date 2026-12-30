# <img src="mark.svg" width="32" height="32" alt=""> SciPay

**Check a Sci-Net invoice and estimate its cost in Polygon USDC.** Use the local web app or let an AI agent read the results as JSON.

[Quick start](#quick-start) · [How it works](#how-it-works) · [Under the hood](#under-the-hood) · [CLI and AI agents](#cli-and-ai-agents) · [Tech stack](#tech-stack) · [Privacy](#privacy)

![SciPay checkout showing 3.815 USDC on Polygon for 8.25000000 SCI on Solana, with the four payment steps above the form](checkout.jpg)

*The checkout uses the [sample amounts](#quick-start) shown below. The public app never moves funds.*

## Why SciPay?

You have USDC on Polygon. Sci-Net gives you eight minutes to send exactly **8.12345678 SCI** on Solana. You want to know whether the QR points to the right token, how much USDC you would need, and whether you still have time.

A typical swap starts with how much you want to spend. This invoice fixes how much the recipient must **receive**. Even rounding to `8.12 SCI` would leave it short by `0.00345678 SCI`.

SciPay works backward from the invoice. You can check the route before installing Phantom, connecting a wallet or moving funds across chains.

> [!IMPORTANT]
> **This is a payment preview.** QR checks and optional live quotes are real. Wallet selection, approval, bridging, swapping and sending are simulated. SciPay cannot pay an invoice or confirm that Sci-Net credited it.

## Quick start

Clone the repository or choose **Code → Download ZIP** and extract it. Open a terminal in the project folder. With **Python 3.12**, you can run the demo offline without installing any packages or setting up API keys.

```sh
python scipay.py demo
```

The built-in demo uses a fictional rate of 0.46 USDC per SCI. The example below breaks down its JSON result.

| Item | Demo value |
| --- | ---: |
| Exact amount for the recipient | 8.25000000 SCI |
| Swap value at the sample rate | 3.795000 USDC |
| Relay fee | 0.020000 USDC |
| **Total including the Relay fee** | **3.815000 USDC** |
| Polygon gas, paid separately | 0.0401 POL |

### Run the web app

Create a virtual environment and install the dependencies. On Windows, use `.venv\Scripts\Activate.ps1` in PowerShell in place of the `source` command.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python server.py
```

Open [SciPay on your computer](http://127.0.0.1:18778/). Try the sample first or select **Import QR**.

| Step | What you do | What happens |
| --- | --- | --- |
| 1 · Invoice | Paste or upload a QR, then enter the exact amount and original issue time. | SciPay checks the recipient and SCI token address and starts the countdown. |
| 2 · Wallet | Choose Rabby or the browser wallet. | The preview shows the Polygon side of the payment without contacting an extension. |
| 3 · Review | Check the SCI amount, USDC total, gas and recipient. | You can inspect the full destination address and token mint. |
| 4 · Pay | Select **Simulate payment**. | Watch the approval, bridge, swap and transfer in order. Activity saves a simulated receipt. |

The browser starts with sample prices. For a current estimate, open **Settings**, enable **Live estimates**, then select **Get live estimate**.

## How it works

The diagram shows the proposed payment route. The quote calculation runs in the opposite direction.

```mermaid
flowchart LR
    A["USDC on Polygon"] -->|Relay bridge| B["SOL on Solana"]
    B -->|Raydium swap| C["Exact SCI amount"]
    C -->|Direct transfer| D["Sci-Net"]
```

1. **Check the invoice.** SciPay decodes one QR locally and compares the full Solana URI with the [configured recipient and mint](invoice.py). A mint is the address that identifies a particular token. The QR contains neither the amount nor the issue time, so you supply both from the invoice.
2. **Price the exact SCI amount.** SciPay converts `8.12345678 SCI` to `812345678` integer units. It asks Raydium how much SOL the specified pool needs to deliver that exact output.
3. **Account for Solana costs.** SciPay looks up the deposits required for two token accounts and adds a reserve for the swap and transfer fees. This estimates the SOL needed up front.
4. **Price the bridge.** Relay estimates how much USDC on Polygon would deliver that SOL. The USDC total already includes Relay’s fee. Polygon gas is shown separately in POL.

### Under the hood

Follow one invoice through [`scipay.py check`](scipay.py). The QR tells SciPay **who** should receive **which token**. You tell it **how much** and **when the invoice appeared**. Keeping those inputs separate matters because two invoices can have identical QR codes and different amounts.

```mermaid
sequenceDiagram
    autonumber
    participant A as User or agent
    participant S as SciPay
    participant R as Raydium
    participant N as Solana RPC
    participant B as Relay

    A->>S: QR image, 8.12345678 SCI, issue time
    S->>S: Parse 812345678 units and check the clock
    S->>S: Match recipient and mint locally
    alt Invalid input or expired invoice
        S-->>A: Stop before any pricing request
    else Offline check
        S-->>A: QR match, exact units, seconds left
    else Live estimate requested
        S->>R: How much SOL buys 812345678 units?
        R-->>S: Pool, quoted input and maximum input
        S->>S: Check pool, both mints and exact output
        S->>N: Query account deposit requirements
        N-->>S: Minimum balances in lamports
        S->>S: Add account deposits and fee reserve
        S->>B: Price that exact SOL amount from Polygon
        B-->>S: USDC total, included fee and POL gas
        S->>S: Check route, limits and time again
        alt Quote usable
            S-->>A: Cost breakdown and expiry
        else Over budget, late or unavailable
            S-->>A: Stop and report the reason
        end
    end
```

**Why the swap quote alone can leave you short.** The swap needs two token accounts, one for SCI and one for wrapped SOL. Both require deposits before the trade can run. Closing the wrapped SOL account returns its deposit, but the account still needs funding up front.

For a separate worked example, the [pricing test](test_server.py) uses a fictional **8.2 SCI** invoice. A lamport is one billionth of a SOL.

| What the bridge needs to deliver | Lamports |
| --- | ---: |
| Maximum swap input, including a 0.5% buffer on 60,000,000 | 60,300,000 |
| Two account deposits at 750,000 each | 1,500,000 |
| Reserved swap and transfer fees | 279,938 |
| **SOL funding target** | **62,079,938** |

The [pricing code](server.py) asks Relay for **0.062079938 SOL** in this example. The test returns **3.85 USDC** including the 0.02 USDC Relay fee, plus **0.04 POL** for gas. The swap may use less than its maximum. The invoice amount stays fixed.

**Why there are two clocks.** Suppose a 30-second quote arrives with 12 seconds left in the preview window. The CLI gives it at most 12 seconds. If the invoice expires while a provider is responding, the CLI returns an error. Refreshing the price never resets the invoice.

### From a quote to a payment

The public app stops at the estimate. The diagram below shows the [separate execution design](DESIGN.md#how-a-separate-execution-implementation-works) that the interface simulates. A Polygon receipt confirms the deposit. Only a balance check on Solana shows whether the local signer has enough SOL to buy SCI.

```mermaid
flowchart TD
    Q["Verify Relay order, signer and destination"] --> P["Rabby on Polygon<br/>Approve exact USDC if needed, then deposit"]
    P --> D{"Deposit receipt matches?"}
    D -->|No or pending| PD["Inspect the Polygon transaction<br/>Do not deposit again"]
    D -->|Yes| F{"SOL finalized in the<br/>isolated Solana account?"}
    F -->|No| W["Track the existing Relay order"]
    F -->|Yes| B["Simulate exact-output swap<br/>Check SOL ceiling and SCI received"]
    B -->|Checks pass and user confirms| S["Sign swap and verify finalized SCI balance"]
    S --> T{"Exact SCI held and<br/>invoice still open?"}
    T -->|No| H["Stop and reconcile the existing balance"]
    T -->|Yes| X["Simulate a separate SCI transfer<br/>Check recipient and exact increase"]
    X -->|Checks pass and user confirms| Y["Sign, save signature, then broadcast"]
    Y --> Z{"Finalized recipient increase<br/>equals the invoice?"}
    Z -->|Unknown or incorrect| R["Look up the saved signature<br/>Do not send again"]
    Z -->|Yes| C["Check Sci-Net for invoice credit"]
```

| Problem | How the execution design handles it |
| --- | --- |
| The user only has a Polygon wallet | Rabby signs the Polygon transactions. A separate local Solana keypair created with `solders` receives SOL and signs the swap and transfer. That account can retain funds. |
| A quote asks for more access than expected | The execution code checks the signed Relay order and reconstructs the exact USDC approval and deposit instructions. The user still needs to check the wallet’s final gas settings. |
| A swap succeeds but the invoice expires | The purchase and payment are separate. The signer can hold the SCI while the user checks the invoice. |
| The network times out after submission | The app records the Solana signature before broadcast. It can look up the original transaction instead of creating a second payment. |
| The merchant still shows “waiting” | Compare the recipient’s token balance before and after the finalized transaction, then check the site separately. Only Sci-Net can confirm invoice credit. |

For example, the transfer for **8.12345678 SCI** must increase the expected recipient token account by exactly **812345678 units**. A successful bridge receipt proves a different step. Never repeat a transfer based solely on a missing site confirmation.

### Limits

| Check | Behavior |
| --- | --- |
| QR image | One PNG or JPEG up to 5 MB. Unexpected recipients, mints and extra URI fields are rejected. |
| SCI amount | Greater than zero, below 1,000 SCI, up to eight decimal places. Extra precision is rejected. |
| Time | The preview closes after 7 minutes 30 seconds, leaving 30 seconds of the eight-minute invoice window. |
| Live pricing | Estimates last up to 30 seconds. A price refresh keeps the original invoice deadline. |
| Budget | The preview stops above 4.10 USDC or 0.10 POL in estimated gas. These limits cannot control wallet fees. |

## CLI and AI agents

The CLI runs without the web server. Use `describe` to discover the inputs, limits and exit codes.

```sh
python scipay.py describe
```

For a real check, install the packages above. Replace the filename, amount and timestamp with the values from the original invoice. The example timestamp is deliberately expired.

```sh
python scipay.py check --qr invoice.png --amount 8.12345678 --issued-at "2025-01-01T10:15:00+01:00"
```

Add `--live` to request pricing. Use `--qr -` to read image bytes from standard input. Each command returns one JSON object.

<details>
<summary>Example fields from a successful offline check</summary>

```json
{
  "ok": true,
  "command": "check",
  "qr_matched": true,
  "amount_sci": "8.12345678",
  "amount_units": 812345678,
  "seconds_left": 438,
  "estimate": null,
  "preview_only": true,
  "payment_sent": false
}
```

</details>

An offline check returns `estimate: null`. A live result adds the USDC cost, included fee, gas estimate and expiry. In both cases, the amount and time come from you. SciPay cannot independently verify either value.

**Prompt for an agent**

> Read AGENTS.md and use SciPay to check my invoice locally. Ask for the exact SCI amount and original issue time with timezone if either is missing. Report the QR match, full amount and time remaining. Request live pricing only if I ask. Stop after the preview.

See the [agent guide](AGENTS.md) for error handling and [DESIGN.md](DESIGN.md) for adapting the approach to a different token or invoice format.

## Tech stack

| Component | Role |
| --- | --- |
| Python | [JSON CLI](scipay.py), decimal conversion and invoice timing |
| Flask and Werkzeug | [Local web server](server.py) and API |
| OpenCV and NumPy | [Local QR decoding and validation](invoice.py) |
| HTML, CSS and JavaScript | [Four-step checkout](app.js), light and dark themes, and [graphics](art.js) |
| SQLite | Local simulation history |
| Requests, Raydium, Solana JSON-RPC and Relay | Optional live pricing and account cost estimates |

**Where are the wallet SDKs?** The public preview has no signer. The [separate execution design](DESIGN.md#how-a-separate-execution-implementation-works) explains how Rabby handles Polygon requests, `eth-account` verifies Relay orders, and `solders` creates Solana keypairs and builds and signs transactions.

## Privacy

- **Offline checks** keep the QR on your machine. The CLI writes no payment history.
- **Live estimates** send the SCI amount to Raydium, query Solana account costs and send a derived SOL amount to Relay using dummy addresses. The QR image stays local.
- **Simulation history** lives in `.preview.sqlite` and contains IDs, timestamps and amounts. Keep the local server on loopback and exclude this file from bug reports.

## Tests

```sh
python -B -m unittest -v
```

The [server tests](test_server.py) and [CLI tests](test_cli.py) use synthetic QR images, an in-memory database and mocked providers. They cover incorrect tokens, precision, expiry during a quote, budget limits and provider failures. No wallet or live invoice is needed.

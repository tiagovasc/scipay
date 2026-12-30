# SciPay

**Check a Sci-Net invoice and estimate the cost of paying it from Polygon USDC.** Use the local web app or give the JSON command to an AI agent.

An invoice asks for exactly **8.12345678 SCI** on Solana. You have USDC on Polygon. How much would the route cost, and does the QR identify the right token? Rounding the amount or choosing another token with the same symbol could leave the invoice unpaid.

SciPay checks the QR against a fixed recipient and token mint, preserves all eight decimal places, and shows how much time is left. You supply the amount and issue time separately because this QR contains neither.

**Preview only.** No wallet, private key or payment. A successful check does not mean the invoice was paid.

## Quick start

With Python 3.12, run the offline example from this folder. It needs no packages.

```sh
python scipay.py demo
```

The example uses a fictional price. To check a QR or open the interface, install the dependencies in a virtual environment.

```sh
python -m pip install -r requirements.txt
python server.py
```

Open [SciPay locally](http://127.0.0.1:18778/). Try the sample or select **Import QR**. The four steps are **Invoice → Wallet → Review → Pay**. Wallet selection and payment are simulated.

## Give this to your agent

> Read AGENTS.md. Check my invoice locally with SciPay. Ask for the exact SCI amount and original issue time if either is missing. Report the QR match, amount and remaining time. Keep pricing offline unless I request a live estimate. Never request a key or send a transaction.

The CLI works without starting the web server. Replace both placeholders and the sample amount with the original invoice values.

```sh
python scipay.py check --qr "invoice.png" --amount "8.12345678" --issued-at "YYYY-MM-DDTHH:MM:SS+00:00"
```

Add `--live` for an external estimate. Run `python scipay.py describe` for the machine-readable contract. [Agent guide](AGENTS.md) · [Tests](test_cli.py)

## How the estimate works

SciPay works backward from the exact SCI amount. It asks Raydium for the SOL needed, adds account deposits and a fee reserve, then asks Relay how much Polygon USDC would fund that amount of SOL.

```text
Polygon USDC  →  SOL on Solana  →  exact SCI  →  invoice recipient
                 bridge            swap         direct transfer
```

The preview closes 30 seconds before the eight-minute invoice window ends. A QR match checks two public identifiers. It cannot prove who issued a screenshot or whether the site will credit a payment.

## Privacy

QR images stay local. Live pricing sends the SCI amount to Raydium, queries Solana rent, and sends a derived SOL amount with dummy addresses to Relay. The CLI writes no payment history. The web app stores simulated amounts and timestamps in a local SQLite file.

[How to adapt this pattern to another invoice](DESIGN.md) · [Run the tests](DESIGN.md#testing)

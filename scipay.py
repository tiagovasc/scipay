"""One JSON result per invocation. No keys, wallet provider, browsing or signing."""
import argparse
import json
from pathlib import Path
import sys
import time

from invoice import Invalid, MAX_BYTES, MAX_GAS, MAX_USDC, SCALE, WINDOW, deadline, units, validate_qr


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # Argument values can contain local paths or other private data.
        raise Invalid("usage", "Check the arguments with python scipay.py --help.")


def parse(argv):
    parser = Parser(description=__doc__, allow_abbrev=False)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("demo", help="Run the offline sample without any dependencies.")
    commands.add_parser("describe", help="Show the input contract and limits as JSON.")
    check = commands.add_parser("check", allow_abbrev=False, help="Validate an invoice locally.")
    check.add_argument("--qr", required=True, help="Local PNG or JPEG. Use - for standard input.")
    check.add_argument("--issued-at", required=True, help="Original ISO timestamp including timezone.")
    check.add_argument("--amount", required=True, help="Exact SCI decimal from the invoice.")
    check.add_argument("--live", action="store_true", help="Also request an external read-only estimate.")
    return parser.parse_args(argv)


def read_image(path):
    if path == "-":
        return sys.stdin.buffer.read(MAX_BYTES + 1)
    try:
        file = Path(path)
        if not file.is_file() or file.is_symlink():
            raise OSError()
        with file.open("rb") as stream:
            return stream.read(MAX_BYTES + 1)
    except (OSError, ValueError):
        raise Invalid("file_error", "Choose a readable local image file.") from None


def decimal(n, digits):
    return f"{n // 10**digits}.{n % 10**digits:0{digits}d}"


def quote(n):
    from server import estimate
    try:
        price = estimate(n)
        cost, fee, gas = price["cost"], price["fee"], int(price["gas"])
        if price["until"] <= time.time():
            raise ValueError()
    except Exception:
        raise Invalid("unavailable", "No current route estimate. Do not substitute sample prices.") from None
    if cost > MAX_USDC or gas > MAX_GAS:
        raise Invalid("over_budget", "The live estimate exceeds the USDC or gas budget.")
    return dict(source="live", usdc=decimal(cost, 6), included_fee_usdc=decimal(fee, 6),
                estimated_gas_pol=decimal(gas, 18), valid_until_unix=price["until"])


def run(args):
    if args.command == "describe":
        return dict(commands=["demo", "describe", "check"], check_requires=["--qr", "--amount", "--issued-at"],
                    network_flag="--live", window_seconds=WINDOW, sci_decimals=8,
                    max_usdc=decimal(MAX_USDC, 6), max_gas_pol=decimal(MAX_GAS, 18),
                    exit_codes={"0": "success", "2": "invalid or blocked", "3": "unavailable"})
    if args.command == "demo":
        n = units("8.25000000")
        return dict(amount_sci=decimal(n, 8), amount_units=n, qr_matched=False,
                    estimate=dict(source="fictional", usdc="3.815000", included_fee_usdc="0.020000",
                                  estimated_gas_pol="0.040100000000000000"))
    n = units(args.amount)
    deadline(args.issued_at, int(time.time()))
    validate_qr(read_image(args.qr))
    deadline(args.issued_at, int(time.time()))
    price = quote(n) if args.live else None
    now = int(time.time())
    cutoff = deadline(args.issued_at, now)
    if price:
        price["valid_until_unix"] = min(price["valid_until_unix"], cutoff)
        if price["valid_until_unix"] <= now:
            raise Invalid("unavailable", "The estimate has expired.")
    return dict(amount_sci=decimal(n, 8), amount_units=n, qr_matched=True,
                amount_source="user", time_source="user", preview_cutoff_unix=cutoff,
                seconds_left=cutoff-now, estimate=price)


def main(argv=None):
    result = dict(schema_version=1, preview_only=True, payment_sent=False, ok=False)
    status = 0
    try:
        args = parse(argv)
        result["command"] = args.command
        result.update(run(args), ok=True)
    except Invalid as error:
        status = 3 if error.code == "unavailable" else 2
        result["error"] = dict(code=error.code, message=str(error))
    except ImportError:
        status = 3
        result["error"] = dict(code="dependencies", message="Install the packages in requirements.txt.")
    except Exception:
        status = 3
        result["error"] = dict(code="unavailable", message="Preview could not finish. Stop here.")
    print(json.dumps(result, separators=(",", ":"), allow_nan=False))
    return status


if __name__ == "__main__":
    sys.exit(main())

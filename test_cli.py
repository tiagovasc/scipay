"""Synthetic fixtures only. No wallets, network calls or persistent receipts."""
from contextlib import redirect_stdout
import io
import json
import unittest
from unittest.mock import patch

import cv2
import scipay as cli
import invoice

START = 1735689600
STAMP = "2025-01-01T00:00:00Z"


class AgentTests(unittest.TestCase):
    def setUp(self):
        image = cv2.QRCodeEncoder_create().encode(invoice.URI)
        pixels = cv2.resize(image, None, fx=6, fy=6, interpolation=cv2.INTER_NEAREST)
        self.raw = cv2.imencode(".png", pixels)[1].tobytes()
        self.command = ["check", "--amount", "8.12345678", "--qr", "fixture.png", "--issued-at", STAMP]
        network = patch("requests.sessions.Session.request", side_effect=AssertionError("network forbidden"))
        network.start()
        self.addCleanup(network.stop)

    def invoke(self, args):
        output = io.StringIO()
        with redirect_stdout(output):
            status = cli.main(args)
        result = json.loads(output.getvalue())
        self.assertEqual(len(output.getvalue().splitlines()), 1)
        self.assertEqual(result["schema_version"], 1)
        self.assertTrue(result["preview_only"])
        self.assertFalse(result["payment_sent"])
        self.assertEqual(result["ok"], status == 0)
        return status, result

    def test_demo_and_discovery(self):
        self.assertEqual(self.invoke(["demo"])[1]["estimate"]["source"], "fictional")
        self.assertEqual(self.invoke(["describe"])[1]["window_seconds"], 450)

    def test_no_secret_in_error(self):
        status, data = self.invoke(["check", "--bad-input", "SENSITIVE_VALUE"])
        self.assertEqual(status, 2)
        self.assertNotIn("SENSITIVE_VALUE", str(data))

    def test_window_and_timezone(self):
        self.assertEqual(invoice.deadline("2025-01-01T01:00:00+01:00", START+449), START+450)
        for issued, now in [(STAMP, START-1), (STAMP, START+450), (STAMP[:-1], START),
                            ("2025-02-31T12:00:00Z", START)]:
            with self.assertRaises(invoice.Invalid):
                invoice.deadline(issued, now)

    def test_offline_exact(self):
        with patch("time.time", return_value=START+12), patch.object(cli, "read_image", return_value=self.raw):
            status, data = self.invoke(self.command)
        self.assertEqual(status, 0)
        self.assertTrue(data["qr_matched"])
        self.assertEqual(data["amount_units"], 812345678)
        self.assertEqual(data["seconds_left"], 438)
        self.assertIsNone(data["estimate"])

    def test_stop_before_remote_call(self):
        with patch("time.time", return_value=START+450), patch.object(cli, "read_image") as read:
            self.assertEqual(self.invoke(self.command+["--live"])[1]["error"]["code"], "expired")
            read.assert_not_called()
        with patch("time.time", return_value=START), patch.object(cli, "read_image", return_value=b"bad"), \
                patch.object(cli, "quote") as quote:
            self.assertEqual(self.invoke(self.command+["--live"])[0], 2)
            quote.assert_not_called()

    def test_live_cap_and_timeout(self):
        quote = dict(cost=4100000, gas=str(10**17), fee=12345, until=START+470)
        with patch("time.time", return_value=START+440), patch.object(cli, "read_image", return_value=self.raw), \
                patch("server.estimate", return_value=quote) as estimate:
            args = self.command+["--live"]
            status, data = self.invoke(args)
            self.assertEqual(status, 0)
            self.assertEqual(data["estimate"]["valid_until_unix"], START+450)
            self.assertEqual(data["estimate"]["usdc"], "4.100000")
            for edit in [dict(cost=4100001), dict(gas=str(10**17+1))]:
                with patch.dict(quote, edit):
                    self.assertEqual(self.invoke(args)[1]["error"]["code"], "over_budget")
            estimate.side_effect = TimeoutError()
            self.assertEqual(self.invoke(args)[0], 3)

    def test_expiry_during_quote(self):
        with patch("time.time", side_effect=[START+448, START+449, START+450]), \
                patch.object(cli, "read_image", return_value=self.raw), patch.object(cli, "quote", return_value={}):
            self.assertEqual(self.invoke(self.command+["--live"])[1]["error"]["code"], "expired")


if __name__ == "__main__":
    unittest.main()

"""Offline checks. Run with python -B -m unittest -v."""
import sqlite3
import unittest
from unittest.mock import patch

import cv2
import server as s


class Preview(unittest.TestCase):
    def setUp(self):
        self.client = s.app.test_client()
        self.local = dict(base_url=s.ORIGIN, headers={"Origin": s.ORIGIN})
        network = patch.object(s.requests, "request", side_effect=AssertionError("network disabled"))
        network.start()
        self.addCleanup(network.stop)

    def test_exact_units(self):
        self.assertEqual(s.units("8.12345678"), 812345678)
        self.assertEqual(s.units("0.00000001"), 1)
        for text in ["0", "0.000000009", "1.123456789", "-1", "3e2", None, "NaN", "1.", "9999"]:
            with self.subTest(text=text), self.assertRaises(ValueError):
                s.units(text)

    def test_static_boundary(self):
        for path in ["/server.py", "/.preview.sqlite", "/../server.py", "/.gitignore", "/direct/submit"]:
            self.assertEqual(self.client.get(path, **self.local).status_code, 404)
        for path in ["/", "/style.css", "/art.js", "/app.js", "/mark.svg"]:
            with self.client.get(path, **self.local) as response:
                self.assertEqual(response.status_code, 200)
                self.assertIn("frame-ancestors 'none'", response.headers["Content-Security-Policy"])

    def test_wrong_origin(self):
        self.assertEqual(self.client.get("/").status_code, 403)
        for path in ["/api/qr", "/api/estimate", "/api/activity"]:
            r = self.client.post(path, base_url=s.ORIGIN, headers={"Origin":"https://example.org"})
            self.assertEqual(r.status_code, 403)

    def test_only_exact_qr(self):
        uri = f"solana:{s.PAYEE}?spl-token={s.MINT}"
        for value in [uri, uri + "&amount=1", uri.replace(s.MINT, s.WSOL), uri.replace(s.PAYEE,s.POOL)]:
            pixels = cv2.QRCodeEncoder_create().encode(value)
            image = cv2.resize(pixels, None, fx=6, fy=6, interpolation=cv2.INTER_NEAREST)
            raw = cv2.imencode(".png", image)[1].tobytes()
            res = self.client.post("/api/qr", data=raw, **self.local)
            self.assertEqual(res.status_code, 200 if value == uri else 400)
        self.assertEqual(self.client.post("/api/qr", data=b"bad", **self.local).status_code, 400)

    def test_local_receipts_are_idempotent(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        body = dict(id="a"*32, amount="8.12345678", cost=4100000)
        with patch.object(s.sqlite3, "connect", return_value=db):
            for _ in range(2):
                response = self.client.post("/api/activity", json=body, **self.local)
                self.assertEqual(len(response.json), 1)
            rows = self.client.get("/api/activity", **self.local).json
            self.assertEqual(rows[0][1:], [812345678, 4100000])
            for edit in (dict(cost=4100001), dict(cost=True), dict(amount="1.000000009"), dict(id="bad")):
                self.assertEqual(self.client.post("/api/activity", json={**body,**edit}, **self.local).status_code, 400)

    def test_estimate_rejects_unexpected_routes(self):
        price = dict(inputMint=s.WSOL, outputMint=s.MINT, outputAmount="820000000", inputAmount="60000000",
                     otherAmountThreshold="60300000", swapType="BaseOut", routePlan=[dict(poolId=s.POOL)])
        src = dict(currency=dict(address=s.USDC, chainId=137), amount="3850000")
        out = dict(currency=dict(address="1"*32, chainId=792703809), amount="62079938", minimumAmount="62079938")
        relay = dict(details=dict(currencyIn=src, currencyOut=out), fees=dict(
            relayer=dict(currency=dict(address=s.USDC),amount="20000"),
            gas=dict(currency=dict(symbol="POL"),amount="40000000000000000")))
        def get():
            with patch.object(s,"fetch",side_effect=[dict(data=price),dict(result=750000),dict(result=320000),relay]):
                return self.client.post("/api/estimate",json=dict(amount="8.2"), **self.local)
        self.assertEqual(get().json["cost"],3850000)
        for obj, change in [(price,dict(inputMint=s.MINT)),(price,dict(routePlan=[])),
                            (out,dict(minimumAmount="1")),(relay,dict(warnings=["test"]))]:
            with patch.dict(obj,change):
                self.assertEqual(get().status_code,422)


if __name__ == "__main__":
    unittest.main()

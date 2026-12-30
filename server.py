"""SciPay preview. No wallet access, private keys, signed requests or payment endpoint."""
from pathlib import Path
import re
import sqlite3
import time

from invoice import Invalid, MAX_BYTES, MAX_USDC, MINT, PAYEE, units, validate_qr
import requests
from flask import Flask, request, send_from_directory, abort, jsonify
from werkzeug.serving import make_server

ROOT = Path(__file__).resolve().parent
HOST, PORT = "127.0.0.1", 18778
ORIGIN = f"http://{HOST}:{PORT}"
DB = ROOT / ".preview.sqlite"
POOL = "6Unyzi5atCUn7p75kumRvDqdh6WAEVDwCq5ozBGrh5xt"
WSOL = "So11111111111111111111111111111111111111112"
USDC = "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359"
ASSETS = {"index.html","style.css","app.js","art.js","mark.svg"}
app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = MAX_BYTES


@app.before_request
def guard():
    if request.host != f"{HOST}:{PORT}" or (request.method == "POST" and request.origin != ORIGIN):
        abort(403)


@app.after_request
def headers(response):
    response.headers.update({
        "Content-Security-Policy":"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'",
        "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"
    })
    return response


@app.get("/")
@app.get("/<filename>")
def static_asset(filename="index.html"):
    if filename not in ASSETS:
        abort(404)
    return send_from_directory(ROOT,filename)


@app.get("/api/config")
def config():
    return jsonify(payee=PAYEE,mint=MINT,now=int(time.time()))


@app.post("/api/qr")
def scan():
    try:
        validate_qr(request.get_data())
    except Invalid as error:
        return jsonify(error=str(error),code=error.code),400
    return jsonify(valid=True)


def fetch(url, **kwargs):
    r=requests.request("GET" if "params" in kwargs else "POST",url,timeout=6,allow_redirects=False,**kwargs)
    if r.status_code!=200:
        raise ValueError()
    return r.json()


def rent(size):
    return int(fetch("https://api.mainnet-beta.solana.com",json=dict(jsonrpc="2.0",id=1,
        method="getMinimumBalanceForRentExemption",params=[size]))["result"])


def estimate(n):
    """Indicative prices only. No quotes, signatures or transaction objects reach the browser."""
    price=fetch("https://transaction-v1.raydium.io/compute/swap-base-out",params=dict(
        inputMint=WSOL,outputMint=MINT,amount=str(n),slippageBps=50,txVersion="LEGACY"))["data"]
    if (price["inputMint"]!=WSOL or price["outputMint"]!=MINT or price["outputAmount"]!=str(n)
            or price["swapType"]!="BaseOut" or [p["poolId"] for p in price["routePlan"]]!=[POOL]):
        raise ValueError()
    limit=int(price["otherAmountThreshold"])
    if not 0<int(price["inputAmount"])<=limit<=(int(price["inputAmount"])*10050+9999)//10000:
        raise ValueError()
    reserve=rent(165)
    if not 0<rent(0)<=reserve<=3_000_000:
        raise ValueError()
    funding=limit+2*reserve+279938
    # Public dummy keys. Neither the scanned image nor the user's wallet is shared.
    sample="0x"+"1"*40
    out="4vJ9JU1bJJE96FWSJKvHsmmFADCg4gpZQff4P3bkLKi"
    q=fetch("https://api.relay.link/quote/v2",json=dict(user=sample,refundTo=sample,recipient=out,
        originChainId=137,destinationChainId=792703809,originCurrency=USDC,destinationCurrency="1"*32,
        amount=str(funding),tradeType="EXACT_OUTPUT",enableTrueExactOutput=True,ttl=180))
    src,dst=q["details"]["currencyIn"],q["details"]["currencyOut"]
    fees=q["fees"]
    if (q.get("warnings") or src["currency"]["address"]!=USDC or src["currency"]["chainId"]!=137
            or dst["currency"]["address"]!="1"*32 or dst["currency"]["chainId"]!=792703809
            or dst["minimumAmount"]!=str(funding) or dst["amount"]!=str(funding)
            or fees["relayer"]["currency"]["address"]!=USDC or fees["gas"]["currency"]["symbol"]!="POL"):
        raise ValueError()
    cost,fee,gas=int(src["amount"]),int(fees["relayer"]["amount"]),int(fees["gas"]["amount"])
    if not (0<=fee<cost<10**11 and 0<=gas<10**20):
        raise ValueError()
    return dict(cost=cost,fee=fee,gas=str(gas),funding=funding,until=int(time.time())+30)


@app.post("/api/estimate")
def quote():
    try:
        n=units((request.get_json(silent=True) or {}).get("amount"))
        return jsonify(estimate(n))
    except (ValueError,KeyError,AttributeError,TypeError,IndexError,requests.RequestException):
        return jsonify(error="Live estimate unavailable. Retry or use sample prices."),422


@app.route("/api/activity",methods=["GET","POST"])
def activity():
    # Keep simulated receipts separate from the source distribution.
    with sqlite3.connect(DB) as db:
        db.execute("CREATE TABLE IF NOT EXISTS demo(id TEXT PRIMARY KEY, created INTEGER, sci INTEGER, usdc INTEGER)")
        if request.method=="POST":
            data=request.get_json(silent=True)
            if not isinstance(data,dict) or not re.fullmatch("[0-9a-f]{32}",str(data.get("id",""))):
                abort(400)
            try:
                n=units(data.get("amount"))
                cost=data.get("cost")
                if type(cost)!=int or not 0<cost<=MAX_USDC:
                    abort(400)
                db.execute("INSERT OR IGNORE INTO demo VALUES(?,?,?,?)",(data["id"],int(time.time()),n,cost))
            except ValueError:
                abort(400)
        rows=db.execute("SELECT created,sci,usdc FROM demo ORDER BY rowid DESC LIMIT 20").fetchall()
    return jsonify(rows)


if __name__=="__main__":
    with make_server(HOST,PORT,app,threaded=True) as server:
        print(f"SciPay preview at {ORIGIN}",flush=True)
        server.serve_forever()

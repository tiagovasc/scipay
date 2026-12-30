"""Shared validation for the local web app and the offline agent command."""
from datetime import datetime
import os
import re

PAYEE = "5PgR6kisV7YQ3BmkuvHhvtfPSi7meBkUXrewNuq36SiX"
MINT = "2MaFszzCmpJqYPjVXsNytmiHfgckWbtBVq4WSoxjVGkf"
URI = f"solana:{PAYEE}?spl-token={MINT}"
MAX_BYTES = 5_000_000
WINDOW = 450
SCALE = 100_000_000
MAX_USDC = 4_100_000
MAX_GAS = 100_000_000_000_000_000


class Invalid(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def units(text):
    if not isinstance(text, str) or not re.fullmatch(r"[0-9]{1,3}(?:[.][0-9]{1,8})?", text):
        raise Invalid("invalid_amount", "Use a decimal SCI amount with up to eight places.")
    whole, _, digits = text.partition(".")
    n = int(whole + digits.ljust(8, "0"))
    if n <= 0:
        raise Invalid("invalid_amount", "Enter a positive amount.")
    return n


def validate_qr(raw):
    if len(raw) > MAX_BYTES:
        raise Invalid("too_large", "Use an image of at most 5 MB.")
    if not raw.startswith((b"\x89PNG\r\n\x1a\n", b"\xff\xd8\xff")):
        raise Invalid("invalid_image", "Choose a PNG or JPEG screenshot.")
    os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", "12000000")
    import cv2
    import numpy as np

    try:
        img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_GRAYSCALE)
        if img is None or max(img.shape) > 5000:
            raise ValueError()
        ok, codes, _, _ = cv2.QRCodeDetector().detectAndDecodeMulti(img)
        if not ok or len(codes) != 1:
            raise ValueError()
    except (ValueError, cv2.error, UnicodeError):
        raise Invalid("unreadable_qr", "Crop the screenshot to one clear QR code.") from None
    if codes[0] != URI:
        raise Invalid("qr_mismatch", "Wrong recipient or token. Use a Sci-Net SCI invoice.")


def deadline(issued, now):
    if not isinstance(issued, str) or not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:Z|[+-][0-9]{2}:[0-5][0-9])", issued
    ):
        raise Invalid("invalid_time", "Use the original ISO 8601 timestamp with seconds and timezone.")
    try:
        start = int(datetime.fromisoformat(issued).timestamp())
    except (OSError, ValueError, OverflowError):
        raise Invalid("invalid_time", "Check the invoice timestamp and timezone.") from None
    if start > now:
        raise Invalid("future_invoice", "The invoice time is in the future.")
    if start + WINDOW <= now:
        raise Invalid("expired", "The preview window has closed. Use a new invoice.")
    return start + WINDOW

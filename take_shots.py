#!/usr/bin/env python3
"""Take Harvest Hollow screenshots with headless Chromium and save them as JPEGs.

Headless Chrome's window is ~87px taller than its viewport, so we shoot at
1280x567 (viewport 1280x480), crop the top 480 rows, and save JPEG quality 82
(well under the 256 KiB cap). Usage: python3 take_shots.py [port]
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image

CHROME = Path.home() / ".cache/ms-playwright/chromium-1187/chrome-linux/chrome"
ROOT = Path.home() / "workspace/makefun-farming-game"
SHOTS = [
    ("1-start.jpg", "start"),
    ("2-play.jpg", "play"),
    ("3-harvest.jpg", "harvest"),
    ("4-end.jpg", "end"),
]

port = sys.argv[1] if len(sys.argv) > 1 else "8083"
for name, shot in SHOTS:
    tmp = Path(f"/tmp/shot-{shot}.png")
    subprocess.run(
        [str(CHROME), "--headless=new", "--no-sandbox", "--disable-gpu",
         "--hide-scrollbars", "--window-size=1280,567",
         "--virtual-time-budget=15000", f"--screenshot={tmp}",
         f"http://localhost:{port}/?shot={shot}&seed=1"],
        check=True, capture_output=True, timeout=120,
    )
    # The 1280x567 window holds a 1280x480 viewport at the top: crop the top
    # 480 rows so the whole view (HUD bar included) is kept.
    im = Image.open(tmp).convert("RGB").crop((0, 0, 1280, 480))
    out = ROOT / "screenshots" / name
    im.save(out, "JPEG", quality=82)
    print(f"{name}: {im.size} {out.stat().st_size} bytes")

"""Sync docs/icon/hermes-icon.png into desktop shortcut + installer icon paths."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "docs" / "icon" / "hermes-icon.png"
DOCS_ICO = ROOT / "docs" / "icon" / "hermes-icon.ico"
ASSETS = ROOT / "apps" / "desktop" / "assets"
APPLE = ROOT / "apps" / "desktop" / "public" / "apple-touch-icon.png"
SIZES = [(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)]


def replace(path: Path, writer) -> None:
    tmp = path.with_name(path.name + ".tmp")
    writer(tmp)
    tmp.replace(path)
    print(f"Generated: {path}")


def main() -> int:
    if not SRC.is_file():
        print(f"Missing icon source: {SRC}", file=sys.stderr)
        return 1

    src = Image.open(SRC).convert("RGBA")
    replace(DOCS_ICO, lambda p: src.save(p, format="ICO", sizes=SIZES))

    big = src.resize((512, 512), Image.Resampling.LANCZOS)
    replace(ASSETS / "icon.png", lambda p: big.save(p, format="PNG"))
    replace(APPLE, lambda p: big.save(p, format="PNG"))

    imgs = [src.resize(s, Image.Resampling.LANCZOS) for s in SIZES]
    replace(ASSETS / "icon.ico", lambda p: imgs[0].save(p, format="ICO", sizes=SIZES))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

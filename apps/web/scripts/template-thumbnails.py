"""Regenerate gallery previews with Python and Pillow."""
from pathlib import Path

from PIL import Image

art = Path(__file__).resolve().parents[1] / "public" / "illustrated"
for theme in ("tazhib", "haft-rang", "gol-morgh"):
    for mode in ("cover", "board"):
        with Image.open(art / f"{theme}-{mode}.png") as image:
            image.thumbnail((320, 480), Image.Resampling.LANCZOS)
            image.save(art / f"{theme}-{mode}-thumb.webp", quality=82)

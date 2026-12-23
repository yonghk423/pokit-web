"""Split the existing handwriting face into UI and on-demand Korean glyphs.
Run with fonttools[woff] installed. New copy still works before regeneration.
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

src = Path(__file__).resolve().parents[1] / "src"
village = src / "app/app/village"
font = src / "fonts/OwnglyphCorncorn.ttf"
characters = set(TTFont(font).getBestCmap())
# Keep punctuation, Latin and Hangul used in the interface in the first file.
hangul = {c for c in characters if 0xAC00 <= c <= 0xD7A3}
copy = (village / "copy.ts").read_text()
extra = hangul.difference(map(ord, copy))
for name, codes in (("ui", characters - extra), ("books", extra)):
    face = TTFont(font, recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    cutter = subset.Subsetter(options=options)
    cutter.populate(unicodes=codes)
    cutter.subset(face)
    face.flavor = "woff2"
    face.save(village / f"village-{name}.woff2")

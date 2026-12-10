#!/bin/sh
# Trim the Inter variable font to the characters this site uses: printable
# ASCII, Latin-1 (accented names), dashes, curly quotes, bullet, ellipsis,
# euro, trade mark, minus and multiplication signs. Keeps the full weight
# axis, kerning and contextual alternates. Needs fonttools and brotli:
#   pip install fonttools brotli
# Run from the repo root after adding text with characters outside that set.
set -e
pyftsubset tools/fonts/inter-latin-wght.source.woff2 \
    --unicodes="U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-201D,U+2022,U+2026,U+20AC,U+2122,U+2212,U+00D7" \
    --layout-features="calt,ccmp,locl,kern" \
    --flavor=woff2 \
    --output-file=assets/fonts/inter-latin-wght.woff2

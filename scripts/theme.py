#!/usr/bin/env python3
"""Generates boltK's colour schemes (Settings → Colours) and its dark theme from one table.

The site's colours are its design tokens (--kds-sema-color-*, each with an -rgb twin), read from the
live site into scripts/site-kds-light.json. The site has no dark theme: DARK below is boltK's, in
the same tokens. For a scheme, each of the site's greens is replaced by a colour of the scheme's hue
with the same relative luminance, so every contrast the site designed (text on buttons, links on
the page) stays the same.

Writes:
  assets/themes/dark.css                 the dark theme (html[data-theme=dark]: boltK sets it)
  assets/themes/oled.css                 OLED black on top of it
  assets/themes/<id>.css                 a scheme's greens (only the chosen scheme's file is injected)
  res/values{,-night}/schemes.xml        scheme_<id>: the native accent (the site's interactive colour)
  res/values/scheme_themes.xml           AppTheme.<id> / DialogTheme.<id> with that accent
  res/drawable/ic_launcher_fg_<id>.xml   the logo's bolts in the scheme's gradient
  res/mipmap-anydpi-v26/ic_launcher_<id>.xml, icon_bg_<id>
  src/.../Schemes.java                   the table for the app
  AndroidManifest.xml                    one launcher activity-alias per scheme (between the markers)
"kleinanzeigen" is the site's own green: no CSS, and the boltK icon (no green icon, by design).
Run: python3 scripts/theme.py
"""
import colorsys, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# id, name, hue (degrees), saturation range, logo background, logo gradient (top → bottom).
# Names and colours as in boltV.
SCHEMES = [
    ("boltk", "boltK pink", 322, (0.6, 0.8), "#160F1C", ("#FFB7E1", "#DF5CB3")),
    ("kleinanzeigen", "Kleinanzeigen's green", None, None, "#160F1C", ("#FFB7E1", "#DF5CB3")),
    ("hotpink", "Hot pink", 330, (0.75, 0.95), "#1E0F1A", ("#FF9AD5", "#FF2D95")),
    ("rosegold", "Rose gold", 16, (0.45, 0.55), "#1A1414", ("#FFD9C7", "#D4876B")),
    ("ruby", "Ruby", 350, (0.7, 0.85), "#1A0D10", ("#FF6B6B", "#C8102E")),
    ("sunset", "Sunset", 10, (0.75, 0.9), "#1A1420", ("#FFB347", "#FF4E50")),
    ("amber", "Amber", 33, (0.85, 1.0), "#16181D", ("#FFE45C", "#FF9F1C")),
    ("gold", "Gold", 45, (0.6, 0.72), "#141210", ("#FFF1B0", "#C9A227")),
    ("ice", "Ice", 203, (0.6, 0.85), "#101820", ("#FFFFFF", "#8FD3FF")),
    ("electric", "Electric blue", 222, (0.75, 0.95), "#0D1424", ("#7FE7FF", "#2B6BFF")),
    ("violet", "Violet", 262, (0.6, 0.9), "#151027", ("#C7A6FF", "#7B3FFF")),
    ("pearl", "Pearl", 300, (0.22, 0.3), "#15141A", ("#FFFFFF", "#E9D6FF", "#FFD3E8")),
    ("silver", "Silver", 213, (0.08, 0.12), "#15171B", ("#FFFFFF", "#9AA3AE")),
]

# The dark theme: the official app's own dark colours for the same tokens (its night values, read
# from its colour resources on 2026-12-25), in scripts/site-kds-dark.json. The few tokens only the
# website has take the night colour of the app token closest to them.
DARK = json.load(open(os.path.join(ROOT, "scripts", "site-kds-dark.json")))
# OLED black: the surfaces black, the subdued bands and containers a step above it
OLED = {"background": "0,0,0", "surface": "0,0,0", "background-subdued": "20,20,19", "surface-subdued": "20,20,19",
        "neutral-container": "38,38,36", "on-neutral": "0,0,0", "on-primary-variant": "0,0,0"}

LIGHT = json.load(open(os.path.join(ROOT, "scripts", "site-kds-light.json")))
missing = sorted(set(LIGHT) - set(DARK))
assert not missing, "tokens without a dark colour: " + ", ".join(missing)

def lum(rgb):
    c = [x / 255 for x in rgb]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

def parts(v): return [float(x) for x in v.split(",")]

def green(v):
    r, g, b = parts(v)[:3]
    hh, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return 60 <= hh * 360 <= 140 and s >= 0.3 and 0.05 < l < 0.97

BRAND = sorted(k for k in LIGHT if green(LIGHT[k]) or green(DARK[k]))  # the site's greens (light or dark): what a scheme changes

# The accent itself (buttons, links, prices, the active tab): the site's lime is so bright that a
# pink or blue as bright can only be a pale tint, so these keep at most this luminance (still a
# contrast of 7:1 or more on the dark page). Containers and tints stay as bright as the site's.
ACCENT = {"primary", "primary-hover", "primary-variant", "interactive", "secondary", "confirm"}
CAP = 0.40

def shift(rgb, hue, sat, cap=1.0):
    _, l0, s0 = colorsys.rgb_to_hls(*[x / 255 for x in rgb])
    h, s = hue / 360, min(sat[1], max(s0, sat[0]))
    target, lo, hi = min(lum(rgb), cap), 0.0, 1.0
    for _ in range(40):  # lightness with the same luminance
        mid = (lo + hi) / 2
        out = [round(x * 255) for x in colorsys.hls_to_rgb(h, mid, s)]
        lo, hi = (mid, hi) if lum(out) < target else (lo, mid)
    return [round(x * 255) for x in colorsys.hls_to_rgb(h, (lo + hi) / 2, s)]

def convert(v, hue, sat, key=""):
    p = parts(v)
    q = shift([int(x) for x in p[:3]], hue, sat, CAP if key in ACCENT else 1.0)
    return ",".join(str(x) for x in q + ([p[3]] if len(p) > 3 else []))

def decl(k, v):
    p = v.split(",")
    rgb = ", ".join(p[:3])
    out = f"  --kds-sema-color-{k}: rgba({rgb}{', ' + p[3] if len(p) > 3 else ''}) !important;"
    if len(p) == 3: out = f"  --kds-sema-color-{k}-rgb: {rgb} !important;\n" + out
    return out

# the site's newer parts set the tokens again inside themselves (.kds, the messages' [all:unset] box)
SCOPES = (" .kds", ' [class*="[all:unset]"]')

def block(sel, table):
    sel = ", ".join([sel] + [sel + x for x in SCOPES])
    return sel + " {\n" + "\n".join(decl(k, v) for k, v in sorted(table.items())) + "\n}"

def hexrgb(s):
    return "#%02X%02X%02X" % tuple(int(float(x)) for x in s.split(",")[:3])

def write(rel, text):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(text)

write("assets/themes/dark.css", "/* boltK's dark theme in the site's colour tokens: generated by scripts/theme.py, do not edit. */\n"
      + block("html[data-theme=dark]", DARK).replace("{\n", "{\n  color-scheme: dark;\n", 1) + "\n")
# the light tokens on every page: the site's newer pages don't all define the -rgb ones, which
# inject.js points their Tailwind colour classes at (no !important: the site's own come first)
write("assets/themes/light.css", "/* The site's light colour tokens: generated by scripts/theme.py, do not edit. */\n:root {\n"
      + "\n".join(f"  --kds-sema-color-{k}-rgb: {', '.join(v.split(',')[:3])};" for k, v in sorted(LIGHT.items()) if len(v.split(',')) == 3) + "\n}\n")
# the token names, for inject.js (which Tailwind classes are token colours)
write("assets/themes/tokens.txt", " ".join(sorted(LIGHT)) + "\n")
write("assets/themes/oled.css", "/* OLED black (Settings → Appearance), on top of the dark theme: generated by scripts/theme.py. */\n"
      + block("html[data-theme=dark]", OLED) + "\n")

SITE = {"light": hexrgb(LIGHT["interactive"]), "dark": hexrgb(DARK["interactive"])}  # the readable green (links, active tabs)
accent = {"light": {}, "dark": {}}
for sid, name, hue, sat, bg, grad in SCHEMES:
    if hue is None:
        for t in accent: accent[t][sid] = SITE[t]
        continue
    css = [f"/* boltK colours, {name}: generated by scripts/theme.py, do not edit. The site's greens,\n"
           "   each replaced by a colour of the same luminance (contrast unchanged). */"]
    for t, sel, table in (("light", "html:not([data-theme=dark])", LIGHT), ("dark", "html[data-theme=dark]", DARK)):
        css.append(block(sel, {k: convert(table[k], hue, sat, k) for k in BRAND if green(table[k])}))
        accent[t][sid] = hexrgb(convert(table["interactive"], hue, sat, "interactive"))
    write(f"assets/themes/{sid}.css", "\n".join(css) + "\n")

GEN = "<!-- generated by scripts/theme.py, do not edit -->\n"
for t, d in (("light", "values"), ("dark", "values-night")):
    write(f"res/{d}/schemes.xml", '<?xml version="1.0" encoding="utf-8"?>\n' + GEN + "<resources>\n"
          + "".join(f'    <color name="scheme_{s[0]}">{accent[t][s[0]]}</color>\n' for s in SCHEMES)
          + "".join(f'    <color name="icon_bg_{s[0]}">{s[4]}</color>\n' for s in SCHEMES if d == "values")
          + "</resources>\n")

themes = []
for s in SCHEMES:
    themes.append(f'    <style name="AppTheme.{s[0]}" parent="AppTheme">\n'
                  f'        <item name="android:colorAccent">@color/scheme_{s[0]}</item>\n'
                  f'        <item name="android:colorControlActivated">@color/scheme_{s[0]}</item>\n'
                  f'        <item name="android:alertDialogTheme">@style/DialogTheme.{s[0]}</item>\n    </style>\n'
                  f'    <style name="DialogTheme.{s[0]}" parent="DialogTheme">\n'
                  f'        <item name="android:colorAccent">@color/scheme_{s[0]}</item>\n'
                  f'        <item name="android:colorControlActivated">@color/scheme_{s[0]}</item>\n'
                  f'        <item name="android:colorPrimary">@color/scheme_{s[0]}</item>\n    </style>\n')
write("res/values/scheme_themes.xml", '<?xml version="1.0" encoding="utf-8"?>\n' + GEN + "<resources>\n" + "".join(themes) + "</resources>\n")

BOLTS = ("M33.94,27.70 L43.08,28.15 L42.04,53.69 L46.61,53.92 L38.51,81.25 L36.73,58.76 L32.16,58.54 Z",
         "M75.84,32.54 L69.98,26.75 L57.44,39.79 L54.51,36.91 L45.39,55.45 L58.09,45.74 L61.02,48.63 Z",
         "M44.09,56.52 L50.13,50.93 L62.66,64.77 L65.68,61.99 L74.63,81.25 L61.89,70.77 L58.87,73.57 Z")
ICONS = [s for s in SCHEMES if s[0] not in ("boltk", "kleinanzeigen")]  # these two show the boltK icon (ic_launcher)
for sid, name, hue, sat, bg, grad in ICONS:
    stops = "".join(f'\n                    <item android:offset="{i / (len(grad) - 1):.2f}" android:color="#FF{c[1:]}" />'
                    for i, c in enumerate(grad))
    paths = "".join(f'''
    <path android:pathData="{p}">
        <aapt:attr name="android:fillColor">
            <gradient android:type="linear" android:startX="0" android:startY="26.75" android:endX="0" android:endY="81.25">{stops}
            </gradient>
        </aapt:attr>
    </path>''' for p in BOLTS)
    write(f"res/drawable/ic_launcher_fg_{sid}.xml", f'''<?xml version="1.0" encoding="utf-8"?>
<!-- boltK logo in {name}: three lightning bolts forming a K, in boltV's bolt style (original artwork). Generated by scripts/theme.py -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">{paths}
</vector>
''')
    write(f"res/mipmap-anydpi-v26/ic_launcher_{sid}.xml", f'''<?xml version="1.0" encoding="utf-8"?>
{GEN}<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/icon_bg_{sid}" />
    <foreground android:drawable="@drawable/ic_launcher_fg_{sid}" />
    <monochrome android:drawable="@drawable/ic_launcher_mono" />
</adaptive-icon>
''')

# The greens drawn into the site's own SVG icons (category tiles, arrows, info, spinner; read from
# the icons its styles use on 2026-12-25). SiteFiles swaps them for the scheme's colours. Not the
# "-interactive" icons (app-look draws those in the text colour) and not WhatsApp's own green.
SVG_GREENS = ["#1D4B00", "#B5E941", "#E9F8C6", "#326916", "#86B817", "#609F28"]

def svg_to(hue, sat):
    return [hexrgb(convert(",".join(str(int(c[i:i + 2], 16)) for i in (1, 3, 5)), hue, sat)) for c in SVG_GREENS]

java = ["// SPDX-License-Identifier: GPL-3.0-or-later",
        "// Generated by scripts/theme.py, do not edit.",
        "package io.github.luminoowo.boltk;", "",
        "/** boltK's colour schemes: ids, names, native accents, themes and launcher icons. */",
        "final class Schemes {",
        "    static final String[] IDS = {" + ", ".join(f'"{s[0]}"' for s in SCHEMES) + "};",
        "    static final String[] NAMES = {" + ", ".join(json.dumps(s[1]) for s in SCHEMES) + "};",
        "    static final int[] ACCENT = {" + ", ".join(f"R.color.scheme_{s[0]}" for s in SCHEMES) + "};",
        "    static final int[] THEME = {" + ", ".join(f"R.style.AppTheme_{s[0]}" for s in SCHEMES) + "};",
        "    /** The launcher alias that shows the scheme's icon (Kleinanzeigen's green: the boltK icon). */",
        "    static final String[] ICON = {" + ", ".join(
            '".MainActivity"' if s[0] in ("boltk", "kleinanzeigen") else f'".Icon_{s[0]}"' for s in SCHEMES) + "};",
        "    /** Greens in the site's SVG icons, and each scheme's colours for them (null: keep the site's). */",
        "    static final String[] SVG_FROM = {" + ", ".join(f'"{c}"' for c in SVG_GREENS) + "};",
        "    static final String[][] SVG_TO = {" + ", ".join(
            "null" if s[2] is None else "{" + ", ".join(f'"{c}"' for c in svg_to(s[2], s[3])) + "}" for s in SCHEMES) + "};",
        "", "    private Schemes() { }", "}", ""]
write("src/io/github/luminoowo/boltk/Schemes.java", "\n".join(java))

# Launcher aliases: .MainActivity (the boltK icon, the name the launcher icon had before) and one per scheme.
aliases = ['''        <activity-alias android:name=".MainActivity" android:targetActivity=".Shell"
            android:exported="true" android:enabled="true" android:icon="@mipmap/ic_launcher">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <meta-data android:name="android.app.shortcuts" android:resource="@xml/shortcuts" />
        </activity-alias>
''']
for s in ICONS:
    if s[0] == "boltk": continue
    aliases.append(f'''        <activity-alias android:name=".Icon_{s[0]}" android:targetActivity=".Shell"
            android:exported="true" android:enabled="false" android:icon="@mipmap/ic_launcher_{s[0]}"
            android:roundIcon="@mipmap/ic_launcher_{s[0]}">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <meta-data android:name="android.app.shortcuts" android:resource="@xml/shortcuts" />
        </activity-alias>
''')
mp = os.path.join(ROOT, "AndroidManifest.xml")
man = open(mp).read()
a, b = "        <!-- launcher icons: generated by scripts/theme.py -->\n", "        <!-- end of launcher icons -->\n"
man = man[:man.index(a) + len(a)] + "".join(aliases) + man[man.index(b):]
open(mp, "w").write(man)

for s in SCHEMES:
    print(f"{s[0]:9} light {accent['light'][s[0]]}  dark {accent['dark'][s[0]]}")

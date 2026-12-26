// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;

import org.json.JSONObject;

import java.util.HashMap;

/**
 * What a page looks like before it has loaded, shown at once on a tap so there is no blank page
 * while the site answers; it fades out when the page shows. An item page: the tapped card's photo
 * where the page's photo will be (until that has loaded too). A list of items: the grid's outline.
 */
final class Placeholder {
    final MainActivity a;
    final FrameLayout view;
    final ImageView photo;
    /** The page as it last looked, while the same page loads again (the site moved on to a new document). */
    final ImageView still;
    final Skeleton skel;
    /** The listing's card where it lies over the photo's lower edge, as on the page: over the photo. */
    final Skeleton over;
    final Card card;
    WebView forWeb;
    int token;
    /** The tapped card's photo (address, and the picture once read), while the cover is for an item. */
    String photoUrl;
    Bitmap photoBmp;
    boolean gridMode;
    /**
     * The listing's photo and photo box heights as its page has them (CSS px; 0 until the page says,
     * then a square as for a private seller), and its status bar inset (px).
     */
    float boxPh, boxPb;
    /** The listing photo's shape, from the tapped card's results page: "tall" 3:4, "wide" 4:3, else square (photoBox). */
    String shape = "";
    int sbPx;
    /** The last listing's outline as measured (its width in CSS px), before it is fitted to this photo. */
    Skeleton.Shape[] itemShapes;
    float itemW;
    /** The cover is the page's picture from last time (Fast inbox): the live page waits for its content. */
    boolean shotMode;
    /** For the page under the cover: shown (styled), and built (the site took it over, mods ran). */
    boolean pageShown, pageBuilt;

    Placeholder(MainActivity act) {
        a = act;
        view = new FrameLayout(a);
        view.setBackgroundColor(a.col(R.color.page_bg));
        view.setVisibility(View.GONE);
        view.setClickable(true); // the page under it is still invisible: no taps on it
        photo = new ImageView(a) {
            @Override protected void onMeasure(int w, int h) {
                int width = MeasureSpec.getSize(w);
                float d = getResources().getDisplayMetrics().density;
                setMeasuredDimension(width, Math.round(boxPh > 0 ? boxPh * d : photoBox(shape, width, MeasureSpec.getSize(h), sbPx, d)[0]));
            }
        };
        photo.setScaleType(ImageView.ScaleType.CENTER_CROP);
        photo.setBackgroundColor(a.col(R.color.gap));
        // full screen at once, before the page is there (its own photos replace it once it is)
        photo.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { if (photoUrl != null) a.viewer.showCover(photoUrl, photoBmp); }
        });
        // the page's outline under everything else: the photo, the card's texts and a still go over it
        skel = new Skeleton(a, a.col(R.color.skeleton), a.dark);
        view.addView(skel, new FrameLayout.LayoutParams(-1, -1));
        view.addView(photo, new FrameLayout.LayoutParams(-1, -2));
        over = new Skeleton(a, a.col(R.color.skeleton), a.dark);
        over.fill = a.col(R.color.page_bg);
        view.addView(over, new FrameLayout.LayoutParams(-1, -1));
        still = new ImageView(a);
        still.setScaleType(ImageView.ScaleType.FIT_START);
        still.setVisibility(View.GONE);
        view.addView(still, new FrameLayout.LayoutParams(-1, -1));
        card = new Card(a);
        card.setVisibility(View.GONE);
        view.addView(card, new FrameLayout.LayoutParams(-1, -1));
    }

    /**
     * The tapped card's title and price over a listing's outline, as the app shows them at once: where
     * the last listing had its own (inject.js measured them with the outline, "k"), in their sizes,
     * weights and colours, the title broken into the lines it takes at that width. What is under the
     * title moves by the lines it has more or fewer, and by the badges row a TOP listing has; the place,
     * chips and the rest stay outlines until the listing is there.
     */
    static final class Card extends View {
        JSONObject info, keys;
        final android.text.TextPaint tp = new android.text.TextPaint(Paint.ANTI_ALIAS_FLAG);
        /** The outline's width in CSS px; the photo's change (fitted): from this CSS y down, dy lower. */
        float cssw = 448, from = 1e9f, dy;
        /** The title's lines, and how much lower the title (a badges row) and what is under it go. */
        String[] lines = new String[0];
        float featDy, shift;

        Card(Context c) { super(c); }

        static int color(String css, int fallback) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?").matcher(css == null ? "" : css);
            if (!m.find()) return fallback;
            int al = m.group(4) == null ? 255 : Math.round(Float.parseFloat(m.group(4)) * 255);
            return Color.argb(al, Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3)));
        }

        /** A part's measures: x, y, width, height, font size, line height, weight (CSS px), or null. */
        float[] role(String n) {
            org.json.JSONArray a = keys == null ? null : keys.optJSONArray(n);
            if (a == null || a.length() < 7) return null;
            float[] f = new float[7];
            for (int i = 0; i < 7; i++) f[i] = (float) a.optDouble(i, 0);
            return f;
        }

        int roleColor(String n, int fallback) {
            org.json.JSONArray a = keys == null ? null : keys.optJSONArray(n);
            return a == null ? fallback : color(a.optString(7), fallback);
        }

        static boolean in(float[] r, float x, float y) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }

        /**
         * This card (null: none) on the last listing's outline sh (w CSS px wide, k its measures, dark
         * whether the app is): the outline without the title's and price's own shapes, what is under
         * them moved. Without measures, in the other mode or without a title, the outline as it was.
         */
        Skeleton.Shape[] set(JSONObject card, JSONObject k, Skeleton.Shape[] sh, float w, boolean dark) {
            info = card; keys = k; cssw = w > 200 && w < 2000 ? w : 448; from = 1e9f; dy = 0; featDy = shift = 0;
            lines = new String[0];
            float[] t = role("title"), p = role("price"), f = role("feat");
            if (info == null || t == null || info.optString("title").length() == 0 || k.optBoolean("dark") != dark) { info = null; return sh; }
            String s = info.optString("title");
            tp.setTypeface(Ui.font(getContext(), Math.round(t[6])));
            tp.setTextSize(t[4]);
            android.text.StaticLayout l = new android.text.StaticLayout(s, tp, Math.max(1, Math.round(t[2])),
                    android.text.Layout.Alignment.ALIGN_NORMAL, 1f, 0f, false);
            int n = Math.min(l.getLineCount(), 4);
            lines = new String[n];
            for (int i = 0; i < n; i++) lines[i] = s.substring(l.getLineStart(i), l.getLineEnd(i)).trim();
            if (l.getLineCount() > n) lines[n - 1] += "…";
            float lh = t[5] > 0 ? t[5] : t[4] * 1.3f;
            boolean top = info.optBoolean("top");
            featDy = f != null && !top ? -f[3] : f == null && top ? 31 : 0; // the TOP badges row (31 px)
            shift = featDy + (n - Math.max(1, Math.round(t[3] / lh))) * lh;
            if (sh == null) return null;
            float tb = t[1] + t[3];
            java.util.ArrayList<Skeleton.Shape> out = new java.util.ArrayList<Skeleton.Shape>();
            for (Skeleton.Shape q : sh) {
                float cx = q.x + q.w / 2, cy = q.y + q.h / 2;
                if (in(t, cx, cy) || (p != null && in(p, cx, cy)) || (f != null && !top && in(f, cx, cy))) continue;
                if (q.y >= tb - 1) out.add(new Skeleton.Shape(q.type, q.x, q.y + shift, q.w, q.h, q.r));
                else if (q.y < t[1] && q.y + q.h > tb) out.add(new Skeleton.Shape(q.type, q.x, q.y, q.w, Math.max(1, q.h + shift), q.r));
                else out.add(q);
            }
            return out.toArray(new Skeleton.Shape[0]);
        }

        float at(float y) { return y >= from ? y + dy : y; }

        /** Draws s in a line box lh high with its top at y (CSS px), as the browser does. */
        void text(Canvas c, float k, String s, float x, float y, float size, float lh, int weight, int col) {
            tp.setTypeface(Ui.font(getContext(), weight));
            tp.setTextSize(size * k);
            tp.setColor(col);
            Paint.FontMetrics fm = tp.getFontMetrics();
            c.drawText(s, x * k, y * k + (lh * k - (fm.descent - fm.ascent)) / 2 - fm.ascent, tp);
        }

        @Override protected void onDraw(Canvas c) {
            float[] t = role("title"), p = role("price");
            if (info == null || t == null || lines.length == 0) return;
            float k = getWidth() / cssw, lh = t[5] > 0 ? t[5] : t[4] * 1.3f, y = at(t[1] + featDy);
            int col = roleColor("title", Color.WHITE);
            for (int i = 0; i < lines.length; i++) text(c, k, lines[i], t[0], y + i * lh, t[4], lh, Math.round(t[6]), col);
            String pr = info.optString("price");
            if (p != null && pr.length() > 0)
                text(c, k, pr, p[0], at(p[1] + shift), p[4], p[5] > 0 ? p[5] : p[3], Math.round(p[6]), roleColor("price", Color.MAGENTA));
        }
    }

    /**
     * The listing's photo and photo box heights, as the item-page mod makes them (fitPhoto), in the app's
     * shapes: clothes and the like ("tall") 3:4, most listings square, both at most 70 % of the page's
     * height h plus its status bar sb, the card over their lower edge; vehicles, homes and jobs ("wide")
     * 4:3, with room for 36 CSS px (css: px per CSS px) under it down to the card.
     */
    static float[] photoBox(String shape, float w, float h, float sb, float css) {
        if (!"wide".equals(shape)) { float ph = Math.min("tall".equals(shape) ? w * 4f / 3f : w, h * 0.7f + sb); return new float[]{ph, ph}; }
        float ph = w * 0.75f;
        return new float[]{ph, ph + 36 * css};
    }

    /**
     * The last listing's outline moved to this one's photo: the photo as tall as this one, its card
     * and everything under it that much higher or lower. Shapes in CSS px, the outline cssw wide.
     */
    Skeleton.Shape[] fitted(Skeleton.Shape[] sh, float cssw) {
        if (sh == null || view.getWidth() == 0) return sh;
        Skeleton.Shape g = null;
        for (Skeleton.Shape s : sh) if (s.type == 'i' && s.y < 1 && s.w > cssw * 0.9f) { g = s; break; }
        if (g == null) return sh;
        float k = view.getWidth() / cssw, hc = view.getHeight() / k, sb = sbPx / k;
        float[] now = boxPh > 0 ? new float[]{boxPh, boxPb} : photoBox(shape, cssw, hc, sb, 1);
        float oldPb = g.h > cssw * 0.9f ? g.h : g.h + 36; // (a tall or square photo has the card over it, a 4:3 one 16 px under it)
        float from = Math.min(g.h, oldPb - 22) - 1, dy = now[1] - oldPb;
        card.from = from; card.dy = dy; card.invalidate(); // its texts move with it
        Skeleton.Shape[] out = new Skeleton.Shape[sh.length];
        for (int i = 0; i < sh.length; i++) {
            Skeleton.Shape s = sh[i];
            if (s == g) out[i] = new Skeleton.Shape(s.type, s.x, s.y, s.w, now[0], s.r);
            else if (s.y >= from) out[i] = new Skeleton.Shape(s.type, s.x, s.y + dy, s.w, s.h, s.r);
            else out[i] = s;
        }
        return out;
    }

    /**
     * The listing loading in w has sized its photos (item-page mod: a business's to their shape):
     * the cover's photo and outline take the same box, while the page is still under it.
     */
    void pageBox(WebView w, float ph, float pb) {
        if (w != forWeb || photoUrl == null || !(ph > 0) || !(pb >= ph)) return;
        if (Math.abs(ph - boxPh) < 0.5f && Math.abs(pb - boxPb) < 0.5f) return;
        boxPh = ph;
        boxPb = pb;
        photo.requestLayout();
        if (itemShapes != null) { skel.shapes = fitted(itemShapes, itemW); skel.invalidate(); overPhoto(); }
    }

    /**
     * The outline's boxes that lie over the bottom of the photo (the listing's card), with what is in
     * them: drawn again over the photo, filled, so the card covers the photo's edge as the page's does.
     */
    void overPhoto() {
        Skeleton.Shape[] sh = skel.getVisibility() == View.VISIBLE && photo.getVisibility() == View.VISIBLE ? skel.shapes : new Skeleton.Shape[0];
        Skeleton.Shape g = null;
        for (Skeleton.Shape s : sh) if (s.type == 'i' && s.y < 1 && s.w > skel.cssw * 0.9f) { g = s; break; }
        java.util.ArrayList<Skeleton.Shape> out = new java.util.ArrayList<>();
        if (g != null) for (Skeleton.Shape b : sh) {
            if (b.type != 'o' || !(b.y < g.h && b.y + b.h > g.h)) continue;
            for (Skeleton.Shape s : sh)
                if (s == b || (s != g && s.x >= b.x - 0.5f && s.y >= b.y - 0.5f && s.x + s.w <= b.x + b.w + 0.5f && s.y + s.h <= b.y + b.h + 0.5f)) out.add(s);
        }
        over.set(out.isEmpty() ? null : out.toArray(new Skeleton.Shape[0]), skel.cssw, skel.shining);
        over.t0 = skel.t0;
        over.setVisibility(out.isEmpty() ? View.GONE : View.VISIBLE);
    }

    /** A list page (search results, a category) is loading in w: its outline until it is built. */
    void grid(WebView w) {
        if (a.built(w)) return;
        gridMode = true;
        start(w, null, null);
    }

    /** Any other page is loading in w: a plain page until it is built, never the site half done. */
    void cover(WebView w) {
        if (a.built(w)) return;
        gridMode = false;
        start(w, null, null);
    }

    /** A tab's page, shown before it is built (its first load): covered in place, no slide. */
    void coverTab(WebView w) {
        if (a.built(w) || w == forWeb) return;
        gridMode = false;
        slide = false;
        start(w, null, null);
        slide = true;
    }

    boolean slide = true;
    /** The next cover rises from the bottom with its page (the filter page) instead of sliding in. */
    boolean rise;

    /**
     * The page shown in w starts loading a new document (the site went on to the same page again, a
     * sign-in renewed): its last look stays on screen, still, until the new one is built.
     */
    void freeze(WebView w) {
        if (w == forWeb || w.getWidth() == 0 || w.getHeight() == 0) return;
        Bitmap b;
        try {
            b = Bitmap.createBitmap(w.getWidth(), w.getHeight(), Bitmap.Config.RGB_565);
            Canvas c = new Canvas(b);
            c.translate(-w.getScrollX(), -w.getScrollY());
            w.draw(c);
        } catch (Throwable e) {
            return;
        }
        gridMode = false;
        slide = false;
        start(w, null, null);
        slide = true;
        // WebView often draws nothing into a bitmap (it draws on the GPU): then the page's outline shows
        if (blank(b)) { b.recycle(); return; }
        shotMode = false;
        still.setImageBitmap(b);
        still.setVisibility(View.VISIBLE);
    }

    /** Whether a snapshot is one colour all over (a grid of points is enough to tell). */
    static boolean blank(Bitmap b) { return blank(b, 12); }

    /** The same with n x n points. */
    static boolean blank(Bitmap b, int n) {
        int first = b.getPixel(0, 0);
        for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
                if (b.getPixel((b.getWidth() - 1) * x / (n - 1), (b.getHeight() - 1) * y / (n - 1)) != first) return false;
        return true;
    }

    /** The item page in w is loading: the card's photo and texts until it is built. */
    void show(WebView w, final String url, JSONObject info) {
        if (a.built(w)) return; // already built (it was prepared while the finger rested)
        gridMode = false;
        start(w, url, info);
    }

    void start(WebView w, final String url, JSONObject info) {
        forWeb = w;
        // where that page is: a listing reaches up under the status bar (MainActivity.fitTop)
        if (view.getLayoutParams() instanceof FrameLayout.LayoutParams) {
            FrameLayout.LayoutParams f = (FrameLayout.LayoutParams) view.getLayoutParams();
            int m = MainActivity.topMargin(w);
            if (f.topMargin != m) { f.topMargin = m; view.setLayoutParams(f); }
            sbPx = -m;
        }
        boxPh = boxPb = 0;
        shape = info != null ? info.optString("shape", "") : "";
        // a page prepared while the finger rested may be showing already: then only its build is awaited
        pageShown = w.getAlpha() >= 1f;
        pageBuilt = false;
        // the outline this kind of page had last time (Animations mod; a list never seen: a plain
        // grid); not under a card
        JSONObject mod = Animations.settings(a);
        float[] cw = {448};
        Skeleton.Shape[] sh = mod == null || !mod.optBoolean("outline", true) ? null : Skeleton.load(a, a.urlOf(w), cw);
        // a listing card's title and price on it, where the last listing had them (Card)
        sh = card.set(url != null ? info : null, url != null && info != null ? Skeleton.keys(a, a.urlOf(w)) : null, sh, cw[0], a.dark);
        if (sh == null && gridMode && info == null) {
            sh = Skeleton.grid(454, a.content.getHeight() / (a.content.getWidth() / 454f));
            cw[0] = 454;
        }
        // a listing's: moved to the tapped card's photo once its shape is known (a square until then)
        itemShapes = url != null ? sh : null;
        itemW = cw[0];
        skel.set(url != null ? fitted(sh, cw[0]) : sh, cw[0], mod != null && mod.optBoolean("shine", true));
        skel.setVisibility(sh != null ? View.VISIBLE : View.GONE);
        photo.setVisibility(url != null ? View.VISIBLE : View.GONE);
        overPhoto();
        still.setVisibility(View.GONE);
        still.setImageDrawable(null);
        // the Inbox, Notifications or a chat: as it looked last time (Fast inbox mod)
        Bitmap shot = info == null && url == null ? PageShots.load(a, a.urlOf(w)) : null;
        shotMode = shot != null;
        if (shotMode) {
            still.setImageBitmap(shot);
            still.setVisibility(View.VISIBLE);
            skel.setVisibility(View.GONE);
            overPhoto();
        }
        photo.setVisibility(url != null ? View.VISIBLE : View.GONE);
        photoUrl = url;
        photoBmp = null;
        card.setVisibility(card.info != null ? View.VISIBLE : View.GONE);
        card.invalidate();
        final int my = ++token;
        final boolean slideNow = slide && Animations.on(a, "slide"), riseNow = rise;
        rise = false;
        photo.setImageDrawable(null);
        view.animate().cancel();
        // The photo is in the image cache (the card shows it): wait a moment for it, so the first frame
        // already has it and not a bare background
        final Runnable start = new Runnable() {
            boolean done;
            @Override public void run() {
                if (done || my != token) return;
                done = true;
                view.setAlpha(1f);
                view.setVisibility(View.VISIBLE);
                view.setTranslationX(0f);
                view.setTranslationY(0f);
                if (slideNow && riseNow) { // as the filter page rises (a sheet in the app)
                    view.setTranslationY(a.content.getHeight());
                    view.animate().translationY(0).setDuration(MainActivity.RISE_MS).setInterpolator(MainActivity.RISE).start();
                } else if (slideNow) {
                    view.setTranslationX(a.content.getWidth() * 0.25f);
                    view.animate().translationX(0).setDuration(180).start(); // as the page slides in
                }
            }
        };
        if (url == null) start.run(); else a.ui.postDelayed(start, 80);
        a.ui.postDelayed(new Runnable() { @Override public void run() { if (my == token) hide(); } }, 8000);
        if (pageShown) capBuild(my);
        if (url == null) return;
        new Thread(new Runnable() {
            @Override public void run() {
                Bitmap b = null;
                byte[] got = null;
                try {
                    got = a.images.bytes(url, new HashMap<String, String>());
                    if (got != null) b = BitmapFactory.decodeByteArray(got, 0, got.length);
                } catch (Exception ignored) { }
                // the copy the page loaded is AVIF and the phone can't decode it: a JPEG (as the viewer)
                if (b == null && ImageCache.isAvif(got)) a.images.avifFailed();
                if (b == null) b = PhotoViewer.jpeg(url, 1600);
                final Bitmap bmp = b;
                a.ui.post(new Runnable() {
                    @Override public void run() {
                        if (my != token) return;
                        if (bmp != null) {
                            photo.setImageBitmap(bmp);
                            photoBmp = bmp;
                        }
                        a.ui.removeCallbacks(start);
                        start.run();
                    }
                });
            }
        }).start();
    }

    /** The page w is shown (styled). It stays covered until it is built too, at most 3 s more. */
    void revealed(final WebView w) {
        if (w != forWeb || pageShown) return;
        pageShown = true;
        capBuild(token);
        maybeFade();
    }

    /** The site has taken the page in w over and the mods have run on it (inject.js). */
    void built(WebView w) {
        // the photos were opened full screen from the cover: the page's own, all of them, take over
        if (a.viewer.fromCover && w == a.visibleWeb()) {
            final String from = w.getUrl();
            a.viewer.web = w; // (its heart and share)
            w.evaluateJavascript("window.boltk&&boltk.photoList?boltk.photoList():'[]'", new android.webkit.ValueCallback<String>() {
                @Override public void onReceiveValue(String v) {
                    try { a.viewer.more(new org.json.JSONTokener(v).nextValue().toString(), from); } catch (Exception ignored) { }
                }
            });
        }
        if (w != forWeb) return;
        pageBuilt = true;
        maybeFade();
    }

    /** A page that never says it is built (the site changed, a slow phone) is shown after 3 s anyway. */
    void capBuild(final int my) {
        a.ui.postDelayed(new Runnable() {
            @Override public void run() { if (my == token && forWeb != null) { pageBuilt = true; maybeFade(); } }
        }, 3000);
    }

    void maybeFade() {
        if (forWeb == null || !pageShown || !pageBuilt) return;
        WebView w = forWeb;
        forWeb = null;
        if (view.getVisibility() != View.VISIBLE) { hide(); return; } // the page came first: not needed
        if (photo.getVisibility() == View.VISIBLE) {
            // the card's photo goes under the page's own while that loads: the page can show at once
            if (photoUrl != null) w.evaluateJavascript("window.boltk&&boltk.thumb&&boltk.thumb(" + JSONObject.quote(photoUrl) + ")", null);
            waitForPhoto(w, token, 0);
        }
        else if (shotMode) waitForContent(w, token, 0);
        else fade(token);
    }

    /** 1 once the page's first photo has loaded and sits where the placeholder shows it (top, full width). */
    static final String PHOTO_JS = "(function(){var i=[].find.call(document.images,function(i){var r=i.getBoundingClientRect();"
            + "return Math.abs(r.top)<4&&r.width>innerWidth*.9});return i&&(i.complete&&i.naturalWidth>0||i.__boltkThumb)?1:0})()";

    void waitForPhoto(final WebView w, final int my, final int n) {
        w.evaluateJavascript(PHOTO_JS, new android.webkit.ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                if (my != token) return;
                if ("1".equals(v) || n >= 20) { fade(my); return; }
                a.ui.postDelayed(new Runnable() { @Override public void run() { waitForPhoto(w, my, n + 1); } }, 100);
            }
        });
    }

    /**
     * 1 once the page has its content: no loading placeholder or spinner of the site's left, and
     * nothing added or changed for 250 ms (a list or chat that arrives in parts).
     */
    static final String CONTENT_JS = "(function(){var d=document;if(!window.__boltkQuiet){window.__boltkQuiet=Date.now();"
            + "new MutationObserver(function(){window.__boltkQuiet=Date.now()}).observe(d.body||d.documentElement,{childList:true,subtree:true})}"
            + "var l=d.querySelectorAll('.react-loading-skeleton,[aria-busy=\"true\"],[class*=\"Loader__\"],[class*=\"Spinner\"]');"
            + "for(var i=0;i<l.length;i++)if(l[i].checkVisibility?l[i].checkVisibility():l[i].offsetParent)return 0;"
            + "return Date.now()-window.__boltkQuiet>250?1:0})()";

    /** The picture stays until the live page has its content (at most 3 s after it is built). */
    void waitForContent(final WebView w, final int my, final int n) {
        w.evaluateJavascript(CONTENT_JS, new android.webkit.ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                if (my != token) return;
                if ("1".equals(v) || n >= 30) { fade(my); return; }
                a.ui.postDelayed(new Runnable() { @Override public void run() { waitForContent(w, my, n + 1); } }, 100);
            }
        });
    }

    void fade(final int my) {
        // the outline gives way a little slower than a photo: the page comes up through it
        view.animate().alpha(0f).setDuration(skel.getVisibility() == View.VISIBLE && card.getVisibility() != View.VISIBLE ? 200 : 120).withEndAction(new Runnable() {
            @Override public void run() { if (my == token) hide(); }
        }).start();
    }

    void hide() {
        token++;
        forWeb = null;
        view.animate().cancel();
        view.setVisibility(View.GONE);
        photo.setImageDrawable(null);
        still.setImageDrawable(null);
        still.setVisibility(View.GONE);
        skel.set(null, 0, false);
        overPhoto();
        photoUrl = null;
        photoBmp = null;
        itemShapes = null;
        shotMode = false;
    }
}

// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import android.content.Context;
import android.webkit.WebSettings;

import java.util.ArrayDeque;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The site's desktop pages, for what its phone pages leave out (buying facts of a listing, sorted
 * results). They are loaded by a hidden WebView: the same browser engine, cookies and sign-in as
 * the app's pages, only with the desktop version of the same Chrome in its User-Agent, as Chrome's
 * "Desktop site" does. One request at a time, a pause between them and a cap per ten minutes, so
 * it never looks like more than a person reading. Nothing at all while SiteGuard pauses.
 */
final class DesktopPages {
    static final long GAP_MS = 1500, WINDOW_MS = 10 * 60 * 1000;
    static final int MAX_PER_WINDOW = 40;

    private static final Object LOCK = new Object();
    private static final ArrayDeque<Long> times = new ArrayDeque<Long>();
    private static WebFetch fetch;
    private static String fetchMarket;

    private DesktopPages() { }

    /** Chrome's desktop User-Agent for the WebView's own Chrome version. */
    static String userAgent(Context c) {
        String v = "130";
        try {
            Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(WebSettings.getDefaultUserAgent(c));
            if (m.find()) v = m.group(1);
        } catch (Exception ignored) { }
        return "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" + v + ".0.0.0 Safari/537.36";
    }

    /** The page's HTML, or null (refused, paused, too many lately). Worker thread only. */
    static String get(Context c, String market, String url) {
        synchronized (LOCK) {
            if (SiteGuard.paused(c)) return null;
            long now = System.currentTimeMillis();
            while (!times.isEmpty() && now - times.peekFirst() > WINDOW_MS) times.pollFirst();
            if (times.size() >= MAX_PER_WINDOW) return null;
            if (!times.isEmpty()) {
                long wait = times.peekLast() + GAP_MS - now;
                if (wait > 0) try { Thread.sleep(wait); } catch (InterruptedException e) { return null; }
            }
            if (fetch == null || !market.equals(fetchMarket)) {
                if (fetch != null) fetch.close();
                fetch = WebFetch.blank(c.getApplicationContext(), market, null, userAgent(c));
                fetchMarket = market;
            }
            if (fetch == null) return null;
            times.addLast(System.currentTimeMillis());
            String body = fetch.get(url);
            if (SiteGuard.paused(c)) { close(); return null; } // that answer was the refusal
            return body;
        }
    }

    /** Drops the hidden WebView (app closed, or refused). Any thread. */
    static void close() {
        synchronized (LOCK) {
            if (fetch != null) fetch.close();
            fetch = null;
        }
    }
}

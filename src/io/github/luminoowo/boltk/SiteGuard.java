// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.regex.Pattern;

/**
 * Kleinanzeigen shuts out a network for a while ("IP-Bereich vorübergehend gesperrt") when it sees
 * requests it does not trust from there. Once that page shows up anywhere (a page, a side request),
 * boltK makes no requests of its own for some hours: no desktop pages, no preloading, no background
 * checks. Only what the user opens is loaded, and that shows the site's own message.
 */
final class SiteGuard {
    static final long PAUSE_MS = 6L * 60 * 60 * 1000;
    // the page's text comes with a broken encoding at times ("spÃ¤ter"), so the umlaut is left open
    static final Pattern BLOCK_PAGE = Pattern.compile("IP-Bereich vor\\S{1,12}bergehend gesperrt");

    private SiteGuard() { }

    static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences("site_guard", Context.MODE_PRIVATE);
    }

    /** Whether boltK's own requests are paused. */
    static boolean paused(Context c) {
        return System.currentTimeMillis() < prefs(c).getLong("until", 0);
    }

    /** The site refused this network: pause. True when it was not paused yet. */
    static boolean blocked(Context c) {
        boolean was = paused(c);
        prefs(c).edit().putLong("until", System.currentTimeMillis() + PAUSE_MS).apply();
        return !was;
    }

    static boolean isBlockPage(String body) {
        return body != null && BLOCK_PAGE.matcher(body).find();
    }
}

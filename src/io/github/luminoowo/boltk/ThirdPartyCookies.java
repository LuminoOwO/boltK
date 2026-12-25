// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;

import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Third-party cookies: off for every page. Kleinanzeigen itself, its sign-in included, works
 * without them. Only a payment box that another company shows inside a page (a frame) may need
 * them. Just before such a frame loads, boltK asks: allow here (this page only), always for that
 * company, or no. Only that company's own cookie domains are allowed (PROVIDERS, kept as small as
 * possible). While they are allowed on a page, every other outside site's cookies set there are
 * deleted when the page is left, and "here only" deletes the company's cookies too.
 */
final class ThirdPartyCookies {
    /** id, name (0: use the id's string below), cookie domains. */
    static final String[][] PROVIDERS = {
            {"paypal", "PayPal", "paypal.com"},
            {"klarna", "Klarna", "klarna.com"},
            {"card", "", "adyen.com", "adyenpayments.com"}, // card check (3-D Secure) by the site's payment provider
    };
    static final String ASK = "tpc_ask";

    enum Answer { HERE, ALWAYS, NO }

    /** Per page (WebView): what is allowed there, what was refused, outside hosts seen while allowed. */
    static final class State {
        final Set<String> here = new HashSet<String>(), refused = new HashSet<String>(), seen = new HashSet<String>();
        boolean on;
    }

    final MainActivity a;
    final Handler ui = new Handler(Looper.getMainLooper());
    final Map<WebView, State> states = Collections.synchronizedMap(new WeakHashMap<WebView, State>());

    ThirdPartyCookies(MainActivity a) { this.a = a; }

    SharedPreferences prefs() { return a.getSharedPreferences("settings", Context.MODE_PRIVATE); }

    static String name(Context c, String[] p) { return p[1].length() > 0 ? p[1] : c.getString(R.string.tpc_card); }

    static String domains(String[] p) {
        StringBuilder b = new StringBuilder();
        for (int i = 2; i < p.length; i++) b.append(b.length() > 0 ? ", " : "").append(p[i]);
        return b.toString();
    }

    boolean always(String id) { return prefs().getBoolean("tpc_" + id, false); }

    static boolean under(String host, String domain) { return host.equals(domain) || host.endsWith("." + domain); }

    static String[] provider(String host) {
        for (String[] p : PROVIDERS) for (int i = 2; i < p.length; i++) if (under(host, p[i])) return p;
        return null;
    }

    State state(WebView v) {
        synchronized (states) {
            State s = states.get(v);
            if (s == null) { s = new State(); states.put(v, s); }
            return s;
        }
    }

    /**
     * Every request of a page (request thread). A frame of a listed company: asks first, and holds
     * the frame until answered, so if allowed it loads with its cookies.
     */
    void onRequest(final WebView v, WebResourceRequest req) {
        Uri u = req.getUrl();
        String host = u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.ROOT);
        if (host.length() == 0 || MainActivity.isSite(u)) return;
        final State s = state(v);
        if (s.on) s.seen.add(host);
        if (req.isForMainFrame()) return;
        String accept = req.getRequestHeaders().get("Accept");
        if (accept == null || !accept.contains("text/html")) return; // only frames (documents)
        final String[] p = provider(host);
        if (p == null || s.here.contains(p[0]) || s.refused.contains(p[0])) return;
        if (always(p[0])) { allow(v, s, p[0]); return; }
        if (!prefs().getBoolean(ASK, true) || !MainActivity.foreground) { s.refused.add(p[0]); return; }
        Answer ans = ask(p);
        if (ans == Answer.NO) { s.refused.add(p[0]); return; }
        if (ans == Answer.ALWAYS) prefs().edit().putBoolean("tpc_" + p[0], true).apply();
        allow(v, s, p[0]);
    }

    /** Shows the question and waits for it (up to a minute; no answer is a no). */
    Answer ask(final String[] p) {
        final Answer[] out = {Answer.NO};
        final CountDownLatch done = new CountDownLatch(1);
        ui.post(new Runnable() {
            @Override public void run() {
                String n = name(a, p);
                try {
                    new AlertDialog.Builder(a)
                            .setTitle(a.getString(R.string.tpc_title, n))
                            .setMessage(a.getString(R.string.tpc_msg, n, domains(p)))
                            .setPositiveButton(R.string.tpc_here, new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface d, int w) { out[0] = Answer.HERE; }
                            })
                            .setNeutralButton(a.getString(R.string.tpc_always, n), new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface d, int w) { out[0] = Answer.ALWAYS; }
                            })
                            .setNegativeButton(R.string.tpc_no, null)
                            .setOnDismissListener(new DialogInterface.OnDismissListener() {
                                @Override public void onDismiss(DialogInterface d) { done.countDown(); }
                            })
                            .show();
                } catch (RuntimeException e) { // the activity is going away
                    done.countDown();
                }
            }
        });
        try { done.await(60, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
        return out[0];
    }

    /** Turns third-party cookies on for this page before the frame goes out. */
    void allow(final WebView v, State s, String id) {
        s.here.add(id);
        s.on = true;
        final CountDownLatch done = new CountDownLatch(1);
        ui.post(new Runnable() {
            @Override public void run() {
                try { CookieManager.getInstance().setAcceptThirdPartyCookies(v, true); } catch (RuntimeException ignored) { }
                done.countDown();
            }
        });
        try { done.await(5, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
    }

    /** The page goes to a new document or closes (main thread): off again, outside cookies cleaned up. */
    void leave(WebView v) {
        State s;
        synchronized (states) { s = states.remove(v); }
        if (v != null) try { CookieManager.getInstance().setAcceptThirdPartyCookies(v, false); } catch (RuntimeException ignored) { }
        if (s == null || !s.on) return;
        for (String host : s.seen) {
            String[] p = provider(host);
            if (p != null && always(p[0])) continue; // allowed for good: kept
            remove(host);
        }
        CookieManager.getInstance().flush();
    }

    /** Deletes the cookies a host can see (set for the host or one of its parent domains). */
    static void remove(String host) {
        CookieManager cm = CookieManager.getInstance();
        String url = "https://" + host + "/";
        String all = cm.getCookie(url);
        if (all == null) return;
        String[] parts = host.split("\\.");
        for (String c : all.split(";")) {
            String n = c.trim();
            int eq = n.indexOf('=');
            if (eq > 0) n = n.substring(0, eq);
            if (n.length() == 0) continue;
            cm.setCookie(url, n + "=; Max-Age=0; Path=/");
            for (int i = 0; i < parts.length - 1; i++) {
                StringBuilder d = new StringBuilder();
                for (int k = i; k < parts.length; k++) d.append('.').append(parts[k]);
                cm.setCookie(url, n + "=; Max-Age=0; Path=/; Domain=" + d);
            }
        }
    }
}

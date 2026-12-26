// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * GET requests made by the WebView itself, so they go out exactly as the site's own requests do:
 * same browser engine, cookies, origin and referer, plus the headers the site sent with its last
 * unread-count request (captured by inject.js). No retries and no workarounds: a refused request
 * is reported as such and the caller stops.
 *
 * Either wraps the app's WebView while it shows a Kleinanzeigen page, or (background check) a hidden
 * WebView holding an empty document on the market's www origin.
 */
final class WebFetch {
    private static final long TIMEOUT_S = 20;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final WebView web;
    private final boolean own;
    private final String headers;
    private int seq;
    /** HTTP status of the last request (0: network error or timeout). */
    int status;

    private WebFetch(WebView web, boolean own, JSONObject headers) {
        this.web = web;
        this.own = own;
        this.headers = headers == null ? "{}" : headers.toString();
    }

    /** Wraps a WebView that shows a Kleinanzeigen page. Main thread. */
    static WebFetch on(WebView web, JSONObject headers) {
        return new WebFetch(web, false, headers);
    }

    /**
     * A hidden WebView with an empty document on https://www.kleinanzeigen.de/. Call from a worker
     * thread; returns null if it could not be set up in time.
     */
    static WebFetch blank(final Context c, final String market, JSONObject headers) {
        return blank(c, market, headers, null);
    }

    /** As blank(), with another User-Agent (null: the WebView's own). */
    static WebFetch blank(final Context c, final String market, JSONObject headers, final String userAgent) {
        final WebView[] w = new WebView[1];
        final CountDownLatch ready = new CountDownLatch(1);
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override public void run() {
                try {
                    WebView v = new WebView(c);
                    v.getSettings().setJavaScriptEnabled(true);
                    if (userAgent != null) v.getSettings().setUserAgentString(userAgent);
                    v.setWebViewClient(new WebViewClient() {
                        @Override public void onPageFinished(WebView view, String url) { ready.countDown(); }
                    });
                    v.loadDataWithBaseURL("https://www.kleinanzeigen." + market + "/",
                            "<!doctype html><title></title>", "text/html", "utf-8", null);
                    w[0] = v;
                } catch (Exception e) { // no WebView available (being updated, disabled)
                    ready.countDown();
                }
            }
        });
        try {
            if (!ready.await(TIMEOUT_S, TimeUnit.SECONDS) || w[0] == null) return null;
        } catch (InterruptedException e) {
            return null;
        }
        return new WebFetch(w[0], true, headers);
    }

    /** Returns the body for HTTP 200, otherwise null (see status). Worker thread only. */
    String get(String url) {
        final int id = ++seq;
        final String start = "(function(id,url,h){var r=window.__boltkRes||(window.__boltkRes={});"
                + "var x=new XMLHttpRequest();x.open('GET',url);x.withCredentials=true;"
                + "for(var k in h)x.setRequestHeader(k,h[k]);"
                + "x.onloadend=function(){var s=x.status,b=x.responseText||'';r[id]={s:s,b:s===200||/IP-Bereich/.test(b)?b:''}};x.send()})("
                + id + "," + JSONObject.quote(url) + "," + headers + ")";
        final String poll = "(function(){var r=window.__boltkRes&&window.__boltkRes[" + id + "];"
                + "if(r)delete window.__boltkRes[" + id + "];return r||null})()";
        status = 0;
        if (!eval(start, null)) return null;
        long end = System.currentTimeMillis() + TIMEOUT_S * 1000;
        final String[] out = new String[1];
        while (System.currentTimeMillis() < end) {
            try { Thread.sleep(250); } catch (InterruptedException e) { return null; }
            if (!eval(poll, out)) return null;
            if (out[0] == null || out[0].equals("null")) continue;
            try {
                JSONObject r = new JSONObject(out[0]);
                status = r.optInt("s");
                String body = r.optString("b");
                if (SiteGuard.isBlockPage(body)) { // the site shut this network out: boltK stops asking
                    SiteGuard.blocked(web.getContext());
                    status = 403;
                    return null;
                }
                if (BuildConfig.DEBUG && status != 200) Log.d(MainActivity.TAG, "GET " + url.replaceAll("\\?.*", "") + " -> " + status);
                return status == 200 ? body : null;
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }

    /**
     * Runs a JS expression that gives a promise (an async function call) and returns its result as
     * JSON, or null on an error or timeout. Worker thread only.
     */
    String call(String asyncExpr) {
        final int id = ++seq;
        final String start = "(function(id){var r=window.__boltkRes||(window.__boltkRes={});"
                + "Promise.resolve().then(function(){return " + asyncExpr + "})"
                + ".then(function(v){r[id]={b:JSON.stringify(v)}},function(){r[id]={b:null}})})(" + id + ")";
        final String poll = "(function(){var r=window.__boltkRes&&window.__boltkRes[" + id + "];"
                + "if(r)delete window.__boltkRes[" + id + "];return r||null})()";
        if (!eval(start, null)) return null;
        long end = System.currentTimeMillis() + TIMEOUT_S * 1000;
        final String[] out = new String[1];
        while (System.currentTimeMillis() < end) {
            try { Thread.sleep(250); } catch (InterruptedException e) { return null; }
            if (!eval(poll, out)) return null;
            if (out[0] == null || out[0].equals("null")) continue;
            try {
                JSONObject r = new JSONObject(out[0]);
                return r.isNull("b") ? null : r.optString("b");
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }

    /** Runs JS on the main thread and waits for its result. */
    private boolean eval(final String js, final String[] out) {
        final CountDownLatch done = new CountDownLatch(1);
        ui.post(new Runnable() {
            @Override public void run() {
                try {
                    web.evaluateJavascript(js, new ValueCallback<String>() {
                        @Override public void onReceiveValue(String v) {
                            if (out != null) out[0] = v;
                            done.countDown();
                        }
                    });
                } catch (Exception e) {
                    done.countDown();
                }
            }
        });
        try {
            return done.await(TIMEOUT_S, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            return false;
        }
    }

    /** Destroys the hidden WebView (no-op for a wrapped one). Any thread. */
    void close() {
        if (!own) return;
        ui.post(new Runnable() {
            @Override public void run() { web.destroy(); }
        });
    }
}

// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebBackForwardList;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import org.json.JSONObject;

import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends Activity {

    static final String TAG = "boltK";
    static final int REQ_FILE = 1;
    static final int REQ_MOD_ZIP = 7, REQ_MOD_DIR = 8, REQ_FOLDER = 9;
    static final int REQ_VOICE = 10;
    WebView voiceFor; // the page that asked for voice search
    static final int REQ_LOCATION = 2;
    static final int REQ_NOTIFY = 3;

    /** Site domains (the part after "kleinanzeigen."). Keep in sync with the manifest intent filter. */
    static final String[] MARKETS = {"de"};
    static final Set<String> SITE_HOSTS = new HashSet<String>();
    static {
        for (String m : MARKETS) SITE_HOSTS.add("kleinanzeigen." + m);
    }

    /** Other hosts that always stay in the app when external links are on (payments, sign-in checks). */
    static final String[] KEEP_IN_APP = {"auth0.com", "paypal.com", "paypalobjects.com", "adyen.com", "adyenpayments.com",
            "klarna.com", "klarnaservices.com", "stripe.com", "stripe.network", "google.com", "gstatic.com", "recaptcha.net",
            "dhl.de", "hermesworld.com", "myhermes.de"};

    static final int[] TAB_ICONS = {R.drawable.ic_home, R.drawable.ic_browse, R.drawable.ic_sell, R.drawable.ic_inbox, R.drawable.ic_profile};
    static final int[] TAB_ICONS_ON = {R.drawable.ic_home_on, R.drawable.ic_browse_on, R.drawable.ic_sell_on, R.drawable.ic_inbox_on, R.drawable.ic_profile_on};
    static final int[] TAB_LABELS = {R.string.tab_home, R.string.tab_browse, R.string.tab_sell, R.string.tab_inbox, R.string.tab_profile};
    /** Web page per tab; null = a native panel (Browse, Profile). */
    // as in the official app: Search (Home), Favourites, Post an ad, Messages, Meins (your ads)
    static final String[] TAB_PATHS = {"/", "/m-merkliste.html", "/p-anzeige-aufgeben-schritt2.html", "/m-nachrichten.html", "/m-meine-anzeigen.html"};

    /** One page on a tab's stack. web is null while it is unloaded (memory cap or restored state). */
    static final class Layer {
        String url;
        WebView web;
        long shown;
        /** Opened from the Settings menu: Back shows the menu again. */
        boolean fromSettings;
        Layer(String url) { this.url = url; }
    }
    /** Live WebViews kept at most; older hidden pages are unloaded and reload when shown again. */
    static final int MAX_LIVE = 8;
    /** Per tab: the pages opened on it. Home, Sell and Inbox have their root page at index 0. */
    @SuppressWarnings("unchecked")
    final ArrayList<Layer>[] stacks = new ArrayList[5];
    int tab = 0;
    FrameLayout content;
    /**
     * Listings draw their photo under the status bar, as in the app: the window lays out behind it,
     * content is padded by its height, and a listing's page alone gets as much negative margin
     * (fitTop). The status bar keeps its colour except over such a page, where it turns clear.
     */
    int statusH, normalStatus;
    boolean statusKnown, statusEdge, statusPhoto;
    /** Pages whose bar turned solid (scrolled past the photo): dark status icons there in light mode. */
    final java.util.WeakHashMap<WebView, Boolean> solidBars = new java.util.WeakHashMap<WebView, Boolean>();
    View navBar, navLine;
    /** The WebView on screen, or the last one shown (never null after onCreate). */
    WebView web;
    SettingsPanel settings;
    /** Set before recreate() (colour change) so the settings page opens again. */
    boolean settingsReopen;
    Placeholder placeholder;
    final boolean[] panelShown = new boolean[5];
    ProgressBar progress;
    PhotoViewer viewer;
    ImageCache images;
    SiteFiles site;
    final ThirdPartyCookies cookies = new ThirdPartyCookies(this);
    final ImageView[] tabIcons = new ImageView[5];
    final TextView[] tabTexts = new TextView[5];
    TextView inboxBadge;
    /** True while the activity is resumed: the background check then leaves the counts to the site. */
    static volatile boolean foreground;
    final Runnable readCounts = new Runnable() {
        @Override public void run() { readSiteCounts(false); }
    };
    int accent, inactive;
    final Handler ui = new Handler(Looper.getMainLooper());

    SharedPreferences prefs;
    String market;
    boolean dark;
    String coreJs, coreCss, signInCss, injectJs;
    final Set<String> blocked = new HashSet<String>();
    /** Blocklist lines with a path: "host/path-start", for hosts that also serve something needed. */
    final java.util.List<String> blockedPaths = new java.util.ArrayList<String>();
    /** The Privacy mod's switches (read in updateInjectJs; the request thread reads blockOn). */
    volatile boolean blockOn = true;
    final Set<String> loggedBlocked = new HashSet<String>();

    ValueCallback<Uri[]> fileCallback;
    Uri cameraUri;
    GeolocationPermissions.Callback geoCallback;
    String geoOrigin;

    /** Cookie writes after a page load, one at a time and off the UI thread. */
    static final java.util.concurrent.ExecutorService COOKIE_FLUSH =
            java.util.concurrent.Executors.newSingleThreadExecutor();
    static final Runnable flushCookies = new Runnable() {
        @Override public void run() { CookieManager.getInstance().flush(); }
    };

    static final String DARK_MODE = "dark_mode";
    /** "OLED black": in dark mode, black surfaces instead of the site's dark grey. */
    static final String OLED = "oled_black";
    /** OLED black is on and boltK is dark (read once, like every colour; changing it restarts). */
    boolean oled;

    /** Dark mode On or Off overrides the phone's theme for boltK (System setting leaves it alone). */
    @Override
    protected void attachBaseContext(Context base) {
        super.attachBaseContext(base);
        String m = base.getSharedPreferences("settings", MODE_PRIVATE).getString(DARK_MODE, "system");
        if (m.equals("system")) return;
        Configuration c = new Configuration();
        c.uiMode = (base.getResources().getConfiguration().uiMode & ~Configuration.UI_MODE_NIGHT_MASK)
                | (m.equals("on") ? Configuration.UI_MODE_NIGHT_YES : Configuration.UI_MODE_NIGHT_NO);
        applyOverrideConfiguration(c);
    }

    /** Whether boltK would be dark with the current Dark mode choice. */
    boolean wouldBeDark() {
        String m = prefs.getString(DARK_MODE, "system");
        if (!m.equals("system")) return m.equals("on");
        return (getApplicationContext().getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override
    protected void onCreate(Bundle saved) {
        setTheme(Schemes.THEME[scheme(this)]); // the scheme's accent in dialogs and controls
        super.onCreate(saved);
        prefs = getSharedPreferences("settings", MODE_PRIVATE);
        market = defaultMarket();
        dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        oled = dark && prefs.getBoolean(OLED, false);
        if (oled) {
            getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.BLACK));
            applySystemBars();
        }
        accent = accent(this);
        inactive = getColor(R.color.tab_inactive);
        loadAssets();

        images = new ImageCache(this);
        images.startSession();
        site = new SiteFiles(this);
        site.start();
        CookieManager.getInstance().setAcceptCookie(true);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);

        content = new FrameLayout(this);
        content.setBackgroundColor(col(R.color.page_bg));
        // Panels at the bottom: pages opened from them go on top (addPageView)
        placeholder = new Placeholder(this);
        content.addView(placeholder.view, new FrameLayout.LayoutParams(-1, -1));
        settings = new SettingsPanel(this);
        content.addView(settings.view(), new FrameLayout.LayoutParams(-1, -1));
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setIndeterminate(false);
        progress.setProgressTintList(ColorStateList.valueOf(accent));
        progress.setVisibility(View.GONE);
        content.addView(progress, new FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP));
        viewer = new PhotoViewer(this);
        content.addView(viewer.view(), new FrameLayout.LayoutParams(-1, -1));
        root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1f));

        // the app's bar casts a faint shadow on the page instead of a line
        navLine = new View(this);
        navLine.setBackground(new android.graphics.drawable.GradientDrawable(
                android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM, new int[] {0x00000000, 0x09000000}));
        content.addView(navLine, new FrameLayout.LayoutParams(-1, dpf(5 / 3f), Gravity.BOTTOM));
        navBar = buildNav();
        // the app's five tabs are 1/5 of a row 8dp wider than the screen (centres 4dp further out)
        LinearLayout.LayoutParams nl = new LinearLayout.LayoutParams(-1, dp(NAV_DP));
        nl.leftMargin = nl.rightMargin = -dp(4);
        root.addView(navBar, nl);

        setContentView(root);
        Ui.apply(root);
        content.setClipToPadding(false);
        applySystemBars();
        // laid out behind the status bar (listings draw their photo there): pages start under it, and
        // the keyboard's room is kept here (adjustResize does not shrink a window laid out like this)
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public android.view.WindowInsets onApplyWindowInsets(View v, android.view.WindowInsets in) {
                int top = in.getSystemWindowInsetTop(), bottom = in.getSystemWindowInsetBottom();
                if (top != statusH) {
                    statusH = top;
                    content.setPadding(0, top, 0, 0);
                    fitAll();
                    updateChrome();
                }
                if (v.getPaddingBottom() != bottom) v.setPadding(0, 0, 0, bottom);
                return in;
            }
        });
        // while the keyboard is up the tab bar goes (as in the app): it would ride on the keyboard
        root.getViewTreeObserver().addOnGlobalLayoutListener(new android.view.ViewTreeObserver.OnGlobalLayoutListener() {
            @Override public void onGlobalLayout() {
                boolean open = keyboardShown();
                if (open != imeOpen) { imeOpen = open; updateChrome(); }
            }
        });
        for (int i = 0; i < 5; i++) stacks[i] = new ArrayList<Layer>();
        Notifier.schedule(this);
        Updates.check(this, false);

        if (!prefs.getBoolean("photos_moved", false)) {
            // Up to 1.1.0 photos went into the WebView's own cache, which keeps them: clear it once
            WebView t = new WebView(this);
            t.clearCache(true);
            t.destroy();
            prefs.edit().putBoolean("photos_moved", true).apply();
        }

        if (saved != null && restoreStacks(saved)) {
            refresh();
        } else {
            stacks[0].add(new Layer(base() + "/"));
            refresh();
            Uri data = getIntent().getData();
            if (isSite(data)) openLink(data.toString());
        }
        if (saved != null && saved.getBoolean("settings_open")) settings.show();
        else if (saved == null) shortcut(getIntent());
    }

    /** The launcher icon's shortcuts (res/xml/shortcuts.xml): Inbox, Add item, Your searches. */
    boolean shortcut(Intent i) {
        String act = i == null ? null : i.getAction(), pre = Shell.class.getPackage().getName() + ".";
        if (act == null || !act.startsWith(pre)) return false;
        act = act.substring(pre.length());
        settings.close();
        viewer.close();
        if (act.equals("INBOX")) openTab(3);
        else if (act.equals("SELL")) openTab(2);
        else if (act.equals("SEARCHES")) { if (tab != 0) openTab(0); openSearch(); }
        else return false;
        return true;
    }

    /** Bottom bar height, as in the official app. */
    static final int NAV_DP = 56;

    String base() {
        return "https://www.kleinanzeigen." + market;
    }

    /** Kleinanzeigen has one site; "market" stays as a key so stored per-site values keep working. */
    static String defaultMarket() {
        return "de";
    }

    // ---------- Assets ----------

    void loadAssets() {
        coreJs = readAsset("inject.js");
        // the dark theme (used while html[data-theme=dark]), and the colour scheme's version of the site's
        // colour tokens (none for Kleinanzeigen's own green)
        String sc = Schemes.IDS[scheme(this)];
        coreCss = readAsset("themes/light.css") + "\n" + readAsset("inject.css") + "\n" + readAsset("themes/dark.css")
                + (sc.equals("kleinanzeigen") ? "" : "\n" + readAsset("themes/" + sc + ".css"))
                + (oled ? "\n" + readAsset("themes/oled.css") : "");
        // sign-in only takes the colour tokens (its own page, not the site's) and their use there
        signInCss = readAsset("themes/light.css") + "\n" + readAsset("themes/dark.css")
                + (sc.equals("kleinanzeigen") ? "" : "\n" + readAsset("themes/" + sc + ".css"))
                + (oled ? "\n" + readAsset("themes/oled.css") : "") + "\n" + readAsset("signin.css");
        updateInjectJs();
        for (String line : readAsset("blocklist.txt").split("\n")) {
            line = line.trim();
            if (line.length() == 0 || line.startsWith("#")) continue;
            if (line.indexOf('/') > 0) blockedPaths.add(line); else blocked.add(line);
        }
    }

    void updateInjectJs() {
        java.util.List<Mods.Mod> mods = Mods.all(this);
        org.json.JSONObject privacy = Mods.ifOn(this, prefs, "privacy");
        blockOn = privacy != null && privacy.optBoolean("block", true);
        boolean consent = privacy != null && privacy.optBoolean("consent", true);
        injectJs = coreJs
                .replace("__VERSION__", jsString(BuildConfig.VERSION_NAME))
                .replace("__TEXTS__", "{inbox:" + jsString(getString(R.string.tab_inbox))
                        + ",favourites:" + jsString(getString(R.string.tab_browse))
                        + ",myads:" + jsString(getString(R.string.t_myads))
                        + ",post:" + jsString(getString(R.string.tab_sell))
                        + ",save:" + jsString(getString(R.string.t_save))
                        + ",write:" + jsString(getString(R.string.t_write))
                        + ",send:" + jsString(getString(R.string.t_send))
                        + ",protect:" + jsString(getString(R.string.t_protect))
                        + ",offer:" + jsString(getString(R.string.t_offer))
                        + ",plusprotect:" + jsString(getString(R.string.t_plusprotect))
                        + ",since:" + jsString(getString(R.string.t_since))
                        + ",adcount:" + jsString(getString(R.string.t_adcount))
                        + ",savesearch:" + jsString(getString(R.string.t_savesearch))
                        + ",yesterday:" + jsString(getString(R.string.t_yesterday))
                        + ",showmore:" + jsString(getString(R.string.t_showmore))
                        + ",similar:" + jsString(getString(R.string.t_similar))
                        + ",favnone:" + jsString(getString(R.string.t_favnone))
                        + ",favnonetext:" + jsString(getString(R.string.t_favnonetext))
                        + ",searchnone:" + jsString(getString(R.string.t_searchnone))
                        + ",adsnone:" + jsString(getString(R.string.t_adsnone))
                        + ",adsnonetext:" + jsString(getString(R.string.t_adsnonetext))
                        + ",more:" + jsString(getString(R.string.t_more))
                        + ",chatreport:" + jsString(getString(R.string.t_chatreport))
                        + ",chatblock:" + jsString(getString(R.string.t_chatblock))
                        + ",chatprofile:" + jsString(getString(R.string.t_chatprofile))
                        + ",adsonline1:" + jsString(getString(R.string.t_adsonline1))
                        + ",adsonline:" + jsString(getString(R.string.t_adsonline))
                        + ",prosearch:" + jsString(getString(R.string.t_prosearch))
                        + ",cancel:" + jsString(getString(R.string.t_cancel))
                        + ",recent:" + jsString(getString(R.string.t_recent))
                        + ",recentclear:" + jsString(getString(R.string.t_recentclear))
                        + ",searchwhat:" + jsString(getString(R.string.t_searchwhat))
                        + ",voice:" + jsString(getString(R.string.t_voice))
                        + ",searchnonetext:" + jsString(getString(R.string.t_searchnonetext))
                        + ",statads:" + jsString(getString(R.string.t_statads))
                        + ",statfollowers:" + jsString(getString(R.string.t_statfollowers))
                        + ",statfollowing:" + jsString(getString(R.string.t_statfollowing))
                        + ",notifications:" + jsString(getString(R.string.t_notifications)) + ",foryou:" + jsString(getString(R.string.t_foryou)) + ",allcats:" + jsString(getString(R.string.t_allcats))
                        + ",icons:" + jsString(android.text.TextUtils.join(",", Schemes.SVG_TO[scheme(this)] != null ? Schemes.SVG_TO[scheme(this)] : Schemes.SVG_FROM))
                        + ",fship:" + jsString(getString(R.string.t_fship))
                        + ",fcarrier:" + jsString(getString(R.string.t_fcarrier))
                        + ",pricefrom:" + jsString(getString(R.string.t_pricefrom)) + ",rent:" + jsString(getString(R.string.t_rent)) + ",moredetails:" + jsString(getString(R.string.t_moredetails)) + ",ago:" + jsString(getString(R.string.t_ago))
                        + ",priceto:" + jsString(getString(R.string.t_priceto))
                        + ",fbuynow:" + jsString(getString(R.string.t_fbuynow))
                        + ",fseller:" + jsString(getString(R.string.t_fseller))
                        + ",fadtype:" + jsString(getString(R.string.t_fadtype))
                        + ",searchsaved:" + jsString(getString(R.string.t_searchsaved))
                        + ",results:" + jsString(getString(R.string.t_results))
                        + ",apply:" + jsString(getString(R.string.t_apply))
                        + ",sort:" + jsString(getString(R.string.t_sort))
                        + ",sorting:" + jsString(getString(R.string.t_sorting))
                        + ",fbuynowonly:" + jsString(getString(R.string.t_fbuynowonly))
                        + ",reset:" + jsString(getString(R.string.t_reset))
                        + ",close:" + jsString(getString(R.string.t_close))
                        + ",sortbest:" + jsString(getString(R.string.t_sortbest))
                        + ",sortnew:" + jsString(getString(R.string.t_sortnew))
                        + ",sortcheap:" + jsString(getString(R.string.t_sortcheap))
                        + ",sortdear:" + jsString(getString(R.string.t_sortdear))
                        + ",sortnear:" + jsString(getString(R.string.t_sortnear))
                        + ",message:" + jsString(getString(R.string.t_message))
                        + ",favads:" + jsString(getString(R.string.t_favads))
                        + ",searchall:" + jsString(getString(R.string.t_searchall))
                        + ",searchin:" + jsString(getString(R.string.t_searchin))
                        + ",location:" + jsString(getString(R.string.t_location))
                        + ",category:" + jsString(getString(R.string.t_category))
                        + ",price:" + jsString(getString(R.string.t_price))
                        + ",filters:" + jsString(getString(R.string.t_filters))
                        + ",justin:" + jsString(getString(R.string.t_justin))
                        + ",favsearches:" + jsString(getString(R.string.t_favsearches))
                        + ",settings:" + jsString(getString(R.string.t_settings))
                        + ",share:" + jsString(getString(R.string.it_share))
                        + ",back:" + jsString(getString(R.string.it_back))+ "}")
                .replace("__DARK__", dark ? "true" : "false")
                .replace("__OLED__", oled ? "true" : "false")
                .replace("__CONSENT__", consent ? "true" : "false")
                .replace("__TOKENS__", jsString(readAsset("themes/tokens.txt").trim()))
                .replace("__PRELOAD__", prefs.getBoolean("preload", true) ? "true" : "false")
                .replace("__SWIPE__", prefs.getBoolean("tab_swipe", false) ? "true" : "false")
                // last, so text inside styles and mods is never taken for a placeholder
                .replace("__SIGNIN_CSS__", jsString(signInCss))
                .replace("__CSS__", jsString(coreCss + Mods.css(mods, prefs)))
                .replace("__MODS__", Mods.js(mods, prefs));
    }

    String readAsset(String name) {
        try {
            InputStream in = getAssets().open(name);
            BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String l;
            while ((l = r.readLine()) != null) sb.append(l).append('\n');
            r.close();
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    static String jsString(String s) {
        StringBuilder sb = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '\\': sb.append("\\\\"); break;
                case '"': sb.append("\\\""); break;
                case '\n': sb.append("\\n"); break;
                case '\r': break;
                default: sb.append(c);
            }
        }
        return sb.append('"').toString();
    }

    // ---------- Bottom navigation ----------

    View buildNav() {
        LinearLayout nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setBackgroundColor(col(R.color.bar_bg));
        nav.setClickable(true);
        TypedValue ripple = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, ripple, true);

        for (int i = 0; i < 5; i++) {
            final int idx = i;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER_HORIZONTAL | Gravity.TOP);
            item.setPadding(0, dpf(16 / 3f), 0, 0);
            item.setBackgroundResource(ripple.resourceId);

            ImageView icon = new ImageView(this);
            icon.setImageResource(TAB_ICONS[i]);
            FrameLayout iconBox = new FrameLayout(this);
            iconBox.addView(icon, new FrameLayout.LayoutParams(dp(24), dp(24), Gravity.CENTER));
            if (i == 3) {
                inboxBadge = new TextView(this);
                inboxBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
                inboxBadge.setTextColor(0xFFFFFFFF);
                inboxBadge.setGravity(Gravity.CENTER);
                inboxBadge.setMinWidth(dp(16));
                inboxBadge.setPadding(dp(4), 0, dp(4), 0);
                android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
                bg.setColor(getColor(R.color.badge));
                bg.setCornerRadius(dp(8));
                inboxBadge.setBackground(bg);
                inboxBadge.setVisibility(View.GONE);
                FrameLayout.LayoutParams bl = new FrameLayout.LayoutParams(-2, dp(16), Gravity.TOP | Gravity.START);
                bl.leftMargin = dp(26);
                iconBox.addView(inboxBadge, bl);
            }
            item.addView(iconBox, new LinearLayout.LayoutParams(dp(48), dp(24)));

            TextView label = new TextView(this);
            label.setText(TAB_LABELS[i]);
            label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            label.setIncludeFontPadding(false);
            label.setPadding(0, dp(8), 0, 0);
            label.setGravity(Gravity.CENTER);
            label.setSingleLine(true);
            item.addView(label, new LinearLayout.LayoutParams(-2, -2));
            item.setContentDescription(getString(TAB_LABELS[i]));

            item.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { openTab(idx); }
            });
            if (i == 0) {
                item.setOnLongClickListener(new View.OnLongClickListener() {
                    @Override public boolean onLongClick(View v) {
                        Layer t = top(tab);
                        if (t != null && t.web != null) t.web.reload();
                        return true;
                    }
                });
            } else if (i == 4) {
                item.setOnLongClickListener(new View.OnLongClickListener() {
                    @Override public boolean onLongClick(View v) { showSettings(); return true; }
                });
            }
            tabIcons[i] = icon;
            tabTexts[i] = label;
            nav.addView(item, new LinearLayout.LayoutParams(0, -1, 1f));
        }
        highlight(0);
        return nav;
    }

    // ---------- Tabs and page layers ----------

    /** Number of pages that belong to a tab itself (its root page) and are never closed by Back. */
    static int base(int t) {
        return TAB_PATHS[t] != null ? 1 : 0;
    }

    Panel panelOf(int t) {
        return null; // every tab is a page of the site (the native Browse and Profile panels are boltV's)
    }

    Layer top(int t) {
        ArrayList<Layer> st = stacks[t];
        return st.isEmpty() ? null : st.get(st.size() - 1);
    }

    /** A tab tapped in the bottom bar. Tapping the open tab again goes back to its start. */
    void openTab(int i) {
        // the tapped tab's icon gives a little bounce (Animations mod)
        if (tabIcons[i] != null && Animations.on(this, "navicon")) {
            View ic = tabIcons[i];
            ic.animate().cancel();
            ic.setScaleX(0.78f);
            ic.setScaleY(0.78f);
            ic.animate().scaleX(1f).scaleY(1f).setDuration(320).setInterpolator(new android.view.animation.OvershootInterpolator(3f)).start();
        }
        if (i != tab) PageShots.capture(this, visibleWeb());
        shotSoon();
        placeholder.hide();
        settings.close();
        viewer.close();
        if (i == tab) {
            if (stacks[i].size() > base(i)) {
                popTo(i, base(i));
            } else if (panelOf(i) != null) {
                panelOf(i).show();
            } else {
                Layer t = top(i);
                if (t != null && t.web != null) t.web.evaluateJavascript("window.scrollTo({top:0,behavior:'smooth'})", null);
            }
            return;
        }
        tab = i;
        if (TAB_PATHS[i] != null && stacks[i].isEmpty()) stacks[i].add(new Layer(base() + TAB_PATHS[i]));
        if (panelOf(i) != null && !panelShown[i] && stacks[i].isEmpty()) {
            panelShown[i] = true;
            panelOf(i).show(); // may open a page (Browse without a category tree)
        }
        refresh();
        // the new tab fades in, rising a little (Animations mod)
        if (Animations.on(this, "tabs")) {
            content.animate().cancel();
            content.setAlpha(0.35f);
            content.setTranslationY(dp(6));
            content.animate().alpha(1f).translationY(0).setDuration(170)
                    .setInterpolator(new android.view.animation.DecelerateInterpolator()).start();
        }
    }

    /** Window y where the bottom bar starts (swipes on it don't count). */
    float navBarTop() {
        if (navBar == null || navBar.getVisibility() != View.VISIBLE) return Float.MAX_VALUE;
        int[] at = new int[2];
        navBar.getLocationInWindow(at);
        return at[1];
    }


    // Swipe between tabs (a setting): the screen follows the finger and the next tab comes in beside it.
    // Pages say at touchstart whether their spot may swipe (not on a sideways strip or an open sheet).
    float swX, swY, swD;
    boolean swOn, swDrag, swBusy;
    volatile int swJs; // this touch, from the page: 1 may swipe, -1 may not, 0 not known yet
    int swDir, swTo;
    View swCur, swNext;
    android.view.VelocityTracker swVel;

    /** The tab a swipe in that direction goes to (Sell is skipped: it's a form), or -1. */
    int swipeTarget(int dir) {
        int i = tab + dir;
        if (i == 2) i += dir;
        return i < 0 || i > 4 ? -1 : i;
    }

    /** What tab i shows now, made ready to be seen beside the current one; null if nothing can show yet. */
    View tabView(int i) {
        if (TAB_PATHS[i] != null && stacks[i].isEmpty()) stacks[i].add(new Layer(base() + TAB_PATHS[i]));
        Layer t = top(i);
        if (t != null) {
            live(t);
            t.web.onResume();
            return t.web;
        }
        Panel p = panelOf(i);
        return p == null ? null : p.view();
    }

    /** Swipe between tabs at once, without the finger (the bridge's swipeTab for mods). */
    void swipeTab(int dir) {
        if (!prefs.getBoolean("tab_swipe", false) || settings.visible() || viewer.visible()) return;
        int i = swipeTarget(dir > 0 ? 1 : -1);
        if (i >= 0) openTab(i);
    }

    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent e) {
        if (prefs == null || !prefs.getBoolean("tab_swipe", false)) return super.dispatchTouchEvent(e);
        int act = e.getActionMasked();
        if (act == android.view.MotionEvent.ACTION_DOWN) {
            swDrag = false;
            swJs = 0;
            float w = content.getWidth();
            swOn = !swBusy && !settings.visible() && !viewer.visible()
                    && e.getX() > dp(24) && e.getX() < w - dp(24) && e.getY() < navBarTop();
            swX = e.getX();
            swY = e.getY();
            if (swVel != null) swVel.recycle();
            swVel = android.view.VelocityTracker.obtain();
        }
        if (swVel != null) swVel.addMovement(e);
        if (swDrag) {
            dragTab(e, act);
            return true;
        }
        if (act == android.view.MotionEvent.ACTION_POINTER_DOWN) swOn = false;
        if (swOn && act == android.view.MotionEvent.ACTION_MOVE) {
            float dx = e.getX() - swX, dy = e.getY() - swY;
            if (Math.abs(dy) > dp(12) && Math.abs(dy) > Math.abs(dx)) {
                swOn = false; // scrolling up or down
            } else if (Math.abs(dx) > dp(16) && Math.abs(dx) > 2 * Math.abs(dy)) {
                int ok = top(tab) == null ? 1 : swJs;
                if (ok == 1) {
                    startDrag(e, dx);
                    return true;
                }
                if (ok == -1 || Math.abs(dx) > dp(48)) swOn = false;
            }
        }
        if (act == android.view.MotionEvent.ACTION_UP || act == android.view.MotionEvent.ACTION_CANCEL) swOn = false;
        return super.dispatchTouchEvent(e);
    }

    void startDrag(android.view.MotionEvent e, float dx) {
        android.view.MotionEvent cancel = android.view.MotionEvent.obtain(e);
        cancel.setAction(android.view.MotionEvent.ACTION_CANCEL);
        super.dispatchTouchEvent(cancel); // the page or row under the finger lets go
        cancel.recycle();
        swOn = false;
        swDrag = true;
        swX = e.getX();
        swD = 0;
        swDir = dx < 0 ? 1 : -1;
        Layer t = top(tab);
        swCur = t != null ? t.web : panelOf(tab) != null ? panelOf(tab).view() : null;
        swTo = swipeTarget(swDir);
        swNext = swTo >= 0 ? tabView(swTo) : null;
        if (swNext == swCur) swNext = null;
        if (swNext != null) {
            swNext.animate().cancel();
            swNext.setTranslationX(swDir * content.getWidth());
            swNext.setVisibility(View.VISIBLE);
        }
        if (swCur == null) swDrag = false;
    }

    void dragTab(android.view.MotionEvent e, int act) {
        float w = content.getWidth();
        if (act == android.view.MotionEvent.ACTION_MOVE) {
            float d = e.getX() - swX;
            d = swDir > 0 ? Math.min(0, d) : Math.max(0, d); // not past where it started
            if (swTo < 0) d *= 0.25f; // no tab there: it only gives a little
            swD = d;
            swCur.setTranslationX(d);
            if (swNext != null) swNext.setTranslationX(d + swDir * w);
            return;
        }
        if (act != android.view.MotionEvent.ACTION_UP && act != android.view.MotionEvent.ACTION_CANCEL) return;
        swDrag = false;
        float vx = 0;
        if (swVel != null) {
            swVel.computeCurrentVelocity(1000);
            vx = swVel.getXVelocity();
        }
        boolean fling = Math.abs(vx) > dp(500) && (vx < 0) == (swDir > 0) && Math.abs(swD) > dp(24);
        final boolean done = act == android.view.MotionEvent.ACTION_UP && swTo >= 0
                && (Math.abs(swD) > w / 3 || fling);
        final float end = done ? -swDir * w : 0;
        final View cur = swCur, next = swNext;
        final int to = swTo;
        long ms = (long) Math.max(120, Math.min(260, Math.abs(end - swD) / w * 300));
        swBusy = true;
        cur.animate().translationX(end).setDuration(ms).withEndAction(new Runnable() {
            @Override public void run() {
                swBusy = false;
                if (done) openTab(to);
                else refresh();
                cur.setTranslationX(0);
                if (next != null) next.setTranslationX(0);
            }
        }).start();
        if (next != null) next.animate().translationX(end + swDir * w).setDuration(ms).start();
    }

    /** Opens a page on top of the current tab; Back closes it and shows what was under it, unchanged. */
    void hideKeyboard() {
        android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (im != null) im.hideSoftInputFromWindow(getWindow().getDecorView().getWindowToken(), 0);
    }

    void push(String url) {
        // a search typed on the page underneath: its keyboard goes with it
        WebView left = visibleWeb();
        if (left != null) {
            left.clearFocus();
        }
        hideKeyboard();
        ui.postDelayed(new Runnable() { @Override public void run() { hideKeyboard(); } }, 350);
        PageShots.capture(this, left); // the page being left, as it is now (Fast inbox)
        settings.close();
        viewer.close();
        ArrayList<Layer> st = stacks[tab];
        Layer under = top(tab);
        Layer l = new Layer(url);
        st.add(l);
        if (preloaded != null && url.equals(preloadUrl)) {
            l.web = preloaded; // already loading since the finger touched the link
            preloaded = null;
            ui.removeCallbacks(dropPreload);
        }
        live(l);
        trim();
        String path = Uri.parse(url).getPath();
        // the filter page rises from the bottom over the results, as the app's sheet does
        final boolean sheet = "filters".equals(Skeleton.kind(url));
        placeholder.rise = sheet;
        if (path != null && path.startsWith("/s-") && !path.startsWith("/s-anzeige/") && !sheet) placeholder.grid(l.web);
        else placeholder.cover(l.web); // an item card replaces it with its photo and texts (openCard)
        final WebView slid = l.web;
        // the page slides in from the side (Animations mod; else it is just there)
        boolean anim = Animations.on(this, "slide");
        if (sheet) {
            l.web.setTranslationY(anim ? content.getHeight() : 0f);
            slid.animate().translationY(0).setDuration(anim ? RISE_MS : 0).setInterpolator(RISE).withEndAction(new Runnable() {
                @Override public void run() { refresh(); }
            }).start();
        } else {
            l.web.setTranslationX(anim ? content.getWidth() * 0.25f : 0f);
            slid.animate().translationX(0).setDuration(anim ? 180 : 0).withEndAction(new Runnable() {
                @Override public void run() { refresh(); }
            }).start();
        }
        // if anything stops the slide halfway, the page would stay offset with the one under showing
        ui.postDelayed(new Runnable() {
            @Override public void run() {
                Layer t = top(tab);
                if (t == null || t.web != slid || slid.getTranslationX() == 0f && slid.getTranslationY() == 0f) return;
                slid.animate().cancel();
                slid.setTranslationX(0f);
                slid.setTranslationY(0f);
                refresh();
            }
        }, 600);
        // the page under stays visible during the slide; refresh() hides it afterwards
        if (under != null && under.web != null) {
            under.web.setVisibility(View.VISIBLE);
            freeze(under.web); // an item page has no bottom bar: the page under keeps its size, no reflow
        }
        l.web.setVisibility(View.VISIBLE);
        current(l.web);
        highlight(tab);
        updateChrome();
    }

    /** Keeps a page at its present height while the bottom bar comes or goes (no reflow mid-animation). */
    void freeze(View v) {
        int h = v.getHeight();
        if (h == 0 || v.getLayoutParams().height == h) return;
        FrameLayout.LayoutParams f = new FrameLayout.LayoutParams(-1, h, Gravity.TOP);
        f.topMargin = topMargin(v);
        v.setLayoutParams(f);
    }

    void unfreeze(View v) {
        if (v.getLayoutParams().height == -1) return;
        FrameLayout.LayoutParams f = new FrameLayout.LayoutParams(-1, -1);
        f.topMargin = topMargin(v);
        v.setLayoutParams(f);
    }

    // ---------- Loading on touch ----------

    WebView preloaded;
    String preloadUrl;
    /** WebViews whose page has said it is built (Bridge.built): no cover needed for them. */
    final java.util.WeakHashMap<WebView, Boolean> builtWebs = new java.util.WeakHashMap<WebView, Boolean>();

    boolean built(WebView w) { return builtWebs.containsKey(w); }
    final Runnable dropPreload = new Runnable() {
        @Override public void run() { cancelPreload(); }
    };

    /** Starts loading a page the finger rests on; push() uses it if the tap follows. */
    void preload(String url) {
        if (SiteGuard.paused(this)) return;
        if (url.equals(preloadUrl) && preloaded != null) return;
        cancelPreload();
        preloadUrl = url;
        preloaded = newWeb();
        preloaded.setVisibility(View.GONE);
        content.addView(preloaded, content.indexOfChild(placeholder.view), new FrameLayout.LayoutParams(-1, -1));
        fitTop(preloaded, url);
        preloaded.loadUrl(url);
        ui.postDelayed(dropPreload, 4000);
    }

    /**
     * Once Home has loaded, the Inbox page loads hidden, so the first tap on Inbox shows it at once
     * (instead of a blank page and a spinner). Signed in only: signed out, Inbox is the log-in page.
     */
    final Runnable preloadInbox = new Runnable() {
        @Override public void run() {
            if (!stacks[3].isEmpty() || tab == 3 || !foreground || SiteGuard.paused(MainActivity.this)) return;
            if (prefs.getString("user_login_" + market, "").length() == 0) return;
            Layer l = new Layer(base() + TAB_PATHS[3]);
            stacks[3].add(l);
            live(l);
            l.web.setVisibility(View.GONE);
            l.web.onPause();
        }
    };

    void cancelPreload() {
        ui.removeCallbacks(dropPreload);
        if (preloaded == null) return;
        Layer tmp = new Layer(preloadUrl);
        tmp.web = preloaded;
        preloaded = null;
        preloadUrl = null;
        destroy(tmp);
    }

    /** A Vinted link opened by a tap (bridge), a deep link or a notification. */
    void openLink(String url) {
        Uri u = Uri.parse(url);
        if (!isSite(u)) return;
        String p = u.getPath() == null ? "/" : u.getPath();
        // Links to a tab's own start page switch to that tab
        if ((p.equals("/") || p.length() == 0) && u.getQuery() == null) { if (tab != 0) openTab(0); popTo(0, 1); return; }
        // "Post an ad" anywhere is the Post tab (which opens the form at once, like the app)
        if (p.equals("/p-anzeige-aufgeben.html") && u.getQuery() == null) { if (tab != 2) openTab(2); return; }
        // the other tabs' own pages, too (TAB_PATHS)
        for (int i = 1; i < TAB_PATHS.length; i++)
            if (p.equals(TAB_PATHS[i]) && u.getQuery() == null) { if (tab != i) openTab(i); popTo(i, 1); return; }
        push(url);
    }

    /** Closes the pages of tab t above the first n. */
    void popTo(int t, int n) {
        ArrayList<Layer> st = stacks[t];
        while (st.size() > n) destroy(st.remove(st.size() - 1));
        refresh();
    }

    /**
     * The page now shown (a tab, or the one under after Back) gets its picture taken a moment later,
     * once it has held still (Fast inbox): one taken while leaving a page is often of the next one.
     */
    final Runnable shotLater = new Runnable() {
        @Override public void run() { PageShots.capture(MainActivity.this, visibleWeb()); }
    };

    void shotSoon() {
        ui.removeCallbacks(shotLater);
        ui.postDelayed(shotLater, 2500);
    }

    /** Back from the top page: slides it out and shows the page under it. */
    void pop() {
        Layer leaving = top(tab);
        if (leaving != null) PageShots.capture(this, leaving.web); // before the cover or the slide
        shotSoon();
        placeholder.hide();
        ArrayList<Layer> st = stacks[tab];
        final Layer l = st.remove(st.size() - 1);
        Layer under = top(tab);
        if (under != null) live(under);
        if (under != null) { unfreeze(under.web); under.web.setVisibility(View.VISIBLE); }
        // back from a chat: the conversation list under it shows the newest message, as in the app
        if (under != null && under.web != null && "chat".equals(Skeleton.kind(l.web != null ? l.web.getUrl() : l.url))
                && "inbox".equals(Skeleton.kind(under.web.getUrl()))) {
            under.web.reload();
            ui.postDelayed(new Runnable() { @Override public void run() { readSiteCounts(true); } }, 1500); // now read
        }
        else if (under == null && panelOf(tab) != null) panelOf(tab).view().setVisibility(View.VISIBLE);
        if (l.fromSettings) settings.reshow();
        if (l.web == null) { refresh(); return; }
        freeze(l.web); // the bottom bar may come back under it as it slides out
        if (!Animations.on(this, "slide")) { destroy(l); refresh(); return; }
        if ("filters".equals(Skeleton.kind(l.web.getUrl()))) // the filter page goes down again, as the app's sheet
            l.web.animate().translationY(content.getHeight()).setDuration(200)
                    .setInterpolator(new android.view.animation.AccelerateInterpolator(1.5f)).withEndAction(new Runnable() {
                @Override public void run() { destroy(l); }
            }).start();
        else l.web.animate().translationX(content.getWidth() * 0.25f).alpha(0f).setDuration(160).withEndAction(new Runnable() {
            @Override public void run() { destroy(l); }
        }).start();
        refresh(l);
    }

    void destroy(Layer l) {
        if (l.web == null) return;
        WebView w = l.web;
        l.web = null;
        cookies.leave(w);
        w.animate().cancel();
        content.removeView(w);
        w.stopLoading();
        w.setWebChromeClient(null);
        w.destroy();
    }

    /** Makes sure a page has a live WebView (it reloads its last URL if it was unloaded). */
    void live(Layer l) {
        if (l.web != null) return;
        l.web = newWeb();
        content.addView(l.web, content.indexOfChild(placeholder.view), new FrameLayout.LayoutParams(-1, -1));
        fitTop(l.web, l.url);
        l.web.loadUrl(l.url);
    }

    /** Unloads the longest-hidden pages above the memory cap (roots stay). */
    void trim() {
        while (true) {
            int liveCount = 0;
            Layer oldest = null;
            for (int t = 0; t < 5; t++) {
                for (int k = 0; k < stacks[t].size(); k++) {
                    Layer l = stacks[t].get(k);
                    if (l.web == null) continue;
                    liveCount++;
                    boolean visible = t == tab && k == stacks[t].size() - 1;
                    if (!visible && k >= base(t) && (oldest == null || l.shown < oldest.shown)) oldest = l;
                }
            }
            if (liveCount <= MAX_LIVE || oldest == null) return;
            String u = oldest.web.getUrl();
            if (u != null && u.startsWith("http")) oldest.url = u;
            destroy(oldest);
        }
    }

    void refresh() {
        refresh(null);
    }

    /** Shows the current tab's top page (or its panel) and hides everything else; keep stays as it is. */
    void refresh(Layer keep) {
        Layer t = top(tab);
        if (t != null) live(t);
        // the cover belongs to one page: another one shown (a tab switch) takes it away, and a tab's
        // page that is not built yet (its first load) gets it
        WebView shown = t == null ? null : t.web;
        if (placeholder.forWeb != null && placeholder.forWeb != shown) placeholder.hide();
        if (shown != null && !built(shown) && isSite(Uri.parse(String.valueOf(t.url)))) placeholder.coverTab(shown);
        for (int k = 0; k < 5; k++) {
            Panel pn = panelOf(k);
            if (pn != null) pn.view().setVisibility(k == tab && t == null ? View.VISIBLE : View.GONE);
            for (Layer l : stacks[k]) {
                if (l.web == null || l == keep) continue;
                boolean on = l == t;
                if (on && l.web.getVisibility() != View.VISIBLE) l.web.setVisibility(View.VISIBLE);
                if (on) unfreeze(l.web);
                if (!on && l.web.getVisibility() != View.GONE) {
                    l.web.setVisibility(View.GONE);
                    unfreeze(l.web);
                    l.web.onPause();
                }
            }
        }
        if (t != null) current(t.web);
        else progress.setVisibility(View.GONE);
        highlight(tab);
        updateChrome();
    }

    /** The WebView now on screen. */
    void current(WebView w) {
        if (w == null) return;
        w.onResume();
        if (web != w) {
            web = w;
            progress.setVisibility(w.getProgress() < 100 ? View.VISIBLE : View.GONE);
            progress.setProgress(w.getProgress());
        }
        for (int k = 0; k < 5; k++) for (Layer l : stacks[k]) if (l.web == w) l.shown = System.currentTimeMillis();
    }

    /** The visible page, if a WebView is on screen. */
    WebView visibleWeb() {
        Layer t = top(tab);
        return t == null ? null : t.web;
    }

    /** A WebView that shows a Vinted page, for requests made by the site itself (visible one first). */
    WebView anySiteWeb() {
        WebView v = visibleWeb();
        if (v != null && v.getUrl() != null && isSite(Uri.parse(v.getUrl()))) return v;
        for (int k = 0; k < 5; k++) for (Layer l : stacks[k]) {
            if (l.web != null && l.web.getUrl() != null && isSite(Uri.parse(l.web.getUrl()))) {
                l.web.onResume(); // a hidden page is paused and would never answer; paused again on the next refresh()
                return l.web;
            }
        }
        return null;
    }

    Layer layerOf(WebView v) {
        for (int k = 0; k < 5; k++) for (Layer l : stacks[k]) if (l.web == v) return l;
        return null;
    }

    /** The address of the page in v: the one it was opened at while its first load runs. */
    String urlOf(WebView v) {
        Layer l = layerOf(v);
        String u = v.getUrl();
        if (l != null && l.url != null && (!built(v) || u == null || !u.startsWith("http"))) return l.url;
        return u;
    }

    /** The user signed in or out on page w: the other pages still show the old state, so reload them. */
    /**
     * The signed-in account as page w shows it: "out", {"id": ...} (an account id the site's own
     * page statistics carry, on some pages only), "in" (signed in, no id on this page) or null.
     */
    static final String USER_JS = "(function(){var t=(window.kaGaConfig||{}).trackingAttributes||{};"
            + "if(t.logged_in===false||t.logged_in==='false')return 'out';"
            + "if(t.user_id)return {id:String(t.user_id)};"
            + "if(document.querySelector('#logout-area,#logout-form-submit'))return 'in';"
            + "if(document.querySelector('#login-area'))return 'out';"
            + "return null})()";

    /** Remembers who is signed in; a change (signed in or out on page w) reloads the other pages. */
    void watchUser(final WebView w) {
        final String m = market;
        w.evaluateJavascript(USER_JS, new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                if (v == null || "null".equals(v)) return;
                String cached = prefs.getString("user_login_" + m, "");
                if ("\"out\"".equals(v)) {
                    if (cached.length() == 0) return;
                    prefs.edit().remove("user_login_" + m).apply();
                    Notifier.meta(MainActivity.this).edit().putBoolean("signed_in", false).apply();
                    showBadge(new int[]{0, 0});
                    Notifier.store(MainActivity.this, m, 0, 0);
                    PageShots.clearSoon(MainActivity.this); // signed out: no pictures of their chats stay
                    reloadOthers(w);
                    return;
                }
                String id = "in";
                try {
                    Object o = new org.json.JSONTokener(v).nextValue();
                    if (o instanceof JSONObject) id = ((JSONObject) o).optString("id", "in");
                } catch (Exception ignored) { }
                Notifier.meta(MainActivity.this).edit().putBoolean("signed_in", true).apply();
                if (id.equals(cached) || (id.equals("in") && cached.length() > 0)) return; // no change
                prefs.edit().putString("user_login_" + m, id).apply();
                ui.removeCallbacks(readCounts);
                ui.postDelayed(readCounts, 1500);
                if (cached.equals("in")) return; // the same account; now its id is known
                if (cached.length() > 0) PageShots.clearSoon(MainActivity.this); // another account
                reloadOthers(w);
            }
        });
    }

    /** Buying facts per listing path (Bridge.listingFacts), the last 50. */
    static final java.util.LinkedHashMap<String, String> LISTING_FACTS = new java.util.LinkedHashMap<String, String>(16, 0.75f, true) {
        @Override protected boolean removeEldestEntry(java.util.Map.Entry<String, String> e) { return size() > 50; }
    };

    /** A listing's buying facts from its desktop page (DesktopPages), or null. Worker thread. */
    static String fetchListingFacts(Context c, String market, String url) {
        String page = DesktopPages.get(c, market, url);
        return page == null ? null : listingFacts(page);
    }

    /**
     * The facts in a desktop listing page: the seller's "Aktiv seit" day, and the site's
     * trxVipSection (a JSON object in a script; older pages wrote it as a JS object literal).
     */
    static String listingFacts(String page) {
        try {
            JSONObject o = new JSONObject();
            java.util.regex.Matcher since = java.util.regex.Pattern.compile("Aktiv seit (?:<!--.*?-->|\\s)*(\\d{2}\\.\\d{2}\\.\\d{4})").matcher(page);
            if (since.find()) o.put("since", since.group(1));
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("trxVipSection\\s*=\\s*\\{").matcher(page);
            if (!m.find()) return o.length() > 0 ? o.toString() : null;
            String t = page.substring(m.end() - 1, Math.min(page.length(), m.end() + 4000));
            JSONObject trx = null;
            try { trx = (JSONObject) new org.json.JSONTokener(t).nextValue(); } catch (Exception ignored) { }
            if (trx != null) {
                if (trx.has("buyerFeeInEuroCent")) o.put("fee", trx.optInt("buyerFeeInEuroCent"));
                o.put("buy", trx.optBoolean("isShippableBuyNowEnabled") || trx.optBoolean("isF2fBuyNowEnabled") || trx.optBoolean("isBuyNowEnabled"));
                o.put("offer", trx.optBoolean("isShippableOfferEnabled") || trx.optBoolean("isF2fOfferEnabled") || trx.optBoolean("isOfferEnabled"));
            } else {
                java.util.regex.Matcher f = java.util.regex.Pattern.compile("buyerFeeInEuroCent\"?:\\s*(\\d+)").matcher(t);
                if (f.find()) o.put("fee", Integer.parseInt(f.group(1)));
                o.put("buy", t.matches("(?s).*BuyNowEnabled\"?:\\s*true.*"));
                o.put("offer", t.matches("(?s).*OfferEnabled\"?:\\s*true.*"));
            }
            return o.toString();
        } catch (Exception e) {
            return null;
        }
    }

    /** Sorted result pages (Bridge.sortedResults), the last 12. */
    static final java.util.LinkedHashMap<String, String> SORTED = new java.util.LinkedHashMap<String, String>(16, 0.75f, true) {
        @Override protected boolean removeEldestEntry(java.util.Map.Entry<String, String> e) { return size() > 12; }
    };
    /** The filter page's rise from the bottom (the app's sheet), and its easing. */
    static final int RISE_MS = 250;
    static final android.view.animation.Interpolator RISE = new android.view.animation.DecelerateInterpolator(1.5f);

    static final java.util.regex.Pattern SORTS = java.util.regex.Pattern.compile("RECOMMENDED|SORTING_DATE|PRICE_AMOUNT|PRICE_AMOUNT_DESC|DISTANCE");

    /**
     * The listings of a result page in another order. The phone page knows only "newest"; the desktop
     * page sorts (?sortingField=). It is fetched without cookies, and only its listings come back, with
     * pictures, scripts, styles and classes taken out (a few kB instead of 700).
     */
    static String fetchSorted(Context c, String market, String url) {
        String b = DesktopPages.get(c, market, url);
        if (b == null) return null;
        int i = b.indexOf("<article"), j = b.lastIndexOf("</article>");
        if (i < 0 || j < i) return "";
        String t = b.substring(i, j + 10);
        return t.replaceAll("(?s)<svg.*?</svg>", "").replaceAll("(?s)<script.*?</script>", "")
                .replaceAll("(?s)<style.*?</style>", "").replaceAll(" (class|style)=\"[^\"]*\"", "").replaceAll("\\s+", " ");
    }

    /** Each WebView's page, for the request thread (WebView.getUrl() is main-thread only). */
    final java.util.Map<WebView, String> pageUrls =
            java.util.Collections.synchronizedMap(new java.util.WeakHashMap<WebView, String>());

    static final java.util.regex.Pattern CONVERSATION =
            java.util.regex.Pattern.compile("/messagebox/api/users/[^/]+/conversations/[^/?]+");

    /**
     * The Messages list loads its first conversation on its own (the site's two-pane layout), and
     * loading one marks it read. In boltK the list is a list only: that request is refused, so a
     * message stays unread until its chat is opened, as in the app.
     */
    boolean opensChatUnasked(WebView v, WebResourceRequest req) {
        Uri u = req.getUrl();
        if (!"GET".equals(req.getMethod()) || !"gateway.kleinanzeigen.de".equals(u.getHost()) || u.getPath() == null
                || !CONVERSATION.matcher(u.getPath()).matches()) return false;
        String page = pageUrls.get(v);
        return page != null && "inbox".equals(Skeleton.kind(page));
    }

    void reloadOthers(final WebView w) {
        forEachWeb(new ValueCallback<WebView>() {
            @Override public void onReceiveValue(WebView o) { if (o != w && isSite(Uri.parse(String.valueOf(o.getUrl())))) o.reload(); }
        });
    }

    void forEachWeb(ValueCallback<WebView> f) {
        for (int k = 0; k < 5; k++) for (Layer l : stacks[k]) if (l.web != null) f.onReceiveValue(l.web);
    }

    /** Closes every page and starts again on Home (market change, cleared data). */
    void resetAll() {
        for (int k = 0; k < 5; k++) {
            for (Layer l : stacks[k]) destroy(l);
            stacks[k].clear();
            panelShown[k] = false;
        }
        tab = 0;
        stacks[0].add(new Layer(base() + "/"));
        refresh();
    }

    /** A row/tile of a panel: opens the page on top of it; Back returns to the panel. */
    void openFromPanel(String path) {
        push(path.startsWith("http") ? path : base() + path);
    }

    /** The launcher's Search shortcut: Home's search field, focused (once the page has it). */
    void openSearch() {
        popTo(0, base(0));
        Layer t = top(0);
        if (t != null && t.web != null) focusSearch(t.web, 0);
    }

    void focusSearch(final WebView w, final int tries) {
        ui.postDelayed(new Runnable() {
            @Override public void run() {
                w.evaluateJavascript("(function(){var i=document.getElementById('headerbar-search-query');if(!i)return false;i.focus();return true})()",
                        new ValueCallback<String>() {
                            @Override public void onReceiveValue(String v) {
                                if (!"true".equals(v)) { if (tries < 20) focusSearch(w, tries + 1); return; }
                                w.requestFocus();
                                android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                                if (im != null) im.showSoftInput(w, 0);
                            }
                        });
            }
        }, tries == 0 ? 300 : 250);
    }

    void highlight(int sel) {
        for (int i = 0; i < 5; i++) {
            int c = i == sel ? accent : inactive;
            tabIcons[i].setImageResource(i == sel ? TAB_ICONS_ON[i] : TAB_ICONS[i]);
            tabIcons[i].setImageTintList(ColorStateList.valueOf(c));
            tabTexts[i].setTextColor(c);
        }
    }

    /** Like the official app, item pages and checkout have no bottom bar. */
    boolean imeOpen;

    boolean keyboardShown() {
        View r = getWindow().getDecorView();
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsets in = r.getRootWindowInsets();
            return in != null && in.isVisible(android.view.WindowInsets.Type.ime());
        }
        android.graphics.Rect f = new android.graphics.Rect();
        r.getWindowVisibleDisplayFrame(f);
        return r.getHeight() - f.bottom > r.getHeight() / 4;
    }

    void updateChrome() {
        WebView v = visibleWeb();
        String p = "", cur = null;
        if (v != null && v.getUrl() != null) {
            cur = v.getUrl();
            Uri u = Uri.parse(cur);
            p = u.getPath() == null ? "" : u.getPath();
        } else if (v != null) {
            Layer l = layerOf(v);
            if (l != null) { cur = l.url; p = Uri.parse(l.url).getPath(); }
            if (p == null) p = "";
        }
        boolean chat = p.startsWith("/m-nachrichten") && cur != null && cur.contains("conversationId=");
        boolean full = p.startsWith("/s-anzeige/") || p.startsWith("/checkout.html") || p.startsWith("/s-suche-eingrenzen") || p.startsWith("/nachrichten/s-anbieter-kontaktieren")
                || p.startsWith("/s-bestandsliste") || p.startsWith("/pro/") || p.startsWith("/m-benachrichtigungen") || chat; // a seller's page (a business's too), the notifications: no tabs, as in the app
        statusFor(v, cur);
        navFor(chat || p.startsWith("/m-benachrichtigungen")); // (the notifications too: the page's gap colour below the list)
        int vis = full || imeOpen ? View.GONE : View.VISIBLE;
        if (navBar.getVisibility() != vis) {
            navBar.setVisibility(vis);
            navLine.setVisibility(vis);
        }
    }

    boolean restoreStacks(Bundle b) {
        boolean any = false;
        for (int k = 0; k < 5; k++) {
            ArrayList<String> urls = b.getStringArrayList("stack_" + k);
            if (urls == null) continue;
            for (String u : urls) stacks[k].add(new Layer(u));
            any |= !urls.isEmpty();
        }
        if (stacks[0].isEmpty()) stacks[0].add(new Layer(base() + "/"));
        tab = Math.max(0, Math.min(4, b.getInt("tab", 0)));
        if (panelOf(tab) != null) panelShown[tab] = true;
        if (TAB_PATHS[tab] != null && stacks[tab].isEmpty()) stacks[tab].add(new Layer(base() + TAB_PATHS[tab]));
        live(stacks[0].get(0)); // Home always loaded
        return any || b.containsKey("tab");
    }

    // ---------- Settings ----------

    /** boltK's settings page (SettingsPanel). */
    void showSettings() {
        settings.show();
    }

    /** A site page opened from the Settings menu: Back returns to the menu. */
    void pushFromSettings(String path) {
        settings.keep = true; // the menu stays until the page shows, then fades away (reveal)
        push(base() + path);
        settings.keep = false;
        Layer t = top(tab);
        if (t == null) return;
        t.fromSettings = true;
        settingsFor = t.web;
        ui.removeCallbacks(settingsAway);
        ui.postDelayed(settingsAway, 2000);
    }

    WebView settingsFor;
    final Runnable settingsAway = new Runnable() {
        @Override public void run() { settingsFor = null; settings.fadeAway(); }
    };

    /** Log out as the site does it: its account menu's Log out button, on the Home page. */
    void logOut() {
        settings.close();
        openTab(0);
        Layer h = top(0);
        if (h == null || h.web == null) return;
        h.web.evaluateJavascript("(function(){var m=document.querySelector('[data-testid=user-menu-button]');"
                + "if(!m)return 0;m.click();var n=0,t=setInterval(function(){var b=document.querySelector('[data-testid=logout-button]');"
                + "if(b){clearInterval(t);(b.closest('button')||b).click()}else if(++n>30)clearInterval(t)},100);return 1})()", null);
    }

    void confirmClearData() {
        new AlertDialog.Builder(this)
                .setTitle(R.string.set_clear_data)
                .setMessage(R.string.clear_data_msg)
                .setPositiveButton(R.string.clear, new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int which) {
                        CookieManager.getInstance().removeAllCookies(null);
                        CookieManager.getInstance().flush();
                        WebStorage.getInstance().deleteAllData();
                        web.clearCache(true);
                        web.clearFormData();
                        images.clearAll();
                        PageShots.clearSoon(MainActivity.this);
                        SharedPreferences.Editor e = prefs.edit();
                        for (String k : prefs.getAll().keySet()) if (k.startsWith("profile_") || k.startsWith("user_")) e.remove(k);
                        e.apply();
                        toast(R.string.data_cleared);
                        resetAll();
                    }
                })
                .setNegativeButton(android.R.string.cancel, null)
                .show();
    }

    // ---------- WebView ----------

    WebView spare;

    /** A configured WebView for a new page; one is kept ready so opening a page does not wait for it. */
    WebView newWeb() {
        WebView w = spare != null ? spare : makeWeb();
        spare = null;
        ui.postDelayed(new Runnable() {
            @Override public void run() { if (spare == null && !isFinishing()) spare = makeWeb(); }
        }, 1500);
        return w;
    }

    WebView makeWeb() {
        final WebView web = new WebView(this);
        web.setBackgroundColor(col(R.color.page_bg));
        // Hidden until the page is styled, so the unstyled site never flashes
        web.setAlpha(0f);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        // Vinted pages get the site's own dark theme (inject.js); other pages (e.g. payment
        // providers) fall back to algorithmic darkening.
        if (android.os.Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(true);

        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false); // a payment box may ask: ThirdPartyCookies

        web.addJavascriptInterface(new Bridge(web), "boltkApp");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String ua, String disposition, String mime, long len) {
                download(url, ua, disposition, mime);
            }
        });
        return web;
    }

    void reveal(final WebView v) {
        v.setAlpha(1f); // no animate().cancel(): that stopped a running push slide halfway
        placeholder.revealed(v);
        if (v == settingsFor) { ui.removeCallbacks(settingsAway); settingsAway.run(); }
    }

    /**
     * What page scripts in boltK's WebViews can ask of the app (inject.js uses it): open a Vinted
     * link as a new page, show photos full screen. Anything else is ignored.
     */
    final class Bridge {
        final WebView owner;
        Bridge(WebView w) { owner = w; }

        /**
         * A listing's buying facts, which the site writes only into its desktop page
         * (window.trxVipSection): buy now, price offers, the buyer protection fee. That page is
         * fetched once per listing, without cookies (it needs no account), and the answer goes to
         * window.__boltkFacts(facts) on the asking page, or null.
         */
        /** Whether the app has a fresh copy of the site's category tree (SiteFiles.tree). */
        @android.webkit.JavascriptInterface
        public boolean treeFresh() { return site.treeFresh(); }

        /** The category tree a filter or results page loaded, to keep: only from those pages of the site. */
        @android.webkit.JavascriptInterface
        public void keepTree(final String json) {
            ui.post(new Runnable() {
                @Override public void run() {
                    String at = pageUrls.get(owner);
                    if (at != null && ("filters".equals(Skeleton.kind(at)) || "catalog".equals(Skeleton.kind(at))) && isSite(Uri.parse(at))) site.keepTree(json);
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void listingFacts(final String url) {
            final Uri u = Uri.parse(url);
            if (!isSite(u) || u.getPath() == null || !u.getPath().startsWith("/s-anzeige/")) return;
            final String key = u.getPath();
            new Thread(new Runnable() {
                @Override public void run() {
                    String facts;
                    synchronized (LISTING_FACTS) { facts = LISTING_FACTS.get(key); }
                    if (facts == null) {
                        facts = fetchListingFacts(MainActivity.this, market, "https://www.kleinanzeigen." + market + key);
                        if (facts != null) synchronized (LISTING_FACTS) { LISTING_FACTS.put(key, facts); }
                    }
                    final String js = "window.__boltkFacts&&window.__boltkFacts(" + (facts == null ? "null" : facts) + ")";
                    ui.post(new Runnable() { @Override public void run() { owner.evaluateJavascript(js, null); } });
                }
            }).start();
        }

        /**
         * A result page in the order asked for (?sortingField= in its address), from the desktop page:
         * window.__boltkSorted(html of its listings) on the asking page, or null when it can't be had.
         */
        @android.webkit.JavascriptInterface
        public void sortedResults(final String url) { sortedResultsTo(url, "__boltkSorted"); }

        /** As sortedResults, the answer going to window[callback] (a name of letters and digits). */
        @android.webkit.JavascriptInterface
        public void sortedResultsTo(final String url, final String callback) {
            if (callback == null || !callback.matches("__boltk[A-Za-z0-9]{1,40}")) return;
            final Uri u = Uri.parse(url);
            final String sort = u.getQueryParameter("sortingField");
            if (!isSite(u) || !"catalog".equals(Skeleton.kind(url)) || sort == null || !SORTS.matcher(sort).matches()) return;
            final String key = u.getPath() + "?sortingField=" + sort;
            new Thread(new Runnable() {
                @Override public void run() {
                    String html;
                    synchronized (SORTED) { html = SORTED.get(key); }
                    if (html == null) {
                        html = fetchSorted(MainActivity.this, market, "https://www.kleinanzeigen." + market + key);
                        if (html != null) synchronized (SORTED) { SORTED.put(key, html); }
                    }
                    final String js = "window." + callback + "&&window." + callback + "(" + (html == null ? "null" : JSONObject.quote(html)) + ")";
                    ui.post(new Runnable() { @Override public void run() { owner.evaluateJavascript(js, null); } });
                }
            }).start();
        }

        /** The status bar's height in CSS px: a listing (drawn under it) keeps its own bar below it. */
        @android.webkit.JavascriptInterface
        public float statusInset() { return statusH / getResources().getDisplayMetrics().density; }

        /** A listing has sized its photos (CSS px): the cover over it while it loads takes the same box. */
        @android.webkit.JavascriptInterface
        public void photoBox(final float ph, final float pb) {
            ui.post(new Runnable() { @Override public void run() { placeholder.pageBox(owner, ph, pb); } });
        }

        /** A listing's bar turned solid (true) or clear over the photo again: the status icons follow. */
        @android.webkit.JavascriptInterface
        public void barSolid(final boolean solid) {
            ui.post(new Runnable() {
                @Override public void run() {
                    solidBars.put(owner, solid);
                    if (owner == visibleWeb()) updateChrome();
                }
            });
        }

        /** The site's "network temporarily shut out" page showed (inject.js): boltK stops asking for a while. */
        @android.webkit.JavascriptInterface
        public void siteBlocked() {
            if (!SiteGuard.blocked(MainActivity.this)) return;
            DesktopPages.close();
            ui.post(new Runnable() {
                @Override public void run() { cancelPreload(); toast(R.string.site_blocked); }
            });
        }

        @android.webkit.JavascriptInterface
        public void open(final String url) {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb() || url == null) return;
                    Uri u = Uri.parse(url);
                    if (!"https".equals(u.getScheme()) || !isSite(u)) return;
                    openLink(url);
                }
            });
        }

        /** An item card was tapped: its photo shows at once (placeholder) while the item page loads. */
        /** The outline of the page as built (inject.js), for the next time this kind of page loads. */
        @android.webkit.JavascriptInterface
        public void outline(String url, String json) { Skeleton.save(MainActivity.this, url, json); }

        /** Whether loading outlines are wanted (Animations mod): else the page isn't measured. */
        @android.webkit.JavascriptInterface
        public boolean outlineOn() { return Animations.on(MainActivity.this, "outline"); }

        /** Whether a chat starts loading while the finger rests on it (Fast inbox mod). */
        @android.webkit.JavascriptInterface
        public boolean chatPreload() { return PageShots.on(MainActivity.this, "preload"); }

        /** Whether the connection is metered (mobile data), for "Only on Wi-Fi". */
        @android.webkit.JavascriptInterface
        public boolean favMetered() {
            android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            return cm == null || cm.isActiveNetworkMetered();
        }

        /** The page in this WebView has been taken over by the site and the mods have run on it (the argument is unused). */
        @android.webkit.JavascriptInterface
        public void built(final String itemTexts) {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (BuildConfig.DEBUG) Log.d(TAG, "built: " + owner.getUrl() + " " + itemTexts);
                    builtWebs.put(owner, Boolean.TRUE);
                    placeholder.built(owner);
                    // the Inbox, Notifications or a chat: its picture for next time, once its content is in
                    if (PageShots.wanted(owner.getUrl())) ui.postDelayed(new Runnable() {
                        @Override public void run() { if (owner == visibleWeb()) PageShots.capture(MainActivity.this, owner); }
                    }, 2500);
                }
            });
        }

        /** A listing card was tapped: as openItem, and the cover shows its title and price too (Placeholder.Card). */
        @android.webkit.JavascriptInterface
        public void openCard(final String url, final String photo, final String info) {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb() || url == null) return;
                    Uri u = Uri.parse(url);
                    if (!"https".equals(u.getScheme()) || !isSite(u)) return;
                    openLink(url);
                    Layer t = top(tab);
                    JSONObject card = null;
                    try { card = new JSONObject(info); } catch (Exception ignored) { }
                    if (t != null && t.web != null && t.web != owner) placeholder.show(t.web, photo, card);
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void openItem(final String url, final String photo) {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb() || url == null) return;
                    Uri u = Uri.parse(url);
                    if (!"https".equals(u.getScheme()) || !isSite(u)) return;
                    openLink(url);
                    Layer t = top(tab);
                    if (t != null && t.web != null && t.web != owner) placeholder.show(t.web, photo, null);
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void photos(final String json, final int index) {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb()) return;
                    viewer.page = owner.getUrl();
                    viewer.web = owner;
                    viewer.show(json, index);
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void preload(final String url) {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb() || url == null || !prefs.getBoolean("preload", true)) return;
                    Uri u = Uri.parse(url);
                    if ("https".equals(u.getScheme()) && isSite(u)) MainActivity.this.preload(url);
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void cancelPreload() {
            ui.post(new Runnable() {
                @Override public void run() { MainActivity.this.cancelPreload(); }
            });
        }

        @android.webkit.JavascriptInterface
        public void share(final String url, final String title) {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb() || url == null) return;
                    Uri u = Uri.parse(url);
                    if (!"https".equals(u.getScheme()) || !isSite(u)) return;
                    Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(Intent.EXTRA_TEXT, url);
                    if (title != null && title.length() > 0) send.putExtra(Intent.EXTRA_SUBJECT, title);
                    try { startActivity(Intent.createChooser(send, null)); } catch (Exception e) { }
                }
            });
        }

        /** Voice search, as the app's mic: there when the phone has speech input. */
        @android.webkit.JavascriptInterface
        public boolean canVoice() {
            try {
                return new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH).resolveActivity(getPackageManager()) != null;
            } catch (Exception e) { return false; }
        }

        @android.webkit.JavascriptInterface
        public void voice() {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb()) return;
                    Intent i = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                            .putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_WEB_SEARCH)
                            .putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, java.util.Locale.getDefault().toLanguageTag()) // the phone's language
                            .putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                    voiceFor = owner;
                    try { startActivityForResult(i, REQ_VOICE); } catch (Exception e) { voiceFor = null; }
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void swipeOk(boolean ok) {
            swJs = ok ? 1 : -1; // read by the touch handling of this same touch; no ui.post: that would come late
        }

        @android.webkit.JavascriptInterface
        public void swipeTab(final int dir) {
            ui.post(new Runnable() {
                @Override public void run() { if (owner == visibleWeb()) MainActivity.this.swipeTab(dir); }
            });
        }

        /** Closes the page it is on (a page opened on top), whatever its own history holds. */
        @android.webkit.JavascriptInterface
        public void close() {
            ui.post(new Runnable() {
                @Override public void run() {
                    Layer t = top(tab);
                    if (t != null && t.web == owner && owner == visibleWeb() && stacks[tab].size() > base(tab)) pop();
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void back() {
            ui.post(new Runnable() {
                @Override public void run() { if (owner == visibleWeb()) onBackPressed(); }
            });
        }

        /** boltK's settings (the gear on Meins, app-look mod). */
        /** A message to a seller went out (the site's "sent" page): back to the listing, with a short notice, like the app. */
        @android.webkit.JavascriptInterface
        public void sent() {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (owner != visibleWeb()) return;
                    ArrayList<Layer> st = stacks[tab];
                    if (st.size() > base(tab)) popTo(tab, st.size() - 1);
                    android.widget.Toast.makeText(MainActivity.this, R.string.t_sent, android.widget.Toast.LENGTH_SHORT).show();
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void settings() {
            ui.post(new Runnable() {
                @Override public void run() { if (owner == visibleWeb()) showSettings(); }
            });
        }
    }

    /** Suffix match, one hash lookup per label. */
    static boolean matches(Set<String> set, String host) {
        if (host == null) return false;
        String h = host.toLowerCase(Locale.ROOT);
        while (true) {
            if (set.contains(h)) return true;
            int dot = h.indexOf('.');
            if (dot < 0) return false;
            h = h.substring(dot + 1);
        }
    }

    boolean isBlocked(Uri u) {
        if (!blockOn) return false;
        String host = u.getHost();
        boolean b = matches(blocked, host);
        if (!b && host != null && !blockedPaths.isEmpty()) {
            String hp = host.toLowerCase(Locale.ROOT) + (u.getPath() == null ? "" : u.getPath());
            for (int i = 0; i < blockedPaths.size() && !b; i++) b = hp.startsWith(blockedPaths.get(i));
        }
        if (b && BuildConfig.DEBUG && loggedBlocked.add(host)) Log.d(TAG, "blocked " + host);
        return b;
    }

    static boolean isSite(Uri u) {
        return u != null && matches(SITE_HOSTS, u.getHost());
    }

    static boolean keepInApp(String host) {
        if (host == null) return true;
        for (String k : KEEP_IN_APP) if (host.equals(k) || host.endsWith("." + k)) return true;
        return false;
    }

    /** Opens a URL in a Custom Tab (plain intent extras, no library) or any browser. No referrer is sent. */
    void openExternal(Uri u) {
        Intent it = new Intent(Intent.ACTION_VIEW, u);
        it.addCategory(Intent.CATEGORY_BROWSABLE);
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);
        it.putExtras(extras);
        it.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", col(R.color.bar_bg));
        try { startActivity(it); } catch (ActivityNotFoundException e) { toast(R.string.no_app); }
    }

    void injectNow(WebView v, String url) {
        if (isSite(Uri.parse(url))) v.evaluateJavascript(injectJs, null);
    }

    class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            String scheme = u.getScheme() == null ? "" : u.getScheme();
            if (scheme.equals("http") || scheme.equals("https")) {
                String host = u.getHost() == null ? "" : u.getHost();
                if (host.equals("play.google.com") || host.equals("apps.apple.com")) return true;
                if (req.isForMainFrame() && filtersDone(v, u)) return true;
                // a chip sets or takes off a filter (search-page's refilter): the results go on in place, in
                // their order, and the old ones leave Back
                if (req.isForMainFrame() && isSite(u) && u.getPath() != null && u.getPath().startsWith("/s-suche-veraendern")
                        && "catalog".equals(Skeleton.kind(pageUrls.get(v)))) {
                    String sort = Uri.parse(pageUrls.get(v)).getQueryParameter("sortingField");
                    if (sort != null && SORTS.matcher(sort).matches() && !sort.equals("SORTING_DATE")) keepSort.put(v, sort);
                    replacing.put(v, Boolean.TRUE);
                    return false;
                }
                // the site's search address sends on to the results, without the order: it goes along
                if (req.isForMainFrame() && keepSort.containsKey(v) && "catalog".equals(Skeleton.kind(u.toString()))
                        && u.getPath() != null && !u.getPath().startsWith("/s-suche-veraendern")) {
                    String sort = keepSort.remove(v);
                    if (u.getQueryParameter("sortingField") == null) {
                        v.loadUrl(u.buildUpon().appendQueryParameter("sortingField", sort).build().toString());
                        return true;
                    }
                }
                // Only links the user tapped; redirects (3-D Secure, sign-in) always stay in the app
                if (req.isForMainFrame() && req.hasGesture() && !req.isRedirect() && !isSite(u)
                        && !keepInApp(host) && prefs.getBoolean("external_links", true)) {
                    openExternal(u);
                    return true;
                }
                return false;
            }
            if (scheme.equals("intent")) {
                try {
                    Intent it = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
                    String fallback = it.getStringExtra("browser_fallback_url");
                    if (!"com.ebay.kleinanzeigen".equals(it.getPackage())) {
                        it.addCategory(Intent.CATEGORY_BROWSABLE);
                        it.setComponent(null);
                        it.setSelector(null);
                        try { startActivity(it); return true; } catch (ActivityNotFoundException ignored) { }
                    }
                    if (fallback != null) v.loadUrl(fallback);
                } catch (Exception ignored) { }
                return true;
            }
            if (scheme.equals("ebayk") || scheme.equals("kleinanzeigen") || scheme.equals("market")) return true;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u));
            } catch (Exception ignored) { }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
            // boltK's font for the pages (the app's look): served from the app, never fetched
            if ("/__boltk/figtree.ttf".equals(req.getUrl().getPath()) && isSite(req.getUrl())) {
                try {
                    java.util.Map<String, String> h = new java.util.HashMap<String, String>();
                    h.put("Cache-Control", "max-age=31536000");
                    h.put("Access-Control-Allow-Origin", "*");
                    return new WebResourceResponse("font/ttf", null, 200, "OK", h, getAssets().open("fonts/figtree.ttf"));
                } catch (java.io.IOException e) { return null; }
            }
            if (opensChatUnasked(v, req)) {
                java.util.Map<String, String> h = new java.util.HashMap<String, String>();
                h.put("Access-Control-Allow-Origin", "https://www.kleinanzeigen." + market);
                h.put("Access-Control-Allow-Credentials", "true");
                return new WebResourceResponse("application/json", "utf-8", 404, "Not Found", h,
                        new ByteArrayInputStream("{}".getBytes()));
            }
            if (isBlocked(req.getUrl())) {
                return new WebResourceResponse("text/plain", "utf-8", 204, "No Content",
                        null, new ByteArrayInputStream(new byte[0]));
            }
            cookies.onRequest(v, req); // may ask first, for a payment box of another company
            WebResourceResponse tree = site.tree(req);
            if (tree != null) return tree;
            WebResourceResponse kept = site.intercept(req);
            return kept != null ? kept : images.intercept(req);
        }

        @Override
        public void onPageStarted(WebView v, String url, Bitmap favicon) {
            pageUrls.put(v, url);
            fitTop(v, url);
            cookies.leave(v); // a new document: third-party cookies off again
            // the page on screen goes to a new document of its own (not a tap: those are covered already)
            if (built(v) && v == visibleWeb() && v.getAlpha() >= 1f && isSite(Uri.parse(url))) placeholder.freeze(v);
            builtWebs.remove(v); // a new document: not built yet
            if (v == visibleWeb()) progress.setVisibility(View.VISIBLE);
        }

        @Override
        public void onPageCommitVisible(final WebView v, String url) {
            if (!isSite(Uri.parse(url))) { // no mods there to wait for
                builtWebs.put(v, Boolean.TRUE);
                reveal(v);
                placeholder.built(v);
                return;
            }
            // The next frame would show the new, unstyled page: hide until the CSS is in
            v.setAlpha(0f);
            final Runnable safety = new Runnable() { @Override public void run() { reveal(v); } };
            ui.postDelayed(safety, 800);
            v.evaluateJavascript(injectJs, new ValueCallback<String>() {
                @Override public void onReceiveValue(String ignored) {
                    v.postVisualStateCallback(0, new WebView.VisualStateCallback() {
                        @Override public void onComplete(long id) {
                            ui.removeCallbacks(safety);
                            reveal(v);
                        }
                    });
                }
            });
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (v == visibleWeb()) progress.setVisibility(View.GONE);
            reveal(v);
            injectNow(v, url);
            // Back after the automatic "reject all" (inject.js) would show the consent page again: it goes
            WebBackForwardList hist = v.copyBackForwardList();
            int at = hist.getCurrentIndex();
            if (at > 0 && !url.contains("/gdpr") && hist.getItemAtIndex(at - 1).getUrl().contains("/gdpr?redirectTo=")) v.clearHistory();
            if (at > 0 && !url.contains("/s-suche-veraendern") && replacing.remove(v) != null) v.clearHistory();
            if (isSite(Uri.parse(url))) {
                watchUser(v); // a sign-in or sign-out on this page updates the others
                if (!stacks[0].isEmpty() && stacks[0].get(0).web == v) ui.postDelayed(preloadInbox, 2000);
            }
            ui.removeCallbacks(readCounts);
            ui.postDelayed(readCounts, 3000);
            COOKIE_FLUSH.execute(flushCookies); // it writes to disk: not on the UI thread
        }

        @Override
        public void doUpdateVisitedHistory(WebView v, String url, boolean reload) {
            pageUrls.put(v, url);
            Layer l = layerOf(v);
            if (l != null && url.startsWith("http")) l.url = url;
            if (v == visibleWeb()) updateChrome();
            clearNotificationsFor(url);
            // Client-side navigations (history API) do not commit a new page: re-inject here too
            injectNow(v, url);
            ui.removeCallbacks(readCounts);
            ui.postDelayed(readCounts, 3000);
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
            if (!req.isForMainFrame()) return;
            String url = TextUtils.htmlEncode(req.getUrl().toString());
            String html = "<html><head><meta name=viewport content='width=device-width'>"
                    + "<style>body{font-family:sans-serif;text-align:center;padding:30vh 24px 0;"
                    + "background:" + hex(R.color.page_bg) + ";color:" + hex(R.color.nav_inactive) + "}"
                    + "a{display:inline-block;margin-top:16px;padding:12px 20px;border-radius:8px;"
                    + "background:" + String.format(Locale.ROOT, "#%06X", accent & 0xFFFFFF) + ";color:#fff;text-decoration:none}</style></head><body>"
                    + "<h3>" + TextUtils.htmlEncode(getString(R.string.offline_title)) + "</h3><p>"
                    + TextUtils.htmlEncode(getString(R.string.offline_text)) + "</p>"
                    + "<a href=\"" + url + "\">" + TextUtils.htmlEncode(getString(R.string.retry)) + "</a></body></html>";
            v.loadDataWithBaseURL(null, html, "text/html", "utf-8", req.getUrl().toString());
            reveal(v);
        }
    }

    class Chrome extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView v, int p) {
            if (v == visibleWeb()) progress.setProgress(p);
        }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = cb;
            cameraUri = null;

            boolean images = false;
            String[] types = params.getAcceptTypes();
            if (types == null || types.length == 0) images = true;
            else for (String t : types) {
                if (t == null || t.length() == 0 || t.startsWith("image") || t.equals("*/*")) images = true;
            }

            Intent camera = null;
            if (images) {
                cameraUri = newCameraUri();
                if (cameraUri != null) {
                    camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                    camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }
            }

            Intent target;
            if (params.isCaptureEnabled() && camera != null) {
                target = camera;
            } else {
                Intent pick = params.createIntent();
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE)
                    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                target = Intent.createChooser(pick, getString(R.string.pick_photos));
                if (camera != null) target.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
            }
            try {
                startActivityForResult(target, REQ_FILE);
                return true;
            } catch (Exception e) {
                fileCallback = null;
                deleteCameraUri();
                return false;
            }
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                cb.invoke(origin, true, false);
                return;
            }
            geoCallback = cb;
            geoOrigin = origin;
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
        }

        @Override
        public void onPermissionRequest(PermissionRequest request) {
            request.deny();
        }
    }

    // ---------- Camera / upload ----------

    Uri newCameraUri() {
        try {
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.Images.Media.DISPLAY_NAME, "boltk_" + System.currentTimeMillis() + ".jpg");
            cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            cv.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/boltK");
            return getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
        } catch (Exception e) {
            return null;
        }
    }

    void deleteCameraUri() {
        if (cameraUri != null) {
            try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) { }
            cameraUri = null;
        }
    }

    boolean hasContent(Uri u) {
        try {
            ParcelFileDescriptor fd = getContentResolver().openFileDescriptor(u, "r");
            if (fd == null) return false;
            long size = fd.getStatSize();
            fd.close();
            return size > 0;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    protected void onActivityResult(int req, int result, Intent data) {
        if (req == REQ_VOICE) {
            WebView w = voiceFor;
            voiceFor = null;
            if (result != RESULT_OK || data == null || w == null) return;
            ArrayList<String> said = data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
            if (said == null || said.isEmpty() || said.get(0) == null) return;
            w.evaluateJavascript("window.__boltkVoice&&window.__boltkVoice(" + jsString(said.get(0)) + ")", null);
            return;
        }
        if (req == REQ_FOLDER) {
            Picked cb = folderPicked;
            folderPicked = null;
            if (result != RESULT_OK || data == null || data.getData() == null || cb == null) return;
            Uri u = data.getData();
            try {
                getContentResolver().takePersistableUriPermission(u,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (Exception e) {
                android.widget.Toast.makeText(this, R.string.mod_folder_failed, android.widget.Toast.LENGTH_SHORT).show();
                return;
            }
            cb.picked(u);
            return;
        }
        if (req == REQ_MOD_ZIP || req == REQ_MOD_DIR) {
            if (result != RESULT_OK || data == null || data.getData() == null) return;
            final Uri u = data.getData();
            final boolean dir = req == REQ_MOD_DIR;
            new Thread(new Runnable() {
                @Override public void run() {
                    final ModImport.Result r = dir ? ModImport.fromTree(MainActivity.this, u) : ModImport.fromZip(MainActivity.this, u);
                    ui.post(new Runnable() { @Override public void run() { if (settings != null) settings.imported(r); } });
                }
            }).start();
            return;
        }
        if (req != REQ_FILE) { super.onActivityResult(req, result, data); return; }
        if (fileCallback == null) return;
        Uri[] uris = null;
        if (result == RESULT_OK) {
            ArrayList<Uri> list = new ArrayList<Uri>();
            if (data != null) {
                ClipData clip = data.getClipData();
                if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) list.add(clip.getItemAt(i).getUri());
                else if (data.getData() != null) list.add(data.getData());
            }
            if (list.isEmpty() && cameraUri != null && hasContent(cameraUri)) {
                list.add(cameraUri);
                cameraUri = null; // keep the photo
            }
            if (!list.isEmpty()) uris = list.toArray(new Uri[0]);
        }
        deleteCameraUri();
        fileCallback.onReceiveValue(uris);
        fileCallback = null;
    }

    interface Picked { void picked(Uri u); }
    Picked folderPicked;

    /** The system folder picker (for a mod's "folder" setting); the folder stays writable. */
    void pickFolder(Picked cb) {
        folderPicked = cb;
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try { startActivityForResult(i, REQ_FOLDER); }
        catch (Exception e) { folderPicked = null; android.widget.Toast.makeText(this, R.string.mod_folder_failed, android.widget.Toast.LENGTH_SHORT).show(); }
    }

    /** The system file picker for a mod: a .zip file, or a folder. */
    void pickMod(boolean folder) {
        Intent i;
        if (folder) {
            i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        } else {
            i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                    .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/x-zip-compressed", "application/octet-stream"});
        }
        try { startActivityForResult(i, folder ? REQ_MOD_DIR : REQ_MOD_ZIP); }
        catch (Exception e) { android.widget.Toast.makeText(this, R.string.mi_unreadable, android.widget.Toast.LENGTH_SHORT).show(); }
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] results) {
        if (req == REQ_LOCATION && geoCallback != null) {
            boolean ok = false;
            for (int r : results) if (r == PackageManager.PERMISSION_GRANTED) ok = true;
            geoCallback.invoke(geoOrigin, ok, false);
            geoCallback = null;
        }
    }

    // ---------- Downloads (e.g. shipping labels) ----------

    void download(String url, String ua, String disposition, String mime) {
        if (!url.startsWith("http")) {
            toast(R.string.download_unsupported);
            return;
        }
        try {
            String name = URLUtil.guessFileName(url, disposition, mime);
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setMimeType(mime);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) r.addRequestHeader("Cookie", cookies);
            r.addRequestHeader("User-Agent", ua);
            r.setTitle(name);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            toast(R.string.download_started);
        } catch (Exception e) {
            toast(R.string.download_unsupported);
        }
    }

    // ---------- Lifecycle ----------

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (shortcut(intent)) return;
        Uri data = intent.getData();
        if (!isSite(data)) return;
        // A link or notification from outside: messages and notifications open on the Inbox tab
        settings.close();
        viewer.close();
        String p = data.getPath() == null ? "" : data.getPath();
        if (p.startsWith("/m-nachrichten") && tab != 3) openTab(3);
        openLink(data.toString());
    }

    @Override
    public void onBackPressed() {
        if (viewer.visible()) { viewer.close(); return; }
        if (settingsFor != null) { // Back before the page from settings showed: back to the menu
            ui.removeCallbacks(settingsAway);
            settingsFor = null;
            pop();
            return;
        }
        if (settings.visible()) {
            if (!settings.back()) settings.close();
            return;
        }
        final Layer t = top(tab);
        // a mod's menu or sheet open on the page closes first (boltk.onBack); asked once at a time
        if (t != null && t.web != null && !backAsking) {
            backAsking = true;
            final WebView w = t.web;
            final boolean[] answered = {false};
            // a page busy for long doesn't hold Back up: without an answer soon, Back goes on
            final Runnable late = new Runnable() {
                @Override public void run() {
                    if (answered[0]) return;
                    answered[0] = true;
                    backAsking = false;
                    if (top(tab) == t && t.web == w) backPage(t);
                }
            };
            ui.postDelayed(late, 300);
            w.evaluateJavascript("window.__boltkBack?window.__boltkBack():0", new ValueCallback<String>() {
                @Override public void onReceiveValue(String v) {
                    if (answered[0]) return;
                    answered[0] = true;
                    ui.removeCallbacks(late);
                    backAsking = false;
                    if ("1".equals(v) || top(tab) != t || t.web != w) return;
                    backPage(t);
                }
            });
            return;
        }
        if (backAsking) return;
        backPage(t);
    }

    boolean backAsking;

    /** The filter page sends its search: it closes, and the results replace the search under it (as in the app). */
    boolean filtersDone(WebView v, Uri to) {
        Layer t = top(tab);
        ArrayList<Layer> st = stacks[tab];
        if (t == null || t.web != v || st.size() < 2 || !isSite(to)) return false;
        if (!"filters".equals(Skeleton.kind(pageUrls.get(v)))) return false;
        String k = Skeleton.kind(to.toString());
        if (!"catalog".equals(k)) return false;
        Layer under = st.get(st.size() - 2);
        if (under.web == null || !"catalog".equals(Skeleton.kind(under.web.getUrl()))) return false;
        final WebView w = under.web;
        // the order: the filter page's Sort row sends it along (not for the site: the app keeps it), else
        // the results' own stays
        String sort = to.getQueryParameter("sortingField");
        String url = to.toString();
        if (sort != null) { // the search as the site's form wrote it, without the order
            StringBuilder q = new StringBuilder();
            for (String p : to.getEncodedQuery().split("&"))
                if (!p.startsWith("sortingField=")) q.append(q.length() > 0 ? "&" : "").append(p);
            url = to.buildUpon().encodedQuery(q.toString()).build().toString();
        } else sort = Uri.parse(w.getUrl()).getQueryParameter("sortingField");
        if (sort != null && SORTS.matcher(sort).matches() && !sort.equals("SORTING_DATE")) keepSort.put(w, sort);
        else keepSort.remove(w);
        pop();
        replacing.put(w, Boolean.TRUE);
        w.loadUrl(url);
        return true;
    }

    /** Results pages whose new search (from the filter page) keeps the order they had. */
    final java.util.Map<WebView, String> keepSort = java.util.Collections.synchronizedMap(new java.util.WeakHashMap<WebView, String>());

    /** Pages whose search was replaced: their older results drop out of Back once the new ones are in. */
    final java.util.Map<WebView, Boolean> replacing = java.util.Collections.synchronizedMap(new java.util.WeakHashMap<WebView, Boolean>());

    /** Back once nothing on the page itself wanted it. */
    void backPage(Layer t) {
        if (t != null && t.web != null && t.web.canGoBack()) { t.web.goBack(); return; }
        if (stacks[tab].size() > base(tab)) { pop(); return; }
        if (t == null && panelOf(tab) != null && panelOf(tab).back()) return;
        if (tab != 0) { openTab(0); return; } // like the official app: Back from another tab goes Home
        super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        for (int k = 0; k < 5; k++) {
            ArrayList<String> urls = new ArrayList<String>();
            for (Layer l : stacks[k]) {
                String u = l.web != null ? l.web.getUrl() : null;
                urls.add(u != null && u.startsWith("http") ? u : l.url);
            }
            out.putStringArrayList("stack_" + k, urls);
        }
        out.putInt("tab", tab);
        out.putBoolean("settings_open", settingsReopen || settings.visible());
    }

    @Override
    protected void onPause() {
        super.onPause();
        foreground = false;
        PageShots.capture(this, visibleWeb());
        if (web != null) web.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        foreground = true;
        if (settings != null && settings.visible()) settings.rerender(); // e.g. back from a notification category
        showBadge(Notifier.counts(this, market)); // the latest the app or the background check saw
        readSiteCounts(true);
    }

    // ---------- Notifications and the Inbox badge ----------

    /**
     * Reads the unread counts the site itself fetched on this page (inject.js keeps them, with the
     * headers it sent); no request of its own.
     */
    long countsAt;

    /** Reads the unread counts from a site page, at most once a minute (force: now, e.g. after a chat). */
    void readSiteCounts(boolean force) {
        final WebView web = anySiteWeb();
        if (web == null || prefs.getString("user_login_" + market, "").length() == 0) return;
        long now = System.currentTimeMillis();
        if (!force && now - countsAt < 60000) return;
        if (SiteGuard.paused(this)) return;
        countsAt = now;
        final WebFetch f = WebFetch.on(web, null);
        final String m = market;
        new Thread(new Runnable() {
            @Override public void run() {
                String v = f.call(Notifier.COUNTS_JS);
                if (v == null) return;
                try {
                    final JSONObject o = new JSONObject(v);
                    if (!o.has("m")) return;
                    Notifier.store(MainActivity.this, m, o.optInt("m"), o.optInt("n"));
                    ui.post(new Runnable() {
                        @Override public void run() {
                            showBadge(Notifier.counts(MainActivity.this, m));
                            askNotificationPermission(); // signed in: now it is worth asking
                        }
                    });
                } catch (Exception ignored) { }
            }
        }).start();
    }

    /** Unread messages on the Messages tab; the site's notifications on Home's bell (as the app shows them). */
    void showBadge(int[] n) {
        int msgs = n[0];
        inboxBadge.setText(msgs > 99 ? "99+" : String.valueOf(msgs));
        inboxBadge.setVisibility(msgs > 0 ? View.VISIBLE : View.GONE);
        final String js = "try{localStorage.setItem('boltk-bell','" + Math.max(0, n[1]) + "');window.__boltkBell&&__boltkBell(" + Math.max(0, n[1]) + ")}catch(e){}";
        forEachWeb(new ValueCallback<WebView>() {
            @Override public void onReceiveValue(WebView w) { if (isSite(Uri.parse(String.valueOf(w.getUrl())))) w.evaluateJavascript(js, null); }
        });
    }

    static final String SCHEME = "scheme", ICON_FOLLOWS = "icon_follows";

    /** The colour scheme (Settings → Colours), as an index into Schemes. */
    static int scheme(Context c) {
        SharedPreferences p = c.getSharedPreferences("settings", MODE_PRIVATE);
        String id = p.getString(SCHEME, "boltk");
        for (int i = 0; i < Schemes.IDS.length; i++) if (Schemes.IDS[i].equals(id)) return i;
        return 0;
    }

    /** The accent colour of the chosen scheme. */
    static int accent(Context c) {
        return c.getColor(Schemes.ACCENT[scheme(c)]);
    }

    /**
     * Shows the scheme's launcher icon (or the boltK one when "Icon matches colours" is off): its
     * alias is enabled, the others disabled. Launchers drop a home-screen icon whose alias goes away.
     */
    static String wantedIcon(Context c) {
        SharedPreferences p = c.getSharedPreferences("settings", MODE_PRIVATE);
        return p.getBoolean(ICON_FOLLOWS, true) ? Schemes.ICON[scheme(c)] : ".MainActivity";
    }

    /** The launcher alias that is on now. */
    static String currentIcon(Context c) {
        PackageManager pm = c.getPackageManager();
        for (String alias : Schemes.ICON) {
            int st = pm.getComponentEnabledSetting(new android.content.ComponentName(c, Shell.class.getPackage().getName() + alias));
            if (st == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                    || (st == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && alias.equals(".MainActivity"))) return alias;
        }
        return ".MainActivity";
    }

    /**
     * The icon choice takes effect when the user leaves boltK: Android closes the screens opened
     * through a launcher entry that is switched off, so doing it while boltK is in use would close it.
     */
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (!currentIcon(this).equals(wantedIcon(this))) applyIcon(this);
    }

    static void applyIcon(Context c) {
        String want = wantedIcon(c);
        PackageManager pm = c.getPackageManager();
        // the new one first, so the app always has a launcher entry
        setAlias(pm, c, want, true);
        for (String alias : new java.util.LinkedHashSet<String>(java.util.Arrays.asList(Schemes.ICON)))
            if (!alias.equals(want)) setAlias(pm, c, alias, false);
    }

    static void setAlias(PackageManager pm, Context c, String alias, boolean on) {
        android.content.ComponentName cn = new android.content.ComponentName(c, Shell.class.getPackage().getName() + alias);
        // .MainActivity is enabled in the manifest, the others are not
        int st = !on ? PackageManager.COMPONENT_ENABLED_STATE_DISABLED
                : alias.equals(".MainActivity") ? PackageManager.COMPONENT_ENABLED_STATE_DEFAULT
                : PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
        if (pm.getComponentEnabledSetting(cn) != st) pm.setComponentEnabledSetting(cn, st, PackageManager.DONT_KILL_APP);
    }

    /** Android 13+: asks once for the notification permission, only while notifications are on. */
    void askNotificationPermission() {
        if (android.os.Build.VERSION.SDK_INT < 33 || !prefs.getBoolean("notifications", true)) return;
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
        if (prefs.getBoolean("asked_notify", false)) return;
        prefs.edit().putBoolean("asked_notify", true).apply();
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
    }

    void clearNotificationsFor(String url) {
        Uri u = Uri.parse(url);
        String p = u.getPath() == null ? "" : u.getPath();
        if (p.startsWith("/m-nachrichten")) Notifier.clear(this, "c_");
    }

    @Override
    protected void onDestroy() {
        if (isFinishing() && !currentIcon(this).equals(wantedIcon(this))) applyIcon(this); // left with Back
        ui.removeCallbacksAndMessages(null);
        // Images of this session go unless the user keeps them (a crash is cleaned up on the next start)
        if (isFinishing()) {
            DesktopPages.close();
            images.endSession();
            if (!prefs.getBoolean("keep_site_files", true)) {
                if (web != null) web.clearCache(true);
                site.clear();
            }
        }
        super.onDestroy();
    }

    /** Status and navigation bar icons as the theme sets them (light bars get dark icons). */
    void applySystemBars() {
        if (oled) {
            getWindow().setStatusBarColor(Color.BLACK);
            getWindow().setNavigationBarColor(Color.BLACK);
        }
        if (!statusKnown) { normalStatus = getWindow().getStatusBarColor(); statusKnown = true; }
        if (oled) normalStatus = Color.BLACK;
        applyStatus();
    }

    int normalNav;
    boolean navKnown;

    /** A chat's navigation bar in the chat's own background, as in the app (elsewhere the bar's colour). */
    void navFor(boolean chat) {
        if (oled || (viewer != null && viewer.isOpen())) return;
        if (!navKnown) { normalNav = getWindow().getNavigationBarColor(); navKnown = true; }
        int c = chat ? getColor(R.color.gap) : normalNav;
        if (getWindow().getNavigationBarColor() != c) getWindow().setNavigationBarColor(c);
    }

    void applyStatus() {
        int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
        if (getResources().getBoolean(R.bool.light_bars)) {
            f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            if (!statusPhoto) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR; // over a photo: light icons
        }
        if (viewer != null && viewer.isOpen()) return; // the photo viewer keeps its black bars
        getWindow().getDecorView().setSystemUiVisibility(f);
        getWindow().setStatusBarColor(statusEdge ? Color.TRANSPARENT : normalStatus);
    }

    /** Whether a page draws under the status bar (a listing, with its photo at the top). */
    static boolean edgeToEdge(String url) {
        return url != null && "item".equals(Skeleton.kind(url));
    }

    /** A page's place: from the top of the screen (a listing) or under the status bar. */
    void fitTop(WebView w, String url) {
        if (w == null || !(w.getLayoutParams() instanceof FrameLayout.LayoutParams)) return;
        FrameLayout.LayoutParams f = (FrameLayout.LayoutParams) w.getLayoutParams();
        int m = edgeToEdge(url) ? -statusH : 0;
        if (f.topMargin != m) { f.topMargin = m; w.setLayoutParams(f); }
    }

    static int topMargin(View v) {
        return v != null && v.getLayoutParams() instanceof FrameLayout.LayoutParams ? ((FrameLayout.LayoutParams) v.getLayoutParams()).topMargin : 0;
    }

    void fitAll() {
        for (int k = 0; k < 5; k++) for (Layer l : stacks[k]) if (l.web != null) fitTop(l.web, l.web.getUrl() != null ? l.web.getUrl() : l.url);
        if (preloaded != null) fitTop(preloaded, preloadUrl);
    }

    /** Status bar for the page on screen: clear over a listing, its icons light while over the photo. */
    void statusFor(WebView v, String url) {
        boolean edge = v != null && edgeToEdge(url) && topMargin(v) < 0;
        boolean photo = edge && !Boolean.TRUE.equals(solidBars.get(v));
        if (edge == statusEdge && photo == statusPhoto) return;
        statusEdge = edge;
        statusPhoto = photo;
        applyStatus();
    }

    void toast(int res) {
        Toast.makeText(this, res, Toast.LENGTH_SHORT).show();
    }

    String hex(int colorRes) {
        return String.format(Locale.ROOT, "#%06X", col(colorRes) & 0xFFFFFF);
    }

    /** A native colour; with OLED black the dark grey surfaces become black (lines stay visible). */
    int col(int colorRes) {
        if (oled) {
            if (colorRes == R.color.page_bg || colorRes == R.color.bar_bg) return Color.BLACK;
            if (colorRes == R.color.gap) return 0xFF0C0C0C;
            if (colorRes == R.color.field || colorRes == R.color.skeleton) return 0xFF1C1C1C;
            if (colorRes == R.color.divider) return 0xFF262626;
        }
        return getColor(colorRes);
    }

    int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    int dpf(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}

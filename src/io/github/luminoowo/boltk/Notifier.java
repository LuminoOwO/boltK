// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Notifications without Google push (Kleinanzeigen's push only reaches its own app). Kept as close
 * to normal use of the website as possible: the same requests the site's own pages make.
 *  - While the app is open, the Inbox badge is read after page loads (at most once a minute).
 *  - In the background, a periodic job (every 30 min by default) asks once, from a hidden WebView on
 *    the site's origin with the site's cookies, and posts a notification for each conversation
 *    with a new unread message, and one when the count of the site's notifications goes up.
 *  - Any refusal (4xx) pauses the background check until the site works again in the app.
 * Requests (the website's own): www.kleinanzeigen.de/m-access-token.json (its token for the
 * gateway), gateway.kleinanzeigen.de/messagebox/api/users/{id}/conversations (the inbox, with the
 * unread count), www.kleinanzeigen.de/notifications-api/new-notifications-count.
 */
final class Notifier {
    private Notifier() { }

    static final String CH_MESSAGES = "messages";
    static final String CH_NOTIFICATIONS = "notifications";

    /** Notification categories: channel id, name, importance. */
    static final Object[][] CHANNELS = {
            {CH_MESSAGES, R.string.ch_new_messages, NotificationManager.IMPORTANCE_HIGH},
            {CH_NOTIFICATIONS, R.string.ch_notifications, NotificationManager.IMPORTANCE_DEFAULT},
    };

    /**
     * The counts and the latest conversations, as the site's inbox asks for them. Gives {s: status}
     * when refused, {out: true} when signed out, else {m: unread messages, n: notifications,
     * c: [unread conversations: id, at, who, text, ad]}.
     */
    static final String COUNTS_JS = "(async function(){"
            + "var t=await fetch('/m-access-token.json',{credentials:'include'});"
            + "if(t.status>=400)return {s:t.status};"
            + "var a=t.headers.get('authorization');if(!a)return {out:true};"
            + "var j=a.split(' ')[1].split('.')[1].replace(/-/g,'+').replace(/_/g,'/');"
            + "var uid=JSON.parse(decodeURIComponent(escape(atob(j))))['https://www.kleinanzeigen.de/user_id'];"
            + "if(!uid)return {out:true};"
            + "var r=await fetch('https://gateway.kleinanzeigen.de/messagebox/api/users/'+uid+'/conversations?page=0&size=10',{headers:{authorization:a}});"
            + "if(r.status>=400)return {s:r.status};"
            + "var b=await r.json(),n=0;"
            + "try{var q=await fetch('/notifications-api/new-notifications-count?v=1',{credentials:'include'});if(q.ok)n=(await q.json()).count||0}catch(e){}"
            + "var c=(b.conversations||[]).filter(function(x){return x.unread}).map(function(x){"
            + "return {id:x.id,at:x.receivedDate,who:x.role==='Buyer'?x.sellerName:x.buyerName,text:x.textShortTrimmed,ad:x.adTitle}});"
            + "return {m:b.numUnreadMessages||0,n:n,c:c}})()";

    /**
     * The unseen entries of the notification list (at most n, up to 5), read from its page as the
     * site renders it: id, title, text, link and the photo (as a data URL, the list's small copy).
     */
    static String listJs(int n) {
        return "(async function(){var h=await fetch('/m-benachrichtigungen.html',{credentials:'include'});"
            + "if(!h.ok)return [];var d=new DOMParser().parseFromString(await h.text(),'text/html'),L=[];"
            + "var rows=[].slice.call(d.querySelectorAll('[data-testid=notification]'),0," + Math.max(0, Math.min(n, 5)) + ");"
            + "for(var k=0;k<rows.length;k++){var x=rows[k],a=x.querySelector('h2 a');if(!a)continue;"
            + "var t=a.cloneNode(true);[].forEach.call(t.querySelectorAll('.sr-only'),function(s){s.remove()});"
            + "var p=x.querySelector('p'),i=x.querySelector('img'),tm=x.querySelector('time'),q=x.querySelector('input[id^=select-]');"
            + "var o={id:q?q.id.slice(7):a.getAttribute('href'),t:t.textContent.trim(),x:p?p.textContent.trim():'',u:a.getAttribute('href'),d:tm?tm.getAttribute('datetime'):''};"
            + "if(i&&i.getAttribute('src')){try{var b=await (await fetch(i.getAttribute('src'))).blob();"
            + "if(b.size<300000)o.pic=await new Promise(function(r){var f=new FileReader();f.onload=function(){r(f.result)};f.onerror=function(){r('')};f.readAsDataURL(b)})}catch(e){}}"
            + "L.push(o)}return L})()";
    }

    static final int JOB_ID = 1;
    static final int[] MINUTES = {15, 30, 60};
    static final int DEFAULT_MINUTES = 30;

    /** Seen entries (pruned). */
    static SharedPreferences state(Context c) {
        return c.getSharedPreferences("notify", Context.MODE_PRIVATE);
    }

    /** Counts, the signed-in and pause flags (never pruned). */
    static SharedPreferences meta(Context c) {
        return c.getSharedPreferences("notify_meta", Context.MODE_PRIVATE);
    }

    static SharedPreferences settings(Context c) {
        return c.getSharedPreferences("settings", Context.MODE_PRIVATE);
    }

    static boolean enabled(Context c) {
        return settings(c).getBoolean("notifications", true);
    }

    static int minutes(Context c) {
        return settings(c).getInt("notify_minutes", DEFAULT_MINUTES);
    }

    static String market(Context c) {
        return settings(c).getString("market", MainActivity.defaultMarket());
    }

    /** Schedules, reschedules (interval changed) or cancels the periodic background check. */
    static void schedule(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        if (!enabled(c)) { js.cancel(JOB_ID); return; }
        long period = minutes(c) * 60 * 1000L;
        try {
            for (JobInfo j : js.getAllPendingJobs()) if (j.getId() == JOB_ID && j.getIntervalMillis() == period) return;
            js.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(c, NotifyJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(period)
                    .setPersisted(true)
                    .build());
        } catch (RuntimeException e) { // never let a scheduling problem take the app down
            android.util.Log.w(MainActivity.TAG, "notification check not scheduled: " + e);
        }
    }

    static void createChannels(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        // creating an existing channel again only updates its name: the user's own choices stay
        for (Object[] ch : CHANNELS) nm.createNotificationChannel(new NotificationChannel((String) ch[0],
                c.getString((Integer) ch[1]), (Integer) ch[2]));
    }

    // ---------- Counts ----------

    /** Stores the counts. A working request means the site accepts this session, so a paused check resumes. */
    static void store(Context c, String market, int messages, int notifications) {
        meta(c).edit().putInt("m_" + market, messages).putInt("n_" + market, notifications)
                .putBoolean("paused", false).apply();
    }

    static int[] counts(Context c, String market) {
        SharedPreferences m = meta(c);
        return new int[]{m.getInt("m_" + market, 0), m.getInt("n_" + market, 0)};
    }

    // ---------- Background check ----------

    /**
     * Background check: unread counts, then the lists if something changed; posts Android
     * notifications for entries not seen before. Worker thread. Returns false if nothing was checked.
     */
    static boolean check(Context c) {
        if (!enabled(c)) return false;
        // Notifications not allowed (Android's permission or settings): nothing could be shown, and
        // what is new must not be marked as seen, so it still shows once they are allowed
        if (!((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).areNotificationsEnabled()) return false;
        SharedPreferences meta = meta(c);
        String m = market(c);
        // Paused after a refusal, or never signed in: wait for the app
        if (meta.getBoolean("paused", false) || !meta.getBoolean("signed_in", false)) return false;
        if (SiteGuard.paused(c)) return false; // the site shut this network out a short while ago
        WebFetch f = WebFetch.blank(c, m, null);
        if (f == null) return false;
        try {
            return check(c, f, m);
        } finally {
            f.close();
        }
    }

    private static boolean check(Context c, WebFetch f, String m) {
        String www = "https://www.kleinanzeigen." + m;
        SharedPreferences meta = meta(c);
        JSONObject o;
        try {
            String v = f.call(COUNTS_JS);
            if (v == null) return false;
            o = new JSONObject(v);
        } catch (Exception e) {
            return false;
        }
        int s = o.optInt("s");
        if (s >= 400 && s < 500) { meta.edit().putBoolean("paused", true).apply(); return false; }
        if (o.optBoolean("out")) { meta.edit().putBoolean("signed_in", false).apply(); return false; }
        if (!o.has("m")) return false;
        int notifications = o.optInt("n");
        store(c, m, o.optInt("m"), notifications);

        SharedPreferences st = state(c);
        boolean first = !st.getBoolean("init_" + m, false); // first run: remember what exists, post nothing
        SharedPreferences.Editor ed = st.edit();
        createChannels(c);
        JSONArray a = o.optJSONArray("c");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject cv = a.optJSONObject(i);
            if (cv == null) continue;
            String key = "c_" + m + "_" + cv.optString("id"), at = cv.optString("at");
            if (at.equals(st.getString(key, null))) continue;
            ed.putString(key, at);
            if (first) continue;
            String who = cv.optString("who", "");
            if (who.length() == 0) who = c.getString(R.string.ch_messages);
            String text = cv.optString("text", ""), ad = cv.optString("ad", "");
            post(c, CH_MESSAGES, key, who, ad.length() > 0 ? ad + "\n" + text : text,
                    www + "/m-nachrichten.html?conversationId=" + Uri.encode(cv.optString("id")));
        }
        // the notification list's new entries, each as the app shows it (title, text, photo); never a bare count
        if (notifications > 0) {
            JSONArray list = null;
            try {
                String v = f.call(listJs(notifications));
                if (v != null) list = new JSONArray(v);
            } catch (Exception ignored) { }
            for (int i = 0; list != null && i < list.length(); i++) {
                JSONObject e = list.optJSONObject(i);
                if (e == null || e.optString("id").length() == 0 || e.optString("t").length() == 0) continue;
                String key = "n_" + m + "_" + e.optString("id");
                if (st.getBoolean(key, false)) continue;
                ed.putBoolean(key, true);
                if (first) continue;
                String u = e.optString("u", "");
                if (!u.startsWith("/")) u = "/m-benachrichtigungen.html";
                post(c, CH_NOTIFICATIONS, key, e.optString("t"), e.optString("x", ""), www + u, picture(e.optString("pic", "")), 0);
            }
        }
        ed.putBoolean("init_" + m, true).apply();
        prune(st);
        return true;
    }

    static void post(Context c, String channel, String key, String title, String text, String url) {
        post(c, channel, key, title, text, url, null, 0);
    }

    /** large: a picture next to the text; when: its time, or 0 for now. */
    static void post(Context c, String channel, String key, String title, String text, String url,
                     android.graphics.drawable.Icon large, long when) {
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(url), c, Shell.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, key.hashCode(), open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, channel)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(MainActivity.accent(c))
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setLargeIcon(large)
                .setWhen(when > 0 ? when : System.currentTimeMillis())
                .setShowWhen(true)
                .setCategory(CH_MESSAGES.equals(channel) ? Notification.CATEGORY_MESSAGE : Notification.CATEGORY_SOCIAL)
                .build();
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(key, 0, n);
    }

    /** A data URL's picture, for the notification's large icon (null if there is none). */
    static android.graphics.drawable.Icon picture(String dataUrl) {
        int comma = dataUrl.indexOf(',');
        if (!dataUrl.startsWith("data:image/") || comma < 0) return null;
        try {
            byte[] b = android.util.Base64.decode(dataUrl.substring(comma + 1), android.util.Base64.DEFAULT);
            android.graphics.Bitmap bm = android.graphics.BitmapFactory.decodeByteArray(b, 0, b.length);
            return bm == null ? null : android.graphics.drawable.Icon.createWithBitmap(bm);
        } catch (Exception e) {
            return null;
        }
    }

    /** Removes posted notifications of a kind (called when the user opens the inbox or notification list). */
    static void clear(Context c, String prefix) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        for (android.service.notification.StatusBarNotification s : nm.getActiveNotifications()) {
            if (s.getTag() != null && s.getTag().startsWith(prefix)) nm.cancel(s.getTag(), s.getId());
        }
    }

    /** Keeps the seen-state from growing forever: past 400 entries, start over with a quiet baseline. */
    static void prune(SharedPreferences st) {
        if (st.getAll().size() >= 400) st.edit().clear().apply();
    }
}

// SPDX-License-Identifier: GPL-3.0-or-later
package io.github.luminoowo.boltk;

import org.json.JSONObject;

/**
 * Loading outlines (Skeleton): the one kind of motion kept. The other animations (slides,
 * fades, bounces, press feedback) are gone: the app doesn't have them.
 */
final class Animations {
    private Animations() { }

    static final JSONObject SET = new JSONObject();
    static {
        try { SET.put("outline", true).put("shine", true).put("pages", "40"); } catch (Exception ignored) { }
    }

    /** The outline settings (fixed). */
    static JSONObject settings(MainActivity a) { return SET; }

    /** Whether the motion with this key is wanted: only the outline and its shine. */
    static boolean on(MainActivity a, String key) { return "outline".equals(key) || "shine".equals(key); }
}

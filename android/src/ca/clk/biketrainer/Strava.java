package ca.clk.biketrainer;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Strava, one of two ways. Normally you just sign in: the ride server (server/ride_strava.py) keeps the
 * Strava app's key and passes each ride on. Or, with a Strava API app of your own (Client ID + Secret typed into
 * Settings), the phone talks to Strava directly. Once connected, finished rides are
 * sent without a tap unless that is switched off in Settings; "Upload to Strava" sends any ride that is not there yet.
 */
final class Strava {
    private Strava() {}

    static final String REDIRECT = "clkbiketrainer://localhost/strava";
    private static final String API = "https://www.strava.com/api/v3";

    static String clientId(Context c) { return Store.prefs(c).getString("strava_client_id", "").trim(); }
    static String clientSecret(Context c) { return Store.prefs(c).getString("strava_client_secret", "").trim(); }
    static boolean configured(Context c) { return !clientId(c).isEmpty() && !clientSecret(c).isEmpty(); }
    /** The server address you connected through, or "" when you use your own key. */
    static String server(Context c) { return Store.prefs(c).getString("strava_server", ""); }
    static boolean connected(Context c) { return !server(c).isEmpty() || !Store.prefs(c).getString("strava_refresh", "").isEmpty(); }
    static boolean ready(Context c) { return !server(c).isEmpty() || configured(c) && connected(c); }
    static String athlete(Context c) { return Store.prefs(c).getString("strava_athlete", ""); }

    /** Strava's sign-in page, with your own key. */
    static Uri authorizeUri(Context c) { return authorize(c, "", clientId(c)); }

    /** Strava's sign-in page, with the ride server's key. Asks the server, so runs on a background thread. */
    static Uri authorizeUri(Context c, String group) throws IOException {
        String client = ask(c, group, json("do", "info")).optString("client", "");
        if (client.isEmpty()) throw new IOException(NOT_SET_UP);
        return authorize(c, group, client);
    }

    private static Uri authorize(Context c, String group, String client) {
        // Remembered until Strava sends you back, so only the sign-in you started is accepted
        String state = random();
        Store.prefs(c).edit().putString("strava_state", state).putString("strava_pending", group).apply();
        return Uri.parse("https://www.strava.com/oauth/mobile/authorize").buildUpon()
                .appendQueryParameter("client_id", client)
                .appendQueryParameter("state", state)
                .appendQueryParameter("redirect_uri", REDIRECT)
                .appendQueryParameter("response_type", "code")
                .appendQueryParameter("approval_prompt", "auto")
                .appendQueryParameter("scope", "read,activity:write")
                .build();
    }

    /** Swaps the code Strava sent back for tokens. Runs on a background thread. */
    static void exchangeCode(Context c, String code, String state) throws IOException {
        SharedPreferences p = Store.prefs(c);
        String want = p.getString("strava_state", ""), group = p.getString("strava_pending", "");
        if (want.isEmpty() || !want.equals(state)) throw new IOException("That sign-in is out of date. Tap Connect Strava again.");
        p.edit().remove("strava_state").remove("strava_pending").apply();
        if (!group.isEmpty()) {
            String name = ask(c, group, json("do", "connect", "code", code)).optString("name", "");
            disconnectLocal(c);
            p.edit().putString("strava_server", group).putString("strava_athlete", name).apply();
            return;
        }
        JSONObject j = post("https://www.strava.com/oauth/token",
                "client_id=" + enc(clientId(c)) + "&client_secret=" + enc(clientSecret(c))
                        + "&code=" + enc(code) + "&grant_type=authorization_code");
        disconnectLocal(c);
        saveTokens(c, j);
        JSONObject athlete = j.optJSONObject("athlete");
        if (athlete != null) {
            String name = (athlete.optString("firstname", "") + " " + athlete.optString("lastname", "")).trim();
            Store.prefs(c).edit().putString("strava_athlete", name).apply();
        }
    }

    /** Forgets Strava; a ride server is told to forget you too, so runs on a background thread. */
    static void disconnect(Context c) throws IOException {
        String group = server(c);
        disconnectLocal(c);
        if (group.isEmpty()) return;
        try { ask(c, group, json("do", "disconnect")); }
        catch (IOException e) { throw new IOException("Disconnected on this phone. " + e.getMessage()); }
    }

    /** With your own key, Strava is told to end the permission. Through the ride server, Board.forget has already done that. */
    static void forget(Context c) throws IOException {
        if (server(c).isEmpty() && !Store.prefs(c).getString("strava_refresh", "").isEmpty()) {
            HttpURLConnection h = open("https://www.strava.com/oauth/deauthorize", "POST", token(c));
            int code = h.getResponseCode();
            h.disconnect();
            if (code != 200 && code != 401) throw new IOException("Strava answered " + code + ".");
        }
        disconnectLocal(c);
    }

    private static void disconnectLocal(Context c) {
        Store.prefs(c).edit().remove("strava_access").remove("strava_refresh").remove("strava_expires")
                .remove("strava_athlete").remove("strava_server").apply();
    }

    private static void saveTokens(Context c, JSONObject j) throws IOException {
        String access = j.optString("access_token", "");
        if (access.isEmpty()) throw new IOException("Strava didn't return a token: " + j);
        SharedPreferences.Editor e = Store.prefs(c).edit();
        e.putString("strava_access", access);
        String refresh = j.optString("refresh_token", "");
        if (!refresh.isEmpty()) e.putString("strava_refresh", refresh);
        e.putLong("strava_expires", j.optLong("expires_at", 0));
        e.apply();
    }

    private static String token(Context c) throws IOException {
        SharedPreferences p = Store.prefs(c);
        long expires = p.getLong("strava_expires", 0);
        String access = p.getString("strava_access", "");
        if (!access.isEmpty() && expires > System.currentTimeMillis() / 1000 + 120) return access;
        String refresh = p.getString("strava_refresh", "");
        if (refresh.isEmpty()) throw new IOException("Not connected to Strava. Connect it in Settings.");
        JSONObject j = post("https://www.strava.com/oauth/token",
                "client_id=" + enc(clientId(c)) + "&client_secret=" + enc(clientSecret(c))
                        + "&refresh_token=" + enc(refresh) + "&grant_type=refresh_token");
        saveTokens(c, j);
        return j.optString("access_token");
    }

    interface Progress { void step(String text); }

    /** Uploads a FIT file and waits for Strava to process it. Returns the new activity id. */
    static long upload(Context c, byte[] fit, String name, long start, String externalId, Progress progress) throws IOException {
        if (!server(c).isEmpty()) return uploadByServer(c, fit, name, start, progress);
        String token = token(c);
        progress.step("Uploading…");
        String boundary = "----biketrainer" + System.currentTimeMillis();
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        field(body, boundary, "data_type", "fit");
        field(body, boundary, "name", name);
        field(body, boundary, "trainer", "1");
        field(body, boundary, "external_id", externalId);
        body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + externalId
                + "\"\r\nContent-Type: application/octet-stream\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        body.write(fit);
        body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));

        HttpURLConnection h = open(API + "/uploads", "POST", token);
        h.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
        h.setDoOutput(true);
        try (OutputStream o = h.getOutputStream()) { o.write(body.toByteArray()); }
        JSONObject j = read(h);
        long uploadId = j.optLong("id", 0);
        if (uploadId == 0) throw new IOException("Strava refused the upload: " + j.optString("error", j.toString()));

        for (int i = 0; i < 30; i++) {
            long activity = j.optLong("activity_id", 0);
            if (activity != 0) return activity;
            String error = j.optString("error", "");
            if (!error.isEmpty() && !"null".equals(error)) {
                Matcher m = Pattern.compile("duplicate of (?:activity )?.*?(\\d{6,})").matcher(error);
                if (m.find()) return Long.parseLong(m.group(1)); // already on Strava
                throw new IOException("Strava: " + error.replaceAll("<[^>]+>", ""));
            }
            progress.step("Strava is processing the ride…");
            try { Thread.sleep(2000); } catch (InterruptedException e) { throw new IOException("Interrupted"); }
            j = read(open(API + "/uploads/" + uploadId, "GET", token));
        }
        throw new IOException("Strava is still processing. Check Strava in a minute.");
    }

    // ---- through the ride server ----

    private static final String NOT_SET_UP = "Strava isn't set up on the ride server yet.";

    private static long uploadByServer(Context c, byte[] fit, String name, long start, Progress progress) throws IOException {
        String group = server(c);
        progress.step("Uploading…");
        JSONObject j = ask(c, group, json("do", "upload", "start", start, "name", name, "fit", Base64.getEncoder().encodeToString(fit)));
        for (int i = 0; i < 30; i++) {
            long activity = j.optLong("activity", 0);
            if (activity != 0) return activity;
            String upload = j.optString("upload", "");
            if (upload.isEmpty()) break;
            progress.step("Strava is processing the ride…");
            try { Thread.sleep(2000); } catch (InterruptedException e) { throw new IOException("Interrupted"); }
            j = ask(c, group, json("do", "check", "upload", upload));
            if (j.optLong("activity", 0) == 0 && j.optString("upload", "").isEmpty()) break;
        }
        throw new IOException("Strava is still processing. Check Strava in a minute.");
    }

    private static JSONObject json(Object... pairs) {
        JSONObject j = new JSONObject();
        try { for (int i = 0; i < pairs.length; i += 2) j.put((String) pairs[i], pairs[i + 1]); }
        catch (Exception e) { throw new IllegalArgumentException(e); }
        return j;
    }

    /** One request to the ride server, which knows this phone by a random secret. */
    private static JSONObject ask(Context c, String group, JSONObject what) throws IOException {
        SharedPreferences p = Store.prefs(c);
        String rider = p.getString("strava_rider", "");
        if (rider.isEmpty()) {
            rider = random();
            p.edit().putString("strava_rider", rider).apply();
        }
        try { what.put("rider", rider); } catch (Exception e) { throw new IOException(e.toString()); }
        Answer a = send(group, what);
        // A server not updated yet only knows the address with the group code
        String mine = p.getString("group", "");
        if (a.code == 404 && "not found".equals(a.json.optString("error")) && !mine.isEmpty()) a = send(mine, what);
        int code = a.code;
        JSONObject j = a.json;
        if (code != 200) {
            String error = j.optString("error", "The ride server answered " + code + ".");
            if (error.equals("not found")) error = "Strava sign-in isn't ready yet. Try again later.";
            // The server no longer has your permission: show the Connect button again
            if (error.equals("Connect Strava first.") || error.startsWith("Strava's permission has ended")) disconnectLocal(c);
            throw new IOException(error);
        }
        return j;
    }

    private static final class Answer { int code; JSONObject json; }

    /** The address is the server's /strava one, or a group link from an older version. */
    private static Answer send(String to, JSONObject what) throws IOException {
        Answer a = new Answer();
        String text;
        try {
            HttpURLConnection h = open(to.replace("/r/", "/strava/"), "POST", null);
            h.setInstanceFollowRedirects(false);
            h.setRequestProperty("Content-Type", "application/json");
            h.setDoOutput(true);
            try (OutputStream o = h.getOutputStream()) { o.write(what.toString().getBytes(StandardCharsets.UTF_8)); }
            a.code = h.getResponseCode();
            text = body(h);
        } catch (IOException e) {
            throw new IOException("Can't reach the ride server. Try again later.");
        }
        try { a.json = new JSONObject(text); } catch (Exception e) { a.json = new JSONObject(); }
        return a;
    }

    private static String random() {
        byte[] b = new byte[16];
        new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format(Locale.US, "%02x", x & 255));
        return s.toString();
    }

    // ---- HTTP helpers ----

    private static void field(ByteArrayOutputStream b, String boundary, String name, String value) throws IOException {
        b.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + value + "\r\n")
                .getBytes(StandardCharsets.UTF_8));
    }

    private static HttpURLConnection open(String url, String method, String token) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setRequestMethod(method);
        h.setConnectTimeout(20000);
        h.setReadTimeout(60000);
        if (token != null) h.setRequestProperty("Authorization", "Bearer " + token);
        return h;
    }

    private static JSONObject post(String url, String form) throws IOException {
        HttpURLConnection h = open(url, "POST", null);
        h.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
        h.setDoOutput(true);
        try (OutputStream o = h.getOutputStream()) { o.write(form.getBytes(StandardCharsets.UTF_8)); }
        return read(h);
    }

    private static JSONObject read(HttpURLConnection h) throws IOException {
        int code = h.getResponseCode();
        String text = body(h);
        JSONObject j;
        try { j = new JSONObject(text); } catch (Exception e) { j = new JSONObject(); }
        if (code == 401) throw new IOException("Strava said the sign-in is no longer valid. Reconnect Strava in Settings.");
        if (code >= 400 && j.optLong("id", 0) == 0) {
            String msg = j.optString("message", "");
            throw new IOException("Strava error " + code + (msg.isEmpty() ? "" : ": " + msg));
        }
        return j;
    }

    private static String body(HttpURLConnection h) throws IOException {
        int code = h.getResponseCode();
        InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream();
        String text = "";
        if (in != null) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            in.close();
            text = new String(b.toByteArray(), StandardCharsets.UTF_8);
        }
        h.disconnect();
        return text;
    }

    private static String enc(String s) {
        try { return URLEncoder.encode(s, "UTF-8"); } catch (Exception e) { return s; }
    }
}

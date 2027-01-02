package ca.clk.biketrainer;

import com.sun.net.httpserver.HttpServer;

import java.io.File;
import java.io.OutputStream;
import java.io.StringReader;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/** The downloaded rides (Roads.java) against a small server here: good, damaged, offline, stopped, changed by an update. */
public final class RoadsTest {
    static final Map<String, byte[]> site = new ConcurrentHashMap<>();
    static final Map<String, AtomicInteger> asked = new ConcurrentHashMap<>();
    static volatile boolean down, slow;
    static int checks;

    static void check(String what, boolean ok) {
        checks++;
        if (!ok) throw new AssertionError(what);
    }

    static byte[] bytes(String s, int n) {
        StringBuilder b = new StringBuilder();
        while (b.length() < n) b.append(s);
        return b.toString().getBytes(StandardCharsets.UTF_8);
    }

    static String line(String ride, String name, byte[] b) throws Exception {
        StringBuilder hex = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) hex.append(String.format("%02x", x & 255));
        return ride + " " + name + " " + b.length + " " + hex + "\n";
    }

    static String wait(Roads r, String ride) throws Exception {
        String s = r.need(ride, false);
        for (int i = 0; i < 1000 && s.startsWith("loading"); i++) { Thread.sleep(10); s = r.need(ride, false); }
        return s;
    }

    static String get(Roads r, String ride) throws Exception { r.need(ride, true); return wait(r, ride); }

    static String read(Roads r, String name) throws Exception {
        File f = r.file(name);
        return f == null ? null : new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
    }

    static int times(String path) { AtomicInteger n = asked.get(path); return n == null ? 0 : n.get(); }

    public static void main(String[] args) throws Exception {
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> { e.printStackTrace(); System.exit(1); });
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", x -> {
            String path = x.getRequestURI().getPath();
            asked.computeIfAbsent(path, k -> new AtomicInteger()).incrementAndGet();
            byte[] b = down ? null : site.get(path);
            x.sendResponseHeaders(b == null ? 404 : 200, b == null ? -1 : b.length);
            if (b != null) try (OutputStream o = x.getResponseBody()) {
                for (int at = 0; at < b.length; at += 1000) {
                    o.write(b, at, Math.min(1000, b.length - at));
                    o.flush();
                    if (slow) try { Thread.sleep(20); } catch (InterruptedException e) { return; }
                }
            } catch (java.io.IOException gone) { /* the app stopped listening */ }
            x.close();
        });
        server.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
        server.start();
        String url = "http://127.0.0.1:" + server.getAddress().getPort();

        File dir = Files.createTempDirectory("roads").toFile();
        byte[] a = bytes("alpha road ", 200_000), m = bytes("alpha map ", 3000), b = bytes("beta road ", 90_000);
        String list = "from " + url + "/web/\nfrom " + url + "/git/\n" + line("alpha", "alpha.json", a) + line("alpha", "alpha-map.json", m)
                + line("beta", "beta.json", b) + line("beta-up", "beta.json", b) + "x ../evil 1 00\n";
        site.put("/web/alpha.json", a);
        site.put("/git/alpha.json", a);
        site.put("/web/alpha-map.json", bytes("newer map ", 3000)); // the website has moved on: GitHub keeps this app's own
        site.put("/git/alpha-map.json", m);
        site.put("/web/beta.json", b);

        Roads r = new Roads(dir, new StringReader(list));
        check("a ride packed in the app is always here", get(r, "champlain").equals("ready") && r.file("champlain.json") == null && !r.listed("champlain.json"));
        check("nothing downloaded yet", !r.has("alpha") && r.wanted().size() == 3 && r.wanted().get("alpha") == a.length + m.length && r.file("alpha.json") == null);
        check("a downloadable name is known", r.listed("alpha.json") && !r.listed("../evil"));
        check("a chosen ride is downloaded", get(r, "alpha").equals("ready") && r.has("alpha"));
        check("with the right files, the second address when the first has others", read(r, "alpha.json").equals(new String(a)) && read(r, "alpha-map.json").equals(new String(m)));
        int before = times("/git/alpha.json") + times("/web/alpha.json") + times("/git/alpha-map.json");
        r = new Roads(dir, new StringReader(list)); // the app is opened again, without internet
        down = true;
        check("and stays, without internet", get(r, "alpha").equals("ready") && read(r, "alpha.json").equals(new String(a)));
        check("without asking again", before == times("/git/alpha.json") + times("/web/alpha.json") + times("/git/alpha-map.json"));
        check("a ride never downloaded says it can't be had", get(r, "beta").equals("offline") && r.file("beta.json") == null);
        down = false;
        check("and is fetched once there is internet", get(r, "beta").equals("ready"));
        int beta = times("/web/beta.json");
        check("two rides that share files fetch them once", get(r, "beta-up").equals("ready") && times("/web/beta.json") == beta);

        // an update changes one file of alpha
        byte[] a2 = bytes("alpha road, second ", 210_000);
        String list2 = list.replace(line("alpha", "alpha.json", a), line("alpha", "alpha.json", a2));
        r = new Roads(dir, new StringReader(list2));
        check("a changed ride is wanted again, by its changed file only", !r.has("alpha") && r.wanted().get("alpha") == a2.length);
        down = true;
        check("without internet the whole old set is used", get(r, "alpha").equals("ready") && read(r, "alpha.json").equals(new String(a)) && read(r, "alpha-map.json").equals(new String(m)));
        down = false;
        r.riding = () -> true;
        int web = times("/web/alpha.json");
        check("in the middle of a ride nothing is waited for", r.need("alpha", true).equals("ready") && times("/web/alpha.json") == web);
        r.riding = () -> false;
        site.put("/web/alpha.json", bytes("half", 500));
        site.put("/git/alpha.json", bytes("half", 500));
        check("a damaged download is refused", get(r, "alpha").equals("ready") && read(r, "alpha.json").equals(new String(a)) && !r.has("alpha"));
        site.put("/git/alpha.json", a2);
        int map = times("/git/alpha-map.json") + times("/web/alpha-map.json");
        check("the new version is fetched", get(r, "alpha").equals("ready") && read(r, "alpha.json").equals(new String(a2)));
        check("and only what changed", map == times("/git/alpha-map.json") + times("/web/alpha-map.json"));
        int files = 0;
        for (File f : dir.listFiles()) if (f.getName().startsWith("alpha.json.")) files++;
        check("the old file is gone", files == 1);
        check("nothing half downloaded stays", java.util.Arrays.stream(dir.list()).noneMatch(n -> n.endsWith(".part")));

        // stopping, choosing something else, no space
        dir = Files.createTempDirectory("roads").toFile();
        site.put("/web/alpha.json", a);
        site.put("/web/alpha-map.json", m);
        slow = true;
        r = new Roads(dir, new StringReader(list));
        check("shows how far it is", r.need("alpha", true).startsWith("loading ") && r.need("alpha", false).endsWith(" " + (a.length + m.length)));
        Thread.sleep(200);
        check("and it grows", Long.parseLong(r.need("alpha", false).split(" ")[1]) > 0);
        r.cancel();
        Thread.sleep(400);
        check("cancel stops it", !r.has("alpha") && r.file("alpha.json") == null && java.util.Arrays.stream(dir.list()).noneMatch(n -> n.endsWith(".part")));
        r.need("alpha", true);
        Thread.sleep(100);
        check("another choice takes over", get(r, "beta").equals("ready") && !r.has("alpha"));
        slow = false;
        r.margin = Long.MAX_VALUE / 2;
        check("says when there is no room", get(r, "alpha").equals("space"));
        r.margin = 0;

        r.downloadAll();
        for (int i = 0; i < 1000 && r.downloadingAll(); i++) Thread.sleep(10);
        check("download all gets everything", r.wanted().isEmpty() && !r.downloadingAll() && r.problem().isEmpty());
        dir = Files.createTempDirectory("roads").toFile();
        down = true;
        r = new Roads(dir, new StringReader(list));
        r.downloadAll();
        for (int i = 0; i < 1000 && r.downloadingAll(); i++) Thread.sleep(10);
        check("download all without internet stops and says so", !r.downloadingAll() && r.problem().equals("offline"));
        Files.write(new File(dir, "x.part").toPath(), new byte[3]);
        new Roads(dir, new StringReader(list));
        check("a download cut off by closing the app is cleared away", !new File(dir, "x.part").exists());

        server.stop(0);
        System.out.println("Downloaded rides: " + checks + " checks passed");
        System.exit(0);
    }
}

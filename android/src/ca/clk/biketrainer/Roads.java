package ca.clk.biketrainer;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.Reader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BooleanSupplier;

/**
 * The rides that don't come inside the app: each is downloaded when it is first chosen, kept on the phone, and works without
 * internet from then on. Plain Java, so test/RoadsTest.java can try it on any computer.
 *
 * The list (rides.txt, written into the app by android/pack_rides.py) names every file of every such ride with its size and
 * fingerprint, so an app only takes files made for it. A ride counts as here when all of them are; "set-RIDE" records that
 * set. After an update a changed file is fetched again, and until that works (no internet) the whole old set is used.
 *
 * The folder is files/roads. It is not files/rides, which holds the rider's own recorded rides.
 */
final class Roads {
    private static final class Item {
        final long size;
        final String sha;
        Item(long size, String sha) { this.size = size; this.sha = sha; }
    }

    private final File dir;
    private final List<String> from = new ArrayList<>();                        // where to download from, in order
    private final Map<String, Map<String, Item>> rides = new LinkedHashMap<>(); // ride -> file -> what it must be
    private final Set<String> names = new HashSet<>();                          // every file that is downloaded
    private final Map<String, File> using = new HashMap<>();                    // what the 3D page is given under a name
    private final Set<String> all = new LinkedHashSet<>();                      // "Download all": still to do
    private String asked = "", answer = "";                                     // the ride on the screen, and how it stands
    private long got;                                                           // bytes of the file coming in
    private String current = "";                                                // the ride being fetched
    private String problem = "";                                                // why "Download all" stopped
    private Thread worker;
    private int base;                                                           // the address that worked last
    int timeout = 15000;                                                        // ms without a byte before giving up
    long margin = 20_000_000;                                                   // space to leave free
    BooleanSupplier riding = () -> false;

    Roads(File dir, Reader list) throws IOException {
        this.dir = dir;
        dir.mkdirs();
        if (list != null) {
            BufferedReader r = new BufferedReader(list);
            for (String line; (line = r.readLine()) != null; ) {
                String[] p = line.trim().split(" ");
                if (p.length == 2 && p[0].equals("from")) from.add(p[1]);
                else if (p.length == 4 && safe(p[1])) {
                    rides.computeIfAbsent(p[0], k -> new LinkedHashMap<>()).put(p[1], new Item(Long.parseLong(p[2]), p[3]));
                    names.add(p[1]);
                }
            }
        }
        File[] left = dir.listFiles(); // a download cut off when the app was closed
        if (left != null) for (File f : left) if (f.getName().endsWith(".part")) f.delete();
    }

    private static boolean safe(String name) { return name.matches("[A-Za-z0-9._-]+") && !name.startsWith("."); }

    private File stored(String name, String sha) { return new File(dir, name + "." + sha.substring(0, Math.min(12, sha.length()))); }

    /** True when this file is downloaded, not packed in the app. */
    boolean listed(String name) { return names.contains(name); }

    /** Every file of the ride as this version of the app wants it. Rides packed in the app are always here. */
    synchronized boolean has(String ride) { return missing(ride) == 0; }

    /** Bytes still to download. */
    synchronized long missing(String ride) {
        Map<String, Item> files = rides.get(ride);
        long n = 0;
        if (files != null) for (Map.Entry<String, Item> f : files.entrySet()) if (!stored(f.getKey(), f.getValue().sha).isFile()) n += f.getValue().size;
        return n;
    }

    private long size(String ride) {
        long n = 0;
        for (Item i : rides.get(ride).values()) n += i.size;
        return n;
    }

    /** The complete set kept earlier, or null. */
    private Map<String, File> old(String ride) {
        File set = new File(dir, "set-" + ride);
        if (!safe(ride) || !set.isFile()) return null;
        try {
            Map<String, File> m = new HashMap<>();
            for (String line : Files.readAllLines(set.toPath(), StandardCharsets.UTF_8)) {
                String[] p = line.split(" ");
                if (p.length != 2 || !safe(p[0]) || !stored(p[0], p[1]).isFile()) return null;
                m.put(p[0], stored(p[0], p[1]));
            }
            return m.isEmpty() ? null : m;
        } catch (IOException e) {
            return null;
        }
    }

    private void useCurrent(String ride) {
        Map<String, Item> files = rides.get(ride);
        if (files != null) for (Map.Entry<String, Item> f : files.entrySet()) using.put(f.getKey(), stored(f.getKey(), f.getValue().sha));
    }

    /** The file to give the 3D page under this name, or null. */
    synchronized File file(String name) {
        File f = using.get(name);
        if (f != null && f.isFile()) return f;
        for (Map.Entry<String, Map<String, Item>> r : rides.entrySet()) {
            Item i = r.getValue().get(name);
            if (i != null && stored(name, i.sha).isFile()) return stored(name, i.sha);
        }
        for (String r : rides.keySet()) {
            Map<String, File> m = old(r);
            if (m != null && m.containsKey(name)) return m.get(name);
        }
        return null;
    }

    /**
     * The page wants to open this ride. "ready", or "loading GOT TOTAL" (bytes), or why not: "offline" or "space".
     * With start, a download that is needed begins (again); without, this only tells how it stands.
     */
    synchronized String need(String ride, boolean start) {
        if (start) {
            asked = ride;
            Map<String, File> kept = old(ride);
            if (has(ride)) {
                useCurrent(ride);
                if (rides.containsKey(ride) && !new File(dir, "set-" + ride).isFile()) done(ride);
                else if (rides.containsKey(ride) && changed(ride, kept)) done(ride);
                answer = "ready";
            } else if (riding.getAsBoolean() && kept != null) { // never wait for the internet in the middle of a ride
                using.putAll(kept);
                answer = "ready";
            } else {
                answer = "loading";
                work();
            }
        }
        if (!ride.equals(asked)) return "offline";
        if (!answer.equals("loading")) return answer;
        Map<String, Item> files = rides.get(ride);
        long total = size(ride), have = total - missing(ride);
        if (files != null && ride.equals(current)) have += got;
        return "loading " + Math.min(have, total) + " " + total;
    }

    private boolean changed(String ride, Map<String, File> kept) {
        if (kept == null || kept.size() != rides.get(ride).size()) return true;
        for (Map.Entry<String, Item> f : rides.get(ride).entrySet()) if (!stored(f.getKey(), f.getValue().sha).equals(kept.get(f.getKey()))) return true;
        return false;
    }

    /** The rider stopped waiting. */
    synchronized void cancel() {
        asked = "";
        answer = "";
    }

    /** Fetches every ride that isn't here yet, one after another. */
    synchronized void downloadAll() {
        problem = "";
        for (String r : rides.keySet()) if (!has(r)) all.add(r);
        work();
    }

    synchronized void stopAll() { all.clear(); }

    synchronized boolean downloadingAll() { return !all.isEmpty(); }

    synchronized String problem() { return problem; }

    /** The rides not on the phone yet, with the bytes each one needs. */
    synchronized Map<String, Long> wanted() {
        Map<String, Long> m = new LinkedHashMap<>();
        for (String r : rides.keySet()) {
            long n = missing(r);
            if (n > 0) m.put(r, n);
        }
        return m;
    }

    synchronized int count() { return rides.size(); }

    private void work() {
        if (worker != null) return;
        worker = new Thread(this::run, "rides");
        worker.setDaemon(true);
        worker.start();
    }

    /** What to fetch now: the ride on the screen comes first. */
    private String next() {
        if (answer.equals("loading")) return asked;
        if (!all.isEmpty() && riding.getAsBoolean()) all.clear();
        return all.isEmpty() ? null : all.iterator().next();
    }

    private synchronized boolean wanted(String ride) { return ride.equals(next()); }

    private void run() {
        while (true) {
            String ride;
            synchronized (this) {
                ride = next();
                if (ride == null) { worker = null; current = ""; return; }
                current = ride;
                got = 0;
            }
            try {
                long need = missing(ride);
                if (need > 0 && dir.getUsableSpace() < need + margin) throw new Full();
                Map<String, Item> files = rides.get(ride);
                if (files != null) for (Map.Entry<String, Item> f : files.entrySet()) if (!stored(f.getKey(), f.getValue().sha).isFile()) fetch(ride, f.getKey(), f.getValue());
                synchronized (this) {
                    if (ride.equals(asked)) { useCurrent(ride); answer = "ready"; } // before done, so the files it replaces can go
                    done(ride);
                    all.remove(ride);
                }
            } catch (Stopped s) {
                // somebody wants something else now
            } catch (IOException e) {
                failed(ride, e instanceof Full ? "space" : "offline");
            } catch (RuntimeException e) {
                failed(ride, "offline");
            }
        }
    }

    private synchronized void failed(String ride, String why) {
        if (all.contains(ride)) { all.clear(); problem = why; }
        if (ride.equals(asked) && answer.equals("loading")) {
            Map<String, File> kept = old(ride); // changed by an update and no internet: the whole old set still works
            if (kept != null) { using.putAll(kept); answer = "ready"; } else answer = why;
        }
    }

    private static final class Stopped extends IOException { }
    private static final class Full extends IOException { }

    /** One file: from the first address that gives exactly what the list says. */
    private void fetch(String ride, String name, Item item) throws IOException {
        File to = stored(name, item.sha), part = new File(dir, to.getName() + ".part");
        IOException last = new IOException("nowhere to download from");
        for (int k = 0; k < from.size(); k++) {
            int at = (base + k) % from.size();
            synchronized (this) { got = 0; }
            try {
                HttpURLConnection h = (HttpURLConnection) new URL(from.get(at) + name + "?v=" + to.getName().substring(name.length() + 1)).openConnection();
                h.setConnectTimeout(timeout);
                h.setReadTimeout(timeout);
                try {
                    if (h.getResponseCode() != 200) throw new IOException(name + ": " + h.getResponseCode());
                    MessageDigest d = MessageDigest.getInstance("SHA-256");
                    long n = 0;
                    try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                        byte[] buf = new byte[65536];
                        for (int r; (r = in.read(buf)) > 0; ) {
                            if (!wanted(ride)) throw new Stopped();
                            out.write(buf, 0, r);
                            d.update(buf, 0, r);
                            n += r;
                            if (n > item.size) break;
                            synchronized (this) { got = n; }
                        }
                    }
                    StringBuilder hex = new StringBuilder();
                    for (byte b : d.digest()) hex.append(String.format("%02x", b & 255));
                    if (n != item.size || !hex.toString().equals(item.sha)) throw new IOException(name + " is not the file this version expects");
                } finally {
                    h.disconnect();
                }
                Files.move(part.toPath(), to.toPath(), StandardCopyOption.REPLACE_EXISTING);
                base = at;
                synchronized (this) { got = 0; }
                return;
            } catch (Stopped s) {
                part.delete();
                throw s;
            } catch (IOException e) {
                part.delete();
                if (!wanted(ride)) throw new Stopped();
                last = e;
            } catch (java.security.NoSuchAlgorithmException e) {
                throw new IOException(e);
            }
        }
        throw last;
    }

    /** All files are here: note the set, and drop what no set and no current list needs any more. */
    private synchronized void done(String ride) {
        Map<String, Item> files = rides.get(ride);
        if (files == null) return;
        StringBuilder s = new StringBuilder();
        for (Map.Entry<String, Item> f : files.entrySet()) s.append(f.getKey()).append(' ').append(f.getValue().sha).append('\n');
        try {
            File part = new File(dir, "set-" + ride + ".part");
            Files.write(part.toPath(), s.toString().getBytes(StandardCharsets.UTF_8));
            Files.move(part.toPath(), new File(dir, "set-" + ride).toPath(), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            return;
        }
        Set<String> keep = new HashSet<>();
        for (Map<String, Item> m : rides.values()) for (Map.Entry<String, Item> f : m.entrySet()) keep.add(stored(f.getKey(), f.getValue().sha).getName());
        for (String r : rides.keySet()) {
            Map<String, File> m = old(r);
            if (m != null) for (File f : m.values()) keep.add(f.getName());
        }
        for (File f : using.values()) keep.add(f.getName());
        File[] here = dir.listFiles();
        if (here != null) for (File f : here) if (!keep.contains(f.getName()) && !f.getName().startsWith("set-") && !f.getName().endsWith(".part")) f.delete();
    }
}

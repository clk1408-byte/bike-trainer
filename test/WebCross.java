package ca.clk.biketrainer;

import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/** Writes answers from the Java classes to a file, so test/web_core.js can check that web/core.js gives the same. */
public final class WebCross {
    private static String hex(byte[]... all) {
        StringBuilder s = new StringBuilder();
        for (byte[] b : all) { for (byte x : b) s.append(String.format("%02x", x)); s.append('/'); }
        return s.toString();
    }

    public static void main(String[] a) throws Exception {
        List<String> o = new ArrayList<>();
        Random r = new Random(7);
        for (int i = 0; i < 40; i++) {
            int w = r.nextInt(601), kg10 = 400 + r.nextInt(800), p10 = -50 + r.nextInt(201);
            double kg = kg10 / 10.0, p = p10 / 10.0;
            o.add("cmd " + w + " " + kg10 + " " + p10 + " " + hex(Fec.targetPower(w), Fec.basicResistance(w % 201), Fec.rider(kg, 8.165), Fec.wind(.392), Fec.slope(p)));
            for (int k = 1; k <= 2; k++) o.add("smart " + k + " " + w + " " + kg10 + " " + p10 + " " + hex(Smart.power(k, w)) + hex(Smart.slope(k, p, kg, .51)) + hex(Smart.release(k, kg)) + hex(Smart.hello(k)));
        }
        Smart.PowerMeter m = new Smart.PowerMeter();
        for (int i = 0; i < 400; i++) {
            byte[] b = new byte[2 + r.nextInt(19)];
            r.nextBytes(b);
            if (i % 2 == 0 && b.length > 13) { b[0] = 0x30; b[1] = 0; b[4] = (byte) i; b[5] = b[6] = b[7] = 0; b[9] = (byte) (i * 3); b[10] = (byte) i; b[11] = 0; b[13] = (byte) (i * 2); }
            Smart.Reading x = Smart.bikeData(b), y = m.read(b);
            o.add("read " + hex(b) + " " + (x == null ? "null" : x.watts + "," + x.cadence + "," + x.kmh) + " " + (y == null ? "null" : y.watts + "," + y.cadence + "," + y.kmh) + " " + Ble.heartRate(b));
        }
        for (Plan p : Plan.library()) { StringBuilder s = new StringBuilder("plan " + p.name + "|" + p.total); for (int t = 0; t < p.total; t += 97) s.append("|").append(p.steps.get(p.indexAt(t)).label).append(",").append(p.percentAt(t)); o.add(s.toString()); }
        for (double v : new double[]{8, 12, 16.3}) for (int nudge : new int[]{0, -3}) for (Plan p : Plan.runLibrary(v, nudge)) {
            StringBuilder s = new StringBuilder("run " + v + " " + nudge + "|" + p.text + "|" + p.total);
            for (int t = 0; t < p.total; t += 53) { Plan.Coach c = p.coach(t, v * .8); s.append("|").append(p.steps.get(p.indexAt(t)).label).append(",").append(c.target).append(",").append(c.you).append(",").append(c.say).append(",").append(c.incline).append(",").append(c.next); }
            o.add(s.toString());
        }
        Erg e = new Erg();
        StringBuilder s = new StringBuilder("erg ");
        for (int i = 0; i < 300; i++) { int c = i % 90 < 50 ? 85 : 20 + i % 40; s.append(c).append(",").append(e.next(200, c)).append(e.backedOff ? "b " : " "); if (i == 200) e.restart(); }
        o.add(s.toString().trim());
        float[] h = new float[400], lim = new float[400];
        for (int i = 0; i < 400; i++) { h[i] = Math.round(4000 * Math.sin(i / 30.0) + i * 3) / 100f; lim[i] = i % 100 > 90 ? 6 : 25; }
        World w = new World("k", "n", h, lim, 0);
        s = new StringBuilder("world ");
        for (int i = 0; i < 500; i++) { w.ride(1, 120 + i % 130, 85); if (w.finished()) w.again(); s.append(w.d).append(",").append(w.v).append(",").append(w.laps).append(" "); }
        o.add(s.toString().trim());
        float[] low = new float[400];
        for (int i = 0; i < 400; i++) low[i] = Math.round(100 * Math.sin(i / 30.0)) / 100f;
        w = new World("k", "n", low, lim, 0);
        s = new StringBuilder("draft ");
        for (int i = 0; i < 300; i++) { double g = i % 60 < 40 ? (i * 37 % 160) / 10.0 : 0; w.follow(g); w.ride(1, 200, 85); if (w.finished()) w.again(); s.append(w.d).append(",").append(w.v).append(",").append(w.shelter).append(",").append(w.load(85)).append(" "); }
        o.add(s.toString().trim());
        float[] up = new float[1201], open = new float[1201];
        for (int i = 0; i < up.length; i++) { up[i] = (float) (1000 + i * .7 + 30 * Math.sin(i / 40.0)); open[i] = 25; }
        w = new World("k", "n", up, open, 0);
        s = new StringBuilder("steep ");
        for (int i = 0; i < 400; i++) { w.ride(1, 100, 95); s.append(w.d).append(",").append(w.v).append(",").append(w.wind()).append(",").append(i % 50 == 0 ? w.toFinish(150, 95) : 0).append(" "); }
        o.add(s.toString().trim());
        float[] flat = new float[20001], free = new float[20001];
        Arrays.fill(flat, 80); Arrays.fill(free, 25);
        w = new World("k", "n", flat, free, 0);
        int[] n = {0};
        Ghost g = new Ghost(() -> (n[0] = (n[0] * 7 + 3) % 10) / 10.0, 600);
        s = new StringBuilder("ghost ");
        for (int i = 0; i < 16000; i++) { int q = i > 610 && i < 2000 ? 260 : 180; w.ride(1, q, 85); String c = g.step(w, 1, q, 85, true); s.append(g.state).append(",").append(g.d()).append(",").append(g.left).append(",").append(g.watts).append(",").append(c).append(" "); }
        o.add(s.toString().trim());
        // in a group: this app moves the ghost, and a slower friend's app follows what it sends
        w = new World("k", "n", flat, free, 0);
        World pal = new World("k", "n", flat, free, 0);
        Ghost host = new Ghost(() -> .5, 600), guest = new Ghost(() -> .5, 1e9);
        s = new StringBuilder("pack ");
        for (int i = 0; i < 1000; i++) {
            int q = i > 640 ? 280 : 180;
            w.ride(1, q, 85); pal.ride(1, 178, 85);
            String c = host.step(w, 1, q, 85, true, new double[][]{{pal.d, 178}}), x = "";
            if (host.state != Ghost.REST) x = guest.follow(pal, 1, 178, host.state, host.left, host.d(), host.v(), host.watts, true); else guest.unfollow();
            s.append(host.state).append(",").append(host.d()).append(",").append(host.watts).append(",").append(c).append(",").append(guest.state).append(",").append(x).append(",").append(host.text(w)[0]).append(",").append(guest.text(pal)[0]).append(";");
        }
        o.add(s.toString());
        // Christian on the treadmill: a 400 m track and a long road; you keep your pace, then chase him
        for (int way = 0; way < 2; way++) {
            w = way == 0 ? new World("k", "n", new float[81], Arrays.copyOf(free, 81), 0) : new World("k", "n", flat, free, 0);
            w.loop = way == 0;
            int[] mm = {0};
            Chaser c = new Chaser(() -> (mm[0] = (mm[0] * 7 + 3) % 10) / 10.0, 120);
            s = new StringBuilder("chaser " + way + " ");
            for (int i = 0; i < 9000; i++) {
                double kmh = i < 60 ? 6 : i > 150 && i < 600 ? 13 : 10;
                w.run(1, kmh);
                String ev = c.step(w, 1, true);
                if (w.loop && w.finished()) w.again();
                s.append(c.state).append(",").append(c.gap).append(",").append(c.d(w)).append(",").append(c.laps(w)).append(",").append(c.kmh).append(",").append(ev).append(",").append(String.join(",", c.text())).append(";");
            }
            o.add(s.toString());
        }
        // the velodrome: a race of 30 laps, ridden behind the others and with a hard end
        w = new World("velodrome", "n", new float[1501], Arrays.copyOf(free, 1501), 0);
        n[0] = 1;
        Track t = new Track(200, () -> (n[0] = (n[0] * 7 + 3) % 101) / 101.0);
        s = new StringBuilder("track ");
        for (int i = 0; i < 2000 && !w.finished(); i++) {
            double wheel = t.ahead(w), left = w.length - w.d;
            w.follow(wheel);
            w.ride(1, left < 750 ? 280 : wheel > 0 && wheel < 4 ? 165 : 195, 85);
            String c = t.step(w, 1, 85, true, true);
            s.append(w.d).append("|").append(w.v).append("|").append(w.lane).append("|").append(t.field.get(3).d).append("|").append(t.place).append("|").append(c).append("|").append(String.join("|", t.text(w))).append(";");
        }
        o.add(s.toString());
        List<String> j = new ArrayList<>();
        Plan p = Plan.library().get(10);
        for (int k = 0; k < 2; k++) {
            boolean hills = k == 1;
            Plan q = hills ? Plan.freeRide() : p;
            j.clear();
            j.add(Ride.header(1790000000123L, 210, q));
            for (int i = 0; i < 1500; i++) {
                Ride.Sample x = new Ride.Sample();
                x.t = 1790000000123L + i * 1000L + (i > 700 ? 90000 : 0); x.watts = 100 + i * 7 % 160; x.cadence = i % 50 == 0 ? -1 : 80 + i % 15; x.kmh = 28 + i % 9; x.distM = i * 8.1; x.hr = i < 30 ? -1 : 120 + i % 40; x.target = 150; x.pos = i;
                if (hills) x.alt = 70 + 20 * Math.sin(i / 90.0);
                j.add(Ride.line(x));
            }
            Path d = Paths.get(a[0]);
            Files.write(d.resolve("cross" + k + ".csv"), j, StandardCharsets.UTF_8);
            Files.write(d.resolve("cross" + k + ".fit"), FitWriter.encode(Ride.parse(j), -18000));
        }
        for (int i = 0; i < 60; i++) { // a friend's wheel: rolled on to the same moment as your own place, in and out of the slipstream
            World f = new World("k", "n", new float[50], new float[50], 0);
            f.d = 100; f.v = i % 7 * 1.5; f.shelter = i % 2 * .2;
            double d = 90 + i * 37 % 230 / 10.0, v = i % 11, age = i % 9 * .5 - .5, mine = i % 5 * .9;
            o.add("wheel " + f.v + " " + f.shelter + " " + d + " " + v + " " + age + " " + mine + " " + f.wheel(d, v, age, mine));
        }
        Files.write(Paths.get(a[0], "cross.txt"), o, StandardCharsets.UTF_8);
    }
}

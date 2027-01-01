package ca.clk.biketrainer;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

/** Tests workouts, ERG behaviour, the ride journal and the Strava file. */
public final class CoreTest {
    static int count;
    static void check(String what, boolean ok) { count++; if (!ok) throw new AssertionError(what); }

    static void bad(String text) {
        try { new Plan("x", "", text); } catch (IllegalArgumentException e) { count++; return; }
        throw new AssertionError("accepted " + text);
    }

    public static void main(String[] a) throws Exception {
        plans(); erg(); heartRate(); ride(a[0]); world(a[0].replace("sample", "hills"));
        System.out.println("App core: " + count + " checks passed");
    }

    static void plans() {
        Plan p = new Plan("Tempo", "", "10:00@50-70 4x(8:00@85 3:00@48) 5:00@50");
        check("steps", p.steps.size() == 10);
        check("total", p.total == 59 * 60);
        check("ramp start", p.percentAt(0) == 50);
        check("ramp end", Math.abs(p.percentAt(599) - 70) < 0.001);
        check("interval", p.percentAt(600) == 85 && p.indexAt(600) == 1);
        check("over", p.indexAt(p.total) == -1 && p.percentAt(p.total) == 0);
        check("labels", p.steps.get(0).label.equals("Warm-up") && p.steps.get(1).label.equals("Tempo")
                && p.steps.get(2).label.equals("Recovery") && p.steps.get(9).label.equals("Cool-down"));
        bad(""); bad("10:00@"); bad("hello"); bad("10:00@85 x"); bad("10:00@500"); bad("2x(2x(1:00@50))"); bad("0:02@50");
        Plan t = Plan.ftpTest();
        check("test length", t.total == 71 * 60);
        check("hard effort", t.steps.get(8).label.equals("Hard effort") && Plan.freeRide().steps.get(0).label.equals("Free ride"));
        int tests = 0;
        for (Plan.Step s : t.steps) if (s.kind == Plan.TEST) { tests++; check("20 min", s.seconds == 1200 && t.percentAt(s.start) == 0); }
        check("one test", tests == 1);
        for (Plan l : Plan.library()) check(l.name, l.total >= 30 * 60 && l.total <= 2 * 3600);
        check("free", !Plan.freeRide().steps.get(0).erg());
    }

    static void erg() {
        Erg e = new Erg();
        check("no load while starting slowly", e.next(200, 20) == Erg.RELEASE && e.next(200, 35) == Erg.RELEASE);
        check("starts at half", e.next(200, 60) == 100);
        int last = 100;
        for (int i = 0; i < 5; i++) { int w = e.next(200, 80); check("eases in", w >= last && w <= last + 21); last = w; }
        check("full target", last == 200 && e.next(200, 80) == 200);
        check("follows target", e.next(150, 80) == 150);
        for (int i = 0; i < 3; i++) check("short dip ignored", e.next(200, 35) == 200);
        check("backs off", e.next(200, 35) == 100 && e.backedOff);
        check("stays backed off", e.next(200, 38) == 100);
        e.next(200, 60);
        check("comes back", e.next(200, 60) == 100 && !e.backedOff && e.next(200, 60) == 120);
        e.restart();
        check("restart releases", e.next(200, 10) == Erg.RELEASE);
        int w = 0;
        for (int i = 0; i < 7; i++) w = e.next(200, 45);
        check("slow riders aren't stuck", w == 100);
        e.restart(); e.next(9999, -1); for (int i = 0; i < 10; i++) w = e.next(9999, -1);
        check("limit", w == Fec.MAX_WATTS);
    }

    static World route(double percent, double limit) {
        float[] h = new float[401], m = new float[401]; // 2 km
        for (int i = 0; i < h.length; i++) { h[i] = (float) (100 + i * 5 * percent / 100); m[i] = (float) limit; }
        return new World("k", "Hill", h, m, 0);
    }

    static double steady(double percent, int watts) {
        World w = route(percent, 30);
        for (int i = 0; i < 90; i++) w.ride(1, watts, 85);
        return w.v * 3.6;
    }

    static void world(String out) throws Exception {
        // Checked against P = v (m g (Crr + sin) + 0.5 rho CdA v^2) / 0.975
        check("flat 200 W is about 34 km/h: " + steady(0, 200), Math.abs(steady(0, 200) - 34.2) < 1);
        check("8% at 200 W is about 9.9 km/h: " + steady(8, 200), Math.abs(steady(8, 200) - 9.9) < 0.4);
        check("downhill rolls without pedalling", steady(-5, 0) > 35);
        check("uphill stops without pedalling", steady(5, 0) == 0);
        check("steep and tired: slow, but it goes on: " + steady(14, 100), Math.abs(steady(14, 100) - 2.9) < .3);
        check("thin air", Math.abs(World.air(0) - 1.225) < .001 && Math.abs(World.air(3000) - .909) < .005 && Math.abs(World.air(4639) - .766) < .01);
        World w = route(0, 30);
        int guess = w.toFinish(200, 85), took = 0;
        for (; !w.finished(); took++) w.ride(1, 200, 85);
        check("predicted finish " + guess + " and " + took, Math.abs(guess - took) <= 2);
        check("race mode only on the race course", World.race("tremblant.3") && World.race("tremblant") && !World.race("champlain.2"));
        w = route(6, 30);
        w.ride(5, 200, 85);
        check("slope", Math.abs(w.slope() - 6) < 0.05);
        w = route(-6, 5);
        for (int i = 0; i < 60; i++) w.ride(1, 0, 85);
        check("slows for bends", w.v <= 5.01);
        for (int i = 0; i < 600; i++) w.ride(1, 100, 85);
        check("stops at the end", w.finished() && w.v == 0 && w.d == 2000);
        w.again();
        check("another lap", w.d == 0 && w.laps == 1 && !w.finished());
        for (int i = 0; !w.finished(); i++) w.ride(1, 200, 85);
        check("a whole lap", w.whole && w.lapWatts() == 200 && w.clock > 150 && w.clock < 450);
        w.seek(500);
        check("a lap from half way doesn't count", !w.whole);
        w.seek(0);
        w.began = 1000000;
        for (int i = 0; i < 60; i++) w.ride(1, 200, 85);
        World again = route(-6, 5);
        check("back after a crash", again.restore(w.place()) && again.d == w.d && again.whole && again.lapWatts() == 200 && again.began == 1000000);
        check("pauses count", again.lapSeconds(1000000 + 90000) == 90 && Math.abs(again.clock - 60) < .01);
        check("not on another route", !again.restore("5,1,1,1,0,1,other") && !again.restore("5,x,1,1,0,1,k") && again.d == w.d);
        w.seek(500);
        check("seek", w.d == 500 && Math.abs(w.height() - 70) < 0.01);

        // A hilly ride keeps its altitude and climbing through the journal and the Strava file
        List<String> lines = new ArrayList<>();
        lines.add(Ride.header(1767225600000L, 250, new Plan("Hill", "Virtual ride", "480:00@free")));
        w = route(5, 30);
        double dist = 0;
        for (int i = 0; !w.finished(); i++) {
            double from = w.d;
            w.ride(1, 250, 85);
            dist += w.d - from;
            Ride.Sample s = new Ride.Sample();
            s.t = 1767225600000L + i * 1000L; s.watts = 250; s.cadence = 80; s.kmh = w.v * 3.6; s.distM = dist; s.hr = 140; s.pos = i; s.alt = w.height();
            lines.add(Ride.line(s));
        }
        Ride r = Ride.parse(lines);
        check("climb " + r.ascentM, r.hills && Math.abs(r.ascentM - 100) < 1 && Math.abs(r.distM - 2000) < 1);
        Files.write(Paths.get(out), FitWriter.encode(r, 0));
    }

    static void heartRate() {
        check("hr", Ble.heartRate(new byte[]{0x16, 120}) == 120);
        check("no contact", Ble.heartRate(new byte[]{0x14, 120}) == -1);
        check("16 bit", Ble.heartRate(new byte[]{0x01, (byte) 150, 0}) == 150);
        check("short", Ble.heartRate(new byte[]{0}) == -1);
    }

    static void ride(String out) throws Exception {
        long t0 = 1767225600000L;
        Plan p = new Plan("Test, with comma", "note", "1:00@50 2x(2:00@90 1:00@50) 20:00@test 1:00@50");
        List<String> lines = new ArrayList<>();
        lines.add(Ride.header(t0, 250, p));
        double dist = 0;
        for (int i = 0; i < p.total; i++) {
            Ride.Sample s = new Ride.Sample();
            s.t = t0 + (i + (i >= 100 ? 60 : 0)) * 1000L; // one-minute pause at 1:40
            int k = p.indexAt(i);
            s.watts = p.steps.get(k).kind == Plan.TEST ? 240 : (int) Math.round(p.percentAt(i) * 2.5);
            s.cadence = 85; s.kmh = 30; dist += 30 / 3.6; s.distM = dist;
            s.hr = i == 7 ? -1 : 130; s.target = s.watts; s.pos = i;
            lines.add(Ride.line(s));
        }
        lines.add("S,17672256"); // cut off by a crash
        Ride r = Ride.parse(lines);
        check("belt speed", Treadmill.speed(new byte[]{0, 0, (byte) 0xE8, 3}) == 10 && Treadmill.speed(new byte[]{1, 0, 0, 0}) == -1);
        check("pod speed", Math.abs(Treadmill.podSpeed(new byte[]{0, 0, 3, 80}, 100) - 10.8) < 1e-9 && Treadmill.podSpeed(new byte[]{0, 0}, 100) == -1);
        check("pod calibration", Math.abs(Treadmill.podSpeed(new byte[]{0, 0, 3, 80}, 105) - 11.34) < 1e-9);
        check("pace", Treadmill.pace(10).equals("6:00") && Treadmill.pace(0).equals("\u2013"));
        World tw = new World("t", "T", new float[]{0, 0, 0}, new float[]{9, 9, 9}, 0);
        tw.run(2, 10.8); check("runner moves at belt speed", Math.abs(tw.d - 6) < 1e-6 && tw.clock == 2 && tw.work == 0);
        Ride run = Ride.parse(java.util.Arrays.asList(Ride.header(1, 0, p), Ride.RUN, "S,2000,0,-1,10.00,3.0,120,0,0", "S,3000,0,-1,10.00,6.0,120,0,1"));
        check("a run is remembered", run.run && !Ride.parse(java.util.Arrays.asList(Ride.header(1, 0, p))).run);
        check("run file", FitWriter.encode(run, 0).length > 100);
        check("title without a route", r.title().equals("GPX Ride World - " + r.plan.name));
        r.route = "Champlain"; check("title of a workout on a route", r.title().equals("GPX Ride World - Champlain: " + r.plan.name));
        r.route = r.plan.name; check("title of a ride on a route", r.title().equals("GPX Ride World - " + r.plan.name));
        Ride lapped = Ride.parse(java.util.Arrays.asList(Ride.header(100_000, 200, p), Ride.courseLine("moraine"), "E,200000"));
        check("route id kept", lapped.course.equals("moraine"));
        check("lap during the ride", lapped.finishedALap(java.util.Arrays.asList(5L, 150L)) && !lapped.finishedALap(java.util.Arrays.asList(5L, 300L)));
        check("route kept", Ride.parse(java.util.Arrays.asList(Ride.header(1, 200, p), Ride.routeLine("Moraine Lake, Banff"))).route.equals("Moraine Lake, Banff"));
        check("plan kept", r.plan.name.equals("Test, with comma") && r.plan.text.equals(p.text) && r.ftp == 250);
        check("samples", r.samples.size() == p.total && r.movingS == p.total);
        check("pause", r.elapsedS == p.total + 60);
        check("unfinished", !r.finished);
        // lap summaries: the best unbroken stretch, and nothing from before the lap
        check("best minute", Ride.best(r.samples, 60) >= 240 && Ride.best(r.samples, 1200) >= 0 && Ride.best(r.samples.subList(0, 100), 101) == -1);
        List<Ride.Sample> two = new ArrayList<>();
        for (int i = 0; i < 400; i++) { Ride.Sample s = new Ride.Sample(); s.t = 1000 * (i + (i >= 250 ? 30 : 0)); s.watts = 200; s.cadence = 90; s.hr = -1; two.add(s); }
        check("a pause breaks a best effort", Ride.best(two, 300) == -1 && Ride.best(two, 250) == 200);
        check("only the lap counts", java.util.Arrays.equals(Ride.lapFigures(two, 279000), new int[]{-1, -1, -1, 90}) && Ride.lapFigures(two, -1)[0] == -1);
        check("test result", r.testWatts() == 240 && Ride.ftpFrom(240) == 228);
        check("power", r.maxWatts == 240 && r.avgWatts > 220 && r.normWatts >= r.avgWatts - 1);
        check("hr", r.avgHr == 130);
        // A test that was cut short gives no FTP
        check("short test", Ride.parse(lines.subList(0, 900)).testWatts() == -1);
        Files.write(Paths.get(out), FitWriter.encode(r, -18000));
    }
}

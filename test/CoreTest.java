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
        plans(); erg(); heartRate(); ride(a[0]);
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
        check("plan kept", r.plan.name.equals("Test, with comma") && r.plan.text.equals(p.text) && r.ftp == 250);
        check("samples", r.samples.size() == p.total && r.movingS == p.total);
        check("pause", r.elapsedS == p.total + 60);
        check("unfinished", !r.finished);
        check("test result", r.testWatts() == 240 && Ride.ftpFrom(240) == 228);
        check("power", r.maxWatts == 240 && r.avgWatts > 220 && r.normWatts >= r.avgWatts - 1);
        check("hr", r.avgHr == 130);
        // A test that was cut short gives no FTP
        check("short test", Ride.parse(lines.subList(0, 900)).testWatts() == -1);
        Files.write(Paths.get(out), FitWriter.encode(r, -18000));
    }
}

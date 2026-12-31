package ca.clk.biketrainer;

/** Checks the messages for standard (FTMS) trainers and older Wahoo KICKRs. */
public final class SmartTest {
    private static int count;
    private static void check(String what, boolean ok) { count++; if (!ok) throw new AssertionError(what); }
    private static String hex(byte[][] m) {
        StringBuilder s = new StringBuilder();
        for (byte[] b : m) { for (byte v : b) s.append(String.format("%02X", v)); s.append(' '); }
        return s.toString().trim();
    }
    private static byte[] b(int... v) { byte[] o = new byte[v.length]; for (int i = 0; i < v.length; i++) o[i] = (byte) v[i]; return o; }

    public static void main(String[] a) {
        check("ftms hello", hex(Smart.hello(Smart.FTMS)).equals("00 07"));
        check("ftms 250 W", hex(Smart.power(Smart.FTMS, 250)).equals("05FA00"));
        check("ftms 4.5 %", hex(Smart.slope(Smart.FTMS, 4.5, 85, .51)).equals("110000C2012833"));
        check("ftms -3 %", hex(Smart.slope(Smart.FTMS, -3, 85, .51)).equals("110000D4FE2833"));
        check("ftms release", hex(Smart.release(Smart.FTMS, 85)).equals("11000000000000"));
        check("wahoo unlock", hex(Smart.hello(Smart.WAHOO)).equals("20EEFC"));
        check("wahoo 250 W", hex(Smart.power(Smart.WAHOO, 250)).equals("42FA00"));
        check("wahoo flat", hex(Smart.slope(Smart.WAHOO, 0, 85, .51)).equals("4334212800FE01 460080"));
        check("wahoo 5 %", hex(Smart.slope(Smart.WAHOO, 5, 85, .51)).endsWith("466686"));
        check("wahoo -5 %", hex(Smart.slope(Smart.WAHOO, -5, 85, .51)).endsWith("469A79"));
        for (int k : new int[]{Smart.FTMS, Smart.WAHOO}) {
            for (int w : new int[]{-1, Fec.MAX_WATTS + 1}) try { Smart.power(k, w); throw new AssertionError("limit"); } catch (IllegalArgumentException e) { count++; }
            for (double s : new double[]{-5.1, 15.1}) try { Smart.slope(k, s, 80, .51); throw new AssertionError("limit"); } catch (IllegalArgumentException e) { count++; }
        }
        // speed 30.00 km/h, cadence 90, power 200
        Smart.Reading r = Smart.bikeData(b(0x44, 0x00, 0xB8, 0x0B, 0xB4, 0x00, 0xC8, 0x00));
        check("bike data", r.kmh == 30 && r.cadence == 90 && r.watts == 200);
        // average speed, average cadence, distance and resistance in between
        r = Smart.bikeData(b(0x7E, 0x00, 0xB8, 0x0B, 1, 1, 0xA0, 0x00, 2, 2, 3, 3, 3, 4, 4, 0x2C, 0x01));
        check("bike data, all fields", r.kmh == 30 && r.cadence == 80 && r.watts == 300);
        check("no speed field", Smart.bikeData(b(0x41, 0x00, 0x96, 0x00)).watts == 150);
        check("cut short", Smart.bikeData(b(0x44, 0x00, 0xB8)) == null && Smart.bikeData(null) == null);
        Smart.PowerMeter m = new Smart.PowerMeter();
        r = m.read(b(0x00, 0x00, 0xDC, 0x00));
        check("power only", r.watts == 220 && r.cadence == -1 && r.kmh == -1);
        m.read(b(0x20, 0x00, 0xDC, 0x00, 10, 0, 0x00, 0x00));
        check("90 rpm", m.read(b(0x20, 0x00, 0xDC, 0x00, 13, 0, 0x00, 0x08)).cadence == 90);
        for (int i = 0; i < 3; i++) check("held", m.read(b(0x20, 0x00, 0xDC, 0x00, 13, 0, 0x00, 0x08)).cadence == 90);
        check("stopped", m.read(b(0x20, 0x00, 0x00, 0x00, 13, 0, 0x00, 0x08)).cadence == 0);
        check("count wraps", m.read(b(0x20, 0x00, 0xDC, 0x00, 14, 0, 0x00, 0x0C)).cadence == 60);
        m = new Smart.PowerMeter();
        m.read(b(0x10, 0x00, 0xC8, 0x00, 100, 0, 0, 0, 0x00, 0xF8));
        r = m.read(b(0x10, 0x00, 0xC8, 0x00, 104, 0, 0, 0, 0x00, 0x00)); // 4 turns in 1 s, clock wraps
        check("wheel speed", Math.abs(r.kmh - 30.24) < 0.01 && r.watts == 200);
        check("answers", Smart.problem(Smart.FTMS, b(0x80, 0x05, 0x01)) == null && Smart.problem(Smart.FTMS, b(0x80, 0x05, 0x03)) != null
                && Smart.problem(Smart.WAHOO, b(0x01, 0x42, 0x01, 0x00)) == null);
        // readings nobody can produce count as no reading
        r = Smart.bikeData(b(0x44, 0x00, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0x7F));
        check("impossible trainer numbers", r.watts == -1 && r.cadence == -1 && r.kmh == -1);
        check("impossible meter watts", new Smart.PowerMeter().read(b(0x00, 0x00, 0xFF, 0x7F)).watts == -1);
        m = new Smart.PowerMeter();
        m.read(b(0x30, 0x00, 0xC8, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0));
        r = m.read(b(0x30, 0x00, 0xC8, 0x00, 100, 0, 0, 0, 1, 0, 10, 0, 1, 0)); // many turns in almost no time
        check("impossible wheel and cranks", r.kmh == 0 && r.cadence == -1 && r.watts == 200);
        Fec.Reading f = Fec.parse(b(0xA4, 0x09, 0x4E, 0x00, 0x19, 0, 90, 0, 0, 0xC4, 0x09, 0, 0));
        check("Tacx 2500 W is still read", f.watts == 2500);
        check("Tacx impossible watts", Fec.parse(b(0xA4, 0x09, 0x4E, 0x00, 0x19, 0, 254, 0, 0, 0xFE, 0x0F, 0, 0)).watts == -1);
        check("impossible belt", Treadmill.speed(b(0, 0, 0xFF, 0xFF)) == -1 && Treadmill.speed(b(0, 0, 0xB0, 0x04)) == 12);
        check("impossible pod", Treadmill.podSpeed(b(0, 0xFF, 0xFF, 0), 100) == -1 && Treadmill.podSpeed(b(0, 0x00, 0x03, 0), 100) > 10);
        System.out.println("Other trainers: " + count + " checks passed");
    }
}

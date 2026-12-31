package ca.clk.biketrainer;

import java.util.UUID;

/**
 * Trainers other than Tacx: the standard Bluetooth fitness-machine service (FTMS), and Wahoo's own
 * control for KICKRs whose firmware is too old for it. Plain Java, so it can be tested without a phone.
 */
final class Smart {
    private Smart() { }

    static final int TACX = 0, FTMS = 1, WAHOO = 2;

    static final UUID FTMS_SERVICE = Ble.uuid16(0x1826), BIKE_DATA = Ble.uuid16(0x2AD2), CONTROL = Ble.uuid16(0x2AD9);
    static final UUID POWER_SERVICE = Ble.uuid16(0x1818), POWER = Ble.uuid16(0x2A63);
    static final UUID WAHOO_CONTROL = UUID.fromString("a026e005-0a7d-4ab3-97fa-f1500f9feb8b"); // inside the power service

    private static final double CRR = .004; // rolling resistance, the same as in Fec and World

    private static byte[] bytes(int... v) {
        byte[] b = new byte[v.length];
        for (int i = 0; i < b.length; i++) b[i] = (byte) v[i];
        return b;
    }

    /** Sent once after connecting, before any other command. */
    static byte[][] hello(int kind) {
        return kind == FTMS ? new byte[][]{bytes(0x00), bytes(0x07)} : new byte[][]{bytes(0x20, 0xEE, 0xFC)};
    }

    static byte[][] power(int kind, int watts) {
        if (watts < 0 || watts > Fec.MAX_WATTS) throw new IllegalArgumentException("watts " + watts);
        return new byte[][]{bytes(kind == FTMS ? 0x05 : 0x42, watts & 0xFF, watts >> 8)};
    }

    /** Road simulation at this gradient, with this air resistance in kg/m (see World.wind). */
    static byte[][] slope(int kind, double percent, double kg, double wind) {
        if (percent < -5 || percent > 15) throw new IllegalArgumentException("slope " + percent);
        return road(kind, percent, kg, CRR, wind);
    }

    /** As little resistance as the trainer gives: a flat road without wind or rolling resistance. */
    static byte[][] release(int kind, double kg) { return road(kind, 0, kg, 0, 0); }

    private static byte[][] road(int kind, double percent, double kg, double crr, double drag) {
        if (kind == FTMS) {
            int g = (int) Math.round(percent * 100);
            return new byte[][]{bytes(0x11, 0, 0, g & 0xFF, g >> 8, (int) Math.round(crr * 10000), (int) Math.round(drag * 100))};
        }
        int m = (int) Math.round(kg * 100), r = (int) Math.round(crr * 10000), w = (int) Math.round(drag * 1000);
        int g = (int) Math.min(65535, Math.round((percent / 100 + 1) * 32768));
        // After ERG a KICKR refuses a gradient until the simulation settings are sent again, so both always go together.
        return new byte[][]{bytes(0x43, m & 0xFF, m >> 8, r & 0xFF, r >> 8, w & 0xFF, w >> 8), bytes(0x46, g & 0xFF, g >> 8)};
    }

    static final class Reading { int watts = -1, cadence = -1; double kmh = -1; }

    private static int u8(byte[] b, int i) { return b[i] & 0xFF; }
    private static int u16(byte[] b, int i) { return u8(b, i) | u8(b, i + 1) << 8; }

    /** FTMS "indoor bike data". Which fields follow depends on the flags. Null when it can't be read. */
    static Reading bikeData(byte[] b) {
        if (b == null || b.length < 2) return null;
        int f = u16(b, 0), i = 2;
        Reading r = new Reading();
        try {
            if ((f & 1) == 0) { r.kmh = u16(b, i) / 100.0; i += 2; }
            if ((f & 1 << 1) != 0) i += 2;                                   // average speed
            if ((f & 1 << 2) != 0) { r.cadence = u16(b, i) / 2; i += 2; }
            if ((f & 1 << 3) != 0) i += 2;                                   // average cadence
            if ((f & 1 << 4) != 0) i += 3;                                   // distance
            if ((f & 1 << 5) != 0) i += 2;                                   // resistance level
            if ((f & 1 << 6) != 0) r.watts = Math.max(0, (short) u16(b, i));
        } catch (IndexOutOfBoundsException e) {
            return null;
        }
        if (r.watts > Ble.TOP_WATTS) r.watts = -1;
        if (r.cadence > Ble.TOP_CADENCE) r.cadence = -1;
        if (r.kmh > Ble.TOP_KMH) r.kmh = -1;
        return r;
    }

    /** The cycling power message: watts, and speed and cadence worked out from the turns counted between messages. */
    static final class PowerMeter {
        private int wheel = -1, wheelAt, crank = -1, crankAt, quiet;
        private double kmh;
        private int cadence = -1;

        Reading read(byte[] b) {
            if (b == null || b.length < 4) return null;
            int f = u16(b, 0), i = 4;
            Reading r = new Reading();
            r.watts = Math.max(0, (short) u16(b, 2));
            if (r.watts > Ble.TOP_WATTS) r.watts = -1;
            try {
                if ((f & 1) != 0) i += 1;                                    // pedal balance
                if ((f & 1 << 2) != 0) i += 2;                               // torque
                if ((f & 1 << 4) != 0) {
                    int n = u16(b, i) | u16(b, i + 2) << 16, at = u16(b, i + 4);
                    i += 6;
                    if (wheel >= 0) {
                        int turns = n - wheel, dt = at - wheelAt & 0xFFFF;
                        if (turns > 0 && turns < 200 && dt > 0) { double v = turns * 2.1 * 2048 / dt * 3.6; if (v <= Ble.TOP_KMH) kmh = v; }
                        else if (r.watts == 0) kmh = 0;
                    }
                    wheel = n; wheelAt = at;
                    r.kmh = kmh;
                }
                if ((f & 1 << 5) != 0) {
                    int n = u16(b, i), at = u16(b, i + 2);
                    if (crank >= 0) {
                        int turns = n - crank & 0xFFFF, dt = at - crankAt & 0xFFFF;
                        if (turns > 0 && turns < 20 && dt > 0) { int rpm = (int) Math.round(turns * 1024.0 * 60 / dt); if (rpm <= Ble.TOP_CADENCE) { cadence = rpm; quiet = 0; } }
                        else if (++quiet > 3) cadence = 0;
                    }
                    crank = n; crankAt = at;
                    r.cadence = cadence;
                }
            } catch (IndexOutOfBoundsException e) {
                return r; // the power is still good
            }
            return r;
        }
    }

    /** What a control point's answer says went wrong, or null when it was accepted. */
    static String problem(int kind, byte[] b) {
        if (b == null || b.length < 3) return null;
        if (kind == FTMS) return u8(b, 0) == 0x80 && u8(b, 2) != 1 ? "command 0x" + Integer.toHexString(u8(b, 1)) + " refused, code " + u8(b, 2) : null;
        return u8(b, 0) != 1 ? "command 0x" + Integer.toHexString(u8(b, 1)) + " refused, code 0x" + Integer.toHexString(u8(b, 2)) : null;
    }
}

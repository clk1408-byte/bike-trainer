package ca.clk.biketrainer;

/**
 * Tacx "FE-C over BLE": ANT+ fitness-equipment messages carried over Bluetooth.
 * Message: A4 | length 09 | type | channel | 8 data bytes | checksum (XOR of everything before it).
 * Plain Java, so it can be tested without a phone.
 */
final class Fec {
    private Fec() { }

    static final int MAX_WATTS = 600; // safety limit for this app; the protocol itself allows 4000

    private static byte[] message(int... data) {
        byte[] m = new byte[13];
        m[0] = (byte) 0xA4;
        m[1] = 0x09;
        m[2] = 0x4F; // acknowledged data
        m[3] = 0x05; // channel (the trainer ignores it)
        for (int i = 0; i < 8; i++) m[4 + i] = (byte) data[i];
        m[12] = (byte) xor(m, 12);
        return m;
    }

    private static int xor(byte[] b, int n) {
        int x = 0;
        for (int i = 0; i < n; i++) x ^= b[i] & 0xFF;
        return x;
    }

    /** ERG mode: the trainer holds this power whatever the cadence. */
    static byte[] targetPower(int watts) {
        if (watts < 0 || watts > MAX_WATTS) throw new IllegalArgumentException("watts " + watts);
        int q = watts * 4; // steps of 0.25 W
        return message(0x31, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, q & 0xFF, q >> 8);
    }

    /** Leaves ERG mode. 0 = no added resistance. */
    static byte[] basicResistance(int raw) {
        if (raw < 0 || raw > 200) throw new IllegalArgumentException("resistance " + raw);
        return message(0x30, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, raw);
    }

    // Road simulation (used when ERG is off): resistance follows speed, so gears work as they do outside.

    static byte[] rider(double riderKg, double bikeKg) {
        int r = (int) Math.round(riderKg * 100), b = (int) Math.round(bikeKg * 20);
        return message(0x37, r & 0xFF, r >> 8, 0xFF, (b & 0x0F) << 4, b >> 4, 70, 0); // 70 cm wheel, gear ratio not given
    }

    /** Air resistance in kg/m (air density times drag area), so the trainer feels the same air as the road on the screen. No wind, no draft. */
    static byte[] wind(double kgm) { return message(0x32, 0xFF, 0xFF, 0xFF, 0xFF, (int) Math.round(Math.max(0, Math.min(1.86, kgm)) * 100), 127, 100); }

    static byte[] slope(double percent) {
        if (percent < -5 || percent > 15) throw new IllegalArgumentException("slope " + percent);
        int g = (int) Math.round((percent + 200) * 100);
        return message(0x33, 0xFF, 0xFF, 0xFF, 0xFF, g & 0xFF, g >> 8, 80); // rolling resistance 0.004
    }

    /** Asks the trainer to send a page, for example 0x47 = result of the last command. */
    static byte[] requestPage(int page) {
        return message(0x46, 0xFF, 0xFF, 0xFF, 0xFF, 0x80, page, 0x01);
    }

    static final class Reading {
        int page;
        boolean checksumOk;
        int watts = -1;      // page 0x19
        int cadence = -1;    // page 0x19
        int limit = -1;      // page 0x19: 0 = on target, 1 = too slow, 2 = too fast, 3 = limit reached
        double kmh = -1;     // page 0x10
        int lastCommand = -1, commandStatus = -1; // page 0x47
    }

    /** Returns null when the bytes aren't a trainer message. */
    static Reading parse(byte[] b) {
        if (b == null || b.length < 13 || (b[0] & 0xFF) != 0xA4 || b[1] != 0x09) return null;
        Reading r = new Reading();
        r.checksumOk = xor(b, 12) == (b[12] & 0xFF);
        int[] d = new int[8];
        for (int i = 0; i < 8; i++) d[i] = b[4 + i] & 0xFF;
        r.page = d[0];
        if (r.page == 0x19) {
            if (d[2] <= Ble.TOP_CADENCE) r.cadence = d[2]; // 255: no value
            int w = d[5] | ((d[6] & 0x0F) << 8);
            if (w <= Ble.TOP_WATTS) r.watts = w; // 0xFFF: no value
            r.limit = d[7] & 0x03;
        } else if (r.page == 0x10) {
            int s = d[4] | (d[5] << 8);
            if (s * 0.0036 <= Ble.TOP_KMH) r.kmh = s * 0.0036; // 0xFFFF: no value
        } else if (r.page == 0x47) {
            r.lastCommand = d[1];
            r.commandStatus = d[3];
        }
        return r;
    }

    static String commandStatus(int s) {
        switch (s) {
            case 0: return "accepted";
            case 1: return "failed";
            case 2: return "not supported";
            case 3: return "rejected";
            case 4: return "pending";
            case 0xFF: return "no command received yet";
            default: return "unknown (" + s + ")";
        }
    }
}

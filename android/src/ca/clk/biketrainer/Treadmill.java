package ca.clk.biketrainer;

import java.util.UUID;

/**
 * A treadmill with the standard Bluetooth fitness-machine service, or a foot pod or watch that broadcasts running speed
 * (for treadmills the app can't read). The app only listens: it never sends a command, so it can't start the belt or
 * change its speed. Plain Java.
 */
final class Treadmill {
    private Treadmill() { }

    static final UUID DATA = Ble.uuid16(0x2ACD);
    /** Running Speed and Cadence: foot pods, and watches that broadcast a virtual run. */
    static final UUID POD_SERVICE = Ble.uuid16(0x1814), POD_DATA = Ble.uuid16(0x2A53);

    /** A pod's speed in km/h as the runner has calibrated it (percent, 100 = as sent), or -1 when the message is too short. */
    static double podSpeed(byte[] b, int percent) {
        if (b == null || b.length < 4) return -1;
        double v = ((b[1] & 0xFF) | (b[2] & 0xFF) << 8) / 256.0 * 3.6 * percent / 100;
        return v <= Ble.TOP_RUN_KMH ? v : -1;
    }

    /** The belt's speed in km/h, or -1 when this message doesn't carry it. Bit 0 of the flags: 0 means it does. */
    static double speed(byte[] b) {
        if (b == null || b.length < 4 || (b[0] & 1) != 0) return -1;
        double v = ((b[2] & 0xFF) | (b[3] & 0xFF) << 8) / 100.0;
        return v <= Ble.TOP_RUN_KMH ? v : -1;
    }

    /** Minutes and seconds for a kilometre, or a dash when hardly moving. */
    static String pace(double kmh) {
        if (kmh < 1) return "\u2013";
        int s = (int) Math.round(3600 / kmh);
        return s / 60 + ":" + (s % 60 < 10 ? "0" : "") + s % 60;
    }
}

package ca.clk.biketrainer;

import java.util.UUID;

/**
 * A treadmill with the standard Bluetooth fitness-machine service. The app only listens to it: it never sends the
 * treadmill a command, so it can't start the belt or change its speed. Plain Java.
 */
final class Treadmill {
    private Treadmill() { }

    static final UUID DATA = Ble.uuid16(0x2ACD);

    /** The belt's speed in km/h, or -1 when this message doesn't carry it. Bit 0 of the flags: 0 means it does. */
    static double speed(byte[] b) {
        if (b == null || b.length < 4 || (b[0] & 1) != 0) return -1;
        return ((b[2] & 0xFF) | (b[3] & 0xFF) << 8) / 100.0;
    }

    /** Minutes and seconds for a kilometre, or a dash when hardly moving. */
    static String pace(double kmh) {
        if (kmh < 1) return "\u2013";
        int s = (int) Math.round(3600 / kmh);
        return s / 60 + ":" + (s % 60 < 10 ? "0" : "") + s % 60;
    }
}

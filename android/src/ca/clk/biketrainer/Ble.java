package ca.clk.biketrainer;

import java.util.UUID;

/** Bluetooth identifiers and the heart-rate message. */
final class Ble {
    private Ble() { }

    static UUID uuid16(int v) { return UUID.fromString(String.format("%08x-0000-1000-8000-00805f9b34fb", v)); }

    /** More than any rider, bike or runner can do. A reading above these is a fault in the sensor, and counts as no reading. */
    static final int TOP_WATTS = 2500, TOP_CADENCE = 250, TOP_KMH = 150, TOP_RUN_KMH = 45;

    static final UUID CCCD = uuid16(0x2902);
    static final UUID FEC = UUID.fromString("6e40fec1-b5a3-f393-e0a9-e50e24dcca9e");
    static final UUID FEC_FROM_TRAINER = UUID.fromString("6e40fec2-b5a3-f393-e0a9-e50e24dcca9e");
    static final UUID FEC_TO_TRAINER = UUID.fromString("6e40fec3-b5a3-f393-e0a9-e50e24dcca9e");
    static final UUID HR_SERVICE = uuid16(0x180D), HR_MEASUREMENT = uuid16(0x2A37);

    /** Beats per minute, or -1 when the strap has no skin contact or no reading. */
    static int heartRate(byte[] b) {
        if (b == null || b.length < 2) return -1;
        int flags = b[0] & 0xFF;
        if ((flags & 0x04) != 0 && (flags & 0x02) == 0) return -1;
        int v = b[1] & 0xFF;
        if ((flags & 0x01) != 0) {
            if (b.length < 3) return -1;
            v |= (b[2] & 0xFF) << 8;
        }
        return v > 0 && v < 255 ? v : -1;
    }
}

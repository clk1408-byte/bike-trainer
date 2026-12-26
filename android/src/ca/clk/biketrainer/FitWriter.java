package ca.clk.biketrainer;

import java.io.ByteArrayOutputStream;

/**
 * Writes a ride as a Garmin FIT activity file (the format Strava prefers).
 * One record per second with time, distance, speed, power, cadence and heart rate, a lap per workout step,
 * then session and activity summaries.
 * Plain Java so it can be tested on a computer.
 */
public final class FitWriter {
    private static final long FIT_EPOCH_S = 631065600L; // 1989-12-31 00:00 UTC
    private static final int PROFILE_VERSION = 2132;

    // FIT base types
    private static final int ENUM = 0x00, UINT8 = 0x02, UINT16 = 0x84, UINT32 = 0x86, UINT32Z = 0x8C;

    // Message definitions: {field number, size, base type}
    private static final int[][] FILE_ID = {{0, 1, ENUM}, {1, 2, UINT16}, {2, 2, UINT16}, {3, 4, UINT32Z}, {4, 4, UINT32}};
    private static final int[][] EVENT = {{253, 4, UINT32}, {0, 1, ENUM}, {1, 1, ENUM}};
    // time, distance, speed, heart rate, cadence, power
    private static final int[][] RECORD = {{253, 4, UINT32}, {5, 4, UINT32}, {6, 2, UINT16}, {3, 1, UINT8}, {4, 1, UINT8}, {7, 2, UINT16}};
    private static final int[][] RECORD_HILLS = {{253, 4, UINT32}, {5, 4, UINT32}, {6, 2, UINT16}, {3, 1, UINT8}, {4, 1, UINT8}, {7, 2, UINT16}, {2, 2, UINT16}};
    private static final int[][] LAP = {{254, 2, UINT16}, {253, 4, UINT32}, {2, 4, UINT32}, {7, 4, UINT32}, {8, 4, UINT32}, {9, 4, UINT32},
            {0, 1, ENUM}, {1, 1, ENUM}, {25, 1, ENUM}, {39, 1, ENUM}, {15, 1, UINT8}, {16, 1, UINT8},
            {17, 1, UINT8}, {18, 1, UINT8}, {19, 2, UINT16}, {20, 2, UINT16}, {13, 2, UINT16}, {14, 2, UINT16}};
    private static final int[][] SESSION = {{253, 4, UINT32}, {2, 4, UINT32}, {7, 4, UINT32}, {8, 4, UINT32}, {9, 4, UINT32},
            {0, 1, ENUM}, {1, 1, ENUM}, {5, 1, ENUM}, {6, 1, ENUM}, {16, 1, UINT8}, {17, 1, UINT8},
            {18, 1, UINT8}, {19, 1, UINT8}, {20, 2, UINT16}, {21, 2, UINT16}, {14, 2, UINT16}, {15, 2, UINT16},
            {34, 2, UINT16}, {45, 2, UINT16}, {48, 4, UINT32}, {22, 2, UINT16}, {25, 2, UINT16}, {26, 2, UINT16}};
    private static final int[][] ACTIVITY = {{253, 4, UINT32}, {0, 4, UINT32}, {1, 2, UINT16}, {2, 1, ENUM}, {3, 1, ENUM},
            {4, 1, ENUM}, {5, 4, UINT32}};

    private static final int L_FILE_ID = 0, L_EVENT = 1, L_RECORD = 2, L_LAP = 3, L_SESSION = 4, L_ACTIVITY = 5;

    // FIT enum values
    private static final int FILE_ACTIVITY = 4, MANUFACTURER_DEVELOPMENT = 255;
    private static final int EVENT_TIMER = 0, EVENT_LAP = 9, EVENT_SESSION = 8, EVENT_ACTIVITY = 26;
    private static final int TYPE_START = 0, TYPE_STOP = 1, TYPE_STOP_ALL = 4;
    private static final int SPORT_CYCLING = 2, SUB_SPORT_INDOOR = 6, SUB_SPORT_VIRTUAL = 58;
    private static final int SPORT_RUNNING = 1, SUB_SPORT_TREADMILL = 1;

    private final ByteArrayOutputStream data = new ByteArrayOutputStream();

    private FitWriter() {}

    /** @param tzOffsetS the phone's time-zone offset from UTC in seconds, for the local time stamp. */
    public static byte[] encode(Ride w, int tzOffsetS) {
        FitWriter f = new FitWriter();
        f.write(w, tzOffsetS);
        return f.finish();
    }

    private void write(Ride r, int tzOffsetS) {
        if (r.samples.isEmpty()) throw new IllegalArgumentException("No samples");
        long start = ts(r.samples.get(0).t), end = ts(r.samples.get(r.samples.size() - 1).t);

        def(L_FILE_ID, 0, FILE_ID);
        rec(L_FILE_ID, FILE_ID, FILE_ACTIVITY, MANUFACTURER_DEVELOPMENT, 1, Math.max(1, (r.startMs / 1000) & 0xFFFFFFFFL), start);
        def(L_EVENT, 21, EVENT);
        def(L_RECORD, 20, r.hills ? RECORD_HILLS : RECORD);
        int sport = r.run ? SPORT_RUNNING : SPORT_CYCLING;
        int sub = r.hills ? SUB_SPORT_VIRTUAL : r.run ? SUB_SPORT_TREADMILL : SUB_SPORT_INDOOR;
        def(L_LAP, 19, LAP);
        rec(L_EVENT, EVENT, start, EVENT_TIMER, TYPE_START);

        // One lap per workout step, so the intervals show up separately.
        int laps = 0, step = r.plan.indexAt(r.samples.get(0).pos), lapFrom = 0;
        Ride.Sample prev = null;
        for (int i = 0; i < r.samples.size(); i++) {
            Ride.Sample s = r.samples.get(i);
            int now = r.plan.indexAt(s.pos);
            if (now != step) {
                lap(r, laps++, lapFrom, i - 1);
                lapFrom = i;
                step = now;
            }
            if (prev != null && (s.t - prev.t) / 1000 > Ride.GAP_S) {
                rec(L_EVENT, EVENT, ts(prev.t), EVENT_TIMER, TYPE_STOP_ALL);
                rec(L_EVENT, EVENT, ts(s.t), EVENT_TIMER, TYPE_START);
            }
            long time = ts(s.t), dist = Math.round(s.distM * 100), speed = speed(s.kmh), hr = u8(s.hr), cad = u8(s.cadence), power = r.run ? 0xFFFF : clamp(s.watts, 0, 0xFFFE);
            if (r.hills) rec(L_RECORD, RECORD_HILLS, time, dist, speed, hr, cad, power,
                    Double.isNaN(s.alt) ? 0xFFFF : clamp(Math.round((s.alt + 500) * 5), 0, 0xFFFE));
            else rec(L_RECORD, RECORD, time, dist, speed, hr, cad, power);
            prev = s;
        }
        lap(r, laps++, lapFrom, r.samples.size() - 1);
        rec(L_EVENT, EVENT, end, EVENT_TIMER, TYPE_STOP_ALL);

        long elapsedMs = r.elapsedS * 1000L, movingMs = r.movingS * 1000L;
        def(L_SESSION, 18, SESSION);
        rec(L_SESSION, SESSION, end, start, elapsedMs, movingMs, Math.round(r.distM * 100), EVENT_SESSION, TYPE_STOP,
                sport, sub, u8(r.avgHr), u8(r.maxHr), u8(r.avgCadence), u8(r.maxCadence), r.run ? 0xFFFF : r.avgWatts, r.run ? 0xFFFF : r.maxWatts,
                speed(r.avgKmh()), speed(r.maxKmh), r.run ? 0xFFFF : r.normWatts, r.ftp > 0 ? r.ftp : 0xFFFF, r.run ? 0xFFFFFFFFL : r.kj * 1000L,
                r.hills ? Math.round(r.ascentM) : 0xFFFF, 0, laps);

        def(L_ACTIVITY, 34, ACTIVITY);
        rec(L_ACTIVITY, ACTIVITY, end, movingMs, 1, 0, EVENT_ACTIVITY, TYPE_STOP, end + tzOffsetS);
    }

    private void lap(Ride r, int number, int from, int to) {
        Ride.Stats st = new Ride.Stats();
        for (int i = from; i <= to; i++) st.add(r.samples.get(i));
        Ride.Sample a = r.samples.get(from), b = r.samples.get(to);
        double dist = b.distM - (from > 0 ? r.samples.get(from - 1).distM : 0);
        long timer = st.count * 1000L, elapsed = Math.max(timer, b.t - a.t + 1000);
        rec(L_LAP, LAP, number, ts(b.t), ts(a.t), elapsed, timer, Math.max(0, Math.round(dist * 100)), EVENT_LAP, TYPE_STOP,
                r.run ? SPORT_RUNNING : SPORT_CYCLING, r.hills ? SUB_SPORT_VIRTUAL : r.run ? SUB_SPORT_TREADMILL : SUB_SPORT_INDOOR, u8(st.avgHr()), u8(st.maxHr), u8(st.avgCadence()), u8(st.maxCadence),
                r.run ? 0xFFFF : st.avgWatts(), r.run ? 0xFFFF : st.maxWatts, speed(dist / st.count * 3.6), speed(st.maxKmh));
    }

    private static long u8(int v) { return v > 0 && v < 255 ? v : 0xFF; }

    private static long speed(double kmh) { return clamp(Math.round(kmh / 3.6 * 1000), 0, 0xFFFE); }

    private static long ts(long ms) { return ms / 1000 - FIT_EPOCH_S; }

    private static long clamp(long v, long lo, long hi) { return Math.max(lo, Math.min(hi, v)); }

    private void def(int local, int global, int[][] fields) {
        data.write(0x40 | local);
        data.write(0);          // reserved
        data.write(0);          // little endian
        put(global, 2);
        data.write(fields.length);
        for (int[] f : fields) { data.write(f[0]); data.write(f[1]); data.write(f[2]); }
    }

    private void rec(int local, int[][] fields, long... values) {
        if (values.length != fields.length) throw new IllegalArgumentException("field count");
        data.write(local & 0x0F);
        for (int k = 0; k < fields.length; k++) put(values[k], fields[k][1]);
    }

    private void put(long v, int size) {
        for (int k = 0; k < size; k++) data.write((int) ((v >>> (8 * k)) & 0xFF));
    }

    private byte[] finish() {
        byte[] body = data.toByteArray();
        byte[] out = new byte[14 + body.length + 2];
        out[0] = 14;
        out[1] = 0x20; // protocol 2.0
        out[2] = (byte) (PROFILE_VERSION & 0xFF);
        out[3] = (byte) (PROFILE_VERSION >> 8);
        int n = body.length;
        out[4] = (byte) n; out[5] = (byte) (n >> 8); out[6] = (byte) (n >> 16); out[7] = (byte) (n >> 24);
        out[8] = '.'; out[9] = 'F'; out[10] = 'I'; out[11] = 'T';
        int hc = 0;
        for (int i = 0; i < 12; i++) hc = crc(hc, out[i] & 0xFF);
        out[12] = (byte) hc; out[13] = (byte) (hc >> 8);
        System.arraycopy(body, 0, out, 14, body.length);
        int fc = 0;
        for (int i = 0; i < 14 + body.length; i++) fc = crc(fc, out[i] & 0xFF);
        out[out.length - 2] = (byte) fc;
        out[out.length - 1] = (byte) (fc >> 8);
        return out;
    }

    private static final int[] CRC_TABLE = {0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401,
            0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400};

    static int crc(int crc, int b) {
        int tmp = CRC_TABLE[crc & 0xF];
        crc = (crc >> 4) & 0x0FFF;
        crc = crc ^ tmp ^ CRC_TABLE[b & 0xF];
        tmp = CRC_TABLE[crc & 0xF];
        crc = (crc >> 4) & 0x0FFF;
        crc = crc ^ tmp ^ CRC_TABLE[(b >> 4) & 0xF];
        return crc;
    }
}

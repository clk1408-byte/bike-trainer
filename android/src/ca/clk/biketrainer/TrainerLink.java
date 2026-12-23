package ca.clk.biketrainer;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;

import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.UUID;

/** Finds the trainer, tries several ways to connect, and logs everything. All on the main thread. */
@SuppressLint("MissingPermission")
final class TrainerLink {
    interface Listener {
        void log(String line);
        void onState(int state, String text);
        void onReading(Fec.Reading r);
        void onCyclingPower(int watts);
    }

    static final int IDLE = 0, BUSY = 1, READY = 2;

    static final UUID FEC = UUID.fromString("6e40fec1-b5a3-f393-e0a9-e50e24dcca9e");
    static final UUID FEC_FROM_TRAINER = UUID.fromString("6e40fec2-b5a3-f393-e0a9-e50e24dcca9e");
    static final UUID FEC_TO_TRAINER = UUID.fromString("6e40fec3-b5a3-f393-e0a9-e50e24dcca9e");
    static final UUID POWER = shortUuid(0x1818), POWER_MEASUREMENT = shortUuid(0x2A63);
    static final UUID DEVICE_INFO = shortUuid(0x180A);
    static final UUID CCCD = shortUuid(0x2902);
    private static final int[] INFO = {0x2A29, 0x2A24, 0x2A26, 0x2A27, 0x2A28};
    private static final String[] INFO_NAMES = {"Maker", "Model", "Firmware", "Hardware", "Software"};

    private static final String[] METHODS = {
            "direct, using the scan result", "direct, using the saved address", "waiting in the background (autoConnect)"};
    private static final int[] TIMEOUTS = {15000, 15000, 30000};

    private final Context ctx;
    private final Listener out;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final BluetoothManager manager;

    int state = IDLE;
    private BluetoothLeScanner scanner;
    private ScanCallback scan;
    private BluetoothDevice device;
    private BluetoothGatt gatt;
    private int method;
    private boolean stopping;
    private final Runnable connectNow = this::connect;
    private final Runnable finishStop = () -> { stopping = false; dropGatt(); set(IDLE, "Disconnected"); };

    TrainerLink(Context ctx, Listener out) {
        this.ctx = ctx.getApplicationContext();
        this.out = out;
        manager = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
    }

    static UUID shortUuid(int n) {
        return UUID.fromString(String.format("%08x-0000-1000-8000-00805f9b34fb", n));
    }

    private void set(int s, String text) { state = s; out.log(text); out.onState(s, text); }

    // ---- find ----

    void start() {
        if (state != IDLE) return;
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null || !adapter.isEnabled()) { set(IDLE, "Bluetooth is off. Turn it on and try again."); return; }
        for (BluetoothDevice d : manager.getConnectedDevices(BluetoothProfile.GATT)) {
            String n = d.getName();
            if (n != null && n.startsWith("Tacx")) out.log("Note: another app on this phone already holds " + n);
        }
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) { set(IDLE, "Bluetooth isn't ready. Try again."); return; }
        set(BUSY, "Looking for the trainer. Pedal lightly.");
        scan = new ScanCallback() {
            @Override public void onScanResult(int type, ScanResult r) {
                if (scan != this) return;
                String name = r.getScanRecord() == null ? null : r.getScanRecord().getDeviceName();
                boolean tacx = name != null && name.startsWith("Tacx");
                if (!tacx && r.getScanRecord() != null && r.getScanRecord().getServiceUuids() != null) {
                    tacx = r.getScanRecord().getServiceUuids().contains(new ParcelUuid(FEC));
                }
                if (!tacx) return;
                device = r.getDevice();
                stopScan();
                out.log("Found " + name + " " + device.getAddress() + ", signal " + r.getRssi()
                        + " dBm, connectable: " + r.isConnectable());
                method = 0;
                main.postDelayed(connectNow, 600); // connecting mid-scan can fail
            }
            @Override public void onScanFailed(int code) {
                if (scan != this) return;
                stopScan();
                set(IDLE, "Scan failed (code " + code + "). Turn Bluetooth off and on.");
            }
        };
        scanner.startScan(null, new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), scan);
        main.postDelayed(scanTimeout, 25000);
    }

    private final Runnable scanTimeout = () -> {
        stopScan();
        set(IDLE, "Trainer not found. Force-stop Garmin Tacx, Rouvy and nRF Connect, pedal, and try again.");
    };

    private void stopScan() {
        main.removeCallbacks(scanTimeout);
        ScanCallback cb = scan;
        scan = null;
        if (cb != null) try { scanner.stopScan(cb); } catch (RuntimeException ignored) { }
    }

    // ---- connect ----

    private void connect() {
        if (state != BUSY || stopping || device == null) return;
        BluetoothDevice d = device;
        if (method == 1) {
            // A first byte of C0 or more marks a "random static" address, as on this trainer.
            int first = Integer.parseInt(device.getAddress().substring(0, 2), 16);
            d = manager.getAdapter().getRemoteLeDevice(device.getAddress(),
                    first >= 0xC0 ? BluetoothDevice.ADDRESS_TYPE_RANDOM : BluetoothDevice.ADDRESS_TYPE_PUBLIC);
        }
        set(BUSY, "Connecting, try " + (method + 1) + " of " + METHODS.length + ": " + METHODS[method]);
        try {
            gatt = d.connectGatt(ctx, method == 2, callback, BluetoothDevice.TRANSPORT_LE,
                    BluetoothDevice.PHY_LE_1M_MASK, main);
        } catch (RuntimeException e) {
            out.log("Android refused: " + e);
        }
        if (gatt == null) { tryNext("no connection object"); return; }
        main.postDelayed(connectTimeout, TIMEOUTS[method]);
    }

    private final Runnable connectTimeout = () -> tryNext("no answer in time");

    private void tryNext(String why) {
        out.log("Try " + (method + 1) + " failed: " + why);
        dropGatt();
        method++;
        if (method < METHODS.length) main.postDelayed(connectNow, 1500);
        else set(IDLE, "Couldn't connect. Tap Share log and send it to Claude.");
    }

    private void dropGatt() {
        main.removeCallbacks(connectTimeout);
        main.removeCallbacks(opTimeout);
        queue.clear();
        busy = false;
        BluetoothGatt g = gatt;
        gatt = null;
        if (g != null) {
            try { g.disconnect(); } catch (RuntimeException ignored) { }
            try { g.close(); } catch (RuntimeException ignored) { }
        }
    }

    /** Takes the resistance off first, then lets go of the trainer. */
    void stop() {
        main.removeCallbacks(connectNow);
        stopScan();
        if (state == READY) {
            // Keep any request that's under way: Android refuses a second one until it's done.
            stopping = true;
            queue.clear();
            send(Fec.basicResistance(0), "Release resistance");
            set(BUSY, "Disconnecting");
            main.postDelayed(finishStop, 1200);
        } else {
            main.removeCallbacks(finishStop);
            stopping = false;
            dropGatt();
            if (state != IDLE) set(IDLE, "Stopped");
        }
    }

    private static String reason(int status) {
        switch (status) {
            case 0: return "normal";
            case 8: return "8: signal lost";
            case 19: return "19: the trainer hung up";
            case 22: return "22: the phone hung up";
            case 62: return "62: connection couldn't be set up";
            case 133: return "133: general Android Bluetooth error";
            case 147: return "147: connection timed out";
            default: return String.valueOf(status);
        }
    }

    private final BluetoothGattCallback callback = new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(BluetoothGatt g, int status, int now) {
            if (g != gatt) return;
            if (now == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                out.log("Connected. The blue light should be on. Reading services.");
                if (!g.discoverServices()) tryNext("couldn't ask for services");
            } else if (now == BluetoothProfile.STATE_DISCONNECTED) {
                if (stopping) {
                    main.removeCallbacks(finishStop);
                    finishStop.run();
                } else if (state == READY) {
                    dropGatt();
                    set(IDLE, "Connection lost (" + reason(status) + ")");
                } else {
                    tryNext("status " + reason(status));
                }
            }
        }

        @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
            if (g != gatt || state != BUSY) return;
            if (status != BluetoothGatt.GATT_SUCCESS) { tryNext("service list failed, status " + status); return; }
            main.removeCallbacks(connectTimeout);
            out.log("Services:");
            for (BluetoothGattService s : g.getServices()) {
                out.log("  " + name(s.getUuid()));
                for (BluetoothGattCharacteristic c : s.getCharacteristics()) {
                    out.log("    " + name(c.getUuid()) + " " + properties(c.getProperties()));
                }
            }
            for (int id : INFO) op(() -> read(DEVICE_INFO, shortUuid(id)));
            op(() -> subscribe(FEC, FEC_FROM_TRAINER));
            op(() -> subscribe(POWER, POWER_MEASUREMENT));
            BluetoothGattService s = g.getService(FEC);
            boolean control = s != null && s.getCharacteristic(FEC_TO_TRAINER) != null;
            set(READY, control ? "Connected with try " + (method + 1) + " (" + METHODS[method] + ")"
                    : "Connected, but the Tacx control service is missing. Share the log.");
        }

        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] v) {
            if (g != gatt) return;
            if (FEC_FROM_TRAINER.equals(c.getUuid())) {
                Fec.Reading r = Fec.parse(v);
                if (r != null) out.onReading(r);
            } else if (POWER_MEASUREMENT.equals(c.getUuid())) {
                out.onCyclingPower(Fec.cyclingPower(v));
            }
        }

        @Override public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] v, int status) {
            if (g != gatt) return;
            for (int i = 0; i < INFO.length; i++) {
                if (shortUuid(INFO[i]).equals(c.getUuid())) {
                    out.log(INFO_NAMES[i] + ": " + (status == 0 ? new String(v, StandardCharsets.UTF_8).trim() : "status " + status));
                }
            }
            opDone();
        }

        @Override public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            if (g != gatt) return;
            if (status != 0) out.log("Write failed, status " + status);
            opDone();
        }

        @Override public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
            if (g != gatt) return;
            out.log("Listening to " + name(d.getCharacteristic().getUuid()) + (status == 0 ? "" : " failed, status " + status));
            opDone();
        }
    };

    // ---- one request at a time ----

    private interface Op { boolean run(); }

    private final ArrayDeque<Op> queue = new ArrayDeque<>();
    private boolean busy;
    private final Runnable opTimeout = () -> { out.log("A request got no answer"); busy = false; next(); };

    private void op(Op o) { queue.add(o); main.post(this::next); }

    private void opDone() { main.removeCallbacks(opTimeout); busy = false; next(); }

    private void next() {
        while (!busy && gatt != null && !queue.isEmpty()) {
            if (queue.poll().run()) {
                busy = true;
                main.postDelayed(opTimeout, 4000);
            }
        }
    }

    private BluetoothGattCharacteristic find(UUID service, UUID ch) {
        BluetoothGattService s = gatt == null ? null : gatt.getService(service);
        return s == null ? null : s.getCharacteristic(ch);
    }

    private boolean read(UUID service, UUID ch) {
        BluetoothGattCharacteristic c = find(service, ch);
        return c != null && gatt.readCharacteristic(c);
    }

    private boolean subscribe(UUID service, UUID ch) {
        BluetoothGattCharacteristic c = find(service, ch);
        BluetoothGattDescriptor d = c == null ? null : c.getDescriptor(CCCD);
        if (d == null) { out.log("Not available: " + name(ch)); return false; }
        gatt.setCharacteristicNotification(c, true);
        byte[] v = (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0
                ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE : BluetoothGattDescriptor.ENABLE_INDICATION_VALUE;
        return gatt.writeDescriptor(d, v) == 0;
    }

    /** label == null sends quietly. */
    void send(byte[] message, String label) {
        op(() -> {
            BluetoothGattCharacteristic c = find(FEC, FEC_TO_TRAINER);
            if (c == null) { out.log("Can't send: no control service"); return false; }
            int type = (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0
                    ? BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT : BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE;
            int result = gatt.writeCharacteristic(c, message, type);
            if (label != null || result != 0) {
                out.log((label == null ? "Request" : label) + ": " + hex(message) + (result == 0 ? "" : " refused, code " + result));
            }
            return result == 0;
        });
    }

    // ---- text ----

    private static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02X", x));
        return s.toString();
    }

    private static String name(UUID u) {
        String s = u.toString();
        return s.endsWith("-0000-1000-8000-00805f9b34fb") ? "0x" + s.substring(4, 8).toUpperCase() : s;
    }

    private static String properties(int p) {
        StringBuilder s = new StringBuilder("[");
        if ((p & BluetoothGattCharacteristic.PROPERTY_READ) != 0) s.append(" read");
        if ((p & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0) s.append(" write");
        if ((p & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0) s.append(" write-no-reply");
        if ((p & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0) s.append(" notify");
        if ((p & BluetoothGattCharacteristic.PROPERTY_INDICATE) != 0) s.append(" indicate");
        return s.append(" ]").toString();
    }
}

package ca.clk.biketrainer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * Holds the Bluetooth connections, runs the workout and records the ride. A foreground service, so it
 * keeps going while you use another app. Every second is written to storage as it happens.
 */
public final class RideService extends Service implements GattLink.Listener {
    static final String CONNECT = "connect", START = "start", PAUSE = "pause", RESUME = "resume",
            FINISH = "finish", RECOVER = "recover", SHUTDOWN = "shutdown";

    enum Phase { IDLE, ARMED, RIDING, PAUSED }

    /** The running service, read by the screen. Main thread only. */
    static RideService instance;
    /** Simulated trainer for checking the screens without a bike. */
    static boolean demo;
    static boolean practice;          // "Try it": the simulated trainer for a look round, and nothing is kept
    boolean practiceOver;            // a practice ride has just finished
    /** Set by the screen just before START. */
    static Plan nextPlan;
    static World nextWorld;

    Phase phase = Phase.IDLE;
    boolean manualPause;
    Plan plan;
    int ftp, pos;                    // pos = second of the workout
    double scale = 1, slope = 1;     // intensity in ERG, slope in % when ERG is off
    int watts = -1, cadence = -1, hr = -1, limit;
    double kmh, distM;
    World world;                     // the virtual route, when one is in use
    boolean askAgain;                // the route is done: ride it again?
    int lapAsk;                      // the same question on a loop, while the next lap is under way: seconds of riding left to show it
    double feel = 1;                 // share of the route's gradient sent to the trainer
    long tickAt;                     // when the position was last moved on
    int movingS;
    boolean controlFailed;
    boolean run;                     // this is a run on a treadmill
    private boolean treadmill;       // the machine connected is a treadmill: nothing is ever sent to it
    private double kmhShown;
    final Erg erg = new Erg();
    int[] trace = new int[0];        // power at each second of the workout, for the chart
    String message = "";
    File justFinished;
    GattLink trainer, strap;
    GroupRide group;                 // friends riding with you, when you joined a group
    /** The route on screen before a ride starts, so friends can see you waiting. */
    static World preview;
    /** After a crash: the place to go on from, until the 3D view has built that route again. */
    volatile String back;

    private static final String CHANNEL = "ride";
    private final Handler main = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock wakeLock;
    private ToneGenerator tone;
    private FileOutputStream journal;
    private long lastSync, lastData, lastHr, pausedSince, lastTick;
    private int still, lastStep = -1, ticks;
    private String sent = "";        // last command, so it is only sent when it changes
    private long sentAt;
    private int kind = Smart.TACX;   // how this trainer takes commands
    private Smart.PowerMeter meter = new Smart.PowerMeter();

    // ---- lifecycle ----

    @Override public void onCreate() {
        super.onCreate();
        instance = this;
        getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, "Ride", NotificationManager.IMPORTANCE_LOW));
        try {
            startForeground(1, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
        } catch (RuntimeException e) {
            stopSelf(); // an unfinished ride is offered when the app opens
            return;
        }
        try { tone = new ToneGenerator(AudioManager.STREAM_MUSIC, 70); } catch (RuntimeException ignored) { }
        main.post(tick);
        if (demo) main.post(simulator);
    }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        String action = intent == null ? null : intent.getAction();
        if (action == null) {
            if (Store.activeJournal(this).exists() && phase == Phase.IDLE) recover();
        } else switch (action) {
            case START: start(); break;
            case PAUSE: pause(true); break;
            case RESUME: resume(); break;
            case FINISH: finish(); break;
            case RECOVER: if (phase == Phase.IDLE) recover(); break;
            case SHUTDOWN:
                if (phase == Phase.IDLE) {
                    stopForeground(STOP_FOREGROUND_REMOVE);
                    stopSelf();
                    return START_NOT_STICKY;
                }
                break;
            default: break;
        }
        connectLinks();
        return START_STICKY;
    }

    @Override public void onDestroy() {
        main.removeCallbacksAndMessages(null);
        closeJournal();
        if (trainer != null) trainer.close();
        if (strap != null) strap.close();
        if (group != null) group.close();
        if (tone != null) tone.release();
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }

    static void send(Context c, String action) {
        c.startForegroundService(new Intent(c, RideService.class).setAction(action));
    }

    // ---- Bluetooth ----

    private void connectLinks() {
        boolean was = treadmill;
        treadmill = Store.running(this);
        if (was != treadmill) { watts = cadence = -1; kmh = 0; controlFailed = false; message = ""; }
        group = GroupRide.of(this, group); // runners are only counted
        if (demo) {
            if (trainer != null) { trainer.close(); trainer = null; }
            if (strap != null) { strap.close(); strap = null; }
            if (practice && group != null) { group.close(); group = null; } // friends don't see a made-up rider
            main.removeCallbacks(simulator);
            main.post(simulator);
            return;
        }
        trainer = link(trainer, Store.machine(this), "trainer");
        strap = link(strap, "strap", "strap");
    }

    private GattLink link(GattLink l, String key, String label) {
        SharedPreferences p = Store.prefs(this);
        String addr = p.getString(key + "_addr", "");
        if (l != null && !l.address.equals(addr)) { l.close(); l = null; }
        if (l == null && !addr.isEmpty()) l = new GattLink(this, addr, p.getInt(key + "_type", -1), label, this);
        if (l != null) l.connect();
        return l;
    }

    boolean ready() { return demo || (trainer != null && trainer.state == GattLink.READY); }

    @Override public void onLinkState(GattLink l) {
        if (l.state == GattLink.READY) {
            if (l.label.equals("trainer")) {
                greet(l);
                sent = "";
                erg.restart();
            } else {
                l.enableNotify(Ble.HR_SERVICE, Ble.HR_MEASUREMENT);
            }
        } else if (l.state == GattLink.DISCONNECTED) {
            if (l.label.equals("trainer")) { watts = cadence = -1; kmh = 0; if (!treadmill && phase != Phase.IDLE) TrainerLog.dropped(); } else hr = -1;
        }
        updateNotification();
    }

    /** Finds out how to talk to this trainer. The standard way goes before Wahoo's own. */
    private void greet(GattLink l) {
        controlFailed = false;
        message = "";
        meter = new Smart.PowerMeter();
        if (treadmill) {
            if (l.has(Smart.FTMS_SERVICE, Treadmill.DATA)) l.enableNotify(Smart.FTMS_SERVICE, Treadmill.DATA);
            else if (l.has(Treadmill.POD_SERVICE, Treadmill.POD_DATA)) l.enableNotify(Treadmill.POD_SERVICE, Treadmill.POD_DATA);
            else { controlFailed = true; message = "This doesn't look like a treadmill, foot pod or watch the app can read"; return; }
            Store.prefs(this).edit().putBoolean("pod", !l.has(Smart.FTMS_SERVICE, Treadmill.DATA)).apply(); // remembered for the first screen
            return;
        }
        if (l.has(Ble.FEC, Ble.FEC_TO_TRAINER)) {
            kind = Smart.TACX;
            l.enableNotify(Ble.FEC, Ble.FEC_FROM_TRAINER);
        } else if (l.has(Smart.FTMS_SERVICE, Smart.CONTROL) && l.has(Smart.FTMS_SERVICE, Smart.BIKE_DATA)) {
            kind = Smart.FTMS;
            l.enableNotify(Smart.FTMS_SERVICE, Smart.BIKE_DATA);
            l.enableIndicate(Smart.FTMS_SERVICE, Smart.CONTROL);
        } else if (l.has(Smart.POWER_SERVICE, Smart.WAHOO_CONTROL)) {
            kind = Smart.WAHOO;
            l.enableNotify(Smart.POWER_SERVICE, Smart.POWER);
            l.enableIndicate(Smart.POWER_SERVICE, Smart.WAHOO_CONTROL);
        } else {
            controlFailed = true;
            message = "This trainer can't be controlled by the app";
        }
        DiagLog.add("Trainer control: " + (controlFailed ? "none" : new String[]{"Tacx", "standard (FTMS)", "Wahoo"}[kind]));
        if (kind != Smart.TACX && !controlFailed) for (byte[] m : Smart.hello(kind)) send(m);
        // for the list of trainers that work
        TrainerLog.connected(Store.prefs(this).getString("trainer_name", ""), controlFailed ? -1 : kind);
        if (controlFailed) TrainerLog.failed(this, "no-control");
        else {
            final long at = System.currentTimeMillis();
            main.postDelayed(() -> { if (trainer == l && l.state == GattLink.READY && lastData < at) TrainerLog.failed(this, "no-watts"); }, 90000);
        }
    }

    /** One command to the trainer, whatever kind it is. */
    private void send(byte[] m) {
        if (treadmill) return;
        if (kind == Smart.TACX) trainer.write(Ble.FEC, Ble.FEC_TO_TRAINER, m);
        else if (kind == Smart.FTMS) trainer.write(Smart.FTMS_SERVICE, Smart.CONTROL, m);
        else trainer.write(Smart.POWER_SERVICE, Smart.WAHOO_CONTROL, m);
    }

    private void onReading(Smart.Reading r) {
        if (r == null || r.watts < 0) return;
        watts = r.watts;
        // Some KICKRs report 0 or nothing for cadence even while you pedal: treat that as unknown.
        cadence = r.cadence == 0 && r.watts > 20 ? -1 : r.cadence;
        if (r.kmh >= 0) kmh = r.kmh;
        lastData = System.currentTimeMillis();
    }

    private void onAnswer(byte[] v) {
        String p = Smart.problem(kind, v);
        if (p != null) DiagLog.add("Trainer: " + p);
        if (v.length >= 3) TrainerLog.resistance(p == null);
    }

    @Override public void onValue(GattLink l, UUID ch, byte[] v) {
        if (ch.equals(Ble.FEC_FROM_TRAINER)) onTrainer(v);
        else if (ch.equals(Treadmill.DATA)) { double s = Treadmill.speed(v); if (s >= 0) { kmh = s; lastData = System.currentTimeMillis(); } }
        else if (ch.equals(Treadmill.POD_DATA)) { double s = Treadmill.podSpeed(v, Store.podPercent(this)); if (s >= 0) { kmh = s; lastData = System.currentTimeMillis(); } }
        else if (ch.equals(Smart.BIKE_DATA)) onReading(Smart.bikeData(v));
        else if (ch.equals(Smart.POWER)) onReading(meter.read(v));
        else if (ch.equals(Smart.CONTROL) || ch.equals(Smart.WAHOO_CONTROL)) onAnswer(v);
        else if (ch.equals(Ble.HR_MEASUREMENT)) { hr = Ble.heartRate(v); lastHr = System.currentTimeMillis(); }
    }

    private void onTrainer(byte[] v) {
        Fec.Reading r = Fec.parse(v);
        if (r == null || !r.checksumOk) return;
        if (r.page == 0x19) {
            watts = r.watts;
            cadence = r.cadence;
            limit = r.limit;
            lastData = System.currentTimeMillis();
        } else if (r.page == 0x10 && r.kmh >= 0) {
            kmh = r.kmh;
        } else if (r.page == 0x47 && r.commandStatus == 0) {
            TrainerLog.resistance(true);
        } else if (r.page == 0x47 && r.commandStatus >= 1 && r.commandStatus <= 3) {
            TrainerLog.resistance(false);
            DiagLog.add("Trainer: command 0x" + Integer.toHexString(r.lastCommand) + " " + Fec.commandStatus(r.commandStatus));
        }
    }

    /** Sends commands when they change, and repeats the current one every 10 s in case one got lost. */
    private void command(String key, byte[]... messages) {
        long now = System.currentTimeMillis();
        if (treadmill || !ready() || (key.equals(sent) && now - sentAt < 10000)) return;
        if (!key.equals(sent)) DiagLog.add("Send " + key + " (power " + watts + ", cadence " + cadence + ")");
        sent = key;
        sentAt = now;
        for (byte[] m : messages) {
            if (demo) simulate(m); else send(m);
        }
    }

    private void release() { command("release", kind == Smart.TACX ? new byte[][]{Fec.basicResistance(0)} : Smart.release(kind, Store.totalKg(this))); }

    // ---- workout control ----

    private void start() {
        if (phase != Phase.IDLE || nextPlan == null) return;
        plan = nextPlan;
        nextPlan = null;
        world = nextWorld;
        askAgain = false;
        lapAsk = 0;
        nextWorld = null;
        run = Store.running(this);
        if (!ready()) { message = run ? "The treadmill isn't connected yet" : "The trainer isn't connected yet"; return; }
        ftp = run ? 0 : practice && Store.ftp(this) == 0 ? 200 : Store.ftp(this);
        back = null;
        pos = 0; scale = 1; slope = 1; feel = 1; distM = 0; movingS = 0; still = 0; lastStep = -1; manualPause = false;
        trace = new int[plan.total];
        ghost = new Ghost(Math::random, Ghost.first());
        chaser = new Chaser(Math::random, Ghost.first());
        newTrack();
        if (track != null) world.seek(0); // a race begins at the start
        finishAt = -1;
        justFinished = null;
        message = "";
        phase = Phase.ARMED;
        erg.restart();
        sent = "";
        keepAwake();
        DiagLog.add("Start " + plan.name + " | " + plan.text);
        release();
        updateNotification();
    }

    private void keepAwake() {
        if (wakeLock == null) wakeLock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "biketrainer:ride");
        if (!wakeLock.isHeld()) wakeLock.acquire(9 * 3600 * 1000L);
    }

    private void pause(boolean byHand) {
        if (phase != Phase.RIDING && !(byHand && phase == Phase.PAUSED)) return;
        manualPause = byHand;
        phase = Phase.PAUSED;
        pausedSince = System.currentTimeMillis();
        if (world != null) world.v = 0;
        ghost.cancel();
        chaser.cancel();
        if (track != null) track.stop();
        release();
        updateNotification();
    }

    private void resume() {
        if (phase != Phase.PAUSED) return;
        if (askAgain) return; // answered with again() or Finish
        manualPause = false; // riding continues as soon as you pedal
        updateNotification();
    }

    /** On a free ride with a route, the trainer follows its hills. */
    boolean hills() {
        return world != null && plan != null && plan.steps.size() == 1 && plan.steps.get(0).kind == Plan.FREE;
    }

    Ghost ghost = new Ghost(Math::random, Ghost.first());
    Chaser chaser = new Chaser(Math::random, Ghost.first()); // Christian, who challenges runners
    Track track;                             // the race on the velodrome, or null on a road

    private void newTrack() { track = !run && world != null && Track.here(world.key) ? new Track(ftp, Math::random) : null; }

    int finishAt = -1;                       // race mode: predicted time for the whole course in seconds, or -1

    /** Race mode, chosen in the road view: no drafting, no ghost, and a predicted finish time. */
    boolean race() { return !run && world != null && World.race(world.key) && Store.prefs(this).getBoolean("race", false); }

    /** The ghost comes on free rides, alone or with your group. There it takes a place on the server. */
    private boolean ghostMay() {
        return !practice && hills() && !race() && track == null && Store.prefs(this).getBoolean("ghost", true) && (group == null || group.live || group.pals.size() < 9);
    }

    private static double soon(GroupRide.Pal p, long now) { return p.d + p.v * Math.min(3, Math.max(0, now - p.at) / 1000.0); }

    /** Friends on this road: where they are now, and their watts. */
    private double[][] onRoad(long now) {
        java.util.List<double[]> l = new java.util.ArrayList<>();
        if (group != null) for (GroupRide.Pal p : group.pals) if (p.riding && p.key.equals(world.key) && (!p.open || Math.abs(p.d - world.d) < 500)) l.add(new double[]{soon(p, now), p.open /* watts are never shared: your own stand in */ ? Math.max(0, watts) : p.watts});
        return l.toArray(new double[0][]);
    }

    /** One second of the ghost: a friend's, when there is one to follow, or our own. If two apps bring one at the same moment, the lower id stays. */
    private String ghostStep(long now, double dt) {
        GroupRide.Pal p = group == null ? null : group.ghost;
        if (p != null && !practice && Store.prefs(this).getBoolean("ghost", true) && !race() && p.key.equals(world.key) && now - p.at < 6000
                && (ghost.state == Ghost.REST || ghost.guest || p.id.compareTo(GroupRide.ghostId(GroupRide.id(this))) < 0))
            return ghost.follow(world, dt, watts, p.state, p.left, soon(p, now), p.v, p.watts, hills());
        ghost.unfollow();
        ghost.ftp = Store.ftp(this);
        return ghost.step(world, dt, watts, Store.totalKg(this), ghostMay(), onRoad(now));
    }

    /** Another lap of the route. */
    void again() {
        if (lapAsk > 0) { lapAsk = 0; return; } // already riding it
        if (!askAgain) return;
        askAgain = false;
        world.again();
        tickAt = System.currentTimeMillis();
        DiagLog.add("Lap " + (world.laps + 1));
        resume();
    }

    /** Easier (-1) or harder (+1): 5% of the target in ERG, 10% of the hills on a route, 0.5% slope otherwise. */
    void change(int direction) {
        Plan.Step s = step();
        if (hills()) feel = Math.max(0, Math.min(1, Math.round((feel + direction * 0.1) * 10) / 10.0));
        else if (s != null && !s.erg()) slope = Math.max(-2, Math.min(8, slope + direction * 0.5));
        else scale = Math.max(0.5, Math.min(1.3, Math.round((scale + direction * 0.05) * 100) / 100.0));
    }

    void skip() {
        Plan.Step s = step();
        if (s != null && phase != Phase.IDLE && plan.steps.size() > 1) { pos = s.start + s.seconds; DiagLog.add("Skip"); }
    }

    Plan.Step step() {
        int i = plan == null ? -1 : plan.indexAt(pos);
        return i < 0 ? null : plan.steps.get(i);
    }

    /** Target now, in watts; 0 when ERG is off. After the last step: an easy spin until you finish. */
    int target() {
        if (plan == null) return 0;
        double percent = step() == null ? 45 : plan.percentAt(pos);
        return (int) Math.min(Fec.MAX_WATTS, Math.round(ftp * percent / 100 * scale));
    }

    private void control() {
        Plan.Step s = step();
        if (s != null && !s.erg()) {
            double g = hills() ? Math.round(Math.max(-5, Math.min(15, world.load(Store.totalKg(this)) * feel)) * 10) / 10.0 : slope;
            // The rider and wind settings only need sending when simulation starts, when the air changes, or on the 10 s repeat.
            double wind = Math.round((hills() ? world.wind() : World.WIND) * 100) / 100.0;
            String air = " air " + wind, key = "slope " + g + air;
            if (kind != Smart.TACX) command(key, Smart.slope(kind, g, Store.totalKg(this), wind));
            else if (sent.startsWith("slope") && sent.endsWith(air) && !sent.equals(key)) command(key, Fec.slope(g));
            else command(key, Fec.rider(Store.riderKg(this), Store.bikeKg(this)), Fec.wind(wind), Fec.slope(g));
            erg.restart(); // ease back in when ERG returns
        } else {
            int w = erg.next(target(), cadence);
            if (w == Erg.RELEASE) release(); else command("target " + w, kind == Smart.TACX ? new byte[][]{Fec.targetPower(w)} : Smart.power(kind, w));
        }
    }

    private void finish() {
        if (phase == Phase.IDLE) return;
        sent = "";
        release();
        TrainerLog.end(this);
        closeJournal();
        phase = Phase.IDLE;
        back = null;
        askAgain = false;
        lapAsk = 0;
        manualPause = false;
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        justFinished = practice ? null : Store.finishJournal(this);
        message = practice ? "Practice ride finished. Practice rides are not saved." : justFinished == null ? "Nothing was recorded" : "";
        DiagLog.add("Finish");
        if (practice) { practiceOver = true; endPractice(); }
        updateNotification();
    }

    /** Leaves "Try it": ends the practice ride, and goes back to the real trainer and strap. */
    void endPractice() {
        if (!practice) return;
        if (phase != Phase.IDLE) { finish(); return; }
        practice = demo = false;
        main.removeCallbacks(simulator);
        watts = cadence = hr = -1;
        kmh = 0;
        lastData = lastHr = 0;
        sent = "";
        connectLinks();
    }

    @Override public void onTaskRemoved(Intent root) { endPractice(); }

    /** Picks up a ride left behind when the app or phone stopped. */
    private void recover() {
        File j = Store.activeJournal(this);
        try {
            Ride r = Ride.load(j);
            if (r.samples.isEmpty() || r.finished) { justFinished = Store.finishJournal(this); return; }
            plan = r.plan;
            run = r.run;
            Store.prefs(this).edit().putString("sport", run ? "run" : "ride").apply();
            world = null; // the 3D view sets it again when it opens
            back = r.place;
            ftp = r.ftp;
            Ride.Sample last = r.samples.get(r.samples.size() - 1);
            pos = last.pos + 1;
            distM = last.distM;
            movingS = r.movingS;
            trace = new int[plan.total];
            for (Ride.Sample s : r.samples) if (s.pos >= 0 && s.pos < trace.length) trace[s.pos] = s.watts;
            scale = 1; slope = 1;
            lastStep = plan.indexAt(pos);
            journal = new FileOutputStream(j, true);
            write("");
            phase = Phase.PAUSED;
            manualPause = false;
            pausedSince = System.currentTimeMillis();
            erg.restart();
            ghost = new Ghost(Math::random, Ghost.first());
            chaser = new Chaser(Math::random, Ghost.first());
            newTrack();
            finishAt = -1;
            keepAwake();
            message = run ? "Run recovered. Start the belt to continue." : "Ride recovered. Pedal to continue.";
        } catch (IOException e) {
            message = "Couldn't read the unfinished ride";
        }
    }

    /** The 3D view has built a route during a ride that has none yet. */
    void enter(World w) {
        if (phase == Phase.IDLE || world != null) return;
        if (back != null && w.restore(back)) DiagLog.add("Back at " + Math.round(w.d) + " m");
        back = null;
        world = w;
        newTrack();
        write(Ride.routeLine(w.name));
        write(Ride.courseLine(w.key));
        if (w.finished()) { // stopped while it asked about another lap
            if (hills()) { askAgain = true; manualPause = true; } else w.again();
        }
    }

    /** A route ride waits for its road; a workout can go on without the view. */
    boolean waiting() { return back != null && world == null && plan != null && plan.steps.size() == 1 && plan.steps.get(0).kind == Plan.FREE; }

    // ---- once a second ----

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            onTick();
            long next = 1000 - System.currentTimeMillis() % 1000;
            main.postDelayed(this, next < 200 ? next + 1000 : next);
        }
    };

    private void onTick() {
        long now = System.currentTimeMillis();
        double dt = lastTick == 0 ? 1 : Math.min(3, (now - lastTick) / 1000.0);
        lastTick = now;
        if (now - lastData > 4000) { watts = cadence = -1; kmh = 0; }
        if (now - lastHr > 5000) hr = -1;
        boolean pedalling = run ? kmh > .3 : watts > 0; // cadence lags several seconds behind when you stop, so power decides

        if (phase == Phase.ARMED && pedalling) {
            try {
                if (!practice) journal = new FileOutputStream(Store.activeJournal(this), false);
                write(Ride.header(now, ftp, plan));
                if (run) write(Ride.RUN);
                if (world != null) { write(Ride.routeLine(world.name)); write(Ride.courseLine(world.key)); }
            } catch (IOException e) {
                message = "Couldn't save to the phone's storage";
            }
            phase = Phase.RIDING;
            still = 0;
        } else if (phase == Phase.PAUSED) {
            if (!manualPause && pedalling && !waiting()) {
                phase = Phase.RIDING;
                still = 0;
                erg.restart();
                message = "";
            } else {
                release();
                if (now - pausedSince > 15 * 60 * 1000) finish();
            }
        }
        if (phase == Phase.RIDING) {
            still = pedalling ? 0 : still + 1;
            // On a route you can roll downhill without pedalling, as outside.
            boolean rolling = !run && hills() && watts >= 0 && world.v > 0.8;
            if (still >= 4 && !rolling) pause(false);
            else ride(now, dt);
        }
        tellGroup();
        if (++ticks % 3 == 0) updateNotification();
    }

    /** Metres to the nearest moving rider ahead on this road, or 0 when there is none. */
    double ahead(long now) {
        double best = track != null && world != null ? track.ahead(world) : 0;
        if (group == null || world == null) return best;
        for (GroupRide.Pal p : group.pals) {
            if (!p.riding || p.v < 2 || !p.key.equals(world.key)) continue;
            double gap = world.wheel(p.d, p.v, (now - p.at) / 1000.0, (now - tickAt) / 1000.0);
            if (gap > 0 && (best == 0 || gap < best)) best = gap;
        }
        return best;
    }

    /** On a bicycle, on a road everybody has, on a real trainer: a route of your own stays private. */
    private boolean shared() {
        return phase != Phase.IDLE && world != null && !run && !demo && !practice && !world.key.startsWith("pack-") && !world.key.startsWith("own");
    }

    /** Before anything is shared, the rider is told once (in the road view). */
    boolean untold() {
        return Store.prefs(this).getBoolean("visible", true) && !Store.prefs(this).getBoolean("told_open", false) && shared();
    }

    /** Somebody is waiting where you are, before either of you has set off. */
    boolean canStartTogether() {
        if (group == null || !group.live || phase != Phase.ARMED || world == null) return false;
        for (GroupRide.Pal p : group.pals) if (!p.riding && Math.abs(p.d - world.d) < 50) return true;
        return false;
    }

    /** What the others see: nothing personal beyond the name you typed. */
    private void tellGroup() {
        if (group == null) return;
        World w = phase == Phase.IDLE ? preview : world;
        boolean visible = Store.prefs(this).getBoolean("visible", true), ride = phase == Phase.RIDING;
        try {
            String name = Store.prefs(this).getString("rider_name", "Rider"), kit = Store.kit(this);
            double d = w == null ? 0 : Math.round(w.d * 10) / 10.0, v = ride && w != null ? Math.round(w.v * 100) / 100.0 : 0;
            group.mineAt = tickAt;
            // the group's own server, as before; not for runners, and not for those who hide
            group.mine = run || Store.running(this) || !visible ? null : new JSONObject().put("id", GroupRide.id(this)).put("name", name)
                    .put("kit", kit).put("key", w == null ? "" : w.key).put("d", d).put("v", v).put("lap", w == null ? 0 : w.laps)
                    .put("w", ride ? Math.max(0, watts) : 0).put("riding", ride);
            boolean mineGhost = ride && ghost.state != Ghost.REST && !ghost.guest && world != null;
            JSONObject open = null;
            if (phase != Phase.IDLE && !demo && !practice && !untold()) {
                if (visible && shared()) {
                    open = new JSONObject().put("id", GroupRide.id(this)).put("name", name).put("kit", kit).put("key", w.key)
                            .put("d", d).put("v", v).put("lap", w.laps).put("w", ride && watts > 0 ? 1 : 0).put("riding", ride);
                    if (mineGhost) open.put("ghost", new JSONObject().put("d", Math.round(ghost.d() * 10) / 10.0).put("v", Math.round(ghost.v() * 100) / 100.0)
                            .put("state", ghost.state).put("left", (int) Math.max(0, Math.ceil(ghost.left))).put("w", ghost.watts));
                } else open = new JSONObject().put("here", true); // counted, not seen
            }
            group.open = open;
            boolean ours = mineGhost && onRoad(System.currentTimeMillis()).length > 0;
            group.myGhost = !ours ? null : new JSONObject().put("id", GroupRide.ghostId(GroupRide.id(this))).put("name", "Silvio")
                    .put("kit", "ghost." + ghost.state + "." + (int) Math.max(0, Math.ceil(ghost.left))).put("key", world.key).put("d", Math.round(ghost.d() * 10) / 10.0)
                    .put("v", Math.round(ghost.v() * 100) / 100.0).put("lap", world.laps).put("w", ghost.watts).put("riding", true);
        } catch (org.json.JSONException ignored) { }
    }

    private void ride(long now, double dt) {
        int i = plan.indexAt(pos);
        if (i != lastStep) {
            if (lastStep >= 0) beep(true);
            if (i < 0) message = run ? "Workout complete. Slow the belt down, then tap Finish." : "Workout complete. Spin easy, then tap Finish.";
            lastStep = i;
        }
        if (world != null) world.follow(Store.prefs(this).getBoolean("draft", true) && !race() ? ahead(now) : 0);
        if (!run) { control(); if (!practice) TrainerLog.second(this, watts, cadence, kmh, !sent.isEmpty()); }
        if (world != null) {
            double from = world.d;
            if (world.began == 0) world.began = now - Math.round(dt * 1000);
            boolean done = world.finished();
            double speed = world.v;
            if (lapAsk > 0) lapAsk--;
            if (run) world.run(dt, kmh);
            else world.ride(dt, watts, Store.totalKg(this));
            distM += world.d - from;
            kmhShown = world.v * 3.6;
            String news = run ? chaser.step(world, dt, hills() && !practice && Store.prefs(this).getBoolean("pacer", true)) : ghostStep(now, dt);
            if (!news.isEmpty()) { DiagLog.add(run ? "Chaser " + news + " (" + chaser.kmh + " km/h)" : "Ghost " + news + " (" + ghost.watts + " W)"); if (news.equals("coming") || news.equals("won")) beep(true); }
            if (track != null) {
                String t = track.step(world, dt, Store.totalKg(this), hills(), Store.prefs(this).getBoolean("draft", true));
                if (!t.isEmpty()) { DiagLog.add("Track " + t); if (t.equals("gun")) beep(true); }
            }
            if (!race() || world.clock < 120) finishAt = -1;
            else if (finishAt < 0 || movingS % 10 == 0) {
                int rest = world.toFinish(world.lapWatts(), Store.totalKg(this));
                finishAt = rest < 0 ? -1 : world.lapSeconds(now) + rest;
            }
            if (!done && world.finished()) {
                beep(true);
                Ride.Sample end = new Ride.Sample(); // this second is not in the journal yet
                end.t = now; end.watts = Math.max(0, watts); end.cadence = cadence; end.hr = hr;
                Board.lap(this, world, end);
                if (hills() && !run && world.loop && track == null) { // the next lap is already under way while we ask
                    world.again();
                    world.v = speed;
                    kmhShown = speed * 3.6;
                    lapAsk = 30;
                    DiagLog.add("Lap " + (world.laps + 1));
                } else if (hills() && !run) { askAgain = true; pause(true); } // a runner is on a moving belt: just go on
                else world.again(); // the workout isn't over, so keep the scenery going
            }
        } else {
            distM += kmh / 3.6 * dt;
            kmhShown = kmh;
        }
        tickAt = now;
        Ride.Sample s = new Ride.Sample();
        s.t = now; s.watts = Math.max(0, watts); s.cadence = cadence; s.kmh = kmhShown; s.distM = distM; s.hr = hr;
        s.target = target(); s.pos = Math.min(pos, plan.total);
        if (hills()) s.alt = world.height();
        write(Ride.line(s));
        if (world != null) write("W," + world.place());
        if (pos < trace.length) trace[pos] = s.watts;
        movingS++;
        if (pos < plan.total) pos++;
        Plan.Step st = step();
        if (st != null && plan.steps.size() > 1) {
            int left = st.start + st.seconds - pos;
            if (left <= 3 && left >= 1) beep(false);
            else if (left == 10 && st.kind == Plan.RUN && st != plan.steps.get(plan.steps.size() - 1)) beep(true);
        }
    }

    private void beep(boolean change) {
        if (tone != null && Store.prefs(this).getBoolean("beeps", true)) {
            tone.startTone(change ? ToneGenerator.TONE_PROP_BEEP2 : ToneGenerator.TONE_PROP_BEEP, change ? 300 : 80);
        }
    }

    // ---- journal ----

    private void write(String line) {
        if (journal == null) return;
        try {
            journal.write((line + "\n").getBytes(StandardCharsets.UTF_8));
            long now = System.currentTimeMillis();
            if (now - lastSync > 15000) { journal.getFD().sync(); lastSync = now; }
        } catch (IOException e) {
            message = "Couldn't save to the phone's storage";
        }
    }

    private void closeJournal() {
        if (journal != null) try { journal.getFD().sync(); journal.close(); } catch (IOException ignored) { }
        journal = null;
    }

    // ---- notification ----

    private Notification notification() {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
        Plan.Step s = step();
        String text;
        if (phase == Phase.IDLE) text = treadmill ? (ready() ? "Treadmill connected" : "Looking for the treadmill") : ready() ? "Trainer connected" : "Looking for the trainer";
        else if (phase == Phase.RIDING) text = (s == null ? "Complete" : hills() ? Ride.km(world.d) + " km" : s.label + ", " + Ride.hms(s.start + s.seconds - pos) + " left")
                + " · " + (run ? Treadmill.pace(kmh) + " /km" : Math.max(0, watts) + " W");
        else text = phase == Phase.ARMED ? (run ? "Start the belt" : "Start pedalling") : "Paused";
        return new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_notify)
                .setContentTitle(phase == Phase.IDLE || plan == null ? "GPX Ride World" : plan.name).setContentText(text)
                .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true).build();
    }

    private void updateNotification() { getSystemService(NotificationManager.class).notify(1, notification()); }

    // ---- simulated trainer ----

    private double simWatts, simGoal = 120;
    private int simTicks;

    private void simulate(byte[] m) {
        int page = m[4] & 0xFF;
        if (page == 0x31) simGoal = ((m[10] & 0xFF) | (m[11] & 0xFF) << 8) / 4.0;
        else if (page == 0x30) simGoal = 50;
        else if (page == 0x33) simGoal = 200;
    }

    private final Runnable simulator = new Runnable() {
        @Override public void run() {
            simTicks++;
            if (treadmill) { kmh = 10 + Math.sin(simTicks * 0.05); hr = 140; lastData = lastHr = System.currentTimeMillis(); main.postDelayed(this, 250); return; }
            simWatts += (simGoal - simWatts) * 0.2;
            lastData = lastHr = System.currentTimeMillis();
            watts = (int) Math.max(1, Math.round(simWatts + 5 * Math.sin(simTicks * 0.7)));
            cadence = 84 + simTicks % 3;
            kmh = 28 + watts / 50.0;
            hr = 110 + watts / 8;
            main.postDelayed(this, 250);
        }
    };
}

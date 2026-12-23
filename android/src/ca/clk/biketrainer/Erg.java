package ca.clk.biketrainer;

/**
 * Decides which ERG target to send each second. Plain Java.
 * Holding full power while the legs are barely turning makes the pedals very heavy, so the load comes in
 * gently at the start and after a pause, and backs off if cadence collapses.
 */
final class Erg {
    static final int RELEASE = -1;
    private static final int SPINNING = 55, STALLING = 40;

    private boolean waiting = true;
    private double share;      // share of the target being applied, 0..1
    private int pedalled, slow, fine;
    boolean backedOff;         // true while the load is reduced because cadence collapsed

    void restart() { waiting = true; share = 0; pedalled = slow = fine = 0; backedOff = false; }

    /** Call once a second while pedalling. cadence -1 = unknown. Returns watts, or RELEASE. */
    int next(double target, int cadence) {
        boolean spinning = cadence < 0 || cadence >= SPINNING;
        if (waiting) {
            pedalled++;
            if (!(spinning && pedalled >= 2) && pedalled < 8) return RELEASE;
            waiting = false;
            share = 0.5;
        } else if (backedOff) {
            fine = spinning ? fine + 1 : 0;
            if (fine < 2) return watts(target);
            backedOff = false;
            slow = 0;
        } else {
            slow = cadence >= 0 && cadence < STALLING ? slow + 1 : 0;
            if (slow >= 4) {
                backedOff = true;
                fine = 0;
                share = 0.5;
            } else if (share < 1) {
                share = Math.min(1, share + 0.1);
            }
        }
        return watts(target);
    }

    private int watts(double target) {
        return (int) Math.max(0, Math.min(Fec.MAX_WATTS, Math.round(target * share)));
    }
}

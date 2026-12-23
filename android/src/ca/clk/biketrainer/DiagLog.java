package ca.clk.biketrainer;

import java.text.SimpleDateFormat;
import java.util.ArrayDeque;
import java.util.Date;
import java.util.Locale;

/** A short log kept in memory, shared from Settings when something goes wrong. */
final class DiagLog {
    private DiagLog() { }
    private static final ArrayDeque<String> LINES = new ArrayDeque<>();

    static synchronized void add(String s) {
        LINES.add(new SimpleDateFormat("HH:mm:ss.SSS", Locale.CANADA).format(new Date()) + " " + s);
        while (LINES.size() > 1500) LINES.poll();
    }

    static synchronized String text() { return String.join("\n", LINES); }
}

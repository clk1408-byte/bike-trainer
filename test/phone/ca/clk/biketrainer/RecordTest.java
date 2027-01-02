package ca.clk.biketrainer;

import android.content.Context;
import org.json.JSONArray;

import java.io.File;
import java.nio.file.Files;

/* Two phones, driven by lines on standard input from test/phone_record.py. */
public class RecordTest {
    public static void main(String[] args) throws Exception {
        Strava.pi = args[0];
        Context[] phones = new Context[2];
        for (int i = 0; i < 2; i++) {
            File d = new File(args[1], "phone" + i);
            new File(d, "rides").mkdirs();
            phones[i] = new Context(d);
            phones[i].prefs.edit().putString("strava_rider", args[2 + i]).apply();
        }
        java.io.BufferedReader in = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));
        for (String line; (line = in.readLine()) != null; ) {
            String[] w = line.split(" ");
            Context c = phones[Integer.parseInt(w[1])];
            switch (w[0]) {
                case "yes": RideRecord.choose(c, true); break;
                case "no": RideRecord.choose(c, false); break;
                case "old": c.prefs.edit().putString("record", "yes").apply(); break; // a yes from the version before
                case "ride": Files.write(new File(c.getFilesDir(), "rides/" + w[2]).toPath(), (w[2] + " " + w[3] + " " + w[4]).getBytes()); break;
                case "delete": RideRecord.deleted(c, w[2], null); new File(c.getFilesDir(), "rides/" + w[2]).delete(); break;
                case "sync":
                    RideRecord.sync(c, null);
                    for (boolean busy = true; busy; ) {
                        Thread.sleep(100);
                        busy = Thread.getAllStackTraces().keySet().stream().anyMatch(t -> t.getName().equals("ride-record") && t.isAlive());
                    }
                    break;
                case "leave": RideRecord.tell(c, "leave"); break;
                default: break;
            }
            // what the phone now shows and what its badges count: metres of each ride, then its choice and whether it has a key
            JSONArray seen = new JSONArray(RideRecord.forBadges(c, null));
            java.util.List<Integer> m = new java.util.ArrayList<>();
            for (int i = 0; i < seen.length(); i++) m.add(seen.getJSONObject(i).getInt("m"));
            java.util.Collections.sort(m);
            System.out.println(m + "|" + RideRecord.choice(c) + "|" + (c.prefs.getString("cloud", "").isEmpty() ? "" : "key"));
            System.out.flush();
        }
    }
}

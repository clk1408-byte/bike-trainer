package android.content;
/* Just enough of Android to run the phone's ride record on a computer (test/phone_record.py). */
public class Context {
    public final java.io.File dir; public final SharedPreferences prefs = new SharedPreferences();
    public Context(java.io.File dir) { this.dir = dir; }
    public java.io.File getFilesDir() { return dir; }
    public Context getApplicationContext() { return this; }
}

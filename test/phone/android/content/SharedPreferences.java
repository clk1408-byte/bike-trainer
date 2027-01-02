package android.content;
import java.util.HashMap;
import java.util.Map;
public class SharedPreferences {
    private final Map<String, Object> m = new HashMap<>();
    public synchronized String getString(String k, String d) { return m.containsKey(k) ? (String) m.get(k) : d; }
    public synchronized int getInt(String k, int d) { return m.containsKey(k) ? (Integer) m.get(k) : d; }
    public synchronized boolean getBoolean(String k, boolean d) { return m.containsKey(k) ? (Boolean) m.get(k) : d; }
    public synchronized Map<String, ?> getAll() { return new HashMap<>(m); }
    public Editor edit() { return new Editor(); }
    public class Editor {
        private final Map<String, Object> put = new HashMap<>();
        public Editor putString(String k, String v) { put.put(k, v); return this; }
        public Editor putInt(String k, int v) { put.put(k, v); return this; }
        public Editor putBoolean(String k, boolean v) { put.put(k, v); return this; }
        public Editor remove(String k) { put.put(k, null); return this; }
        public void apply() {
            synchronized (SharedPreferences.this) {
                for (Map.Entry<String, Object> e : put.entrySet()) if (e.getValue() == null) m.remove(e.getKey()); else m.put(e.getKey(), e.getValue());
            }
        }
    }
}

package ca.clk.biketrainer;

/** The phone's WebSocket (LiveSocket.java) against the real Worker: test/web_live.py compiles and runs this. */
public class LiveTest {
    static void check(boolean ok, String what) { if (!ok) throw new AssertionError(what); }
    public static void main(String[] a) throws Exception {
        try (LiveSocket x = new LiveSocket(a[0]); LiveSocket y = new LiveSocket(a[0])) {
            String me = "{\"id\":\"%s\",\"name\":\"%s\",\"kit\":\"navy\",\"key\":\"champlain\",\"d\":%d,\"v\":5,\"lap\":0,\"w\":1,\"riding\":true}";
            check(x.ask(String.format(me, "aaaaaaaa", "Ann", 100)).contains("\"riders\":[]"), "alone");
            String r = y.ask(String.format(me, "bbbbbbbb", "Bob Éàß long name here", 150));
            check(r.contains("\"name\":\"Ann\""), r);
            Thread.sleep(600);
            r = x.ask(String.format(me, "aaaaaaaa", "Ann", 101));
            check(r.contains("Bob Éàß"), r);
            Thread.sleep(600);
            check(x.ask("{\"here\":true}").equals("{}"), "here");
            System.out.println("LiveSocket: ok");
        }
    }
}

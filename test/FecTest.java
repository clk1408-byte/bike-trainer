package ca.clk.biketrainer;

import java.util.Arrays;

public final class FecTest {
    static byte[] hex(String s) {
        byte[] b = new byte[s.length() / 2];
        for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(s.substring(2 * i, 2 * i + 2), 16);
        return b;
    }
    static int count;
    static void check(String what, boolean ok) { count++; if (!ok) throw new AssertionError(what); }

    public static void main(String[] a) {
        // Example message printed in Tacx's own "FE-C over BLE" guide
        Fec.Reading r = Fec.parse(hex("A4094E05101904000000FF2430"));
        check("guide page", r != null && r.page == 0x10);
        check("guide checksum", r.checksumOk);
        check("guide speed", r.kmh == 0);
        r = Fec.parse(hex("A4094E05101904000000FF2431"));
        check("damaged message noticed", !r.checksumOk);

        // 100 W = 400 quarter watts = 0x0190
        byte[] m = Fec.targetPower(100);
        check("100 W", Arrays.equals(Arrays.copyOf(m, 12), hex("A4094F0531FFFFFFFFFF9001")));
        check("own checksum", Fec.parse(m).checksumOk);
        check("release", Arrays.equals(Arrays.copyOf(Fec.basicResistance(0), 12), hex("A4094F0530FFFFFFFFFFFF00")));
        check("request", Arrays.equals(Arrays.copyOf(Fec.requestPage(0x47), 12), hex("A4094F0546FFFFFFFF804701")));

        // Trainer data: 88 rpm, 300 W (0x12C), user too slow
        r = Fec.parse(hex("A4094E0519015800002C613100"));
        check("cadence", r.cadence == 88);
        check("power", r.watts == 300);
        check("limit", r.limit == 1);
        r = Fec.parse(hex("A4094E051901FF0000FF0F2000"));
        check("no values", r.cadence == -1 && r.watts == -1);

        r = Fec.parse(hex("A4094E05473105000000900100"));
        check("command result", r.lastCommand == 0x31 && r.commandStatus == 0);
        check("slope 1%", Arrays.equals(Arrays.copyOf(Fec.slope(1), 12), hex("A4094F0533FFFFFFFF844E50")));
        check("wind", Arrays.equals(Arrays.copyOf(Fec.wind(.51), 12), hex("A4094F0532FFFFFFFF337F64")));
        // 80 kg = 8000, bike 10 kg = 200
        check("rider", Arrays.equals(Arrays.copyOf(Fec.rider(80, 10), 12), hex("A4094F0537401FFF800C4600")));
        check("junk", Fec.parse(new byte[3]) == null && Fec.parse(null) == null);
        for (int bad : new int[]{-1, 601}) {
            try { Fec.targetPower(bad); throw new AssertionError("allowed " + bad); } catch (IllegalArgumentException ok) { count++; }
        }
        System.out.println("Trainer messages: " + count + " checks passed");
    }
}

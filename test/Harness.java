import bitlock.Link;
import java.io.*;
import java.util.*;

/** Runs the real Link on stdin/stdout. Lines: "m HEX" message, "t MS" tick, "s TYPE IDX HEX" state, "restart". */
public class Harness {
    static Link link;
    static void fresh() {
        link = new Link(b -> System.out.println("m " + HexFormat.of().formatHex(b)), new Link.Commands() {
            public void command(int t, int[] d) { System.out.println("c " + t + " " + Arrays.toString(d)); }
            public void connected(boolean on) { System.out.println("up " + on); }
        });
    }
    public static void main(String[] a) throws IOException {
        fresh();
        var in = new BufferedReader(new InputStreamReader(System.in)); long now = 0; String l;
        while ((l = in.readLine()) != null) {
            String[] p = l.split(" ");
            switch (p[0]) {
                case "m" -> link.receive(HexFormat.of().parseHex(p[1]), now);
                case "t" -> link.tick(now = Long.parseLong(p[1]));
                case "s" -> link.set(Integer.parseInt(p[1]), Integer.parseInt(p[2]), HexFormat.of().parseHex(p.length > 3 ? p[3] : ""));
                case "restart" -> { fresh(); link.start(); }
                case "close" -> link.close();
            }
            System.out.println("."); System.out.flush();
        }
    }
}

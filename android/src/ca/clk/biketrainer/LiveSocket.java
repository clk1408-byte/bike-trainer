package ca.clk.biketrainer;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** A small WebSocket, just enough for open roads (live/worker.js): send one text message, read the one that answers it. */
final class LiveSocket implements AutoCloseable {
    private static final int TIMEOUT = 4000, LIMIT = 32768;
    private final Socket socket;
    private final DataInputStream in;
    private final OutputStream out;
    private final SecureRandom random = new SecureRandom();

    LiveSocket(String url) throws IOException {
        URI u = URI.create(url);
        boolean tls = "wss".equals(u.getScheme());
        int port = u.getPort() > 0 ? u.getPort() : tls ? 443 : 80;
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(u.getHost(), port), TIMEOUT);
            s.setSoTimeout(TIMEOUT);
            if (tls) {
                SSLSocket t = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(s, u.getHost(), port, true);
                SSLParameters q = t.getSSLParameters();
                q.setEndpointIdentificationAlgorithm("HTTPS"); // the certificate must be this server's
                t.setSSLParameters(q);
                t.startHandshake();
                s = t;
            }
            in = new DataInputStream(s.getInputStream());
            out = s.getOutputStream();
            byte[] key = new byte[16];
            random.nextBytes(key);
            out.write(("GET " + u.getRawPath() + " HTTP/1.1\r\nHost: " + u.getHost() + (u.getPort() > 0 ? ":" + port : "")
                    + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " + Base64.getEncoder().encodeToString(key) + "\r\n\r\n")
                    .getBytes(StandardCharsets.US_ASCII));
            out.flush();
            String status = line();
            if (!status.startsWith("HTTP/1.1 101")) throw new IOException("server answered " + status);
            while (!line().isEmpty()) { }
        } catch (IOException e) {
            s.close();
            throw e;
        }
        socket = s;
    }

    private String line() throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) != '\n'; ) {
            if (c < 0 || b.length() > 4000) throw new IOException("closed");
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }

    /** One message, masked as a client's must be. */
    private void frame(int kind, byte[] data) throws IOException {
        ByteArrayOutputStream f = new ByteArrayOutputStream();
        f.write(0x80 | kind);
        if (data.length < 126) f.write(0x80 | data.length);
        else { f.write(0x80 | 126); f.write(data.length >> 8); f.write(data.length & 255); }
        byte[] mask = new byte[4];
        random.nextBytes(mask);
        f.write(mask, 0, 4);
        for (int i = 0; i < data.length; i++) f.write(data[i] ^ mask[i & 3]);
        out.write(f.toByteArray());
        out.flush();
    }

    String ask(String message) throws IOException {
        frame(1, message.getBytes(StandardCharsets.UTF_8));
        ByteArrayOutputStream text = new ByteArrayOutputStream();
        while (true) {
            int first = in.readUnsignedByte(), second = in.readUnsignedByte(), kind = first & 15;
            long length = second & 127;
            if (length == 126) length = in.readUnsignedShort();
            else if (length == 127) length = in.readLong();
            if (length < 0 || length + text.size() > LIMIT || (second & 128) != 0) throw new IOException("bad answer");
            byte[] data = new byte[(int) length];
            in.readFully(data);
            if (kind == 8) throw new IOException("closed");
            if (kind == 9) frame(10, data); // ping
            if (kind > 2) continue;
            text.write(data, 0, data.length);
            if ((first & 128) != 0) return new String(text.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    @Override public void close() {
        try { socket.close(); } catch (IOException ignored) { }
    }
}

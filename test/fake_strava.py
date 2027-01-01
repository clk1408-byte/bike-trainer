"""A stand-in for Strava, for the tests: python3 fake_strava.py <port>. GET /seen shows what it got."""
import http.server, json, sys, urllib.parse, urllib.request
seen = {"tokens": [], "uploads": [], "checks": 0}; mode = {"upload": "ok", "refresh": "ok"}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s, *a): pass
    def out(s, code, j): b = json.dumps(j).encode(); s.send_response(code); s.send_header("Content-Length", str(len(b))); s.end_headers(); s.wfile.write(b)
    def do_GET(s):
        if s.path == "/seen": return s.out(200, seen)
        if s.path.startswith("/api/v3/push_subscriptions?"): return s.out(200, seen.get("subs", []))
        if s.path.startswith("/mode?"): mode.update(urllib.parse.parse_qsl(s.path[6:])); return s.out(200, mode)
        if s.path == "/api/v3/athlete":
            if s.headers["Authorization"] != "Bearer pass2": return s.out(401, {"message": "Authorization Error"})
            return s.out(200, {"id": int(mode.get("athlete", 42)), "firstname": "Ann"})
        if s.path == "/api/v3/uploads/9007199254740993":
            if s.headers["Authorization"] != "Bearer pass2": return s.out(401, {"message": "Authorization Error"})
            seen["checks"] += 1; return s.out(200, {"id_str": "9007199254740993", "error": None, "activity_id": 16000000001 if seen["checks"] > 1 else None})
        s.out(404, {})
    def do_DELETE(s):
        seen["subs"] = [x for x in seen.get("subs", []) if "/api/v3/push_subscriptions/%d?" % x["id"] not in s.path]; s.send_response(204); s.end_headers()
    def do_POST(s):
        b = s.rfile.read(int(s.headers["Content-Length"]))
        if s.path == "/api/v3/push_subscriptions":  # like Strava: proves the address before accepting it
            q = dict(urllib.parse.parse_qsl(b.decode()))
            ask = q["callback_url"] + "?" + urllib.parse.urlencode({"hub.mode": "subscribe", "hub.challenge": "ch4", "hub.verify_token": q["verify_token"]})
            try: good = json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(ask, timeout=2)) == {"hub.challenge": "ch4"}
            except OSError: good = False
            if not good or seen.get("subs"): return s.out(400, {"message": "Bad Request"})
            seen["subs"] = [{"id": len(seen["tokens"]) + 1, "callback_url": q["callback_url"]}]; return s.out(201, {"id": seen["subs"][0]["id"]})
        if s.path == "/oauth/deauthorize":
            seen.setdefault("ended", []).append(s.headers["Authorization"]); return s.out(200, {})
        if s.path == "/api/v3/oauth/token":
            q = dict(urllib.parse.parse_qsl(b.decode())); seen["tokens"].append(q)
            if q["client_secret"] != "s3cret" * 5: return s.out(401, {})
            if q["grant_type"] == "authorization_code": return s.out(200, {"access_token": "pass1", "refresh_token": "again1", "expires_at": 1000, "athlete": {"id": int(mode.get("athlete", 42)), "firstname": "Ann"}}) if q["code"] == "good" else s.out(400, {"message": "Bad Request"})
            ok = q["refresh_token"] in ("again1", "again2") and mode["refresh"] == "ok"
            return s.out(200, {"access_token": "pass2", "refresh_token": "again2", "expires_at": 4000000000}) if ok else s.out(400, {"message": "Bad Request"})
        if s.path == "/api/v3/uploads":
            if s.headers["Authorization"] != "Bearer pass2": return s.out(401, {})
            seen["uploads"].append(b.decode("latin1"))
            if mode["upload"] == "duplicate": return s.out(400, {"id_str": "5", "error": "bike-1.fit duplicate of <a href='/activities/21234316'>activity 21234316</a>", "activity_id": None})
            if mode["upload"] == "bad": return s.out(400, {"id_str": "5", "error": "The <b>file</b> is malformed", "activity_id": None})
            return s.out(201, {"id": 9007199254740993, "id_str": "9007199254740993", "error": None, "activity_id": None})
        s.out(404, {})
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()

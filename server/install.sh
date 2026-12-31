#!/usr/bin/env bash
# Installs or updates the group ride server on a Raspberry Pi. Run: sudo bash install.sh
# To add Strava uploads for laptops as well:                     sudo bash install.sh strava
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo: sudo bash install.sh"; exit 1; }
FROM=https://raw.githubusercontent.com/clk1408-byte/bike-trainer/main/server
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
curl -fsSL "$FROM/ride_server.py" -o "$T/ride_server.py"
curl -fsSL "$FROM/ride_strava.py" -o "$T/ride_strava.py"
curl -fsSL "$FROM/ride_history.py" -o "$T/ride_history.py"
curl -fsSL "$FROM/ride_board.py" -o "$T/ride_board.py"
curl -fsSL "$FROM/ride_trainers.py" -o "$T/ride_trainers.py"
curl -fsSL "$FROM/ride_world.py" -o "$T/ride_world.py"
curl -fsSL "$FROM/ride_forget.py" -o "$T/ride_forget.py"
curl -fsSL "$FROM/courses.json" -o "$T/courses.json"
curl -fsSL "$FROM/ride-server.service" -o "$T/ride-server.service"
install -Dm644 "$T/ride_server.py" /opt/ride-server/ride_server.py
install -Dm644 "$T/ride_strava.py" /opt/ride-server/ride_strava.py
install -Dm644 "$T/ride_history.py" /opt/ride-server/ride_history.py
install -Dm644 "$T/ride_board.py" /opt/ride-server/ride_board.py
install -Dm644 "$T/ride_trainers.py" /opt/ride-server/ride_trainers.py
install -Dm644 "$T/ride_world.py" /opt/ride-server/ride_world.py
install -Dm644 "$T/ride_forget.py" /opt/ride-server/ride_forget.py
install -Dm644 "$T/courses.json" /opt/ride-server/courses.json
if [ "${1:-}" = strava ]; then
  V=$(systemctl --version | head -1 | awk '{print $2}'); [ "${V%%[!0-9]*}" -ge 247 ] || { echo "This Raspberry Pi OS is too old for the Strava part (it needs version 11 or newer). Nothing was changed."; exit 1; }
  echo "From strava.com/settings/api:"
  read -rp "Client ID: " ID </dev/tty
  read -rsp "Client Secret (stays hidden while you paste): " SECRET </dev/tty; echo
  echo "From the laptop: Setup, Ride with friends, Copy invite link."
  read -rp "Invite link: " LINK </dev/tty
  ID=$(echo "$ID" | tr -d '[:space:]'); SECRET=$(echo "$SECRET" | tr -d '[:space:]')
  GROUP=$(echo "$LINK" | sed 's/%2F/\//gI' | grep -oE '/r/[A-Z0-9]{8,16}' | tail -1 | cut -c4- || true)
  [[ "$ID" =~ ^[0-9]+$ ]] || { echo "The Client ID is only digits. Nothing was changed."; exit 1; }
  [[ "$SECRET" =~ ^[0-9a-zA-Z]{20,}$ ]] || { echo "That doesn't look like a Client Secret. Nothing was changed."; exit 1; }
  [ -n "$GROUP" ] || { echo "That isn't an invite link; it has /r/ and a code in it. Nothing was changed."; exit 1; }
  install -d -m700 /etc/ride-server
  (umask 077; printf '{"id":"%s","secret":"%s","group":"%s"}\n' "$ID" "$SECRET" "$GROUP" >/etc/ride-server/strava.json)
  install -d /etc/systemd/system/ride-server.service.d
  printf '[Service]\nLoadCredential=strava:/etc/ride-server/strava.json\n' >/etc/systemd/system/ride-server.service.d/strava.conf
fi
install -Dm644 "$T/ride-server.service" /etc/systemd/system/ride-server.service
systemctl daemon-reload
systemctl enable ride-server
systemctl restart ride-server
sleep 3
curl -fsS http://127.0.0.1:8097/ 2>/dev/null | grep -q '"ride server"' || { echo "The ride server didn't start. What it said:"; journalctl -u ride-server -n 15 --no-pager; exit 1; }
echo "Installed, and running on port 8097."
# Strava's notice when a rider removes the app there: registered here, with nothing to type
if [ -f /etc/ride-server/strava.json ]; then
  HOST=$(tailscale status --json 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))' 2>/dev/null || true)
  if [ -z "$HOST" ]; then echo "STRAVA NOTICES NOT SET UP: Tailscale didn't give this Pi's name. Run the install again once Tailscale is on."
  elif ! python3 /opt/ride-server/ride_strava.py register /etc/ride-server/strava.json "https://$HOST:8443/strava-hook"; then
    echo "STRAVA NOTICES NOT SET UP. Check that laptops can reach the Pi (the funnel line below), then run the install again."
  fi
fi
echo "To let laptops reach it: sudo tailscale funnel --bg --https=8443 8097"
[ ! -f /etc/ride-server/strava.json ] || echo "Strava uploads are set up. On each laptop: Setup, Strava, Connect."

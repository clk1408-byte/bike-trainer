#!/usr/bin/env bash
# Installs or updates the group ride server on a Raspberry Pi. Run: sudo bash install.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo: sudo bash install.sh"; exit 1; }
FROM=https://raw.githubusercontent.com/clk1408-byte/bike-trainer/main/server
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
curl -fsSL "$FROM/ride_server.py" -o "$T/ride_server.py"
curl -fsSL "$FROM/ride-server.service" -o "$T/ride-server.service"
install -Dm644 "$T/ride_server.py" /opt/ride-server/ride_server.py
install -Dm644 "$T/ride-server.service" /etc/systemd/system/ride-server.service
systemctl daemon-reload
systemctl enable ride-server
systemctl restart ride-server
sleep 2
curl -fsS http://127.0.0.1:8095/ && echo && echo "Installed. Next: sudo tailscale funnel --bg 8095"

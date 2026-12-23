#!/usr/bin/env bash
# Tests the trainer messages on any computer with Java 8+.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf build-test && mkdir -p build-test
javac -source 8 -target 8 -nowarn -Xlint:-options -d build-test android/src/ca/clk/biketrainer/Fec.java test/FecTest.java
java -cp build-test ca.clk.biketrainer.FecTest

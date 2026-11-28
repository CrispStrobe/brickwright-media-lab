#!/usr/bin/env bash
# Fetch and verify the desktop archive and its GPL notice.
set -euo pipefail
curl -fL -o OPENGEM7-RC3.zip https://raw.githubusercontent.com/shanecoughlan/OpenGEM/ac06b1a3fec3f3e8defcaaf7ea0338c38c3cef46/binary/OPENGEM7-RC3.zip
curl -fL -o LICENSE.TXT https://raw.githubusercontent.com/shanecoughlan/OpenGEM/ac06b1a3fec3f3e8defcaaf7ea0338c38c3cef46/binary/OPENGEM7-RC3/LICENSE.TXT
shasum -a 256 -c <<'SUMS'
f9c737c2154197a979136bf6857e5af7e61efb0d8436b380ec52427ac46277b1  OPENGEM7-RC3.zip
b15f41248f0957edfd2d91202ee810a6ef2d92c0256d330585d806677306a706  LICENSE.TXT
SUMS
unzip -o OPENGEM7-RC3.zip

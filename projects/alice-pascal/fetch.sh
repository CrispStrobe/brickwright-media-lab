#!/usr/bin/env bash
# Fetch and verify the pinned ALICE package and Brad Templeton’s licence notice.
set -euo pipefail
curl -fL -o alice.exe https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/alice.exe
curl -fL -o apin.exe https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/apin.exe
curl -fL -o ap.ini https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/ap.ini
curl -fL -o apbuilt.suf https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/apbuilt.suf
curl -fL -o aptempla.suf https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/aptempla.suf
curl -fL -o nlbegin.suf https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/nlbegin.suf
curl -fL -o helpfile.huf https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/helpfile.huf
curl -fL -o showend.suf https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/showend.suf
curl -fL -o turbolib.ap https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/alice-binaries/turbolib.ap
curl -fL -o LICENSE.README.MD https://raw.githubusercontent.com/DosWorld/alicepascal/f71afb62f4f41725c157efb8e6c4f1dab8bbbee5/README.MD
shasum -a 256 -c <<'SUMS'
d272d038643c8f5a52d39722fc998a183a4adbb5ed470f1ea6d47315154c846c  alice.exe
5bbb217ecd9b3da7d0afe9acf865415e174461c0bbb1f42061628dbf87f599b7  apin.exe
8a1e6f89d0670a549d0b03c272ff0b3eb5559520a16698db06725e43ac971c9a  ap.ini
a29a19df2adbefb2672a662dda7809038075bc9abefcb2ec68704ef0c2b34e84  apbuilt.suf
f5528338640184bb7c6f0ca183bd26575dccdc2a3d5aa52aa9ab723130d326bd  aptempla.suf
72b8193a4f28a8f1bc040d5a8eca22bbe2c9bcf7c4ced920f78e1cd4f0c7dc11  nlbegin.suf
113af8abff901068bca1bbf6dd626f1fe2d31abd2b9a0fab9e92bb5b0558c1f6  helpfile.huf
6c46005f755a4b7bfd4cb29aac50a0164074b28a8e0fbd3fa1e1ae1ed3a4a965  showend.suf
3ba4dd157468ed9a2fccc80c178f232af1f9fa674b542bf653968daa5b37d7ad  turbolib.ap
2ae0e803fc45dd47ad9de5ec1a00bf456137a9f47c707bfefc1de95138318b45  LICENSE.README.MD
SUMS

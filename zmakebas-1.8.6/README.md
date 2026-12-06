# zmakebas 1.8.6

zmakebas converts numbered Sinclair BASIC source to a Spectrum TAP.
Russell Marks placed its C source in the public domain. The copy here
preserves the source notice. This build uses the
[chris-y v1.8.6 source](https://github.com/chris-y/zmakebas/blob/787890f4c0fa144cb95755ff927e9fc057e40f0d/zmakebas.c)
and Emscripten 6.0.2. The ES module and WebAssembly binary are intended to
be downloaded together and checked against the pinned sizes and hashes
before use. The Spectrum ROM is distributed separately.

Run `./build-tokenizer.sh /path/to/new/output-directory` to build the
native and WebAssembly forms. The two consecutive builds used for this
publication produced byte-identical ES modules and WASM binaries.

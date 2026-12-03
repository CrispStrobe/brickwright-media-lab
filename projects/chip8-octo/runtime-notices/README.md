# CHIP-8 runtime source and notices

The SHA-256 values for the standalone WebAssembly module and its ROM are in the
[media manifest](../brickwright-media.json). The module was built from the
[adapter](../runtime.c), [C-Octo at 102994e](https://github.com/JohnEarnest/c-octo/tree/102994e6166236045a067efa930a88532510e03e),
and [Emscripten 6.0.2](https://github.com/emscripten-core/emscripten/tree/6.0.2).
The source archive digest and download are in [fetch.sh](../fetch.sh). The
build command and exact link options are in [proof.mjs](../proof.mjs).
The accompanying notice files include C-Octo and the Emscripten system libraries.
The separately loaded Pulse Panel ROM includes its source in this project and
uses the project's [MIT license](../LICENSE).

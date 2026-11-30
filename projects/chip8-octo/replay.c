// SPDX-License-Identifier: MIT
#include <assert.h>
#include "octo_emulator.h"

static void frame(octo_emulator *vm, int key) {
    memset(vm->keys, 0, sizeof(vm->keys));
    if (key >= 0) vm->keys[key] = 1;
    for (int step = 0; step < 20; step++) {
        int draw = (vm->ram[vm->pc] & 0xf0) == 0xd0;
        octo_emulator_instruction(vm);
        assert(!vm->halt && !vm->hires);
        if (draw) break;
    }
    if (vm->dt) vm->dt--;
    if (vm->st) vm->st--;
}

static void check_frame(const octo_emulator *vm, int x, int edited) {
    const unsigned rows[] = {0x40, 0xe0, edited ? 0xf0 : 0xa0};
    assert(vm->v[0] == x && vm->v[1] == 12);
    for (int y = 0; y < 32; y++) {
        for (int column = 0; column < 64; column++) {
            unsigned expected = 0;
            if (y >= 12 && y < 15 && column >= x && column < x + 8)
                expected = (rows[y - 12] >> (7 - (column - x))) & 1;
            assert(vm->px[y * 64 + column] == expected);
        }
    }
}

int main(int argc, char **argv) {
    assert(argc == 3);
    const int edited = strcmp(argv[2], "edited") == 0;
    assert(edited || strcmp(argv[2], "original") == 0);
    const int step = edited ? 4 : 8;

    FILE *file = fopen(argv[1], "rb");
    assert(file);
    char rom[3585];
    const size_t length = fread(rom, 1, sizeof(rom), file);
    assert(!ferror(file) && length > 0 && length < sizeof(rom));
    fclose(file);

    octo_emulator vm;
    octo_emulator_init(&vm, rom, length, NULL, NULL);
    frame(&vm, -1);
    check_frame(&vm, 8, edited);
    frame(&vm, 0);
    check_frame(&vm, 8, edited);
    assert(vm.dt == 0 && vm.st == 0);

    // Two successive draws erase the old marker, then draw it at the new X.
    frame(&vm, 9);
    assert(vm.v[15] == 1);
    frame(&vm, 9);
    check_frame(&vm, 8 + step, edited);
    assert(vm.v[4] == 1);
    frame(&vm, 9);
    assert(vm.dt == 5 && vm.st == 5);
    for (int remaining = 4; remaining >= 0; remaining--) {
        frame(&vm, 9);
        assert(vm.dt == remaining && vm.st == remaining);
        check_frame(&vm, 8 + step, edited);
    }
    frame(&vm, -1);
    frame(&vm, 9);
    frame(&vm, 9);
    frame(&vm, 9);
    check_frame(&vm, 8 + 2 * step, edited);
    assert(vm.dt == 5 && vm.st == 5);

    // Reset the same interpreter instance while a key and timer are active.
    octo_emulator_init(&vm, rom, length, NULL, NULL);
    frame(&vm, -1);
    check_frame(&vm, 8, edited);
    assert(vm.dt == 0 && vm.st == 0 && vm.keys[9] == 0);
    return 0;
}

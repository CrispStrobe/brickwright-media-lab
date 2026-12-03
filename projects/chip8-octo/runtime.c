// SPDX-License-Identifier: MIT
#include "octo_emulator.h"

#define ROM_LIMIT 3584
#define FRAME_TICKS 20

static octo_emulator vm;
static char staging[ROM_LIMIT];
static int loaded;

char *chip8_rom_buffer(void) { return staging; }
const uint8_t *chip8_pixels(void) { return vm.px; }
unsigned chip8_delay(void) { return vm.dt; }
unsigned chip8_sound(void) { return vm.st; }
int chip8_register(unsigned number) { return number < 16 ? vm.v[number] : -1; }

int chip8_load(unsigned size) {
    if (!size || size > sizeof(staging)) return 0;
    octo_emulator_init(&vm, staging, size, NULL, NULL);
    loaded = 1;
    return 1;
}

int chip8_key(unsigned number, int pressed) {
    if (!loaded || number >= 16) return 0;
    const int releasing = !pressed && vm.keys[number];
    vm.keys[number] = !!pressed;
    // Match the native C-Octo front end: a blocked Fx0A completes on release.
    if (releasing && vm.wait) {
        vm.v[(unsigned)vm.wait_reg] = number;
        vm.wait = 0;
    }
    return 1;
}

// The host calls this at 60 Hz. Draw at most once in each frame.
int chip8_frame(void) {
    if (!loaded || vm.halt) return 0;
    for (unsigned tick = 0; tick < FRAME_TICKS && !vm.wait; tick++) {
        if (vm.pc >= 4095) return -1;
        const unsigned opcode = (vm.ram[vm.pc] << 8) | vm.ram[vm.pc + 1];
        const int draw = (opcode & 0xF000) == 0xD000;
        if ((opcode == 0x00EE && vm.rp <= 0) || opcode == 0x00FF ||
            opcode == 0xF000 || (draw && !(opcode & 15))) return -1;
        octo_emulator_instruction(&vm);
        if (vm.halt || vm.hires) return -1;
        if (draw) break;
    }
    if (vm.dt) vm.dt--;
    if (vm.st) vm.st--;
    return 1;
}

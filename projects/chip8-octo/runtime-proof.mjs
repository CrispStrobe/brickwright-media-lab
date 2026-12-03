// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';

export async function verifyRuntime(wasm, roms) {
    assert.ok(wasm.length <= 64 * 1024, 'headless core exceeds 64 KiB');
    const module = await WebAssembly.compile(wasm);
    assert.deepEqual(WebAssembly.Module.imports(module), [], 'host must not need OS imports');
    const open = async () => {
        const {exports: guest} = await WebAssembly.instantiate(module);
        guest._initialize?.();
        return guest;
    };
    const newGuest = async bytes => {
        const guest = await open();
        assert.equal(guest.chip8_frame(), 0, 'unloaded frame');
        assert.equal(guest.chip8_key(9, 1), 0, 'unloaded input');
        const launch = () => {
            new Uint8Array(guest.memory.buffer, guest.chip8_rom_buffer(), bytes.length).set(bytes);
            assert.equal(guest.chip8_load(bytes.length), 1);
        };
        launch();
        return {guest, launch};
    };

    for (const [label, rom] of roms) {
        const edited = label === 'edited';
        const step = edited ? 4 : 8;
        const {guest, launch} = await newGuest(rom);
        const frame = () => assert.equal(guest.chip8_frame(), 1);
        const timers = value => {
            assert.equal(guest.chip8_delay(), value);
            assert.equal(guest.chip8_sound(), value);
        };
        const pixels = x => {
            const expected = new Uint8Array(64 * 32);
            const rows = [0x40, 0xE0, edited ? 0xF0 : 0xA0];
            rows.forEach((value, row) => {
                for (let bit = 0; bit < 8; bit++) expected[(12 + row) * 64 + x + bit] = (value >> (7 - bit)) & 1;
            });
            assert.deepEqual(new Uint8Array(guest.memory.buffer, guest.chip8_pixels(), expected.length), expected);
        };
        frame();
        pixels(8);
        assert.equal(guest.chip8_load(3585), 0, 'oversized ROM is refused');
        assert.equal(guest.chip8_key(16, 1), 0, 'nonexistent key is refused');
        guest.chip8_key(0, 1);
        frame();
        pixels(8);
        timers(0);
        guest.chip8_key(0, 0);
        guest.chip8_key(9, 1);
        frame();
        assert.equal(guest.chip8_register(15), 1, 'XOR erased the old sprite');
        frame();
        pixels(8 + step);
        assert.equal(guest.chip8_register(4), 1);
        frame();
        timers(5);
        for (let value = 4; value >= 0; value--) {
            frame();
            timers(value);
            pixels(8 + step);
        }
        guest.chip8_key(9, 0);
        frame();
        guest.chip8_key(9, 1);
        frame();
        frame();
        frame();
        pixels(8 + 2 * step);
        timers(5);
        launch();
        frame();
        pixels(8);
        timers(0);
        frame();
        pixels(8);
        console.log(`${label}: WASM frames, keypad transitions, collision, timers and reset passed.`);
    }

    const {guest} = await newGuest(Uint8Array.of(0xF1, 0x0A, 0x12, 0x02));
    assert.equal(guest.chip8_frame(), 1, 'blocks on keypad read');
    assert.equal(guest.chip8_key(10, 0), 1);
    assert.equal(guest.chip8_register(1), 0, 'unmatched release cannot satisfy a wait');
    assert.equal(guest.chip8_key(10, 1), 1);
    assert.equal(guest.chip8_key(10, 0), 1);
    assert.equal(guest.chip8_register(1), 10, 'key release satisfies the wait');
    const unsupported = await newGuest(Uint8Array.of(0x00, 0xFF));
    assert.equal(unsupported.guest.chip8_frame(), -1, '64×32 surface refuses high resolution');
    assert.equal(guest.chip8_register(1), 10, 'separate guests do not share registers');
}

; SPDX-License-Identifier: BSD-3-Clause
; Decoder runs at its original RAM address. The ROM only initializes it.
* = $8000
reset:
        sei
        cld
        ldx #$ff
        txs
        lda #$28
        sta $6000           ; deselect the SD card, with MOSI high
        lda #$ff
        sta $6002
        ldx #$00
copy:
        lda decoder,x
        sta $0300,x
        lda decoder+$100,x
        sta $0400,x
        lda decoder+$200,x
        sta $0500,x
        lda decoder+$300,x
        sta $0600,x
        inx
        bne copy
        jmp $0300

vsync:
        dec $e2             ; count the VGA sync edge for the decoder
irq:
        rti

* = $8100
decoder:
        .binary "decoder.bin"
        .fill $8500 - *, $00

* = $fffa
        .word vsync, reset, irq

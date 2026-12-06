start:
    ldy #42
    jsr start - 3
    sta first
    stx last
    lda first
    jsr bytehex
    lda #45
    jsr emit
    lda last
    jsr bytehex
    lda #13
    jsr emit
    lda #10
    jsr emit
    rts

bytehex:
    pha
    lsr a
    lsr a
    lsr a
    lsr a
    jsr digit
    pla
    and #15
digit:
    cmp #10
    bcc decimal
    clc
    adc #7
decimal:
    clc
    adc #48
emit:
    ldy #2
    jmp start - 3

first:
    .byte 0
last:
    .byte 0

; SPDX-License-Identifier: MIT
bits 16
org 0x7c00

xor ax, ax
mov ds, ax
mov es, ax
cld

; Load the original test message from floppy sector 2 through the BIOS.
mov ax, 0x0201
mov bx, 0x0600
mov cx, 0x0002
xor dx, dx
int 0x13
mov si, disk_error
jc print
mov si, 0x0600

print:
    lodsb
    test al, al
    jz key
    call putchar
    jmp print
key:
    xor ah, ah
    int 0x16
    call putchar
    jmp key
putchar:
    mov ah, 0x0e
    mov bx, 7
    int 0x10
    ret

disk_error db 13, 10, 'XT FLOPPY READ FAILED', 0

times 510 - ($-$$) db 0
dw 0xaa55
db 13, 10, 'BW XT SECTOR TWO', 13, 10, 0
times 1024 - ($-$$) db 0

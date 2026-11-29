; Original Brickwright lDebug exercise
org 0x100
mov ax, 0x2a
cmp ax, 0x2a
jne different
mov dx, equal_message
jmp display
different:
mov dx, different_message
display:
mov ah, 0x09
int 0x21
mov ax, 0x4c00
int 0x21
equal_message: db "PATH: EQUAL", 13, 10, 0x24
different_message: db "PATH: DIFFERENT", 13, 10, 0x24

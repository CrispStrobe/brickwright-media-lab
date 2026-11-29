; Original Brickwright example. DOS function 09h prints the string at DS:DX.
org 0x100
mov dx, message
mov ah, 0x09
int 0x21
mov ax, 0x4c00
int 0x21
message: db "Hello from the XT!", 13, 10, 0x24

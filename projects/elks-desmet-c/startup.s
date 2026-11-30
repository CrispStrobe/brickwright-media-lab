        CSEG
        PUBLIC _CSETUP,main_,write_
_CSETUP:
        call main_
        mov bx,ax
        mov ax,1
        int 128
write_:
        push bp
        mov bp,sp
        mov bx,[bp+4]
        mov cx,[bp+6]
        mov dx,[bp+8]
        mov ax,4
        int 128
        pop bp
        ret

; SPDX-License-Identifier: GPL-3.0-only
; Signed comparison. Different signs settle it. Compare equal-sign operands unsigned.
iCMPRnoteq	lda	R0+1
		eor	R1+1
		bpl	compareHigh
		bit	R0+1
		bmi	compareLess
		bpl	compareGreater
compareHigh	lda	R0+1
		cmp	R1+1
		bcc	compareLess
		bne	compareGreater
		lda	R0
		cmp	R1
		bcc	compareLess
compareGreater	lda	#REL_GT
		bne	iCMPcom
compareLess	lda	#REL_LT
; ----
; Align the divisor to bit 15, then collect quotient bits as it shifts back down.
iDIV		jsr	popR1
		jsr	popR0
		lda	R1
		ora	R1+1
		beq	divby0
		jsr	SaveSigns
		lda	#0
		sta	MQ
		sta	MQ+1
		ldx	#1
alignDivisor	bit	R1+1
		bmi	divideBit
		asl	R1
		rol	R1+1
		inx
		bne	alignDivisor
divideBit	asl	MQ
		rol	MQ+1
		sec
		lda	R0
		sbc	R1
		tay
		lda	R0+1
		sbc	R1+1
		bcc	nextDivisor
		sty	R0
		sta	R0+1
		inc	MQ
nextDivisor	lsr	R1+1
		ror	R1
		dex
		bne	divideBit
		lda	MQ
		sta	R0
		lda	MQ+1
		sta	R0+1
		jsr	RestoreSigns
		jmp	pushR0nextIl
; ----
; Print a zero-terminated string after JSR. Return via RTS from the terminator.
puts		sty	putsy
		pla
		sta	dpl
		pla
		sta	dpl+1
printInline	inc	dpl
		bne	printChar
		inc	dpl+1
printChar	ldy	#0
		lda	(dpl),y
		beq	returnAfterString
		jsr	OUTCH
		jmp	printInline
returnAfterString	lda	dpl+1
		pha
		lda	dpl
		pha
		lda	#0
		ldy	putsy
		rts

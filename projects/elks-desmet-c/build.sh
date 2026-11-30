# Runs inside ELKS from the root of the work floppy.
export PATH=/:/bin
cd /
rm -f demo demo.o
c88 demo.c PW || { echo C88-FAILED; exit 1; }
# VE preserves the case-sensitive temporary entries for a subsequent build.
gen88 demo ZVE || exit 1
link88 demo.o start.o -Odemo -_ || exit 1
./demo

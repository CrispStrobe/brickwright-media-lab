\ Run this worksheet on the Tali Forth 2 65C02 guest.
\ expect: Data stack underflow
99 +
\ expect: 0
depth . cr
\ expect: >no_such_word< Undefined word or invalid number
: broken 55 no_such_word ;
\ expect: 0
state @ . cr
\ expect: -1
s" broken" find-name 0= . cr

\ Keep one definition and record the dictionary position before the marker.
: anchor 42 ;
variable before-here
here before-here !
marker lesson-start
: temporary 99 ;
\ expect: 99
temporary . cr
lesson-start
\ expect: -1
here before-here @ = . cr
\ expect: -1
s" temporary" find-name 0= . cr
\ expect: 42
anchor . cr

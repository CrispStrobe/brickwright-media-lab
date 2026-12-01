( Both zForth ports run this file. Change the count to rerun the lesson. )
var total
var remaining
: accumulate
  0 total !
  4 remaining !
  begin
    7 total +!
    -1 remaining +!
    remaining @ 0 <=
  until
;
accumulate
." total=" total @ . cr
." division=" 7 2 / . cr

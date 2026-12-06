cd /private/tmp/claude-501/-Users-egecan-Code-pleasand/dd4af441-5715-4b78-bef0-2c08c24c15dc/scratchpad/
export GEOM=./geom14.js METRICS=./metrics4.js WOODJOIN=1 WOODCHOP=1 FED=1 RWAIT=30000 LIFE13=1 LIFEJS=./life24.js POSS=1 WADE=1 CHOP2=1 SPARK=1 RISE=1 WFIRST=1 WINFIX=1
for s in 3 7 11; do
  (TERR=1 LADFIRE=1 SPREAD=1 GREEN=1 RUIN=1 node econ22.js $s 1088 300000 2>/dev/null | tail -1 > h30-$s.txt) &
  (node econ22.js $s 272 90000 2>/dev/null | tail -1 > o30-$s.txt) &
  for pt in 20400 25200 30000 35400 40200 45000 50400; do (PERTURB=$pt node econ22.js $s 1088 300000 2>/dev/null | tail -1 > hp30p$pt-$s.txt) & done
  (BURN=1 node econ22.js $s 1088 300000 2>/dev/null | tail -1 > b30-$s.txt) &
done
(PAINT=40200,152,560,595,STONE node econ22.js 7 1088 300000 2>/dev/null | tail -1 > pa30-7.txt) &
wait

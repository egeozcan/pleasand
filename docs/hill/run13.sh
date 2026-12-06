cd /private/tmp/claude-501/-Users-egecan-Code-pleasand/dd4af441-5715-4b78-bef0-2c08c24c15dc/scratchpad/
export GEOM=./geom12.js METRICS=./metrics3.js WOODJOIN=1
for s in 3 7 11; do
  (LADFIRE=1 SPARK=1 RISE=1 node econ12.js $s 1088 300000 2>/dev/null | tail -1 > h13-$s.txt) &
  (NOHILL=1 node econ12.js $s 1088 300000 2>/dev/null | tail -1 > m13-$s.txt) &
  for pt in 20400 30000 40200; do (NOHILL=1 PERTURB=$pt node econ12.js $s 1088 300000 2>/dev/null | tail -1 > m13p$pt-$s.txt) & done
  (SPARK=1 RISE=1 node econ12.js $s 272 90000 2>/dev/null | tail -1 > o13-$s.txt) &
  (NOHILL=1 node econ12.js $s 272 90000 2>/dev/null | tail -1 > om13-$s.txt) &
done
wait

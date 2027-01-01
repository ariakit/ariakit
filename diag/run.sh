#!/bin/bash
R="$RUNNER_TEMP"; sysctl -n machdep.cpu.brand_string hw.ncpu hw.memsize
pw() { # label static workers
  DIAG_LOG=$R/req.log DIAG_STATIC=$2 node diag/cpu.mjs "$1" pnpm -F app run test --project safari --workers "$3" --trace off --grep-invert @visual --reporter="$PWD/diag/reporter.ts" preview-cards.browser gallery-place 2>&1 | grep -a DIAG
  node diag/reqs.mjs "$1" $R/req.log; }
vis() { # label static workers
  DIAG_LOG=$R/req.log DIAG_STATIC=$2 VISUAL_TEST=true VISUAL_PROJECT=safari node diag/cpu.mjs "$1" pnpm -F app run test --project safari --workers "$3" --trace off --reporter="$PWD/diag/reporter.ts" --grep 'previews @visual batch (1|2|3)$' 2>&1 | grep -a DIAG
  node diag/reqs.mjs "$1" $R/req.log; }
vt() { # label args
  l=$1; shift; DIAG_LOG=$R/req.log node diag/cpu.mjs "$l" pnpm test --project='*-safari' --shard=1/4 --reporter=default "$@" 2>&1 | grep -aE "DIAG|Test Files|Tests  |Duration"
  node diag/reqs.mjs "$l" $R/req.log; }
if [ "$1" = playwright ]; then
pw  app-baseline 0 3
pw  app-static 1 3
pw  app-static-5w 1 5
vis visual-baseline 0 3
vis visual-static 1 3
else
vt  vitest-baseline
vt  vitest-5w --maxWorkers=5
vt  vitest-no-isolate --no-isolate
fi
true

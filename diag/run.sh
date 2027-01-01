#!/bin/bash
R="$RUNNER_TEMP"; sysctl -n machdep.cpu.brand_string hw.ncpu hw.memsize; mdutil -sa | grep -E "ndexing" | sort | uniq -c | sed 's/^/DIAG spotlight /'
pw() { l=$1; shift; env "$@" node diag/cpu.mjs "$l" pnpm -F app run test --project safari --workers 3 --trace off --grep-invert @visual --reporter="$PWD/diag/reporter.ts" preview-cards.browser gallery-place 2>&1 | grep -a DIAG; }
vis() { l=$1; shift; env "$@" VISUAL_TEST=true VISUAL_PROJECT=safari node diag/cpu.mjs "$l" pnpm -F app run test --project safari --workers 3 --trace off --reporter="$PWD/diag/reporter.ts" --grep 'previews @visual batch (1|2|3)$' 2>&1 | grep -a DIAG; }
vt() { l=$1; shift; env DIAG_LOG=$R/$l.log "$@" node diag/cpu.mjs "$l" pnpm test --project='*-safari' --shard=1/4 --reporter=default 2>&1 | grep -aE "DIAG|Test Files|Tests  |Duration|retry" | sed -E 's/app\/src\/[^ ]*//g'
  node diag/reqs.mjs "$l" $R/$l.log; }
vt vitest-base A=1
vt vitest-prebundle DIAG_PREBUNDLE=1
pw app-base A=1
vt vitest-noroute DIAG_NOROUTE=1
vis visual-keep DIAG_KEEP_ROUTE=1
vis visual-unroute A=1
mdutil -sa | grep -E "ndexing" | sort | uniq -c | sed 's/^/DIAG spotlight end /'
true

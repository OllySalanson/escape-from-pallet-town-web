#!/usr/bin/env bash
# try.sh <out folder> [id...] - measure the tunes, three at a time, and print each report in order.
set -u
out=$1; shift
ids=("$@")
[ ${#ids[@]} -gt 0 ] || ids=(team-planet-a team-planet-b team-planet-b-robbery home-a-0 home-a-7 home-a-14 home-b-0 home-b-7 home-b-14 title raid-start raid-end raid-hunted raid-both fight hunter-fight getting-out losing)
vn=${VITE_NODE:-$(ls -d node_modules/.bin/vite-node ~/.npm/_npx/*/node_modules/.bin/vite-node 2>/dev/null | head -1)}
mkdir -p "$out"
printf '%s\n' "${ids[@]}" | xargs -r -P 3 -I{} sh -c "nice -n 15 '$vn' tools/music/try.ts -- '$out' {} > '$out/{}.txt' 2>&1"
for id in "${ids[@]}"; do cat "$out/$id.txt"; done

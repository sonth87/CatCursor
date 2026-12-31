#!/bin/bash
# Pictures of the animals at what they do, side by side on one sheet, without the app. The sheets land in .build/film.
#   film.sh act <name> "'marmalade','tower','perch',['perch'],20,16"          one animal with one of its things (Film.act)
#   film.sh job <name> "'hen','dust',9,40" "'crab','ooze',9,50"               at a place of haunts.js (Film.job)
#   film.sh pairs <name> tussle tiger,lion 14 24 [toy] [seed]                 a game of pairs.js: every 14th frame, 24 pictures
#                                                                             (for the rope: pairs <name> rope husky,corgi 14 24 rope)
#   film.sh poses <name> marmalade "loaf:0.2,1" "hindlick:0.4,0.9:0.6"        postures of moves.js and kinmoves.js: seconds, then the heading
# env ZOOM (1), COLS (8)
set -e
cd "$(dirname "$0")/../.."; O=$PWD/.build/film; mkdir -p "$O/page"; kind=$1; n=$2; shift 2
cp Resources/*.js Resources/overlay.html ThirdParty/CatCursor/*.js windows/ui/data/animals.json "$O/page/"
[ "$O/snap" -nt scripts/dev/film.swift ] || swiftc -swift-version 6 -o "$O/snap" scripts/dev/film.swift
set_up="const F = Film; F.COLS = ${COLS:-8}; F.zoom = ${ZOOM:-1};"
case $kind in
  act) { echo "(() => { $set_up F.CW = 230; F.CH = 210;"; for a in "$@"; do echo "F.act($a);"; done; echo "return F.sheet(); })()"; } > "$O/$n.js" ;;
  job) { echo "(() => { $set_up F.CW = 330; F.CH = 215;"; for a in "$@"; do echo "F.job($a);"; done; echo "return F.sheet(); })()"; } > "$O/$n.js" ;;
  pairs) FILM_OUT=$O node scripts/dev/pairs.cjs "$n" "$@" | head -7 | cut -c1-200 ;;
  poses) coat=$1; shift
    { echo "(() => { $set_up F.CW = 190; F.CH = 165; const all = [], T = (setStyle(ANIMALS.find((a) => a.id === '$coat').style), CatMoves.of(critterOf(activeStyle))), M = T.list;"
      for a in "$@"; do echo "{ const [n, ts, y] = '$a'.split(':'); for (const t of ts.split(',')) all.push([n, (q) => (M[n] ? M[n].f(q, 1, (+y || -0.85) > 0) : CatMoves.POSES[n](q, 1, (+y || -0.85) > 0)), +t, +y || -0.85]); }"; done
      echo "F.poses('$coat', all, { zoom: F.zoom, foot: 0.82 }); return F.sheet(); })()"; } > "$O/$n.js" ;;
  *) sed -n 2,9p "$0"; exit 1 ;;
esac
{ echo -n "globalThis.ANIMALS = ("; cat "$O/page/animals.json"; echo ").animals;"; cat Tests/WebKit/World.js scripts/dev/film.js "$O/$n.js"; } > "$O/$n.run.js"
"$O/snap" "$O/page" "$O/$n.run.js" "$O/$n.png"; echo "$O/$n.png"

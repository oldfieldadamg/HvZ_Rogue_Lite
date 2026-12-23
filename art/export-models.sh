#!/bin/bash
# Approved chibi models -> world3d-models.js. Six Blenders at once, then one joins the parts.
cd "$(dirname "$0")/.." || exit 1
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; N=6
for i in $(seq 0 $((N - 1))); do "$B" -b --factory-startup -P art/export-models.py -- $i $N 2>&1 | grep "Error\|line [0-9]" & done; wait
"$B" -b --factory-startup -P art/export-models.py -- join $N 2>&1 | grep "Error\|line [0-9]\|TRIS\|TOTAL"
rm -f art/out/part[0-9].pkl

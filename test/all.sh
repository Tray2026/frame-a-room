#!/bin/bash
# Every lesson and both build modes on screen and in VR, plus walking and height. Usage: all.sh [screenshot folder] ["lesson ids to photograph"]
cd "$(dirname "$0")"; ids="plans hazards site foundation floor framing stairs roofing windows brick plumbing electrical hvac insulation drywall painting flooring cabinets final cjob csafety footings steel deck block flatroof storefront conduit cplumb rooftop sprinkler metalstud ceiling access closeout"
shots=" ${2:-$ids} "
(for k in 'flat 0' 'flat 1' 'xr 0' 'xr 1'; do echo "build.cjs $k $1"; done; echo graphics.cjs; echo audio.cjs; echo height.cjs; echo walk.cjs; for i in $ids; do case "$shots" in *" $i "*) echo "play.cjs flat $i $1";; *) echo "play.cjs flat $i";; esac; echo "play.cjs xr $i"; done) | xargs -P4 -I{} sh -c 'timeout 90 node {} 2>&1' | grep -E "PASS|FAIL|Error|sitting"

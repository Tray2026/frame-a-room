#!/bin/bash
# Joins recorded segments into one mp4. Usage: assemble.sh <frames dir> <output.mp4>
set -e; FF=$(python3 -c "import imageio_ffmpeg as f;print(f.get_ffmpeg_exe())"); : > "$1/list.txt"
for s in a b c d e f g h i j; do n=$(ls "$1/v_$s" | wc -l); o=$(python3 -c "print($n/30-.25)")
$FF -v error -y -framerate 30 -i "$1/v_$s/%04d.jpg" -vf "fade=in:0:7,fade=out:st=$o:d=0.25" -c:v libx264 -crf 20 -preset fast -pix_fmt yuv420p "$1/v_$s.mp4"; echo "file '$1/v_$s.mp4'" >> "$1/list.txt"; done
$FF -v error -y -f concat -safe 0 -i "$1/list.txt" -c copy -movflags +faststart "$2"; $FF -i "$2" 2>&1 | grep -E "Duration|Video:"

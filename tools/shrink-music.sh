#!/usr/bin/env bash
# Optional: makes the music about half the size (needs ffmpeg). The originals are kept in tools/music-original/.
# Usage (from the repo root):  bash tools/shrink-music.sh [bitrate]     default 96k
set -euo pipefail
cd "$(dirname "$0")/.."
BR=${1:-96k}
command -v ffmpeg >/dev/null || { echo "ffmpeg is not installed"; exit 1; }
mkdir -p tools/music-original
for f in game/public/music/*.mp3; do
  b=$(basename "$f")
  [ -f "tools/music-original/$b" ] || cp "$f" "tools/music-original/$b"
  ffmpeg -loglevel error -y -i "tools/music-original/$b" -map_metadata -1 -vn -b:a "$BR" "$f.tmp.mp3" && mv "$f.tmp.mp3" "$f"
done
du -sh game/public/music

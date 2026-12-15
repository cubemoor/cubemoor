#!/bin/sh
# restores game/dist copies of files identical to game/public (left out of the zip to save space)
cd "$(dirname "$0")" || exit 1
while IFS= read -r f; do mkdir -p "dist/$(dirname "$f")"; cp "public/$f" "dist/$f"; done < dist-copy-list.txt
echo done

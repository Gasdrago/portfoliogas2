#!/bin/sh
# Lumière cuite et géométrie de la maquette, prêtes pour le site.
#   scripts/evobim/lumieres.sh <dossier où evobim.py a cuit>
set -e
cd "$(dirname "$0")/../.."
mkdir -p public/evobim
cp "$1"/*.bin "$1"/*.json public/evobim/
for f in "$1"/*.png; do
  node -e "require('sharp')(process.argv[1]).removeAlpha().webp({quality:86,smartSubsample:true}).toFile('public/evobim/'+require('path').basename(process.argv[1],'.png')+'.webp')" "$f"
done
du -ch public/evobim/* | tail -1

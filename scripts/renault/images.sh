#!/bin/sh
# Rendus Blender (dossier $1) → images de la page.
set -e
cd "$(dirname "$0")/../../src/assets/renault"
mkdir -p eclate eclateh
P="-quality 92 -define webp:method=6"
for n in tableau loupe loupe-couche loupe-plat loupe-debout loupe-volant loupe-ecran touches question; do
  [ -f "$1/F-$n.png" ] && convert "$1/F-$n.png" -alpha off $P $n.webp
done
[ -f "$1/F-volant.png" ] && convert "$1/F-volant.png" $P -define webp:alpha-quality=100 volant.webp
for d in eclate eclateh; do
  for p in logement axe coque carte cadre dalle verre; do
    # Le verre et la coque : plus noirs de face, un peu relevés en plongée.
    case $d-$p in eclate-verre) c="-channel RGB -evaluate multiply .42 -channel A -evaluate multiply .72 +channel" ;;
      eclate-coque) c="-channel RGB -evaluate multiply .7 +channel" ;;
      eclateh-verre) c="-channel RGB -evaluate multiply 2.2 -channel A -evaluate multiply .72 +channel" ;;
      eclateh-coque) c="-channel RGB -evaluate multiply 1.5 +channel" ;;
      *) c="" ;; esac
    [ -f "$1/F-$d-$p.png" ] && convert "$1/F-$d-$p.png" $c $P -define webp:alpha-quality=100 $d/$p.webp
  done
done

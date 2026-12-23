#!/bin/sh
# Rendus Blender (dossier $1) → images de la page.
set -e
cd "$(dirname "$0")/../../src/assets/renault"
mkdir -p eclatel eclateh
P="-quality 92 -define webp:method=6"
for n in tableau loupe loupe-couche loupe-plat loupe-debout loupe-volant loupe-ecran touches question siege siege-haut macro geste-couche geste-leve geste-debout eclate-entier tableau-detour; do
  [ -f "$1/F-$n.png" ] && convert "$1/F-$n.png" -alpha off $P $n.webp
done
[ -f "$1/F-volant.png" ] && convert "$1/F-volant.png" $P -define webp:alpha-quality=100 volant.webp
for d in eclatel eclateh; do
  for p in logement axe coque carte cadre dalle verre; do
    # Le verre laisse voir la dalle ; la coque est un peu relevée en plongée.
    case $d-$p in eclatel-verre) c="-channel RGB -evaluate multiply .8 -channel A -evaluate multiply .72 +channel" ;;
      eclatel-coque) c="" ;;
      eclateh-verre) c="-channel RGB -evaluate multiply 1.3 -channel A -evaluate multiply .72 +channel" ;;
      eclateh-coque) c="-channel RGB -evaluate multiply 1.5 +channel" ;;
      *) c="" ;; esac
    [ -f "$1/F-$d-$p.png" ] && convert "$1/F-$d-$p.png" $c $P -define webp:alpha-quality=100 $d/$p.webp
  done
done

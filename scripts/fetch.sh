#!/bin/bash
# Pulls one category group of OpenStreetMap data for Bengaluru. Usage: fetch.sh <group> <server>
mkdir -p "$(dirname "$0")/../data/raw" && cd "$(dirname "$0")/../data/raw"
B="12.82,77.45,13.16,77.80"
case $1 in
 transit) S="nwr[railway=station]($B);nwr[public_transport=station][bus=yes]($B);nwr[amenity=bus_station]($B);node[highway=bus_stop]($B);";;
 food) S="nwr[amenity~'^(restaurant|cafe|fast_food|food_court|bar|pub)$'][name]($B);";;
 shops) S="nwr[shop~'^(supermarket|convenience|greengrocer|mall|department_store|clothes|bakery|general)$']($B);nwr[amenity=marketplace]($B);";;
 services) S="nwr[amenity~'^(hospital|clinic|pharmacy|school|college|kindergarten|bank|atm)$']($B);nwr[leisure~'^(park|fitness_centre|sports_centre|playground|garden)$']($B);";;
 areas) S="node[place~'^(suburb|neighbourhood|quarter|locality)$'][name]($B);";;
esac
curl -4 -s -m 110 -A "flat-scout-prototype/0.1" --data-urlencode "data=[out:json][timeout:90];($S);out center tags;" "$2" -o "$1.json" -w "$1 %{http_code} %{time_total}s %{size_download}B "
head -c 1 "$1.json" | grep -q '{' && node -e "const j=JSON.parse(require('fs').readFileSync('$1.json'));console.log(j.elements.length,'elements',j.osm3s.timestamp_osm_base,j.remark||'')" || head -c 300 "$1.json"

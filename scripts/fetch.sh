#!/bin/bash
# Pulls one category group of OpenStreetMap data for Bengaluru. Usage: fetch.sh <group> <server>
mkdir -p "$(dirname "$0")/../data/raw" && cd "$(dirname "$0")/../data/raw"
B="12.82,77.45,13.16,77.80"
case $1 in
 transit) S="nwr[railway=station]($B);nwr[public_transport=station][bus=yes]($B);nwr[amenity=bus_station]($B);node[highway=bus_stop]($B);";;
 food) S="nwr[amenity~'^(restaurant|cafe|fast_food|food_court|bar|pub)$'][name]($B);";;
 shops) S="nwr[shop~'^(supermarket|convenience|greengrocer|mall|department_store|clothes|bakery|general)$']($B);nwr[amenity=marketplace]($B);";;
 services) S="nwr[amenity~'^(hospital|clinic|pharmacy|school|college|kindergarten|bank|atm)$']($B);nwr[leisure~'^(park|fitness_centre|sports_centre|playground|garden)$']($B);";;
 offices) S="nwr[name~'tech ?park|techno(logy)? ?park|business (park|centre|center|bay)|software park|info ?park|it park|ecospace|ecoworld|eco ?world|tech ?village|world trade|embassy|bagmane|prestige|brigade|rmz|manyata|cessna|global village|salarpuria|divyasree|itpl|itpb|infosys|wipro',i][~'^(office|landuse|building|industrial|commercial)$'~'.']($B);nwr[place~'^(town|village)$'][name]($B);";;
 roads) B="12.74,77.36,13.24,77.88"; S="way[highway~'^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$']($B);";; # wider, so routes can leave the area
 service) B="12.74,77.36,13.24,77.88"; S="way[highway=service][service!~'driveway|parking_aisle|drive-through']($B);";;
 areas) S="node[place~'^(suburb|neighbourhood|quarter|locality)$'][name]($B);";;
esac
O="out center tags"; case $1 in roads|service) O="out body;>;out skel qt";; esac
curl -4 -s --compressed -m 200 -A "NeighbourhoodAnalyzer/1.0" --data-urlencode "data=[out:json][timeout:170];($S);$O;" "$2" -o "$1.json" -w "$1 %{http_code} %{time_total}s %{size_download}B "
head -c 1 "$1.json" | grep -q '{' && node -e "const j=JSON.parse(require('fs').readFileSync('$1.json'));console.log(j.elements.length,'elements',j.osm3s.timestamp_osm_base,j.remark||'')" || head -c 300 "$1.json"

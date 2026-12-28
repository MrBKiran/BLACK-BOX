#!/bin/bash
# compress models and collect everything the site loads
cd /root/work; D=blackbox/public/assets
for f in out/chars/*.glb out/props.glb out/room/room.glb; do (cd blackbox && npx gltf-transform meshopt ../$f public/assets/$(basename $f) --level medium >/dev/null 2>&1); done
cp out/anim.bin $D/; cp out/room/{floor_c,floor_r,verde_c,cream_c,black_c,stone_c,stone_n,plaster_c,walnut_c,walnut_n,brush_r,leather_n,weave_n,boxes_c,boxes_n,puff,lightmap,env}.webp $D/
cd blackbox/public/assets && python3 -c "import os,json; json.dump(sorted(f for f in os.listdir('.') if f!='files.json'),open('files.json','w'))"; du -sh .

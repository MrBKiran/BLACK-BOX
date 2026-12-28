#!/bin/bash
cd ~/work; W="${@:-voss ines dom theo wren pell maya leo}"; bl/bin/python -c "import acts" || exit 1
echo $W | tr ' ' '\n' | xargs -P 4 -I{} sh -c 'bl/bin/python genanim.py {} > /tmp/gen_{}.log 2>&1 || { echo FAILED {}; tail -5 /tmp/gen_{}.log; exit 255; }' || exit 1
bl/bin/python pack.py && cp out/anim.bin blackbox/public/assets/

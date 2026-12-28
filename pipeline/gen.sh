#!/bin/bash
cd ~/work; W="${@:-voss ines dom theo wren pell maya leo}"; echo $W | tr ' ' '\n' | xargs -P 4 -I{} sh -c 'bl/bin/python genanim.py {} 2>&1 | tail -2'; bl/bin/python pack.py; cp out/anim.bin blackbox/public/assets/

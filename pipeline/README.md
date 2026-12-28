# How the scene was made

These scripts are kept so the models and movement can be changed. They are not needed to run the page.

They ran in this order, with Blender 5.3 as a Python module, and expect a working folder at `~/work`:

1. `export_chars.py`: the Rocketbox people to compact models. `masks.py`: the cloth masks. `export_anims.py`: the Rocketbox walks and idles.
2. `room.py`, `props.py`, `lib3d.py`, `tex.py`, `mktex.py`, `mktex2.py`, `mktex3.py`: the hall, every prop and every texture. The `flipfix` and `floorfix` files are small repairs to the hall.
3. `env.py`, `lights.py`, `bake.py`, then the `rebake` and `lm` files: the baked sunlight and reflections.
4. `cast.py`, `rig.py`, `choreo.py`, `acts.py`, `crowd.py`: who does what, and when. `crowd.py` holds the eight bystanders. `rig.py` also closes each finger until it touches what the hand holds. `gen.sh` turns that into `anim.bin`. `choreo.py` plans every footstep, so a planted foot stays where it is. `check.py` measures sliding feet and jumps.
5. `expglb.py`, `enc.py`, `assets.sh`: packing everything into `public/assets/`.

`acts.py` holds the timing of the whole robbery, in seconds after 10:46:24. It gives the story away.

## Sound

`sound/bank.py` makes the sound effects from CC0 recordings and from scratch, `sound/drone.py` makes the held note, `sound/say.py`, `sound/lines.py` and `sound/make.py` speak the lines with Kokoro-82M, `sound/hear.py` checks with a speech recogniser that the words can be understood, `sound/steps.py` lists every footstep, and `sound/pack.py` puts it all into `public/assets/sound.mp3` and `bed.mp3`.

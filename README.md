# BLACKBOX

**Play it: https://mrbkiran.github.io/BLACK-BOX/** (best with the sound on)

A bank robbery, frozen at 10:47:12. One of the crew sold out the others. You look around the hall, turn time back, look closely at people and objects, see the robbery through their eyes, and accuse someone.

![The hall at 10:47:12](docs/opening.jpg)

## Open it on Windows

1. Double-click **BLACKBOX.html**. It opens in your browser. That is all: nothing to install, and it works without the internet.

BLACKBOX.html comes in the zip: right-click the zip, choose **Extract All**, and open the folder it makes. It is not in the GitHub repository, because it is a built file. There, use the link above or run `npm run build`.

Use Chrome or Edge on a computer with a mouse. If the page says 3D graphics are switched off, or feels very slow, open the browser's **Settings**, then **System**, turn on **Use graphics acceleration when available**, and restart the browser. In the page itself, the settings button at the top right lets you choose a lower picture quality. By default it lowers the quality by itself when the computer is struggling, and raises it again when things run smoothly.

## Controls

| Do this | To |
| --- | --- |
| Move the mouse | Look around: up shows what is higher, down shows what is lower |
| Drag sideways | Turn further round |
| Scroll up, or down | Turn time back, or forward |
| Click anything | Zoom in and read about it |
| "Switch to ... view" or `V` | See the robbery from there |
| Left and right arrows | Step through time (with Shift, jump between events) |
| Space | Let time run, or stop it |
| `B` | Open the case file |
| `M`, or the speaker button | Turn the sound off or on |
| Esc | Go back |

If you like up and down the other way round, turn on **Flip up and down when looking** in the settings at the top right.

On a phone, drag sideways to turn and drag down to go back in time.

## What is in it

- **16 people:** Adrian Voss, Ines Calder, Dom Reyes, Theo Marsh and Wren Hale are the crew. Harlan Pell is the guard. Maya Adeyemi, Samuel Osei, Helen Quill and Kit Larsen work here. Leo Brandt, Walter and Grace Finch, Marcus Bell, Arjun Mehta and Nina Sorel are customers.
- **23 objects:** two bullets, a shell case, a pistol, a shotgun, a revolver, the money bag, a banknote, a dye pack tray, a slim case, a piece of glass, the plant, two phones, Camera 2, the clock, the floor plan, the silent alarm, the lane window, box 117, the vault keypad, the vault door and a coffee cup.
- **39 viewpoints:** every one of them can be zoomed in on and looked through, at any moment of the 48 seconds.
- **Sound and voices:** 52 sounds and 45 spoken lines, each tied to its moment and its place in the hall. They run backwards when you go back, wind down when time stops, and change with whose eyes you are behind. Some lines are said under the breath, and are only heard up close. Clicking a person while time stands still brings back the last thing they said. Captions can be turned off in the settings.
- **18 clues.** Some are found by looking closely, others only by looking through the right eyes at the right second. Three of them, pinned, back up an accusation.

**The solution** is written down in `SOLUTION.md`, and the case itself is in `src/case/case.ts`. Both spoil it.

## Change it

You need [Node.js](https://nodejs.org) 22 or newer. In this folder:

```
npm install
npm run dev
```

Then open the address it prints. `npm run build` makes `dist/` (to put on a web host) and a new `BLACKBOX.html` (the double-click version). `npm run check` checks the types.

| Folder | Holds |
| --- | --- |
| `src/case/` | The story, the clues, the suspects and the ending |
| `src/engine/` | The 3D scene, the timeline, light, glass, dye, cameras and clicking |
| `src/sound/` | What is heard and said, when, and from where |
| `src/ui/` | The panels, the case file, the time bar and the title |
| `src/vendor/` | Parts taken from the component libraries, one folder each |
| `public/assets/` | Models, textures, baked light and the recorded movement |
| `pipeline/` | The Blender and Python scripts that made those assets. Not needed to run or change the page |

## The component libraries

I went through all 13. Nine are web code that can be used here, and eight of those are in the page.

| Library | Used for | Licence |
| --- | --- | --- |
| [Componentry](https://componentry.dev) | Magnetic dock (the people at the left) and Annotated text (the red pen marks on clues) | MIT |
| [loading.dev](https://loading.dev) | The Vault loader on the start screen | MIT |
| [ThreeUI](https://threeui.com) | Its CRT screen shader gives Camera 2 its picture | MIT |
| [ReactVibe](https://reactvibe.com) | Pulse Ping (the dots that light up on objects) | MIT |
| [Bencho](https://bencho.dev) | Time scrubber (the time bar and rolling clock), Slide to confirm (the accusation) and its sound set | MIT |
| [Skiper UI](https://skiper-ui.com) | Progressive blur at the foot of the evidence panel, written again in CSS | Free with credit |
| [Uiverse](https://uiverse.io) | The switches in settings, by alexruix | MIT |
| [Fancy Components](https://www.fancycomponents.dev) | Vertical cut reveal (title and ending captions) and Scramble in (a clue being found) | MIT |

Left out:

- **Origin Kit** (originkit.dev): free to use, but nothing in it fitted this page better than the parts above.
- **withanimation.app** and **Swift Pieces** (swiftpieces.com): these are SwiftUI components for iPhone apps, so they cannot run in a web page. Most of the first one is also paid.
- **Javii Text Lab** (javii.tools/textlab): it exports finished pictures of text, with no component code and no licence to reuse.
- **amicro.dev**: it turned my browser away with a "failed to verify your browser" page, so I could not read its code or licence.

No paid component was needed.

Everything else in the 3D scene (the hall, the props, the money, the glass, the dye cloud, the light, the masks and what each person does) was made for this project. The people are from Microsoft's Rocketbox library. Their walking, running and breathing start from recordings in the same library, and every footstep, hand and look on top of that was planned here. All notices are in `THIRD-PARTY.md`.

## What is not perfect

- The people are game characters, not scans. The page rounds off their shapes and gives their skin and clothes fine detail when you come close, and hands close around what they hold. Hair, and cloth that should crease as an arm bends, still give them away.
- It was tested in Chrome without a graphics card, so every screen was checked but the real speed on a laptop was not measured. The opening view draws about 650,000 triangles a frame, and a close-up at the highest quality about a million.
- The voices come from a free speech model, so the acting is restrained: a shout is louder and higher, but it is not an actor's shout. The sound was measured for level and timing and checked by a speech recogniser, not by a person's ears.

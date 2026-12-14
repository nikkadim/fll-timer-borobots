# FLL Timer, Springboro Robotics edition

Web-based match timer for FIRST LEGO League, branded with the Springboro Schools and
Springboro Robotics (borobots.org) logos.

Forked from the original FLL timer by [John Holbrook](https://github.com/johnholbrook).

## Preview

![The timer in dark mode during a match, with the robot partway along the progress bar](docs/preview-dark.jpg)

| Light mode with stud digits | 3D block digits with the settings open |
| --- | --- |
| ![Light mode with digits built from studs](docs/preview-light-studs.jpg) | ![Digits built from 3D bricks, with the settings panel open in the bottom right corner](docs/preview-settings.jpg) |

## What changed from the original

- Springboro Schools logo (top left), this season's FIRST LEGO League theme logo (top center) and
  Springboro Robotics logo (top right), in `logos/`
- All paths are relative, so the site works from a GitHub Pages project URL
  (`https://<user>.github.io/<repo>/`), from any subfolder, or opened straight from disk
- The original `CNAME` was removed. Add your own `CNAME` file if you host this on a custom domain
- Restyled without Bootstrap, jQuery or Font Awesome: the page has no outside dependencies and
  works without internet
- Settings live behind a small button in the bottom right corner. Picking a sound there plays
  it, and sound choices are remembered
- A bar under the clock fills as the match runs, with a little robot driving along it
- When time is up, a chicken leans in from the right and eats the zeros before the clock resets.
  It can be switched off in the settings (Ending: Plain)
- New favicon
- Scales down to fit tablets and phones, and keeps working when the browser blocks saved
  settings or sound
- Timer accuracy fix and an optional halfway sound (upstream issues 3 and 6), kept on the
  `upstream-fixes` branch without the branding so they can be offered back to the original

## Running it

Open `index.html` in a browser, or serve the folder with any static web server. There is no
build step: every page is plain HTML, so the files can be copied as they are to any web host
(GitHub Pages, a server running nginx or Apache, DigitalOcean App Platform, and so on).

## Changing the season logo

The center logo is `logos/season-logo.png` (currently BIOGLOW, 2026-2027, from the official
FIRST season brand downloads, used unmodified). For a new season, replace that file and update
the alt text and link next to it in `index.html`. If the file is removed, the space stays empty.

## Logo files

- `springboro-schools-logo.png`, `springboro-schools-wordmark.png`: from springboro.org
- `borobots-logo-original.png`: the logo as published on borobots.org (not used on the page)
- `borobots-logo-on-dark.png`, `borobots-logo-on-light.png`: the same logo redrawn larger with
  stronger contrast, one for each page background

## Fonts

The clock uses Saira Semi Condensed and the interface uses Barlow Semi Condensed. Both are
bundled in `fonts/` under the SIL Open Font License (license texts are next to them).

## Sounds

- `lego.mp3`: an excited voice calling "LE-GO!", for the start of a match. Generated with
  ElevenLabs, then trimmed and leveled. Replace the file with a recording of your own team for
  the real thing.
- `halftime.mp3`: a voice announcing "Halftime", for the halfway point. Generated with
  ElevenLabs, then trimmed.
- `thirty_seconds.mp3`: a voice announcing "30 seconds", for the 30 second warning. Generated
  with ElevenLabs, then trimmed.
- `game_over.mp3`: an original retro jingle made for this timer.
- The other sounds come from the original project.

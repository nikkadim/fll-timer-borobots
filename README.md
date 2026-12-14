# FLL Timer, Springboro Robotics edition

Web-based match timer for FIRST LEGO League, branded with the Springboro Schools and
Springboro Robotics (borobots.org) logos.

Forked from the FLL match timer by [John Holbrook](https://github.com/johnholbrook).

## What changed from the original

- Springboro Schools logo (top left) and Springboro Robotics logo (top right), in `logos/`
- All paths are relative, so the site works from a GitHub Pages project URL
  (`https://<user>.github.io/<repo>/`), from any subfolder, or opened straight from disk
- The original `CNAME` was removed. Add your own `CNAME` file if you host this on a custom domain
- The Font Awesome kit script was replaced with plain text symbols, so the page has no
  outside dependencies and works without internet
- New favicon
- Scales down to fit tablets and phones, and keeps working when the browser blocks saved
  settings or sound
- Timer accuracy fix and an optional halfway sound (upstream issues 3 and 6), kept on the
  `upstream-fixes` branch without the branding so they can be offered back to the original

## Running it

Open `index.html` in a browser, or serve the folder with any static web server.
To host it, push to GitHub and turn on Pages for the branch (Settings, Pages).

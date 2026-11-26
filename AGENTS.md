# Repository Guidelines

This repository serves the Impro Toys move notice on GitHub Pages.
The root `index.html` links to the tools catalog at
`https://www.improformats.ru/tools/`. Tool development belongs in
Impro Formats. Keep this repository focused on the move notice.

Use relative paths for local assets. Open `index.html` directly through
`file://` and check the layout and links with desktop and mobile browsers.
Keep links keyboard-accessible and set `touch-action: manipulation` for touch targets.

Run `bash -n deploy.sh` to validate the deployment script. Run `./deploy.sh`
from a clean, committed checkout when publication is intended.

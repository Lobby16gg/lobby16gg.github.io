# Lobby16

A BGMI and PUBG Mobile tracker that updates itself. Every 10 minutes the Timer workflow runs `scripts/update.mjs`, which reads Liquipedia, YouTube, Kick, Wikipedia and TalkEsport, and republishes the site. What we keep is in `store/data.json`; what YouTube and Kick send is published but never saved here.

## Set up once

1. Create a **public** GitHub repository and add these files. If you upload in the browser, the hidden `.github` folder can be skipped: check that `.github/workflows/update.yml` is there, and create it by hand if not.
2. In the repository, open Settings, then Pages, and set the source to **GitHub Actions**.
3. In Google Cloud, enable **YouTube Data API v3** and create an API key. Restrict the key to that API.
4. Ask Liquipedia for API access at https://liquipedia.net/api.
5. In Settings, Secrets and variables, Actions, add `YOUTUBE_API_KEY`, `LIQUIPEDIA_API_KEY`, `KICK_CLIENT_ID` and `KICK_CLIENT_SECRET`. Never put a key in a file.
6. In Settings, Environments, create `timer` and give it a **Wait timer** of 10 minutes.
7. In the Actions tab, run "Timer" once. It then keeps itself going.

The site works before the keys arrive. Each source switches on when its key is added.

## What protects it when nobody is watching

- If a source fails, the last good data stays and the footer says so.
- A points table with impossible scores or half its teams missing is refused.
- An old stream is never left showing as live.
- GitHub emails the repository owner when a run crashes.
- Four times a day `scripts/check.mjs` opens every published page and reports anything that does not fit.

Run the tests with `npm test`.

## Licence

Copyright (C) 2026 Lobby16 contributors.

The code is free software under the [GNU Affero General Public License](LICENSE), version 3 or later. You may use and change it. If you run a changed version as a public site, you must offer its visitors your source code under the same licence. Versions published before this change (27 December 2026) were under the MIT licence.

**The Lobby16 name and logo are not part of that licence.** Do not use them for your own site or app, or in a way that suggests Lobby16 made or supports it. Saying that your project is based on Lobby16 is fine.

Team names, logos, tournament names, videos and headlines belong to their owners. World championship results come from Wikipedia under CC BY-SA 4.0, and the India ranking from Liquipedia under CC BY-SA 3.0.

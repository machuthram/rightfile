# RightFile

Every open-source app on GitHub, with the right file for your device: Windows, Mac, Linux, Android or iPhone.
No account, no server, no tracking.

**Open it: https://rightfile.achuth.co.in/**

[![RightFile's Discover page: a sidebar of categories, featured apps with screenshots, and a ranked list of top apps for a Mac, each with a Get button](docs/home.webp)](https://rightfile.achuth.co.in/)

GitHub releases are full of files like `Notes-3.2.0-macos-arm64.dmg`, `notes_3.2.0_aarch64.AppImage` and
`Notes-3.2.0-windows-x64-setup.exe`. RightFile reads those names, picks the one made for your system and chip, and shows
you why: it takes the file name apart and marks the parts that match your device.

<p>
  <img src="docs/app.webp" alt="An app page on Windows: the app's icon, a Download button, a strip of facts and screenshots" width="73%">
  <img src="docs/phone.webp" alt="An app page on an Android phone, with the Download button and a tab bar at the bottom" width="22%">
</p>

If RightFile got you the right file, please star this repo. Stars are how other people find it.

> RightFile is only a platform for finding apps: it doesn't make, host or check them. See the [disclaimer](#disclaimer).

## What it does

- **Shelves of apps you can install.** About 200 well-known open-source apps that publish downloads, on shelves such as
  notes, music, video, passwords, file sharing, privacy and emulators. Each card shows which systems an app runs on, and
  one switch hides the apps that have no file for your device. The shelves are rebuilt every day.
- **Search all of GitHub.** Apps from the shelves come first, then every other matching project.
- **One clear answer per app.** Open a project and RightFile tells you in plain words whether it works on your device.
  It gives you the one file to download (installer, `.dmg`, AppImage, APK …) with a one-line tip for installing it,
  pictures from the project's README, what's new in the release, and every other file if you want to choose yourself.
- **No AI model.** Simple rules read the release file names. They're all in [`src/lib/match.js`](src/lib/match.js).
- **Installs like an app** on every system ("Install app" or "Add to Home Screen"), and pages you opened before still
  open offline.

## Get it on RightFile

Add this badge to your project's README. It opens your project on RightFile with the right file for each visitor:

[![Get it on RightFile](https://rightfile.achuth.co.in/badge.svg)](https://rightfile.achuth.co.in/#/app)

```md
[![Get it on RightFile](https://rightfile.achuth.co.in/badge.svg)](https://rightfile.achuth.co.in/#/OWNER/REPO)
```

Replace `OWNER/REPO` with your project. Every app page on RightFile has this snippet ready to copy, under
"Is this your project?".

## Apps

The website is all you need, but RightFile also comes as an app for Windows, Mac, Linux and Android:
[get the right one for your device](https://rightfile.achuth.co.in/#/app) or choose from the
[latest release](https://github.com/machuthram/rightfile/releases/latest). On iPhone and iPad, use the website (Share → Add to Home Screen).

The apps show the same pages, and links to other sites open in your browser. They aren't signed with a paid
certificate, so Windows and macOS ask before the first start. The Android app's signing certificate has this SHA-256 fingerprint:
`A6:D3:D3:F5:A6:63:E3:B4:F9:CB:4C:95:2E:9B:0A:DF:78:A2:44:08:62:B6:BE:E4:AE:05:3E:3B:D0:54:B1:B2`

## How it decides

1. **Your device.** The browser tells the system. The chip comes from Chrome's client hints where they exist, from the
   graphics chip's name on Macs (Safari always says "Intel"), or from the most common chip for that system. If it had to
   guess, the device button shows a `?` and you can correct it.
2. **Each file.** The file ending gives the kind (`.exe`, `.msi`, `.dmg`, `.AppImage`, `.deb`, `.apk` …) and often the system.
   Words in the name give the system and chip (`win64`, `darwin`, `aarch64`, `arm64-v8a`, `universal` …). Checksums,
   signatures, debug symbols and updater files are skipped.
3. **The best file.** A file made for your system and chip wins. Files that also run are offered with a note: an Intel
   build on an Apple-chip Mac (Rosetta), a 32-bit build on 64-bit Windows, an x64 build on Windows on ARM (emulation, marked
   "might work"). Installers come before archives, and extra words such as `cli`, `server` or `debug` push a file down.
4. **The release.** The newest finished release that has a file for you. A pre-release only when nothing else fits.
   App Store, TestFlight, Google Play and F-Droid links in the project's homepage or release notes count too.

## The shelves

A GitHub Actions job, [`scripts/catalog.mjs`](scripts/catalog.mjs), builds them once a day. For each shelf it takes the
most-starred matching projects that have an open-source license, reads their latest releases with the same rules as the
site, and keeps the ones with a file to install. The home page features one well-known app a day (at least a year old,
3,000+ stars, updated in the last six months). The result is a small `catalog.json` published with the site. If it's
missing, RightFile searches GitHub live instead, so the site works either way.

## Disclaimer

RightFile is only a platform for finding apps. It doesn't make, host, review or vouch for any of them: every app comes
from its own developers through GitHub, and they alone are responsible for it. Its verdicts only say whether a file is
built for your device, judged from the file's name; they aren't a recommendation.

You download and install apps at your own risk. RightFile's developers aren't responsible for any harm, loss or damage
caused by apps found or downloaded through RightFile, such as malware, lost data or a device that stops working. Check a
project before you install it, and install only apps you trust.

RightFile itself is provided "as is", without warranty of any kind (see the [license](LICENSE)).

Full text: [Terms of use](https://rightfile.achuth.co.in/terms.html).

## Privacy

RightFile collects nothing: no account, no cookies, no analytics, no tracking. Your browser talks to GitHub directly and
the site is hosted on GitHub Pages, so GitHub sees those requests and your IP address, as with any visit to GitHub. App
pages show pictures from each project's README, which load from GitHub's image servers. Your device choice, the shelf
filter and GitHub's recent answers are saved only in your browser (answers are reused for 10 minutes).

Full text: [Privacy policy](https://rightfile.achuth.co.in/privacy.html).

## Limits

- **iPhone and iPad** only install apps from the App Store, so for them RightFile links to App Store or TestFlight pages.
- **GitHub's free limit** without signing in is 60 project checks an hour and 10 searches a minute, counted per public IP
  address (everyone on the same network shares it).
- Downloads come straight from the project's GitHub release. Many open-source apps aren't signed, so Windows SmartScreen
  or macOS Gatekeeper may warn; RightFile shows the usual way past that. Only install projects you trust.
- A website can download a file but can't install it: you open the file yourself.
- The rules read file names. A project with unusual names can get a wrong pick or none. Please open an issue.

## Contributing

The rules are tested against real release lists from 20 projects in [`test/fixtures`](test/fixtures). To fix a wrong pick:

1. Save the project's releases as `test/fixtures/OWNER_REPO.json` (same format as the other files).
2. Add the file you expect for each device to `EXPECT` in [`test/match.test.js`](test/match.test.js).
3. Change [`src/lib/match.js`](src/lib/match.js) until `npm test` passes.

## Development

The website is React 19 with Vite and Tailwind CSS 4. The rules it runs on (`src/lib`) are plain JavaScript with tests. Needs Node.js 22 or newer.

```sh
npm install
npm test                           # file rules and device detection
npm run dev                        # then open http://localhost:5173
npm run typecheck && npm run build # the site, built into dist/
GITHUB_TOKEN=… node scripts/catalog.mjs public/catalog.json   # optional: build the shelves and app icons (about 600 GitHub requests)
```

Some components come from other open-source libraries through the shadcn registry (see `components.json` and
[THIRD_PARTY.md](THIRD_PARTY.md)): beUI's segmented control, affectUI's empty state, BoardUI's skeletons, Arc's copy
button, Evil Charts' area chart, the Libraries.dev thinking orb and a transitions.dev modal motion. Text uses each
device's own system font.

Every push to `main` runs the tests and publishes the built site to GitHub Pages, with a fresh `catalog.json`. The same
job runs every morning to rebuild the shelves. GitHub pauses scheduled jobs in a repository with no commits for 60 days;
the shelves then stay as they were until the next push.

The apps wrap the same `web` folder with [Tauri](https://tauri.app) (see [`src-tauri`](src-tauri)). To run one locally
you need [Rust](https://www.rust-lang.org/tools/install) and Tauri's [system packages](https://v2.tauri.app/start/prerequisites/):

```sh
npm install
npm run tauri dev
```

To release, set the new `version` in [`src-tauri/tauri.conf.json`](src-tauri/tauri.conf.json) and push a matching tag
(`v0.2.0`). GitHub then builds every app and publishes them together as one release.

## Similar projects

[Obtainium](https://github.com/ImranR98/Obtainium) (Android) and [GitHub Store](https://github.com/OpenHub-Store/GitHub-Store)
(Android and desktop) are apps that install and update software from GitHub releases. RightFile is the
nothing-to-install take: it runs in any browser, iPhone included.

## License

[MIT](LICENSE)

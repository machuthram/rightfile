# RightFile

Find open-source apps on GitHub and get the download that fits your device: Windows, Mac, Linux, Android or iPhone.
No account, no server, no tracking.

**Open it:** https://machuthram.github.io/rightfile/

## What it does

- Search GitHub, or browse shelves: popular apps for your system, notes, music, video, passwords, file sharing, privacy.
- Open a project and RightFile tells you in plain words whether it works on your device. It gives you the one file to
  download (installer, `.dmg`, AppImage, APK …) with a one-line tip for installing it, plus every other file if you want to choose yourself.
- No AI model: simple rules read the release file names. They're all in [`web/src/match.js`](web/src/match.js).
- It installs like an app on every system ("Install app" or "Add to Home Screen"), and pages you opened before still open offline.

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

## Privacy

RightFile is a static website. Your browser talks to `api.github.com` directly: there's no RightFile server, no cookies
and no analytics. GitHub's answers are kept on your device for 10 minutes.

## Limits

- **iPhone and iPad** only install apps from the App Store, so for them RightFile links to App Store or TestFlight pages.
- **GitHub's free limit** without signing in is 60 project checks an hour and 10 searches a minute, counted per public IP
  address (everyone on the same network shares it).
- Downloads come straight from the project's GitHub release. Many open-source apps aren't signed, so Windows SmartScreen
  or macOS Gatekeeper may warn; RightFile shows the usual way past that. Only install projects you trust.
- A website can download a file but can't install it: you open the file yourself.
- The rules read file names. A project with unusual names can get a wrong pick or none. Please open an issue.

## Link to your project

`https://machuthram.github.io/rightfile/#/OWNER/REPO` opens your project with the right file for each visitor, so it
works as a single download link in a README.

## Contributing

The rules are tested against real release lists from 20 projects in [`test/fixtures`](test/fixtures). To fix a wrong pick:

1. Save the project's releases as `test/fixtures/OWNER_REPO.json` (same format as the other files).
2. Add the file you expect for each device to `EXPECT` in [`test/match.test.js`](test/match.test.js).
3. Change [`web/src/match.js`](web/src/match.js) until `npm test` passes.

## Development

No build step and no dependencies. The tests need Node.js 20 or newer.

```sh
npm test                           # file rules and device detection
python3 -m http.server -d web      # then open http://localhost:8000
```

Every push to `main` runs the tests and publishes the `web` folder to GitHub Pages.

## Similar projects

[Obtainium](https://github.com/ImranR98/Obtainium) (Android) and [GitHub Store](https://github.com/OpenHub-Store/GitHub-Store)
(Android and desktop) are apps that install and update software from GitHub releases. RightFile is the
nothing-to-install take: it runs in any browser, iPhone included.

## License

[MIT](LICENSE)

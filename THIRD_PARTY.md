# Third-party code in RightFile

RightFile's own code is under the MIT license in `LICENSE`. These parts come from other open-source projects
(copied into `src/components` through the shadcn registry, or installed from npm), under their own terms:

| Part | From | License | Copyright |
|---|---|---|---|
| Area chart (`src/components/evilcharts`) | [Evil Charts](https://evilcharts.com) | MIT | (c) 2026 Gurbinder |
| Copy button (`src/components/arc`) | [Arc UI](https://uiarc.dev), free library | MIT | (c) 2026 Elia Kuratli |
| Search field (`src/components/bencho`) | [Bencho](https://bencho.dev) | MIT (not the Bencho name or mark) | (c) 2026 Lorenzo Cabra |
| Tabs (`src/components/motion`, `src/lib/sound.tsx`, `src/lib/sounds`, `src/lib/audio-context.ts`, `src/lib/i18n.tsx`, `src/lib/ease.ts`) | [beUI](https://beui.dev) | MIT | (c) 2026 Saurabh Chauhan |
| Empty state (`src/components/ui/empty-state.*`) | [affectUI](https://www.affectui.com), free items | MIT | (c) 2026 Florian Höller (adfects) |
| Skeleton (`src/components/boardui`, and its sheen in `src/index.css`) | [BoardUI](https://www.boardui.com) | MIT | (c) 2026 Mertcan Dundar Esmergul (BoardUI) |
| Thinking orb (npm `thinking-orbs`) | [Libraries.dev](https://libraries.dev) | MIT | (c) 2026 Jakub Antalik |
| Device dialog motion (`.t-modal` in `src/index.css`) | [transitions.dev](https://transitions.dev) | Transitions.dev License: free to use in products; not to be republished as a transitions collection | (c) 2026 Jakub Antalik / Transitions.dev |
| Geist and Geist Mono fonts (npm `@fontsource-variable/geist*`) | Vercel | SIL Open Font License 1.1 | (c) 2023 Vercel |

The MIT license text: permission is hereby granted, free of charge, to any person obtaining a copy of this software
and associated documentation files (the "Software"), to deal in the Software without restriction, including without
limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software,
and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above
copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

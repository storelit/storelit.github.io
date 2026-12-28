# Storelit's website

[![Deploy](https://github.com/storelit/storelit.github.io/actions/workflows/publish.yml/badge.svg)](https://github.com/storelit/storelit.github.io/actions/workflows/publish.yml)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Stars](https://img.shields.io/github/stars/storelit/storelit.github.io?style=flat)](https://github.com/storelit/storelit.github.io/stargazers)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-buy_me_a_coffee-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/codewrath)
[![GitHub Sponsors](https://img.shields.io/badge/GitHub_Sponsors-sponsor-EA4AAA?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/HarshalKudale)

One camera that moves through seven sets while you scroll. The app has its own repository.

```sh
pnpm install
pnpm dev      # http://127.0.0.1:4300/
pnpm check    # types
pnpm build    # writes dist, ready for any folder of a web server
```

The page makes no requests to other machines: fonts, pictures and films are served with it.

## How it is made

| Part                                                                      | Where                         |
| ------------------------------------------------------------------------- | ----------------------------- |
| Words and sections                                                        | `index.html`, `src/style.css` |
| Name, repository, address                                                 | `src/site.ts`                 |
| The show: scroll, order of sets, the phone that goes from one to the next | `src/show.ts`                 |
| One file for each set: camera path and what moves                         | `src/chapters/`               |
| Drawing, wipes, devices, the camera's language                            | `src/stage/`                  |
| Shapes, colours and lamps of the sets                                     | `studio/sets.ts`              |

**Devices** are the app's own: `node studio/devices.mjs` copies the code that builds them to `src/devices/` and the models
that the page shows to `public/models/`, from the app's repository beside this one. Run it again when the app's devices
change, and then bake the light, export the pictures and take the posters anew.

**Letters** are our own, cut from the outline of the phone (`studio/letters.py`), so that a phone fits as the "I". When the
phone's shape changes, change `H` and `R` there and run `python3 studio/outlines.py`.

**Surfaces** are the app's own plaster, stone, marble and wood: `node studio/surfaces.mjs` computes them with the app's code
and writes small grey pictures to `public/surfaces/`. `src/stage/surfaces.ts` says how each is used, and the browser lays them
over the light. They are meant to be quiet: if you notice the grain before the phone, it is too strong.

**Light** is worked out beforehand: `studio/bake.py` builds a set in Blender, follows its light and writes it into
pictures. In the browser a set is only shapes with pictures on them, which is why it runs on phones. After a change in
`studio/sets.ts`:

```sh
node studio/make.mjs ship --only-look   # one picture in a few seconds, in studio/out
node studio/make.mjs ship               # the real thing, about a minute for a set
```

**Loading**: everything a screen needs is fetched behind the loading bar (`src/stage/files.ts`), and the page begins only
when all of it is there. Phones get smaller files from `public/small/`. After new pictures of light or kits, run
`node studio/small.mjs`.

**Store pictures, mockups and films** are files that the app exported, on this page and in the showcase (`showcase.html`), which
is a page of its own: every template, mockup and film with the prompt that makes it (`src/prompts.ts`). These draw them all, with
the app's repository beside this one. That has to be at the release's tag, for its sample apps; `STORELIT_REPO` names another
checkout of it. The scripts draw several at a time, each in a home folder of its own under `studio/out`:

```sh
node studio/front.mjs            # the film that fills the page
node studio/showcase-films.mjs   # every film, three at a time. Can be stopped and started again
node studio/showcase.mjs         # every template and mockup, ten at a time, and the films made smaller. Takes names of kits
node studio/pictures.mjs         # the front page's own small ones, from all of the above
node studio/small.mjs            # smaller still, for phones
node studio/showcase-share.mjs   # the picture for chats, while pnpm dev runs
```

What the front page shows of them stands in `src/front.json` and at the top of `studio/front.mjs`. Numbers in the text, such as
"Thirty mockups", are counted from `src/showcase.json` when the page is built.

## At a release of the app

**Usually only the text changes.** The pictures and films are good as they are and are not drawn anew for each version
(decided 2026-12-28), so `VERSION` in `studio/showcase-app.mjs` stays that of the app that drew them, now 0.2.1, and the showcase
names it. Bring `index.html`, `showcase.html` and `src/stage/terminal.ts` up to date with what the new version has, and check that it still
knows every template, mockup and film in `src/showcase.json`, since people copy prompts with those names.

If they are to be drawn anew after all:

1. Set `VERSION` in `studio/showcase-app.mjs`. Before the release is out, `STORELIT_PACKAGE=<file.tgz>` names a packed app
   instead (`pnpm pack:app` in its repository), and `STORELIT_REPO` another checkout of it. Those pictures are for trying:
   draw them again without the two when the release is there.
2. If a model in `src/devices/shown.ts` or the app's `surfaces.ts` changed: `node studio/devices.mjs`, `node studio/surfaces.mjs`, and
   bake the sets again. They did not from 0.2.0 to 0.2.1. `devices.mjs` still expects the code of 0.2.0, and empties `src/devices`
   before it finds that out, so bring it up to date first.
3. Draw everything, in the order above, then start `pnpm dev` anew, as it loses files that were replaced while it ran, and run
   `node studio/posters.mjs`.
4. Compare `src/stage/terminal.ts` and the requirements in `index.html` with what the released app says.
5. `pnpm check`, `pnpm build`, look at it with `studio/shots.mjs`, and push.

## Checks

```sh
node studio/shots.mjs ship:0,0.5 kits:0.3 --size=1440x900,390x844   # pictures of any place at any size
node studio/pace.mjs                                                # time between frames, by chapter
node studio/posters.mjs                                             # pictures for browsers without 3D
```

Someone who asked for less motion gets the sets standing still, changed by a cut. Without WebGL 2 or scripts the page is
an ordinary one, with pictures of the sets.

## Publishing

Every push to `main` builds the page and puts it on GitHub Pages (`.github/workflows/publish.yml`). It needs one setting,
once: Settings, Pages, Source, GitHub Actions. The page finds out its own address, so the repository can have any name.

When the app's name or repository changes, edit `src/site.ts`, the wordmark and title in `index.html`,
`public/icon.svg` and `src/stage/terminal.ts`, then run `node studio/posters.mjs` for a new `public/share.jpg`.

## Keep to

- Every picture and film shown as Storelit's work is one that Storelit exported.
- The note about Apple's marketing guidelines stays wherever an Apple-style device is shown, and in the footer.
- One idea for each set: the word or the device, one colour, one more thing at most. No toys, no gloss, no bouncing.
- No brand logos, no requests to other machines, no analytics.

## Licence

MIT, see `LICENSE`: the code of the page, its sets, letters and pictures. Bundled fonts and libraries keep their own licences, which are in
`public/licences.txt`. The devices show products of their makers, who have nothing to do with Storelit.

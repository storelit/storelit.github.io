# Storelit's website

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

**Store pictures, mockups and films** are files the tool exported. `studio/pictures.mjs` turns a folder of exports into
the page's smaller ones.

**The showcase** (`showcase.html`) is a page of its own: every template and film with the prompt that makes it
(`src/prompts.ts`). Its pictures are not part of the first page's loading. After a release of the app, set `VERSION` in
`studio/showcase-app.mjs` and draw it again, with the app's repository beside this one:

```
node studio/showcase-films.mjs          # every film with traced light, about 5 minutes each
node studio/showcase.mjs                # every template, about 3 minutes, and the films made smaller
node studio/showcase-share.mjs          # the picture for chats, while pnpm dev runs
```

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
- No brand logos, no requests to other machines, no analytics.

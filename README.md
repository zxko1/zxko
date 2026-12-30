# Nimdoo

Free browser tools for making Minecraft Bedrock add-ons, at https://nimdoo.com. Everything is built on the visitor's device: there is no server, account or upload.

| Page | Makes |
| --- | --- |
| `/painting-maker` | New paintings from pictures, 1×1 to 8×8 blocks |
| `/item-maker` | Swords, food and plain items |
| `/block-maker` | Full-cube blocks |
| `/recipe-maker` | Crafting and furnace recipes |
| `/block-art` | Pictures made of blocks, with a plan and a build command |

## Run it

Needs Node 20 or newer. There are no dependencies.

```bash
npm start
```

This builds `dist/` and serves it at http://localhost:8080. `npm test` checks the generated packs.

## Put it online

On Cloudflare Pages, connect the repository and set the build command to `node build.mjs` and the output directory to `dist`. Then add the custom domain.

## Change it

- `src/site.js`: site address, tool list, and `adsenseClient`. Setting that adds the AdSense script to every page and writes `ads.txt`.
- `src/pages/`: one HTML file per page. The JSON comment at the top holds its title and description.
- `src/js/`: one file per tool page. `src/js/lib/` turns the settings into add-on files.
- To launch a tool, add its page and script, then move it from `SOON` to `LIVE` in `src/site.js`.

Add-ons target Minecraft Bedrock 1.21.90 and newer.

## Credits

Fonts: Jersey 10 and Figtree (SIL Open Font License, see `src/assets/fonts/LICENSES.txt`). The item list comes from Mojang's `@minecraft/vanilla-data` package (MIT). All artwork was made for this site.

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.

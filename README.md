# JurisAlunans.github.io

Fruit Dungeon's website, published by GitHub Pages at
<https://jurisalunans.github.io/>: the game's home page, its privacy
policy, how to delete your data, the page challenge links open, and
`app-ads.txt`. GitHub Pages builds it
with Jekyll from `main` by itself, a minute or so after every push.

## Addresses that must not move

The stores and AdMob point at these. Keep them where they are.

| Address | What | Who links to it |
| --- | --- | --- |
| `/fruit-dungeon/privacy/` | the privacy policy | Google Play, the App Store, the game (Settings) |
| `/fruit-dungeon/delete-data/` | how to delete your data | Google Play's Data safety form |
| `/app-ads.txt` | AdMob's line | advertisers, at the root of the domain |
| `/fruit-dungeon/challenge/` | what a challenge link opens | every challenge and answer players send (the game's `ChallengeCode.page`): links already sent can't change |
| `/` | the home page | the store pages (website, support and marketing URL) |

## What's where

- `index.html`: the home page. Its texts are in `_data/`: the
  screenshots' captions (`shots.yml`), the thirteen fruits (`fruits.yml`),
  the eight dungeons (`dungeons.yml`) and the other ways to play
  (`modes.yml`). They come from the game and its store listing: each file
  says where. Its last card, **Help and contact**, shows the email: the
  home page is the App Store's Support URL, and Apple wants a way to reach
  you there.
- `fruit-dungeon/privacy.md`, `fruit-dungeon/delete-data.md`: the policy and
  the deletion page, in Markdown (below).
- `_config.yml`: the site's name and description, the contact email, and
  **the store links**.
- `_layouts/base.html` (every page: header, footer), `_layouts/default.html`
  (the Markdown pages), `_includes/` (the head, the header, the footer, the
  store badges).
- `assets/css/site.css`, `assets/js/site.js`: the look, in the game's own
  colors and fonts, and a little script (the screenshots' arrows and big
  view, the policy's list of sections). The pages work without it.
- `assets/art/`, `assets/shots/`, `assets/img/`, `assets/fonts/`: the game's
  art, screenshots, icons and fonts, exported from the game (below).
  `assets/img/badges/` holds the official store badges, unaltered.
- `fruit-dungeon/challenge.html` and `assets/js/challenge.js`: what a
  challenge link opens (`/fruit-dungeon/challenge/#<code>`). The code after
  the `#` is the whole challenge, packed by the game
  (`lib/challenges/challenge_code.dart`), and never reaches the server. The
  script reads which fruit it carries and its level, for the picture and
  the words, checks the code isn't cut short, and opens the game: an
  `intent://` link on Android (Google Play if the game isn't there), the
  game's own `fruitdungeon://open/challenge?c=<code>` on an iPhone, nothing
  on a computer. "Copy the link" is for pasting it in the game. If the game
  ever changes how it packs a challenge (its `format` byte), the page stays
  with its plain words until the script learns the new one.
- `404.html`: the page for a wrong address. `fruit-dungeon/index.html`
  sends `/fruit-dungeon/` to the home page.

## When the policy changes

As before: change `docs/privacy-policy.md` (or `docs/delete-data.md`) in the
game's repository, then copy it over `fruit-dungeon/privacy.md` (or
`delete-data.md`) here, keeping the front matter at the top:

```
---
title: "Fruit Dungeon: privacy policy"
permalink: /fruit-dungeon/privacy/
---
```

The page's look comes by itself: its first heading and its
`*Last updated: ...*` line go in the band at the top, and its `##` sections
make the list beside it.

## When the iPhone app is out

In `_config.yml`, set

```
app_store_url: https://apps.apple.com/app/id6846297334
```

Until then the site shows "Coming soon on the App Store" in place of
Apple's badge (Apple's guidelines want its badge only for apps on the
store). With the link set, the badge, the footer link and Apple's
trademark line appear everywhere.

## The art

The characters, rooms and icons are the game's own SVGs. A sprite in the
game draws every pose at once (idle, winding up, attacking, hurt) and the
game moves its parts, so they can't be copied as they are: `_tools/`
writes each again with its idle pose only and its motions (blinks, swaying
leaves) as CSS animations. It also makes the screenshots' WebP files (from
the store's raw screenshots), the icons and share picture, and the fonts.
After the art or the screenshots change in the game:

```
cd _tools
npm install
node export_art.mjs ../../fruit-dungeon            # everything
node export_art.mjs ../../fruit-dungeon sprites    # or only: sprites shots icons fonts
```

The path is the game's repository. The fonts (Fredoka and Nunito, SIL Open
Font License, licenses beside them) come whole from Google Fonts'
repository: the game's own copies lack letters like ā and Č.

## Trying it before pushing

GitHub Pages builds with the `github-pages` gem (Jekyll 3.10). To build
the same way here:

```
gem install github-pages webrick csv base64 bigdecimal logger
# with a Gemfile holding: gem "github-pages", group: :jekyll_plugins
bundle exec jekyll serve
```

Without Ruby installed system-wide, Homebrew's portable Ruby works
(`github.com/Homebrew/homebrew-portable-ruby`, releases), with `GEM_HOME`
set to a folder of your own.

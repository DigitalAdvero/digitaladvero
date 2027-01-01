# DigitalAdvero — website

Static, dependency-free site (HTML + CSS + vanilla JS) for GitHub Pages. Bosnian only. Three colours: black, white and orange.

## Deploy to GitHub Pages

1. Upload the **contents of this folder** to the repository root (so `index.html` is at the top level).
2. Repository **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Tick **Enforce HTTPS** on the same page.

No build step and no `.nojekyll` file are needed. All paths are relative, so the site works both at a custom domain and under `https://<user>.github.io/<repo>/`.

## Domain

The site runs at **https://digitaladvero.com/** — the `CNAME` file tells GitHub Pages to use that domain, so keep it in the repository. The same address is used in `index.html` (canonical, `og:url`, `og:image`, `twitter:image`, the JSON-LD block), `sitemap.xml` and `robots.txt`; if the domain ever changes, update those too.

## Structure

```
index.html        the page (all text lives here)
privatnost.html   privacy & cookie policy (linked from the cookie banner and the footer)
404.html          "page not found" (self-contained)
css/style.css     all styles; colours are the variables at the top
js/app.js         line-by-line text reveals, smooth scrolling, marquee, cursor, menu, form, cookie settings
js/sheet.js       the first screen: a white sheet with the logo cut through it, and the flight through the letter D (WebGL)
js/ring.js        the glossy 3D ring that shows through the logo and behind the contact section (WebGL)
js/secret.js      a hidden story (its text is stored encoded); only fetched once a visitor gets near the small ring in "Proces"
assets/fonts/     Inter Tight and Archivo, cut down to the letters the site needs (licence: OFL.txt), so nothing is loaded from Google
assets/           favicon + app icons, og-image.jpg (link preview; og-image.png is the earlier one, kept for links shared before),
                  logo-cut.webp (the small logo in "O nama"), story-* files (song + images for the hidden story)
```

## Editing

- **Text:** edit `index.html`. Headings with `data-split` are split into lines automatically for the reveal animation. `&nbsp;` between two words keeps them on one line, so no short word is left hanging.
- **First screen:** the headline sits in the opening of the letter D and is sized with the logo, so keep it to two short lines. The shape of the logo is the `da-mark` symbol in `index.html`; the header, the first screen and its 3D version all read it from there.
- **Sentence behind the sheet:** `.hero-say` in `index.html` finishes the thought of the headline. Keep it to three short lines, each in its own `<span>`.
- **Services:** the eight cards in the `#usluge` section. The parts in `<span class="more">` are left out on phones, so what remains has to read as a full sentence. Prices are intentionally not on the site.
- **Colours:** `--black`, `--white`, `--orange` at the top of `css/style.css`; `--sheet` is the shaded white of the first screen and of "O nama".
- **Contact form:** GitHub Pages is static, so the form sends the inquiry through [Web3Forms](https://web3forms.com), which emails it to `digitaladvero@gmail.com`. The access key is in the hidden `access_key` field in `index.html`; it is public by design and can only send to that inbox. The page thanks the visitor only after Web3Forms confirms the inquiry; otherwise it keeps the text and shows our email and phone.

## Cookies

As long as the site has no analytics, nobody is asked anything on arrival; **Postavke kolačića** in the footer opens the banner. Once an analytics script is added (see below), the question appears by itself after the first screen.

The banner offers **Prihvati sve** and **Samo neophodni**. The choice is stored in the browser (`localStorage`, key `da_consent`) and can be changed with **Postavke kolačića** in the footer or on the privacy page.

The site itself sets no tracking cookies. If you add analytics later (for example Google Analytics), paste its scripts with `type="text/plain" data-consent="analytics"` — there is a ready example in a comment in the `<head>` of `index.html`. Those scripts only run after a visitor clicks **Prihvati sve**; choosing **Samo neophodni** later removes the analytics cookies and reloads the page. Update `privatnost.html` if you add other services.

## Motion and performance

- The first screen is the logo: white is a sheet in front, black is the page behind it, orange is the light on the cut edge. Scrolling flies the camera through the letter D; the button in the header appears on the other side.
- While the headline leaves, the lower edge of the opening uncovers the sentence behind the sheet line by line; then the sentence slowly picks up the speed of the page. When that happens is set in `WIDE` and `TALL` in `js/sheet.js`, as shares of the flight (`speak` moves the sentence).
- With "reduce motion", or on a device without a graphics card, the logo stands still and scrolls away with the page. Without WebGL or scripts a flat version of the logo is shown.
- On touch screens the camera glides after the finger instead of jumping with it, so even a quick flick shows the whole passage (`follow` in `js/sheet.js`: how fast it catches up and its top speed). The sheet stays on the screen until the camera is through; nothing below it is measured or drawn meanwhile.
- The canvases get a new size only when the screen really changes, not while a phone hides its address bar. During the flight only the part of the ring that shows through the D is worked out, and if the pictures still come too slowly the ring is drawn with fewer points until the camera stands still (`watch` in `js/sheet.js`).
- The ring renders only while the hero or the contact section is on screen, lowers its resolution on slow devices and falls back to a CSS ring (contact section) without WebGL.
- "Reduce motion" turns off the flight, smooth scrolling, the cursor and the moving parts; all content stays visible.

# Indifit Brand Kit

The brand for **Indifit**. Nutrition, ingredients and independent tests of food sold in India.

The logo is a food packet with a magnifying glass inside it, showing the biscuit and its label.

## What Is Inside

- `logo/svg` and `logo/png`: every form of the logo.
  - `indifit-icon`: the mark with no box behind it. This is the main logo.
  - `indifit-icon-square` and `-square-light`: the mark on a cocoa or white tile, for places that need a square.
  - `indifit-icon-small`: fewer teeth, a bigger glass and no label lines, for 48 px and below.
  - `indifit-lockup` and `indifit-wordmark`: the name in Archivo Black, converted to outlines. `-white` is for dark backgrounds.
  - `indifit-monochrome` and `-white`: one colour, with see-through gaps.
  - `indifit-maskable`: the mark inside the safe area of a masked icon.
- `icons`: PNGs from 16 to 1024 px (`icon-*`, and `icon-square-*`), `favicon.ico`, `favicon.svg`, `favicon-dark.svg`, `apple-touch-icon-180.png`, Android Chrome and maskable icons, `monochrome-432.png`, `site.webmanifest`, and `android/mipmap-*` launcher icons.
- `social`: a 500 px GitHub avatar and 1280 x 640 banners, light and dark.
- `colors`: CSS variables, JSON tokens and a palette image.

## Quick Use

Repo social preview: Settings, General, Social preview, upload `social/banner-1280x640.png`.

README header, with the kit in `docs/brand/`:

```html
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo/svg/indifit-lockup-white.svg">
    <img alt="Indifit" src="docs/brand/logo/svg/indifit-lockup.svg" width="280">
  </picture>
</p>
```

Website `<head>`:

```html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon-180.png">
<link rel="manifest" href="/site.webmanifest">
```

Android adaptive icon background: `#7A3E12`.

## Colours

| Token | Value | Use |
| --- | --- | --- |
| `cocoa` | #7A3E12 | Lens, biscuit, square tile, wordmark |
| `cocoa-deep` | #56290A | Dark surfaces |
| `cream` | #FBE3B0 | Packet, wordmark on dark |
| `seam` | #E9BC6A | Packet seam lines |
| `honey` | #F2A93B | The one highlight in the label |
| `row` | #FFF8E8 | Label lines, light brand surface |
| `edge` | #C9904A | Outline of the small mark on light surfaces |

Cocoa text on the light surface has a contrast of 7.9 to 1, and cream on deep cocoa 9.7 to 1. The cream packet is soft on white (1.3 to 1), so use the square tile where the mark must stand out on a light page.

## Fonts

The wordmark is Archivo, the app's own font, under the SIL Open Font License. It is already outlined.

## Rules

- Keep clear space around the mark of at least a quarter of its width.
- Below 48 px use the small mark. The smallest size is 16 px.
- No gradients, shadows, outlines, stretching or rotation beyond the files as they are.
- In text, write "Indifit" with a capital I.

## Branding Permissions

See [BRANDING.md](../../BRANDING.md) for logo and icon reuse, including in forks.

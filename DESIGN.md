---
name: ProFolio
description: Your best work, on one page. A dreamy day sky where the resume floats as the product.
colors:
  ink: "oklch(0.22 0.045 245)"
  sky-mist: "oklch(0.975 0.014 245)"
  sky-wash: "oklch(0.945 0.03 245)"
  sky-haze: "oklch(0.83 0.09 245)"
  sky-blue: "oklch(0.56 0.16 245)"
  sky-deep: "oklch(0.47 0.15 245)"
  candy-mist: "oklch(0.975 0.014 350)"
  candy-wash: "oklch(0.945 0.035 350)"
  candy-pink: "oklch(0.7 0.16 350)"
  candy-deep: "oklch(0.52 0.17 350)"
  line: "oklch(0.86 0.02 245)"
  muted-text: "oklch(0.47 0.035 245)"
  body-soft: "oklch(0.4 0.04 245)"
  paper: "oklch(1 0 0)"
  ok-text: "oklch(0.49 0.13 150)"
  bad-text: "oklch(0.46 0.16 27)"
typography:
  display:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(2.6rem, 4.6vw, 5rem)"
    fontWeight: 750
    lineHeight: 0.95
    letterSpacing: "-0.035em"
    fontVariation: "\"opsz\" 96"
  giant-word:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(5rem, 15vw, 16rem)"
    fontWeight: 800
    lineHeight: 0.8
    letterSpacing: "-0.04em"
  section-title:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4.2vw, 3.75rem)"
    fontWeight: 720
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Bricolage Grotesque Variable, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
  code:
    fontFamily: "Cascadia Code, Consolas, ui-monospace, monospace"
    fontSize: "0.92em"
    fontFeature: "\"zero\" 1"
rounded:
  sm: "12px"
  md: "20px"
  lg: "28px"
  pill: "999px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
  s8: "64px"
components:
  button-primary:
    backgroundColor: "oklch(0.22 0.045 245 / 0.72)"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "8px 18px"
  button-primary-hover:
    backgroundColor: "oklch(0.22 0.045 245 / 0.84)"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "8px 18px"
  button-secondary-hover:
    backgroundColor: "{colors.sky-mist}"
  nav-pill:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "5px"
  choice-chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
    height: "44px"
  choice-chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  panel:
    backgroundColor: "color-mix(in oklch, oklch(1 0 0) 78%, transparent)"
    rounded: "{rounded.lg}"
    padding: "clamp(20px, 3vw, 40px)"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
---

# Design System: ProFolio

## Overview

**The floating page.** ProFolio is a dreamy day sky, sky blue easing into cotton-candy pink, in which the student's resume floats as the product on display, the way a launch page floats one sneaker or jacket. The world was pinned by the owner's two references (a centred-product layout and a pink-cloud sky); the product supplies every fact.

The sky is original artwork (`tools/make_sky.py`, procedural, fixed seed) in two layers: `sky.webp` behind and `cloudbank.webp` in front, so the page's foot sinks into the clouds. A giant pale word sits between the sky and the page. Interface parts are frosted glass over the sky (owner's request, 2026-12-20): the sky is a fixed backdrop on every page, and menus, chips, cards, bars and panels frost it.

Public pages persuade with the world at full strength: the sky owns the opening and stays behind every section. Working screens (dashboard, editor, stats) sit on the same fixed sky, with reading-strength glass panels so forms stay calm and legible.

Key characteristics:
- The resume itself, real and rendered live, is the hero image; it is always labelled "Sample".
- Dark ink-glass pills for the main action, light frosted-glass pills for everything else: two button voices, nothing else.
- Two glass strengths: light glass for chrome (menu, chips, bars), reading glass for panels that hold text.
- One typeface, Bricolage Grotesque, using its optical-size axis: display cut for big type, text cut for small.
- Colour comes from the sky: blue and pink families, each on one fixed hue.

## Colors

### Primary
- **Ink** (`ink`): text, primary buttons, selected chips, the logo tile. Near-black navy on the sky hue.
- **Sky blue** (`sky-blue`, `sky-deep`): links, focus ring, active states, chart bars. `sky-deep` is the link and focus colour.

### Secondary
- **Candy pink** (`candy-pink`, `candy-deep`): the accent: active tab underline, the job-match pill, the "Sample" tag, deletions in the before-and-after demo. `candy-deep` is the pink that carries white text.

### Neutral
- **Paper** (`paper`) for panels, **sky-mist** and **candy-mist** for page washes, **line** for borders, **muted-text** and **body-soft** for secondary text. Neutrals are tinted with the sky hue, never grey.

### Named Rules
**The One Hue Rule.** Every colour family keeps one OKLCH hue across all its shades (sky 245, pink 350, ok 150, warn 75, bad 27); only lightness and chroma change.

**The Eased Gradient Rule.** Gradients (the dawn wash, the sky-to-pink AI button) use eased colour stops mixed in OKLCH, never a straight two-stop blend. Gradients never fill text.

**The Words-First Rule.** Status is said in words ("Low match", "Missing:", "Error:", "Unsaved changes") with an icon; colour supports it and never carries it alone.

## Typography

**Display Font:** Bricolage Grotesque Variable (self-hosted, OFL), optical size 96 for display.
**Body Font:** the same family at text optical sizes.
**Code Font:** Cascadia Code / Consolas, slashed zeros on.

**Character:** a friendly grotesque with ink-trap warmth at display sizes and plain legibility at text sizes; confident, never cute.

### Hierarchy
- **Display** (750, `clamp(2.6rem, 4.6vw, 5rem)`, 0.95, -0.035em): the opening headline, always two lines.
- **Giant word** (800, `clamp(5rem, 15vw, 16rem)`, 0.8): one pale word behind the floating page; one line only, decorative, hidden from assistive tech.
- **Section title** (720, `clamp(2rem, 4.2vw, 3.75rem)`, 1.02): one per section, at most two lines.
- **Body** (400, 1rem, 1.5): measure kept under about 65ch.
- **Label** (600, 13px): field labels and small captions; small text never below weight 400.

## Layout

One page gutter of 16px on screens, and a 6-column section grid on public pages (`.lp-band`), content capped near 1200px. Space scale 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64. Sections are full-width bands that alternate sky-mist, candy-mist, paper and the dawn wash; more space above a heading than below it. Full-height layouts use `svh`. Nothing scrolls sideways at 320px.

The opening is a three-column grid at desktop (copy, floating page, price and choices), two columns at tablet, and on phones reorders to headline, page, action, paragraph.

## Elevation & Depth

Depth comes from layers in the sky (sky, giant word, page, cloud bank, UI) and from soft offset shadows tinted with the surface's hue (navy on sky surfaces, pink under the floating page). No zero-offset glows, no hard offset shadows, no decorative blur.

**The One Pane Rule.** Glass is one layer deep: a part inside a glass panel is a plain soft tint, never a second blur. Text on glass keeps 4.5:1 against the most saturated sky behind it; secondary text on glass uses body-soft, not muted. With no blur support, or "reduce transparency" set, every pane turns solid.

**The Tinted Shadow Rule.** Every shadow is an offset with a soft blur, coloured from the surface it falls on; never neutral grey or black.

## Shapes

Pills (999px) for every button, chip and the navigation; 12px for inputs; 20px for panels and cards; 28px for the large floating panels (sign-up, job match, sky strips). The resume page itself stays a sharp rectangle: it is paper.

## Components

- **Primary button:** dark ink glass (ink 72% + 14px blur, light top edge), white text at 7:1 or better, 44px tall on touch screens; lifts 1px on hover. The selected chip uses the same dark glass.
- **Secondary button:** white pill with a hairline border; on sky surfaces the border drops.
- **AI button:** sky-to-pink glass (92% opaque, so white text keeps 5:1 over any backdrop); used only for AI actions (Generate, Improve).
- **Nav pill:** white pill holding the page links, centred at the top of the opening.
- **Choice chips:** white pills that turn ink when selected; real radio inputs underneath, with the focus ring on the chip.
- **Floating page:** the real `ResumePreview`, rotated a few degrees, gently bobbing (off with reduced motion), tagged "Sample".
- **Panels:** reading glass (white 78% + 18px blur), a light edge, 20–28px radius, tinted shadow; never nested inside another panel.
- **Chrome glass:** menu, chips, top bar, step strip, tabs and footer use light glass (white 64% + 18px blur).
- **Inputs:** white, 12px radius, 16px text; errors show a word-and-icon message under the field.

## Do's and Don'ts

- Do show the real resume and real engine output; label every sample.
- Do keep the focus ring visible on every control (2px, sky-deep).
- Do keep button text on one line and every tap target at least 44px on touch screens.
- Do hang opening quote marks outside the text and let highlights extend past it.
- Don't use eyebrow labels above headings, section numbers (except the real seven-step flow), glyph or emoji icons, or gradient text.
- Don't stack glass on glass, and don't put glass where nothing colourful sits behind it.
- Don't use neon or glows; the sky is the only atmosphere.
- Don't invent testimonials, counts, logos or outcomes.
- Don't put reading text straight on the sky; give it a glass panel (headings in ink may sit on the sky).

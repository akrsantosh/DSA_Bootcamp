---
name: "ClipCraft Studio"
description: "A vibrant, bento-plush creator studio design system pairing electric grape and warm butter-ochre accents with crisp geometric typography for cross-platform content publishing and monitoring."
---

## Overview

ClipCraft Studio is built for solo content creators who juggle memes, voice clips, YouTube videos, and Instagram reels across Instagram, YouTube, Snapchat, and Facebook. The interface feels like a creative desk rather than an enterprise analytics spreadsheet: energetic, tactile, and immediately actionable.

The visual language blends **Bento Plush** surfaces—generous 24px rounded outer blocks layered over soft tinted containers—with high-contrast typography and deliberate whitespace. Every view prioritizes one primary action (staging and dropping content) alongside a calm, scannable monitor of what is live, scheduled, or processing.

## Colors

The palette pairs an expressive **Electric Grape** primary (`#7F2CCA` in light mode) with a warm **Butter Ochre** secondary (`#7C5300` / `#FFC876`) and a punchy **Berry Rose** tertiary (`#A03648` / `#FF909D`), grounded on bright, airy surfaces (`#FFF3FD` and `#FFFFFF` cards).

- **Primary:** Drives primary upload CTAs, active navigation pills, and selected platform toggles.
- **Secondary:** Highlights scheduled drops, creator milestones, and Snapchat/audio format accents.
- **Tertiary:** Marks high-priority reel/video formats and warm editorial callouts.
- **Status Colors:** `success` and `warning` stay consistent across modes for live-status and processing badges, paired with `error` for failed uploads.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#7F2CCA"
    on-primary: "#FBEFFF"
    primary-container: "#C285FF"
    on-primary-container: "#360061"
    secondary: "#7C5300"
    on-secondary: "#FFF0E1"
    secondary-container: "#FFC876"
    on-secondary-container: "#624100"
    tertiary: "#A03648"
    on-tertiary: "#FFEFEF"
    tertiary-container: "#FF909D"
    on-tertiary-container: "#650620"
    error: "#B41340"
    on-error: "#FFEFEF"
    error-container: "#F74B6D"
    on-error-container: "#510017"
    background: "#FFF3FD"
    on-background: "#3E2548"
    surface: "#FFF3FD"
    surface-dim: "#F2C5FF"
    surface-bright: "#FFF3FD"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FEEBFF"
    surface-container: "#FBE0FF"
    surface-container-high: "#F8D8FF"
    surface-container-highest: "#F6D0FF"
    on-surface: "#3E2548"
    surface-variant: "#F6D0FF"
    on-surface-variant: "#6E5177"
    outline: "#8B6C94"
    outline-variant: "#C3A2CD"
    inverse-surface: "#1B0425"
    inverse-on-surface: "#B392BC"
    inverse-primary: "#B66DFF"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#CC97FF"
    on-primary: "#46007C"
    primary-container: "#C285FF"
    on-primary-container: "#360061"
    secondary: "#FEB63C"
    on-secondary: "#563800"
    secondary-container: "#805600"
    on-secondary-container: "#FFF6EF"
    tertiary: "#FF95A0"
    on-tertiary: "#680922"
    tertiary-container: "#FE7E8E"
    on-tertiary-container: "#570018"
    error: "#FF6E84"
    on-error: "#490013"
    error-container: "#A70138"
    on-error-container: "#FFB2B9"
    background: "#1B0425"
    on-background: "#F9DCFF"
    surface: "#1B0425"
    surface-dim: "#1B0425"
    surface-bright: "#411B51"
    surface-container-lowest: "#000000"
    surface-container-low: "#22072D"
    surface-container: "#290C36"
    surface-container-high: "#31113F"
    surface-container-highest: "#391647"
    on-surface: "#F9DCFF"
    surface-variant: "#391647"
    on-surface-variant: "#C1A0CB"
    outline: "#896B93"
    outline-variant: "#593E63"
    inverse-surface: "#FFF7FB"
    inverse-on-surface: "#674B71"
    inverse-primary: "#8231CE"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

A three-font pairing balances expressive creator energy with fast-scanning metrics:
- **Plus Jakarta Sans** (`headline`) gives page titles, bento headers, and KPIs a crisp, modern geometric presence.
- **Rubik** (`body`) handles UI labels, upload descriptions, and controls with approachable, rounded legibility.
- **Geist Mono** (`mono`) renders view counts, file durations, timestamps, and upload progress in clean tabular figures.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 800
    lineHeight: 46px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 800
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Rubik"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Rubik"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Rubik"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Rubik"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Rubik"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Rubik"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Geist Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Geist Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop workspace uses a **12-column responsive container** (`max-w-7xl`, `1280px` target viewport) with generous **Airy Studio Rhythm**: 24px page margins, 24px bento block gaps, and 24px internal card padding. On smaller viewports (`< 768px`), multi-column split panes stack vertically with 16px gutters. All spacing values are multiples of a 4px base unit.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** rather than heavy drop shadows. The base canvas sits on `surface` (`#FFF3FD`), top-level bento modules sit on `surface-container-lowest` (`#FFFFFF`) or `surface-container-low` (`#FEEBFF`), and interactive sub-cards step up to `surface-container` (`#FBE0FF`) with crisp 1px `outline-variant` borders where separation is needed.

## Shapes

The **Bento Plush** shape language uses generous, friendly corners: `24px` (`xl`) for primary studio bento blocks, `16px` (`lg`) for nested queue cards and preview frames, `12px` (`md`) for form inputs and dropzones, and `full` (`9999px`) for platform pills, status badges, and primary action buttons.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is snappy and tactile. Button hovers, platform pill toggles, and format switches resolve in `120ms` using `transform`, `opacity`, and color transitions only. Upload drawers and preview transitions enter in `220ms` with smooth deceleration. All animations respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, encouraging, creator-native—like a smart studio assistant, never corporate or robotic.
- **Capitalisation:** Sentence case for headings, buttons, and labels ("Drop a meme, clip, or reel", "Publish to 4 platforms").
- **Terminology:** Use "Drop" or "Upload" for publishing, "Formats" for Memes / Voice Clips / YT Videos / IG Reels, and "Channels" or "Platforms" for Instagram, YouTube, Snapchat, and Facebook.
- **Action labels:** Verb-first and specific ("Publish now", "Schedule drop", "Add media").
- **Numbers & time:** Use `tabular-nums` (`mono-md` / `mono-sm`) for view counts (`142.8K`), durations (`00:18`), and relative timestamps (`12m ago`, `Today, 6:00 PM`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

# Phase 02 + Phase 03 — Change Log

## Color Studio
- Added RGB text palette editor (up to 256 colors).
- Retained generated and seeded random palettes.
- Retained weighted color selection and palette preview.
- Added adjustable RGB similarity threshold.

## Color Collision
- Each new pattern receives a palette color before size/collision evaluation.
- Nesting is blocked against any existing item whose RGB Euclidean distance is less than or equal to the threshold.
- Dissimilar colors may use the original nesting behavior when Nesting is enabled.

## Composition
- Added center-weighted density sampling.
- Added circle, diamond, horizontal-band, vertical-band and custom polygon masks.
- Added balanced / center / left / right / top / bottom placement focus.
- Added conservative bounding-box mask containment checks.

## Export and presets
- Retained SVG export.
- Added vector-based browser print flow for Save as PDF.
- Added localStorage presets for color and composition settings.

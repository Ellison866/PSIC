# Mind Blocks Mod format

The AI creates a small, safe topic mod when the player enters a subject.

```json
{
  "worldName": "Fraction Meadow",
  "theme": "meadow",
  "blockSet": ["grass", "dirt", "stone", "wood", "leaf", "apple"],
  "generationRules": { "structure": "apple-grove", "density": "medium" },
  "lesson": "A short age-appropriate lesson.",
  "quest": "The Fraction Hunt",
  "question": "Which fraction is larger?",
  "choices": ["1/2", "1/4", "1/8"],
  "answerIndex": 0,
  "terrainSeed": 12345
}
```

The server accepts only the themes `meadow`, `ocean`, `space`, `desert`, and `forest`; block types and generation structures are also allowlisted. For an apple prompt, the expected mod uses `apple-grove`, `leaf`, and `apple` blocks. The server creates the repeatable terrain seed from the topic. AI-generated code is never accepted or run; the client only applies safe data values.

## Quadruped mob specs

Topic mods may also include one to four original quadrupeds. The server validates each mob before the browser uses it:

```json
{
  "id": "mossling",
  "name": "Mossling",
  "body": { "length": 0.95, "width": 0.62, "height": 0.55 },
  "head": { "length": 0.42, "width": 0.48, "height": 0.42 },
  "leg": { "length": 0.42, "width": 0.14 },
  "tail": { "length": 0.3, "width": 0.1 },
  "speed": 0.45,
  "colors": { "body": "#5dba68", "belly": "#b9e58e", "eye": "#183526", "accent": "#347f4a" },
  "texture": { "palette": ["#5dba68"], "map": ["0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000", "0000000000000000"] }
}
```

The renderer turns these measurements into a body, four legs, head, tail, and optional 16×16 pixel body texture. Mob dimensions and speeds are bounded so AI-generated creatures stay small and safe to render. If a topic has no valid mob list, the built-in Mossling, Emberbug, and Crystalpup set remains active.

## Texture maps

Mods may include a `textures` object keyed by block type. Each texture has a palette of 1–16 `#RRGGBB` colors and a 16×16 map of hexadecimal palette indexes. The server validates the palette and every index before the client renders it with nearest-neighbor filtering. Missing or invalid texture data never becomes executable code; the renderer falls back to its built-in texture.

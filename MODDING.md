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

## Texture maps

Mods may include a `textures` object keyed by block type. Each texture has a palette of 1–16 `#RRGGBB` colors and a 16×16 map of hexadecimal palette indexes. The server validates the palette and every index before the client renders it with nearest-neighbor filtering. Missing or invalid texture data never becomes executable code; the renderer falls back to its built-in texture.

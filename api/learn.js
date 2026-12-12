const fs = require("fs");
const path = require("path");
const { getKey, invalidateKey, toKeyErrorResponse } = require("../server/minddo-key");

const MODEL = "gpt-5.6-luna";
const ALLOWED_THEMES = new Set(["meadow", "ocean", "space", "desert", "forest"]);
const ALLOWED_BLOCKS = new Set(["grass", "dirt", "stone", "water", "wood", "leaf", "apple", "coral", "crystal", "cactus"]);
const ALLOWED_GENERATORS = new Set(["classic", "apple-grove", "coral-reef", "crystal-field", "cactus-garden"]);

function readBrief() {
  return fs.readFileSync(path.join(process.cwd(), "BRIEF.md"), "utf8");
}

function sendError(response, status, error) {
  if (error?.fix) {
    const safe = toKeyErrorResponse(error);
    return response.status(status).json(safe);
  }
  return response.status(status).json({
    error: {
      message: error?.message || "The AI could not answer. Check the internet and try again.",
      fix: "Check the Vercel function logs and try again.",
    },
  });
}

function validateTextures(textures, blockSet) {
  if (textures === undefined) return {};
  if (!textures || typeof textures !== "object" || Array.isArray(textures)) throw new Error("OpenAI returned invalid texture maps.");
  const safe = {};
  blockSet.forEach((block) => {
    const texture = textures[block];
    if (texture === undefined) return;
    const palette = texture?.palette?.map((color) => typeof color === "string" ? (color.trim().startsWith("#") ? color.trim() : `#${color.trim()}`) : color);
    const map = texture?.map?.map((row) => Array.isArray(row) ? row.join("") : typeof row === "string" ? row.replace(/\s+/g, "") : row);
    if (!texture || !Array.isArray(palette) || palette.length < 1 || palette.length > 16 || palette.some((color) => typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) || !Array.isArray(map) || map.length !== 16 || map.some((row) => typeof row !== "string" || row.length !== 16 || !/^[0-9a-f]+$/i.test(row))) {
      throw new Error(`OpenAI returned an invalid 16x16 texture map for ${block}.`);
    }
    if (map.some((row) => [...row].some((index) => parseInt(index, 16) >= palette.length))) throw new Error(`OpenAI returned an invalid texture palette index for ${block}.`);
    safe[block] = { palette, map };
  });
  return safe;
}

function validateMobs(mobs) {
  if (mobs === undefined) return undefined;
  if (!Array.isArray(mobs) || mobs.length < 1 || mobs.length > 4) throw new Error("OpenAI returned an invalid mob list.");
  const numberInRange = (value, minimum, maximum) => typeof value === "number" && Number.isFinite(value) && value >= minimum && value <= maximum;
  const namedColors = { black: "#171717", white: "#f4f0df", gray: "#808080", grey: "#808080", red: "#d94b4b", orange: "#e8893c", yellow: "#e8c547", green: "#4f9d5d", blue: "#4b83c4", purple: "#8a6bc4", brown: "#8b5e3c", pink: "#d982a8" };
  const normalizeColor = (value) => {
    if (typeof value !== "string") return null;
    const cleaned = value.trim().toLowerCase();
    if (namedColors[cleaned]) return namedColors[cleaned];
    const hex = cleaned.startsWith("#") ? cleaned : `#${cleaned}`;
    if (/^#[0-9a-f]{3}$/i.test(hex)) return `#${[...hex.slice(1)].map((digit) => digit + digit).join("")}`;
    return /^#[0-9a-f]{6}$/i.test(hex) ? hex : null;
  };
  return mobs.map((mob, index) => {
    if (!mob || typeof mob !== "object" || !/^[a-z][a-z0-9-]{1,23}$/i.test(mob.id || "") || typeof mob.name !== "string" || mob.name.length < 1 || mob.name.length > 24) throw new Error(`OpenAI returned invalid mob ${index + 1}.`);
    if (!mob.body || !numberInRange(mob.body.length, .5, 2) || !numberInRange(mob.body.width, .3, 1.2) || !numberInRange(mob.body.height, .3, 1.2) || !mob.head || !numberInRange(mob.head.length, .2, 1) || !numberInRange(mob.head.width, .2, .9) || !numberInRange(mob.head.height, .2, .9) || !mob.leg || !numberInRange(mob.leg.length, .2, 1.2) || !numberInRange(mob.leg.width, .06, .35) || !mob.tail || !numberInRange(mob.tail.length, .1, .9) || !numberInRange(mob.tail.width, .03, .25) || !numberInRange(mob.speed, .1, 1.2)) throw new Error(`OpenAI returned invalid dimensions for mob ${index + 1}.`);
    const colors = { body: normalizeColor(mob.colors?.body), belly: normalizeColor(mob.colors?.belly), eye: normalizeColor(mob.colors?.eye), accent: normalizeColor(mob.colors?.accent) };
    if (!colors.body || !colors.belly || !colors.eye || !colors.accent) throw new Error(`OpenAI returned invalid colors for mob ${index + 1}.`);
    const texture = mob.texture ? validateTextures({ body: mob.texture }, ["body"]).body : undefined;
    return { id: mob.id.toLowerCase(), name: mob.name, body: mob.body, head: mob.head, leg: mob.leg, tail: mob.tail, speed: mob.speed, colors, ...(texture ? { texture } : {}) };
  });
}

async function askOpenAI(subject, key) {
  return fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `${readBrief()}\n\nReturn only JSON with a mod object containing: worldName (short friendly title), theme (one of meadow, ocean, space, desert, forest), blockSet (an array using only grass, dirt, stone, water, wood, leaf, apple, coral, crystal, cactus), generationRules (an object with structure set to classic, apple-grove, coral-reef, crystal-field, or cactus-garden and density set to low, medium, or high), textures (an object keyed by any blockSet item; each value has palette with 1 to 16 six-digit hex colors and map with exactly 16 strings of exactly 16 hexadecimal palette indexes), mobs (one to four quadrupeds, each with id, name, body length/width/height, head length/width/height, leg length/width, tail length/width, speed from 0.1 to 1.2, colors for body/belly/eye/accent, and an optional 16x16 texture with palette/map in the same format), lesson (one or two short age-appropriate sentences), quest (short title), question (one age-appropriate question), choices (exactly 3 short strings), answerIndex (0, 1, or 2). For an apple topic, use apple-grove and include apple and leaf. The topic itself becomes the world theme. Add as much relevant, age-appropriate content as reasonably possible while staying within the requested topic and the safe format. Double-check the answer. Be kind and concise. Never return code.`,
        },
        { role: "user", content: `Make one learning quest about: ${subject}` },
      ],
    }),
  });
}

async function createQuest(subject) {
  let key = await getKey();
  let response = await askOpenAI(subject, key);

  if (response.status === 401) {
    invalidateKey();
    key = await getKey();
    response = await askOpenAI(subject, key);
  }

  if (!response.ok) throw new Error(`OpenAI could not make the quest (${response.status}).`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty quest.");
  const quest = JSON.parse(content);
  const mod = quest.mod || quest;
  if (!mod.worldName || !ALLOWED_THEMES.has(mod.theme) || !Array.isArray(mod.blockSet) || !mod.blockSet.length || mod.blockSet.some((block) => !ALLOWED_BLOCKS.has(block)) || !mod.generationRules || !ALLOWED_GENERATORS.has(mod.generationRules.structure) || !["low", "medium", "high"].includes(mod.generationRules.density) || !mod.lesson || !mod.quest || !mod.question || !Array.isArray(mod.choices) || mod.choices.length !== 3 || !Number.isInteger(mod.answerIndex) || mod.answerIndex < 0 || mod.answerIndex > 2) {
    throw new Error("OpenAI returned an incomplete safe topic mod.");
  }
  const terrainSeed = [...subject].reduce((seed, character) => ((seed * 31) + character.charCodeAt(0)) >>> 0, 17);
  return { ...mod, textures: validateTextures(mod.textures, mod.blockSet), mobs: validateMobs(mod.mobs), terrainSeed };
}

module.exports = async function handler(request, response) {
  if (request.method !== "POST") {
    return response.status(405).json({ error: { message: "Use POST for learning quests.", fix: "Send a POST request to /api/learn." } });
  }

  try {
    const subject = typeof request.body?.subject === "string" ? request.body.subject.trim() : "";
    if (!subject) return response.status(400).json({ error: { message: "Please enter a subject.", fix: "Send a subject in the request body." } });
    return response.status(200).json(await createQuest(subject));
  } catch (error) {
    return sendError(response, 502, error);
  }
};

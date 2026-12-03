const fs = require("fs");
const path = require("path");
const { getKey, invalidateKey, toKeyErrorResponse } = require("../server/minddo-key");

const MODEL = "gpt-5.6-luna";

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
          content: `${readBrief()}\n\nReturn only JSON with: quest (short title), question (one age-appropriate question), choices (exactly 3 short strings), answerIndex (0, 1, or 2). Double-check the answer. Be kind and concise.`,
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
  if (!quest.quest || !quest.question || !Array.isArray(quest.choices) || quest.choices.length !== 3 || !Number.isInteger(quest.answerIndex)) {
    throw new Error("OpenAI returned an incomplete quest.");
  }
  return quest;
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

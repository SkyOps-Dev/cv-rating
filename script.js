const form = document.getElementById("rating-form");
const resultSection = document.getElementById("result");
const statusEl = document.getElementById("formStatus");
const submitButton = document.getElementById("submitButton");

const sliders = ["experience", "skills", "education", "projects", "clarity"];

for (const id of sliders) {
  const slider = document.getElementById(id);
  const output = document.getElementById(`${id}Value`);

  slider.addEventListener("input", () => {
    output.textContent = slider.value;
  });
}

function getRecommendation(score) {
  if (score >= 85) return "Strongly Recommend";
  if (score >= 70) return "Recommend";
  if (score >= 55) return "Consider with Review";
  return "Not Recommended";
}

function setStatus(message, isError = false) {
  if (!message) {
    statusEl.classList.add("hidden");
    statusEl.classList.remove("error");
    statusEl.textContent = "";
    return;
  }

  statusEl.classList.remove("hidden");
  statusEl.classList.toggle("error", isError);
  statusEl.textContent = message;
}

function safeScore(value, fallback) {
  const number = Number(value);
  if (Number.isNaN(number)) return fallback;
  return Math.min(10, Math.max(0, Math.round(number)));
}

function parseAiJson(text) {
  try {
    return JSON.parse(text);
  } catch (_error) {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("AI response was not valid JSON.");
    }
    return JSON.parse(jsonMatch[0]);
  }
}

async function scoreCvWithAI({ apiKey, role, candidateName, cvText, notes }) {
  const prompt = [
    "You are an expert recruiter.",
    "Review the candidate CV and return strict JSON only.",
    "Provide scores from 0 to 10 for these keys:",
    "experience, skills, education, projects, clarity.",
    "Also include keys: recommendation (string), summary (string), and final_score (0-100 number).",
    "Scoring should be objective and aligned to role fit.",
    `Candidate Name: ${candidateName}`,
    `Role Applied: ${role}`,
    `Recruiter Notes: ${notes || "None"}`,
    "CV Content:",
    cvText
  ].join("\n");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      input: prompt,
      temperature: 0.2,
      max_output_tokens: 350
    })
  });

  if (!response.ok) {
    throw new Error(`AI request failed (${response.status}).`);
  }

  const payload = await response.json();
  const textFromOutput = payload.output_text
    || payload.output?.flatMap((item) => item.content || []).find((item) => item.type === "output_text")?.text;

  if (!textFromOutput) {
    throw new Error("AI did not return readable text output.");
  }

  return parseAiJson(textFromOutput);
}

function calculateScoreFromSliders() {
  const totalTenScale = sliders.reduce((sum, id) => {
    const value = Number(document.getElementById(id).value);
    return sum + value;
  }, 0);

  return Math.round((totalTenScale / (sliders.length * 10)) * 100);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("candidateName").value.trim();
  const role = document.getElementById("role").value.trim();
  const notes = document.getElementById("notes").value.trim();
  const apiKey = document.getElementById("apiKey").value.trim();
  const cvFile = document.getElementById("cvFile").files[0];

  if (!cvFile) {
    setStatus("Please upload a CV file.", true);
    return;
  }

  if (!apiKey) {
    setStatus("Please enter an OpenAI API key to run AI CV review.", true);
    return;
  }

  submitButton.disabled = true;
  setStatus("Reviewing CV with AI. Please wait...");

  try {
    const unsupportedExtPattern = /\.(pdf|doc|docx)$/i;
    if (unsupportedExtPattern.test(cvFile.name)) {
      throw new Error("PDF/DOC uploads need text extraction first. Please upload the CV as TXT/MD/RTF.");
    }

    const cvText = (await cvFile.text()).trim();
    if (cvText.length < 40) {
      throw new Error("Uploaded CV content is too short to review.");
    }

    const aiResult = await scoreCvWithAI({
      apiKey,
      role,
      candidateName: name,
      cvText,
      notes
    });

    for (const id of sliders) {
      const scoreValue = safeScore(aiResult[id], Number(document.getElementById(id).value));
      document.getElementById(id).value = String(scoreValue);
      document.getElementById(`${id}Value`).textContent = String(scoreValue);
    }

    const fallbackScore = calculateScoreFromSliders();
    const score = Math.min(
      100,
      Math.max(0, Math.round(Number(aiResult.final_score) || fallbackScore))
    );
    const recommendation = aiResult.recommendation?.trim() || getRecommendation(score);
    const summary = aiResult.summary?.trim();

    document.getElementById("resultName").textContent = name;
    document.getElementById("resultRole").textContent = role;
    document.getElementById("resultScore").textContent = String(score);
    document.getElementById("resultRecommendation").textContent = recommendation;
    document.getElementById("resultNotes").textContent = summary || notes || "No additional notes.";

    resultSection.classList.remove("hidden");
    setStatus("AI CV scoring complete.");
    resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    setStatus(error.message || "Failed to analyze CV with AI.", true);
  } finally {
    submitButton.disabled = false;
  }
});

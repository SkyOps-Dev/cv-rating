const form = document.getElementById("rating-form");
const resultSection = document.getElementById("result");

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

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = document.getElementById("candidateName").value.trim();
  const role = document.getElementById("role").value.trim();
  const notes = document.getElementById("notes").value.trim();

  const totalTenScale = sliders.reduce((sum, id) => {
    const value = Number(document.getElementById(id).value);
    return sum + value;
  }, 0);

  const score = Math.round((totalTenScale / (sliders.length * 10)) * 100);
  const recommendation = getRecommendation(score);

  document.getElementById("resultName").textContent = name;
  document.getElementById("resultRole").textContent = role;
  document.getElementById("resultScore").textContent = String(score);
  document.getElementById("resultRecommendation").textContent = recommendation;
  document.getElementById("resultNotes").textContent = notes || "No additional notes.";

  resultSection.classList.remove("hidden");
  resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
});

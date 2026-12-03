export function createLessonController({ state, onUnlock }) {
  const learningForm = document.getElementById("learning-form");
  const learningPanel = document.getElementById("learning-panel");
  const lessonCard = document.getElementById("lesson-card");
  function showLearningError(message) { document.getElementById("learning-status").textContent = message || "The AI could not answer. Check the internet and try again."; }
  function answerLesson(index) {
    if (!state.lesson || state.gameUnlocked) return;
    const feedback = document.getElementById("learning-feedback");
    if (index !== state.lesson.answerIndex) { feedback.textContent = "Not quite yet. Try another answer."; feedback.className = "learning-feedback wrong"; return; }
    state.gameUnlocked = true;
    onUnlock(state.lesson);
    feedback.textContent = "Correct! The valley is unlocked. Use WASD, Q/E, or drag to explore.";
    feedback.className = "learning-feedback correct";
    learningPanel.classList.add("hidden");
  }
  function showLesson(lesson) {
    state.lesson = lesson;
    document.getElementById("lesson-title").textContent = lesson.quest || "Your learning quest";
    document.getElementById("lesson-text").textContent = lesson.lesson || "Read this short idea, then answer the quest below.";
    document.getElementById("lesson-question").textContent = lesson.question;
    const choices = document.getElementById("lesson-choices");
    choices.innerHTML = "";
    lesson.choices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lesson-choice";
      button.textContent = choice;
      button.addEventListener("click", () => answerLesson(index));
      choices.appendChild(button);
    });
    lessonCard.classList.remove("hidden");
  }
  learningForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const subject = document.getElementById("subject-input").value.trim();
    if (!subject) return;
    const askButton = document.getElementById("ask-button");
    askButton.disabled = true;
    document.getElementById("learning-status").textContent = "Thinking…";
    document.getElementById("learning-feedback").textContent = "";
    try {
      const response = await fetch("/api/learn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || "The AI could not answer. Check the internet and try again.");
      document.getElementById("learning-status").textContent = "Read the lesson and answer the quest to unlock your topic mod.";
      showLesson(data);
    } catch (error) { showLearningError(error.message); }
    finally { askButton.disabled = false; }
  });
}

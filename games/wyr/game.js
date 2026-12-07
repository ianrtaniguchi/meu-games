(() => {
  "use strict";

  const questions = window.WYR_QUESTIONS;
  const elements = {
    count: document.getElementById("question-count"),
    question: document.getElementById("question"),
    optionA: document.getElementById("option-a"),
    optionAText: document.getElementById("option-a-text"),
    optionAMark: document.getElementById("option-a-mark"),
    optionB: document.getElementById("option-b"),
    optionBText: document.getElementById("option-b-text"),
    optionBMark: document.getElementById("option-b-mark"),
    results: document.getElementById("results"),
    resultALabel: document.getElementById("result-a-label"),
    resultAPercent: document.getElementById("result-a-percent"),
    resultABar: document.getElementById("result-a-bar"),
    resultAFill: document.getElementById("result-a-fill"),
    resultBLabel: document.getElementById("result-b-label"),
    resultBPercent: document.getElementById("result-b-percent"),
    resultBBar: document.getElementById("result-b-bar"),
    resultBFill: document.getElementById("result-b-fill"),
    next: document.getElementById("next-question"),
    language: document.getElementById("language-toggle"),
    title: document.getElementById("page-title"),
    back: document.getElementById("back-link"),
    headerNote: document.getElementById("header-note"),
    instructions: document.getElementById("instructions")
  };
  const text = {
    pt: {
      title: "Você prefere?",
      header: "Escolhas impossíveis, só que divertidas",
      back: "← Voltar ao menu",
      question: "Pergunta",
      of: "de",
      questionPrompt: "Qual você escolheria?",
      results: "Resultados dos votos",
      chosen: "Sua escolha: ",
      next: "Próxima pergunta",
      instructions: "Teclado: 1 ou A para escolher a opção A · 2 ou B para escolher B · Enter para próxima pergunta",
      switchLanguage: "Switch to English"
    },
    en: {
      title: "Would you rather?",
      header: "Impossible choices, just for fun",
      back: "← Back to menu",
      question: "Question",
      of: "of",
      questionPrompt: "Which would you choose?",
      results: "Vote results",
      chosen: "Your pick: ",
      next: "Next question",
      instructions: "Keyboard: 1 or A to pick option A · 2 or B to pick B · Enter for the next question",
      switchLanguage: "Mudar para português"
    }
  };
  let language = TGCommon.getLanguage();
  let questionOrder = [];
  let questionIndex = 0;
  let selected = null;

  function shuffleQuestions() {
    questionOrder = questions.map((question) => question.id);
    for (let index = questionOrder.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [questionOrder[index], questionOrder[swapIndex]] =
        [questionOrder[swapIndex], questionOrder[index]];
    }
    questionIndex = 0;
  }

  function currentQuestion() {
    return questions.find((question) => question.id === questionOrder[questionIndex]);
  }

  function currentOptions() {
    return currentQuestion()[language];
  }

  function setLanguage(nextLanguage) {
    language = TGCommon.setLanguage(nextLanguage);
    document.documentElement.lang = language === "en" ? "en" : "pt-BR";
    render();
  }

  function setOptionState(button, mark, isSelected, option) {
    button.classList.toggle("chosen", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
    button.disabled = selected !== null;
    mark.hidden = !isSelected;
    mark.textContent = isSelected ? `${text[language].chosen}${option}` : "";
  }

  function showResults() {
    const question = currentQuestion();
    const options = currentOptions();
    const percentA = Math.max(0, Math.min(100, Math.round(question.popA)));
    const percentB = 100 - percentA;
    elements.results.hidden = false;
    elements.results.setAttribute("aria-label", text[language].results);
    elements.resultALabel.textContent = options.a;
    elements.resultAPercent.textContent = `${percentA}%`;
    elements.resultABar.setAttribute("aria-label", options.a);
    elements.resultABar.setAttribute("aria-valuenow", String(percentA));
    elements.resultBLabel.textContent = options.b;
    elements.resultBPercent.textContent = `${percentB}%`;
    elements.resultBBar.setAttribute("aria-label", options.b);
    elements.resultBBar.setAttribute("aria-valuenow", String(percentB));

    requestAnimationFrame(() => {
      elements.resultAFill.style.transform = `scaleX(${percentA / 100})`;
      elements.resultBFill.style.transform = `scaleX(${percentB / 100})`;
    });
  }

  function choose(option) {
    if (selected !== null) return;
    selected = option;
    const options = currentOptions();
    setOptionState(elements.optionA, elements.optionAMark, option === "a", options.a);
    setOptionState(elements.optionB, elements.optionBMark, option === "b", options.b);
    showResults();
    elements.next.hidden = false;
  }

  function nextQuestion() {
    if (selected === null) return;
    questionIndex += 1;
    if (questionIndex >= questionOrder.length) shuffleQuestions();
    selected = null;
    render();
    elements.question.focus();
  }

  function render() {
    const copy = text[language];
    const question = currentQuestion();
    const options = question[language];
    document.title = `${copy.title} — Taniguchi Games`;
    elements.title.textContent = copy.title;
    elements.headerNote.textContent = copy.header;
    elements.back.textContent = copy.back;
    elements.language.setAttribute("aria-label", copy.switchLanguage);
    elements.count.textContent = `${copy.question} ${questionIndex + 1} ${copy.of} ${questions.length}`;
    elements.question.textContent = copy.questionPrompt;
    elements.optionAText.textContent = options.a;
    elements.optionBText.textContent = options.b;
    elements.instructions.textContent = copy.instructions;
    elements.next.textContent = copy.next;
    elements.next.hidden = selected === null;
    elements.results.hidden = selected === null;

    setOptionState(elements.optionA, elements.optionAMark, selected === "a", options.a);
    setOptionState(elements.optionB, elements.optionBMark, selected === "b", options.b);
    if (selected !== null) {
      showResults();
    } else {
      elements.resultAFill.style.transform = "scaleX(0)";
      elements.resultBFill.style.transform = "scaleX(0)";
    }
  }

  elements.optionA.addEventListener("click", () => choose("a"));
  elements.optionB.addEventListener("click", () => choose("b"));
  elements.next.addEventListener("click", nextQuestion);
  elements.language.addEventListener("click", () => {
    setLanguage(language === "pt" ? "en" : "pt");
  });

  document.addEventListener("keydown", (event) => {
    const activeElement = document.activeElement;
    if (activeElement && activeElement.closest("input, select, textarea")) return;
    const key = event.key.toLowerCase();
    if (key === "1" || key === "a") {
      event.preventDefault();
      choose("a");
    } else if (key === "2" || key === "b") {
      event.preventDefault();
      choose("b");
    } else if (
      key === "enter" &&
      selected !== null &&
      !(activeElement && activeElement.closest("button, a"))
    ) {
      event.preventDefault();
      nextQuestion();
    }
  });

  shuffleQuestions();
  document.documentElement.lang = language === "en" ? "en" : "pt-BR";
  render();
})();

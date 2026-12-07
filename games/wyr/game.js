(() => {
  "use strict";

  const questions = window.WYR_QUESTIONS;
  const elements = {
    count: document.getElementById("question-count"),
    progress: document.getElementById("question-progress"),
    question: document.getElementById("question"),
    optionA: document.getElementById("option-a"),
    optionACard: document.getElementById("option-a-card"),
    optionAText: document.getElementById("option-a-text"),
    optionAMark: document.getElementById("option-a-mark"),
    resultA: document.getElementById("result-a"),
    optionB: document.getElementById("option-b"),
    optionBCard: document.getElementById("option-b-card"),
    optionBText: document.getElementById("option-b-text"),
    optionBMark: document.getElementById("option-b-mark"),
    results: document.getElementById("results"),
    resultAPercent: document.getElementById("result-a-percent"),
    resultABar: document.getElementById("result-a-bar"),
    resultAFill: document.getElementById("result-a-fill"),
    resultB: document.getElementById("result-b"),
    resultBPercent: document.getElementById("result-b-percent"),
    resultBBar: document.getElementById("result-b-bar"),
    resultBFill: document.getElementById("result-b-fill"),
    next: document.getElementById("next-question"),
    nextRow: document.getElementById("next-row"),
    language: document.getElementById("language-toggle"),
    title: document.getElementById("page-title"),
    back: document.getElementById("back-link"),
    headerNote: document.getElementById("header-note"),
    instructions: document.getElementById("instructions"),
    modePicker: document.getElementById("mode-picker"),
    modeTitle: document.getElementById("mode-title"),
    playSolo: document.getElementById("play-solo"),
    playRoom: document.getElementById("play-room"),
    roomLobby: document.getElementById("room-lobby"),
    roomVoters: document.getElementById("room-voters"),
    roomMessage: document.getElementById("room-message"),
    panel: document.getElementById("wyr-panel")
  };
  const text = {
    pt: {
      title: "VocÃª prefere?",
      header: "Escolhas impossÃ­veis, sÃ³ que divertidas",
      back: "â† Voltar ao menu",
      question: "Pergunta",
      of: "de",
      questionPrompt: "Qual vocÃª escolheria?",
      results: "Resultados dos votos",
      chosen: "Sua escolha",
      next: "PrÃ³xima pergunta",
      instructions: "Teclado: 1 ou A para escolher a opÃ§Ã£o A Â· 2 ou B para escolher B Â· Enter para prÃ³xima pergunta",
      switchLanguage: "Switch to English",
      modeTitle: "Como vocÃª quer jogar?",
      solo: "Jogar sozinho",
      room: "Jogar em sala",
      roomInstructions: "Teclado: 1 ou A para votar A Â· 2 ou B para votar B. O anfitriÃ£o avanÃ§a apÃ³s revelar.",
      votes: "Votos",
      optionA: "A",
      optionB: "B",
      noVotes: "ninguÃ©m",
      roomError: "NÃ£o foi possÃ­vel atualizar a sala."
    },
    en: {
      title: "Would you rather?",
      header: "Impossible choices, just for fun",
      back: "â† Back to menu",
      question: "Question",
      of: "of",
      questionPrompt: "Which would you choose?",
      results: "Vote results",
      chosen: "Your pick",
      next: "Next question",
      instructions: "Keyboard: 1 or A to pick option A Â· 2 or B to pick B Â· Enter for the next question",
      switchLanguage: "Mudar para portuguÃªs",
      modeTitle: "How do you want to play?",
      solo: "Play solo",
      room: "Play in a room",
      roomInstructions: "Keyboard: 1 or A to vote A Â· 2 or B to vote B. The host advances after revealing.",
      votes: "Votes",
      optionA: "A",
      optionB: "B",
      noVotes: "no votes",
      roomError: "Could not update the room."
    }
  };
  let language = TGCommon.getLanguage();
  let questionOrder = [];
  let questionIndex = 0;
  let selected = null;
  let mode = "menu";
  let roomController = null;
  let roomApi = null;
  let roomData = null;
  let selfUid = null;
  let pendingVote = null;
  let revealingQuestion = null;

  function shuffledQuestionOrder() {
    const order = questions.map((question) => question.id);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [order[index], order[swapIndex]] = [order[swapIndex], order[index]];
    }
    return order;
  }

  function shuffleQuestions() {
    questionOrder = shuffledQuestionOrder();
    questionIndex = 0;
  }

  function currentQuestion() {
    if (mode === "room") {
      const roomOrder = roomData?.state?.questionOrder;
      const roomIndex = Number(roomData?.state?.questionIndex || 0);
      const roomQuestion = Array.isArray(roomOrder)
        ? questions.find((question) => question.id === roomOrder[roomIndex])
        : null;
      if (roomQuestion) return roomQuestion;
    }
    return questions.find((question) => question.id === questionOrder[questionIndex]) || questions[0];
  }

  function currentQuestionIndex() {
    return mode === "room" ? Number(roomData?.state?.questionIndex || 0) : questionIndex;
  }

  function currentOptions() {
    return currentQuestion()[language];
  }

  function roomRevealed() {
    return mode === "room" && roomData?.state?.revealed === true;
  }

  function roomChoice() {
    return roomData?.state?.votes?.[selfUid] || pendingVote;
  }

  function hasResults() {
    return mode === "room" ? roomRevealed() : selected !== null;
  }

  function setLanguage(nextLanguage) {
    language = TGCommon.setLanguage(nextLanguage);
    document.documentElement.lang = language === "en" ? "en" : "pt-BR";
    if (roomController) roomController.setLanguage(language);
    render();
  }

  function setOptionState(button, card, mark, feedback, option) {
    const hasVoted = mode === "room" ? roomChoice() !== undefined : selected !== null;
    const choice = mode === "room" ? roomChoice() : selected;
    const isSelected = choice === option;
    button.setAttribute("aria-pressed", String(isSelected));
    button.disabled = mode === "room"
      ? hasVoted || roomRevealed()
      : selected !== null;
    card.classList.toggle("is-chosen", isSelected);
    card.classList.toggle("is-muted", hasVoted && !isSelected);
    feedback.hidden = !hasResults();
    mark.hidden = !hasResults() || !isSelected;
    mark.textContent = isSelected ? text[language].chosen : "";
  }

  function renderRoomResults(question, options) {
    const votes = roomData?.state?.votes || {};
    const entries = Object.entries(votes).filter(([, vote]) => vote === "a" || vote === "b");
    const countA = entries.filter(([, vote]) => vote === "a").length;
    const countB = entries.length - countA;
    const percentA = entries.length ? Math.round((countA / entries.length) * 100) : 0;
    const percentB = entries.length ? 100 - percentA : 0;
    const players = roomData?.players || {};
    const namesA = entries
      .filter(([, vote]) => vote === "a")
      .map(([uid]) => players[uid]?.name || uid);
    const namesB = entries
      .filter(([, vote]) => vote === "b")
      .map(([uid]) => players[uid]?.name || uid);
    elements.roomVoters.textContent =
      `${text[language].votes} (${entries.length}): ${text[language].optionA} â€” ${namesA.join(", ") || text[language].noVotes} Â· ` +
      `${text[language].optionB} â€” ${namesB.join(", ") || text[language].noVotes}`;
    elements.roomVoters.hidden = false;
    return { percentA, percentB, options, question };
  }

  function showResults() {
    const question = currentQuestion();
    const options = currentOptions();
    const result = mode === "room"
      ? renderRoomResults(question, options)
      : {
          percentA: Math.max(0, Math.min(100, Math.round(question.popA))),
          percentB: 100 - Math.max(0, Math.min(100, Math.round(question.popA))),
          options,
          question
        };
    elements.results.setAttribute("aria-label", text[language].results);
    elements.resultAPercent.textContent = `${result.percentA}%`;
    elements.resultABar.setAttribute("aria-label", `${result.options.a}: ${result.percentA}%`);
    elements.resultABar.setAttribute("aria-valuenow", String(result.percentA));
    elements.resultBPercent.textContent = `${result.percentB}%`;
    elements.resultBBar.setAttribute("aria-label", `${result.options.b}: ${result.percentB}%`);
    elements.resultBBar.setAttribute("aria-valuenow", String(result.percentB));

    requestAnimationFrame(() => {
      elements.resultAFill.style.transform = `scaleX(${result.percentA / 100})`;
      elements.resultBFill.style.transform = `scaleX(${result.percentB / 100})`;
    });
  }

  function choose(option) {
    if (mode === "solo") {
      if (selected !== null) return;
      selected = option;
      render();
      elements.next.focus();
      return;
    }
    if (
      mode !== "room" ||
      !roomData ||
      roomData.status !== "playing" ||
      roomRevealed() ||
      roomChoice()
    ) return;

    pendingVote = option;
    render();
    roomApi.submitVote(option).catch((error) => {
      pendingVote = null;
      render();
      elements.roomMessage.textContent = error?.message || text[language].roomError;
      elements.roomMessage.classList.add("is-error");
    });
  }

  function advanceSoloQuestion() {
    if (selected === null) return;
    questionIndex += 1;
    if (questionIndex >= questionOrder.length) shuffleQuestions();
    selected = null;
    render();
    elements.question.focus();
  }

  async function advanceRoomQuestion() {
    if (!roomData || roomData.host !== selfUid || !roomRevealed()) return;
    const nextIndex = currentQuestionIndex() + 1;
    const nextOrder = roomData.state.questionOrder;
    const startsNewRound = nextIndex >= nextOrder.length;
    await roomApi.setRoomState({
      questionOrder: startsNewRound ? shuffledQuestionOrder() : nextOrder,
      questionIndex: startsNewRound ? 0 : nextIndex,
      revealed: false,
      votes: null,
      voted: null
    });
  }

  function maybeRevealRoomResults() {
    if (
      !roomData ||
      roomData.status !== "playing" ||
      roomData.host !== selfUid ||
      roomRevealed()
    ) return;
    const onlineIds = Object.entries(roomData.players || {})
      .filter(([, player]) => player.online === true)
      .map(([uid]) => uid);
    const voted = roomData.state?.voted || {};
    const allVoted = onlineIds.length > 0 && onlineIds.every(
      (uid) => voted[uid] === true
    );
    const key = String(currentQuestionIndex());
    if (!allVoted || revealingQuestion === key) return;
    revealingQuestion = key;
    roomApi.setRoomState({ revealed: true }).catch((error) => {
      elements.roomMessage.textContent = error?.message || text[language].roomError;
      elements.roomMessage.classList.add("is-error");
    });
  }

  function handleRoomChange(room, uid) {
    const previousIndex = roomData?.state?.questionIndex;
    const previousStatus = roomData?.status;
    const previousRevealed = roomRevealed();
    roomData = room;
    selfUid = uid;
    mode = "room";
    if (previousIndex !== roomData?.state?.questionIndex) {
      pendingVote = null;
      revealingQuestion = null;
    }
    elements.modePicker.hidden = true;
    elements.roomLobby.hidden = false;
    elements.panel.hidden = roomData.status !== "playing";
    render();
    if (previousStatus !== "playing" && roomData.status === "playing") {
      elements.optionA.focus();
    } else if (previousIndex !== roomData?.state?.questionIndex && document.activeElement === elements.next) {
      elements.optionA.focus();
    } else if (
      !previousRevealed &&
      roomRevealed() &&
      document.activeElement === document.getElementById("room-reveal") &&
      roomData.host === selfUid
    ) {
      elements.next.focus();
    }
    maybeRevealRoomResults();
  }

  async function openRoomMode() {
    mode = "room";
    elements.modePicker.hidden = true;
    elements.roomLobby.hidden = false;
    elements.panel.hidden = true;
    try {
      if (!roomController) {
        const { mountRoomUI } = await import("../../js/room-ui.js");
        roomApi = await import("../../js/rooms.js");
        roomController = mountRoomUI(elements.roomLobby, {
          gameId: "wyr",
          language,
          onChange: handleRoomChange,
          onStart: async ({ setRoomState, startGame }) => {
            await setRoomState({
              questionOrder: shuffledQuestionOrder(),
              questionIndex: 0,
              revealed: false,
              votes: null,
              voted: null
            });
            await startGame();
          },
          onReveal: ({ setRoomState }) => setRoomState({ revealed: true }),
          onExit: () => {
            roomData = null;
            selfUid = null;
            pendingVote = null;
            revealingQuestion = null;
            mode = "menu";
            elements.roomLobby.hidden = true;
            elements.panel.hidden = true;
            elements.modePicker.hidden = false;
            render();
            elements.playRoom.focus();
          }
        });
      }
      roomController.focus();
    } catch (error) {
      elements.roomMessage.textContent = error?.message || text[language].roomError;
      elements.roomMessage.classList.add("is-error");
    }
  }

  function render() {
    const copy = text[language];
    const question = currentQuestion();
    const options = currentOptions();
    const index = currentQuestionIndex();
    document.title = `${copy.title} â€” Taniguchi Games`;
    elements.title.textContent = copy.title;
    elements.headerNote.textContent = copy.header;
    elements.back.textContent = copy.back;
    elements.language.setAttribute("aria-label", copy.switchLanguage);
    elements.language.dataset.current = language;
    elements.language.querySelectorAll("[data-language]").forEach((choice) => {
      choice.classList.toggle("active", choice.dataset.language === language);
    });
    elements.modeTitle.textContent = copy.modeTitle;
    elements.playSolo.textContent = copy.solo;
    elements.playRoom.textContent = copy.room;
    elements.count.textContent = `${copy.question} ${index + 1} ${copy.of} ${questions.length}`;
    elements.progress.style.transform = `scaleX(${(index + 1) / questions.length})`;
    elements.question.textContent = copy.questionPrompt;
    elements.optionAText.textContent = options.a;
    elements.optionBText.textContent = options.b;
    elements.instructions.textContent = mode === "room" ? copy.roomInstructions : copy.instructions;
    elements.next.textContent = copy.next;
    elements.nextRow.hidden = mode === "room"
      ? !roomRevealed() || roomData?.host !== selfUid
      : selected === null;

    setOptionState(
      elements.optionA,
      elements.optionACard,
      elements.optionAMark,
      elements.resultA,
      "a"
    );
    setOptionState(
      elements.optionB,
      elements.optionBCard,
      elements.optionBMark,
      elements.resultB,
      "b"
    );
    if (hasResults()) {
      showResults();
    } else {
      elements.roomVoters.hidden = true;
      elements.resultAFill.style.transform = "scaleX(0)";
      elements.resultBFill.style.transform = "scaleX(0)";
      elements.resultAPercent.textContent = "";
      elements.resultBPercent.textContent = "";
    }
  }

  elements.playSolo.addEventListener("click", () => {
    mode = "solo";
    selected = null;
    shuffleQuestions();
    elements.modePicker.hidden = true;
    elements.panel.hidden = false;
    render();
    elements.question.focus();
  });
  elements.playRoom.addEventListener("click", openRoomMode);
  elements.optionA.addEventListener("click", () => choose("a"));
  elements.optionB.addEventListener("click", () => choose("b"));
  elements.next.addEventListener("click", () => {
    if (mode === "room") {
      advanceRoomQuestion().catch((error) => {
        elements.roomMessage.textContent = error?.message || text[language].roomError;
        elements.roomMessage.classList.add("is-error");
      });
    } else {
      advanceSoloQuestion();
    }
  });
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
      (mode === "room" ? roomRevealed() && roomData?.host === selfUid : selected !== null) &&
      !(activeElement && activeElement.closest("button, a"))
    ) {
      event.preventDefault();
      if (mode === "room") {
        advanceRoomQuestion().catch((error) => {
          elements.roomMessage.textContent = error?.message || text[language].roomError;
          elements.roomMessage.classList.add("is-error");
        });
      } else {
        advanceSoloQuestion();
      }
    }
  });

  shuffleQuestions();
  document.documentElement.lang = language === "en" ? "en" : "pt-BR";
  render();
})();

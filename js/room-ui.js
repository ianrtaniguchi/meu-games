import {
  createRoom,
  joinRoom,
  leaveRoom,
  onRoomChange,
  setRoomState,
  startGame
} from "./rooms.js";

const COPY = {
  pt: {
    title: "Jogar em sala",
    name: "Seu nome",
    namePlaceholder: "1 a 16 caracteres",
    create: "Criar sala",
    code: "Código da sala",
    codePlaceholder: "Ex.: A2BC",
    join: "Entrar com código",
    copy: "Copiar",
    players: "Jogadores",
    online: "Online",
    offline: "Offline",
    host: "Anfitrião",
    start: "Iniciar",
    reveal: "Revelar",
    leave: "Sair",
    waiting: "Aguardando jogadores...",
    copied: "Código copiado.",
    copyFailed: "Não foi possível copiar o código.",
    roomError: "Não foi possível atualizar a sala."
  },
  en: {
    title: "Play in a room",
    name: "Your name",
    namePlaceholder: "1 to 16 characters",
    create: "Create room",
    code: "Room code",
    codePlaceholder: "e.g. A2BC",
    join: "Join with code",
    copy: "Copy",
    players: "Players",
    online: "Online",
    offline: "Offline",
    host: "Host",
    start: "Start",
    reveal: "Reveal",
    leave: "Leave",
    waiting: "Waiting for players...",
    copied: "Code copied.",
    copyFailed: "Could not copy the code.",
    roomError: "Could not update the room."
  }
};

export function mountRoomUI(root, options = {}) {
  const elements = {
    title: root.querySelector("#room-title"),
    nameLabel: root.querySelector("#room-name-label"),
    name: root.querySelector("#room-player-name"),
    create: root.querySelector("#room-create"),
    codeLabel: root.querySelector("#room-code-label"),
    codeInput: root.querySelector("#room-code-input"),
    join: root.querySelector("#room-join"),
    forms: root.querySelector("#room-forms"),
    message: root.querySelector("#room-message"),
    details: root.querySelector("#room-details"),
    code: root.querySelector("#room-code"),
    codeCaption: root.querySelector("#room-code-caption"),
    copy: root.querySelector("#room-copy"),
    playersTitle: root.querySelector("#room-players-title"),
    players: root.querySelector("#room-players"),
    start: root.querySelector("#room-start"),
    reveal: root.querySelector("#room-reveal"),
    leave: root.querySelector("#room-leave")
  };
  let language = "pt";
  let room = null;
  let selfUid = null;
  let unsubscribe = null;
  let busy = false;
  let mismatchHandling = false;
  let roomWasFocused = false;

  function setMessage(message, isError = false) {
    elements.message.textContent = message;
    elements.message.classList.toggle("is-error", isError);
  }

  function setLanguage(nextLanguage) {
    language = nextLanguage === "en" ? "en" : "pt";
    const copy = COPY[language];
    elements.title.textContent = copy.title;
    elements.nameLabel.textContent = copy.name;
    elements.name.placeholder = copy.namePlaceholder;
    elements.create.textContent = copy.create;
    elements.codeLabel.textContent = copy.code;
    elements.codeInput.placeholder = copy.codePlaceholder;
    elements.join.textContent = copy.join;
    elements.codeCaption.textContent = copy.code;
    elements.copy.textContent = copy.copy;
    elements.playersTitle.textContent = copy.players;
    elements.start.textContent = copy.start;
    elements.reveal.textContent = copy.reveal;
    elements.leave.textContent = copy.leave;
    renderPlayers();
  }

  function renderPlayers() {
    const copy = COPY[language];
    elements.players.replaceChildren();
    if (!room || !room.players) return;
    Object.entries(room.players)
      .sort((left, right) => Number(left[1].joinedAt) - Number(right[1].joinedAt))
      .forEach(([uid, player]) => {
        const item = document.createElement("li");
        const name = document.createElement("span");
        const badges = document.createElement("span");
        const presence = document.createElement("span");
        name.className = "room-player-name";
        name.textContent = player.name;
        badges.className = "room-player-badges";
        if (uid === room.host) {
          const hostBadge = document.createElement("span");
          hostBadge.className = "room-badge room-badge-host";
          hostBadge.textContent = copy.host;
          badges.append(hostBadge);
        }
        presence.className = `room-presence${player.online ? " is-online" : ""}`;
        presence.textContent = player.online ? copy.online : copy.offline;
        presence.setAttribute("aria-label", presence.textContent);
        item.append(name, badges, presence);
        elements.players.append(item);
      });
  }

  function renderRoom() {
    elements.forms.hidden = Boolean(room);
    elements.details.hidden = !room;
    if (!room) {
      elements.start.hidden = true;
      elements.reveal.hidden = true;
      elements.leave.hidden = true;
      return;
    }

    elements.code.textContent = activeCode;
    elements.start.hidden = room.status !== "lobby" || selfUid !== room.host;
    elements.reveal.hidden =
      room.status !== "playing" || room.state?.revealed === true || selfUid !== room.host;
    elements.leave.hidden = false;
    renderPlayers();
  }

  let activeCode = "";

  async function watchRoom(code) {
    if (unsubscribe) unsubscribe();
    activeCode = code;
    setMessage(COPY[language].waiting);
    unsubscribe = await onRoomChange((nextRoom, uid) => {
      if (nextRoom && options.gameId && nextRoom.game !== options.gameId) {
        if (mismatchHandling) return;
        mismatchHandling = true;
        setMessage("Este código pertence a outro jogo.", true);
        leaveRoom().then(() => {
          if (unsubscribe) unsubscribe();
          unsubscribe = null;
          room = null;
          selfUid = null;
          activeCode = "";
          mismatchHandling = false;
          roomWasFocused = false;
          renderRoom();
        }).catch((error) => {
          mismatchHandling = false;
          setMessage(error?.message || COPY[language].roomError, true);
        });
        return;
      }
      room = nextRoom;
      selfUid = uid;
      renderRoom();
      if (typeof options.onChange === "function") options.onChange(room, selfUid);
      if (room && !roomWasFocused) {
        roomWasFocused = true;
        if (room.status === "lobby") {
          (selfUid === room.host ? elements.start : elements.copy).focus();
        }
      }
      if (room) setMessage("");
    }, (error) => {
      setMessage(error?.message || COPY[language].roomError, true);
    });
  }

  async function runRoomAction(action) {
    if (busy) return;
    busy = true;
    elements.create.disabled = true;
    elements.join.disabled = true;
    setMessage(COPY[language].waiting);
    try {
      const code = await action();
      await watchRoom(code);
    } catch (error) {
      setMessage(error?.message || COPY[language].roomError, true);
    } finally {
      busy = false;
      elements.create.disabled = false;
      elements.join.disabled = false;
    }
  }

  elements.create.addEventListener("click", () => {
    runRoomAction(() => createRoom(
      options.gameId || "game",
      elements.name.value,
      { maxPlayers: options.maxPlayers }
    ));
  });
  elements.join.addEventListener("click", () => {
    runRoomAction(() => joinRoom(elements.codeInput.value, elements.name.value));
  });
  elements.codeInput.addEventListener("input", () => {
    elements.codeInput.value = elements.codeInput.value
      .toUpperCase()
      .replace(/[^A-HJ-NP-Z2-9]/g, "")
      .slice(0, 4);
  });
  elements.copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setMessage(COPY[language].copied);
    } catch (error) {
      setMessage(COPY[language].copyFailed, true);
    }
  });
  elements.start.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    try {
      if (typeof options.onStart === "function") {
        await options.onStart({ room, setRoomState, startGame });
      } else {
        await startGame();
      }
    } catch (error) {
      setMessage(error?.message || COPY[language].roomError, true);
    } finally {
      busy = false;
    }
  });
  elements.reveal.addEventListener("click", async () => {
    if (busy || typeof options.onReveal !== "function") return;
    busy = true;
    try {
      await options.onReveal({ room, setRoomState });
    } catch (error) {
      setMessage(error?.message || COPY[language].roomError, true);
    } finally {
      busy = false;
    }
  });
  elements.leave.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    elements.leave.disabled = true;
    try {
      await leaveRoom();
      if (unsubscribe) unsubscribe();
      unsubscribe = null;
      room = null;
      selfUid = null;
      activeCode = "";
      roomWasFocused = false;
      renderRoom();
      setMessage("");
      if (typeof options.onExit === "function") options.onExit();
      else elements.name.focus();
    } catch (error) {
      setMessage(error?.message || COPY[language].roomError, true);
    } finally {
      busy = false;
      elements.leave.disabled = false;
    }
  });

  setLanguage(options.language);
  renderRoom();
  elements.name.focus();
  return {
    setLanguage,
    watchRoom,
    focus() {
      elements.name.focus();
    }
  };
}

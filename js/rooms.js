import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  set,
  update
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { auth, db, requireUser } from "./firebase.js";

const ROOM_CODE_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 4;
const MAX_CREATE_ATTEMPTS = 100;
const LOBBY_MAX_AGE_MS = 2 * 60 * 60 * 1000;

// roomDirectory publishes only the metadata needed to validate a join request.
let activeRoomCode = null;
let latestRoom = null;

function roomPath(code) {
  return `rooms/${code}`;
}

function validateName(playerName) {
  const name = typeof playerName === "string" ? playerName.trim() : "";
  if (name.length < 1 || name.length > 16) {
    throw new Error("O nome deve ter de 1 a 16 caracteres.");
  }
  return name;
}

function validateCode(code) {
  const normalized = typeof code === "string" ? code.trim().toUpperCase() : "";
  if (!new RegExp(`^[${ROOM_CODE_CHARACTERS}]{${ROOM_CODE_LENGTH}}$`).test(normalized)) {
    throw new Error("O código deve ter 4 letras ou números válidos.");
  }
  return normalized;
}

function createCode() {
  let code = "";
  for (let index = 0; index < ROOM_CODE_LENGTH; index += 1) {
    code += ROOM_CODE_CHARACTERS[
      Math.floor(Math.random() * ROOM_CODE_CHARACTERS.length)
    ];
  }
  return code;
}

function validateMaxPlayers(maxPlayers) {
  const maximum = maxPlayers === undefined ? 8 : Number(maxPlayers);
  if (!Number.isInteger(maximum) || maximum < 2 || maximum > 16) {
    throw new Error("A sala deve aceitar de 2 a 16 jogadores.");
  }
  return maximum;
}

function directoryPath(code) {
  return `roomDirectory/${code}`;
}

async function setPresence(code, uid) {
  const playerRef = ref(db, `${roomPath(code)}/players/${uid}`);
  await onDisconnect(playerRef).update({ online: false });
  await update(playerRef, { online: true });
}

async function startWatchingPresence(code, uid) {
  try {
    await setPresence(code, uid);
  } catch (error) {
    const playerRef = ref(db, `${roomPath(code)}/players/${uid}`);
    await onDisconnect(playerRef).cancel();
    await remove(playerRef);
    activeRoomCode = null;
    throw error;
  }
}

export async function createRoom(gameId, playerName, options = {}) {
  const user = await requireUser();
  const name = validateName(playerName);
  const maximum = validateMaxPlayers(options.maxPlayers);
  const game = typeof gameId === "string" ? gameId.trim() : "";
  if (!/^[a-z0-9-]{1,32}$/.test(game)) {
    throw new Error("O identificador do jogo é inválido.");
  }

  const joinedAt = Date.now();

  for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt += 1) {
    const candidate = createCode();
    const directoryRef = ref(db, directoryPath(candidate));
    if ((await get(directoryRef)).exists()) continue;
    const roomRef = ref(db, roomPath(candidate));
    const newRoom = {
      game,
      host: user.uid,
      status: "lobby",
      createdAt: joinedAt,
      maxPlayers: maximum,
      players: {
        [user.uid]: { name, joinedAt, online: false }
      },
      state: {
        questionOrder: [],
        questionIndex: 0,
        revealed: false
      },
      private: {}
    };
    let transaction;
    try {
      transaction = await runTransaction(roomRef, (currentRoom) => {
        if (currentRoom !== null) return;
        return newRoom;
      }, { applyLocally: false });
    } catch (error) {
      if (error.code === "PERMISSION_DENIED" || error.code === "permission_denied") continue;
      throw error;
    }
    if (!transaction.committed) continue;

    activeRoomCode = candidate;
    try {
      await startWatchingPresence(candidate, user.uid);
      await set(directoryRef, {
        status: "lobby",
        createdAt: joinedAt,
        maxPlayers: maximum
      });
    } catch (error) {
      await onDisconnect(ref(db, `${roomPath(candidate)}/players/${user.uid}`)).cancel();
      if ((await get(directoryRef)).exists()) {
        await update(ref(db), {
          [roomPath(candidate)]: null,
          [directoryPath(candidate)]: null
        });
      } else {
        await remove(roomRef);
      }
      activeRoomCode = null;
      throw error;
    }
    return candidate;
  }

  throw new Error("Não foi possível gerar um código de sala. Tente novamente.");
}

export async function joinRoom(code, playerName) {
  const normalized = validateCode(code);
  const name = validateName(playerName);
  const user = await requireUser();
  const directoryRef = ref(db, directoryPath(normalized));
  const directorySnapshot = await get(directoryRef);
  const directory = directorySnapshot.val();

  if (
    !directory ||
    (directory.status === "lobby" &&
      Date.now() - Number(directory.createdAt) > LOBBY_MAX_AGE_MS)
  ) {
    throw new Error("Sala inexistente.");
  }
  if (directory.status !== "lobby") {
    throw new Error("A sala já foi iniciada.");
  }

  const playerRef = ref(db, `${roomPath(normalized)}/players/${user.uid}`);
  try {
    await set(playerRef, {
      name,
      joinedAt: Date.now(),
      online: false
    });
  } catch (error) {
    const latestDirectory = (await get(directoryRef)).val();
    if (!latestDirectory) throw new Error("Sala inexistente.");
    if (latestDirectory.status !== "lobby") {
      throw new Error("A sala já foi iniciada.");
    }
    if (error.code === "PERMISSION_DENIED" || error.code === "permission_denied") {
      throw new Error("A sala está cheia.");
    }
    throw error;
  }

  activeRoomCode = normalized;
  await startWatchingPresence(normalized, user.uid);
  return normalized;
}

function oldestOnlinePlayer(players, excludedUid) {
  return Object.entries(players || {})
    .filter(([uid, player]) => uid !== excludedUid && player && player.online === true)
    .sort((left, right) => {
      const timeDifference = Number(left[1].joinedAt) - Number(right[1].joinedAt);
      return timeDifference || left[0].localeCompare(right[0]);
    })[0];
}

async function electHostIfNeeded(code, room) {
  if (!room || !room.host || room.players?.[room.host]?.online === true) return;
  const candidate = oldestOnlinePlayer(room.players, null);
  if (!candidate || candidate[0] !== auth.currentUser?.uid) return;

  await runTransaction(ref(db, `${roomPath(code)}/host`), (currentHost) => {
    if (room.players?.[currentHost]?.online === true) return;
    if (room.players?.[candidate[0]]?.online !== true) return;
    return candidate[0];
  }, { applyLocally: false });
}

export function onRoomChange(callback, onError) {
  if (!activeRoomCode) throw new Error("Você não está em uma sala.");
  if (typeof callback !== "function") {
    throw new TypeError("O callback da sala deve ser uma função.");
  }
  if (onError !== undefined && typeof onError !== "function") {
    throw new TypeError("O callback de erro da sala deve ser uma função.");
  }

  const code = activeRoomCode;
  const user = auth.currentUser;
  const reportError = onError || ((error) => console.error("Erro ao atualizar a sala:", error));
  const room = {};
  const loaded = new Set();
  room.state = {};
  const fields = [
    "game",
    "host",
    "status",
    "createdAt",
    "maxPlayers",
    "players",
    "state/questionOrder",
    "state/questionIndex",
    "state/revealed",
    "state/voted"
  ];
  let ownVote;
  let ownVoteLoaded = false;
  let allVotesLoaded = false;
  let unsubscribeAllVotes = null;

  function publishRoom() {
    if (
      loaded.size !== fields.length ||
      !ownVoteLoaded ||
      (room.state.revealed === true && !allVotesLoaded)
    ) return;
    latestRoom = room;
    callback({ ...room, state: { ...room.state } }, user.uid);
    electHostIfNeeded(code, room).catch(reportError);
  }

  const unsubscribers = fields.map((field) => onValue(
    ref(db, `${roomPath(code)}/${field}`),
    (snapshot) => {
      if (field.startsWith("state/")) {
        const stateField = field.slice("state/".length);
        const previousIndex = room.state.questionIndex;
        room.state[stateField] = snapshot.val();
        if (stateField === "questionIndex" && previousIndex !== snapshot.val()) {
          ownVote = undefined;
          room.state.votes = {};
        }
        if (stateField === "revealed") {
          if (snapshot.val() === true && !unsubscribeAllVotes) {
            allVotesLoaded = false;
            unsubscribeAllVotes = onValue(
              ref(db, `${roomPath(code)}/state/votes`),
              (votesSnapshot) => {
                room.state.votes = votesSnapshot.val() || {};
                allVotesLoaded = true;
                publishRoom();
              },
              reportError
            );
          } else if (snapshot.val() !== true) {
            if (unsubscribeAllVotes) unsubscribeAllVotes();
            unsubscribeAllVotes = null;
            allVotesLoaded = false;
            room.state.votes = ownVote === undefined ? {} : { [user.uid]: ownVote };
          }
        }
      } else {
        room[field] = snapshot.val();
      }
      loaded.add(field);
      publishRoom();
    },
    reportError
  ));
  const unsubscribeOwnVote = onValue(
    ref(db, `${roomPath(code)}/state/votes/${user.uid}`),
    (snapshot) => {
      ownVote = snapshot.val() || undefined;
      ownVoteLoaded = true;
      if (room.state.revealed !== true) {
        room.state.votes = ownVote === undefined ? {} : { [user.uid]: ownVote };
      }
      publishRoom();
    },
    reportError
  );

  return () => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribeOwnVote();
    if (unsubscribeAllVotes) unsubscribeAllVotes();
  };
}

function requireActiveRoom() {
  if (!activeRoomCode) throw new Error("Você não está em uma sala.");
  return activeRoomCode;
}

export async function setRoomState(patch) {
  const code = requireActiveRoom();
  const user = await requireUser();
  if (latestRoom?.host !== user.uid) {
    throw new Error("Apenas o anfitrião pode alterar o estado da sala.");
  }
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new TypeError("O estado da sala deve ser um objeto.");
  }
  await update(ref(db, `${roomPath(code)}/state`), patch);
}

export async function submitVote(option) {
  const code = requireActiveRoom();
  const user = await requireUser();
  if (option !== "a" && option !== "b") {
    throw new Error("Escolha a opção A ou B.");
  }
  if (latestRoom?.status !== "playing") {
    throw new Error("A partida ainda não começou.");
  }
  await update(ref(db), {
    [`${roomPath(code)}/state/votes/${user.uid}`]: option,
    [`${roomPath(code)}/state/voted/${user.uid}`]: true
  });
}

export async function startGame() {
  const code = requireActiveRoom();
  const user = await requireUser();
  if (latestRoom?.host !== user.uid) {
    throw new Error("Apenas o anfitrião pode iniciar a partida.");
  }

  const statusRef = ref(db, `${roomPath(code)}/status`);
  const statusSnapshot = await get(statusRef);
  if (statusSnapshot.val() !== "lobby") {
    throw new Error("A sala já foi iniciada.");
  }
  try {
    await update(ref(db), {
      [`${roomPath(code)}/status`]: "playing",
      [`${directoryPath(code)}/status`]: "playing"
    });
  } catch (error) {
    if ((await get(statusRef)).val() === "playing") return;
    throw error;
  }
}

export async function leaveRoom() {
  const code = activeRoomCode;
  if (!code) return;
  const user = await requireUser();
  const playerRef = ref(db, `${roomPath(code)}/players/${user.uid}`);
  const playersSnapshot = await get(ref(db, `${roomPath(code)}/players`));
  const players = playersSnapshot.val() || {};
  const playerIds = Object.keys(players);
  const isSolePlayer = playerIds.length === 1 && playerIds[0] === user.uid;

  await onDisconnect(playerRef).cancel();
  if (isSolePlayer) {
    await update(ref(db), {
      [roomPath(code)]: null,
      [directoryPath(code)]: null
    });
  } else {
    const nextHost = players[user.uid]?.online === true
      ? oldestOnlinePlayer(players, user.uid)
      : null;
    if (players[user.uid] && latestRoom?.host === user.uid && nextHost) {
      await runTransaction(ref(db, `${roomPath(code)}/host`), (host) => {
        if (host !== user.uid) return;
        return nextHost[0];
      }, { applyLocally: false });
    }
    await remove(playerRef);
  }

  activeRoomCode = null;
  latestRoom = null;
}

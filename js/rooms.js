import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  set,
  update
} from "firebase/database";
import { db, requireUid } from "./firebase.js";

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

async function requireCurrentUser(expectedUid) {
  const uid = await requireUid();
  if (expectedUid && uid !== expectedUid) {
    throw new Error("A sess\u00e3o autenticada mudou.");
  }
  return uid;
}

async function updatePlayerCount(code, direction, maximum) {
  const uid = await requireCurrentUser();
  const countRef = ref(db, `${roomPath(code)}/playerCount`);
  await requireCurrentUser(uid);
  const transaction = await runTransaction(countRef, (currentCount) => {
    if (!Number.isInteger(currentCount)) return;
    if (direction > 0 && currentCount >= maximum) return;
    if (direction < 0 && currentCount <= 0) return;
    return currentCount + direction;
  }, { applyLocally: false });
  return {
    committed: transaction.committed,
    count: transaction.snapshot.val()
  };
}

async function setPresence(code, uid) {
  await requireCurrentUser(uid);
  const playerRef = ref(db, `${roomPath(code)}/players/${uid}`);
  await onDisconnect(playerRef).update({ online: false });
  await requireCurrentUser(uid);
  await update(playerRef, { online: true });
}

async function rollbackNewPlayer(uid, playerRef) {
  await requireCurrentUser(uid);
  await onDisconnect(playerRef).cancel();
  await requireCurrentUser(uid);
  await remove(playerRef);
}

export async function createRoom(gameId, playerName, options = {}) {
  const uid = await requireUid();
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
    await requireCurrentUser(uid);
    const reservation = await runTransaction(directoryRef, (currentDirectory) => {
      if (currentDirectory !== null) return;
      return {
        game,
        host: uid,
        status: "creating",
        createdAt: joinedAt,
        maxPlayers: maximum
      };
    }, { applyLocally: false });
    if (!reservation.committed) continue;

    const roomRef = ref(db, roomPath(candidate));
    const newRoom = {
      game,
      host: uid,
      status: "lobby",
      createdAt: joinedAt,
      maxPlayers: maximum,
      players: {
        [uid]: { name, joinedAt, online: false }
      },
      playerCount: 1,
      state: {
        questionOrder: [],
        questionIndex: 0,
        revealed: false
      },
      private: {}
    };
    let roomCreated = false;
    try {
      await requireCurrentUser(uid);
      await set(roomRef, newRoom);
      roomCreated = true;
      await setPresence(candidate, uid);
      await requireCurrentUser(uid);
      await update(directoryRef, { status: "lobby" });
    } catch (error) {
      try {
        await requireCurrentUser(uid);
        await onDisconnect(ref(db, `${roomPath(candidate)}/players/${uid}`)).cancel();
        if (roomCreated) {
          await requireCurrentUser(uid);
          await remove(roomRef);
        }
        await requireCurrentUser(uid);
        await remove(directoryRef);
      } catch (cleanupError) {
        throw new Error(
          `${error.message} (a limpeza da sala também falhou: ${cleanupError.message})`
        );
      }
      throw error;
    }

    activeRoomCode = candidate;
    return candidate;
  }

  throw new Error("Não foi possível gerar um código de sala. Tente novamente.");
}

export async function joinRoom(code, playerName) {
  const normalized = validateCode(code);
  const name = validateName(playerName);
  const uid = await requireUid();
  const directoryRef = ref(db, directoryPath(normalized));
  await requireCurrentUser(uid);
  const directorySnapshot = await get(directoryRef);
  const directory = directorySnapshot.val();
  const isExpired = (room) =>
    Date.now() - Number(room?.createdAt) >= LOBBY_MAX_AGE_MS;

  if (
    !directory ||
    (directory.status === "lobby" && isExpired(directory))
  ) {
    throw new Error("Sala inexistente.");
  }
  if (directory.status === "creating") {
    throw new Error("A sala ainda está sendo criada. Tente novamente em instantes.");
  }
  if (directory.status !== "lobby") {
    throw new Error("A sala já foi iniciada.");
  }

  const playerRef = ref(db, `${roomPath(normalized)}/players/${uid}`);
  await requireCurrentUser(uid);
  const existingPlayer = (await get(playerRef)).exists();
  try {
    await requireCurrentUser(uid);
    await onDisconnect(playerRef).update({ online: false });
    await requireCurrentUser(uid);
    await set(playerRef, {
      name,
      joinedAt: Date.now(),
      online: true
    });
  } catch (error) {
    let cleanupError;
    try {
      await requireCurrentUser(uid);
      await onDisconnect(playerRef).cancel();
    } catch (failure) {
      cleanupError = failure;
    }
    if (error.code === "PERMISSION_DENIED" || error.code === "permission_denied") {
      const cleanupMessage = cleanupError
        ? ` (a limpeza também falhou: ${cleanupError.message})`
        : "";
      throw new Error(
        `O Firebase negou a entrada na sala (permission_denied). Ela pode estar cheia ou fechada; confira também as regras publicadas. Detalhe: ${error.message}${cleanupMessage}`
      );
    }
    if (cleanupError) {
      throw new Error(`${error.message} (a limpeza também falhou: ${cleanupError.message})`);
    }
    throw error;
  }

  if (!existingPlayer) {
    let countUpdated;
    try {
      countUpdated = await updatePlayerCount(
        normalized,
        1,
        Number(directory.maxPlayers)
      );
    } catch (error) {
      let cleanupError;
      try {
        await rollbackNewPlayer(uid, playerRef);
      } catch (failure) {
        cleanupError = failure;
      }
      if (cleanupError) {
        throw new Error(
          `${error.message} (a limpeza também falhou: ${cleanupError.message})`
        );
      }
      throw error;
    }
    if (!countUpdated.committed) {
      try {
        await rollbackNewPlayer(uid, playerRef);
      } catch (cleanupError) {
        throw new Error(
          `Não foi possível reservar uma vaga (${countUpdated.count}); a limpeza também falhou: ${cleanupError.message}`
        );
      }
      if (countUpdated.count >= Number(directory.maxPlayers)) {
        throw new Error("A sala está cheia.");
      }
      throw new Error("Não foi possível atualizar a quantidade de jogadores.");
    }
  }

  activeRoomCode = normalized;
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
  const uid = await requireCurrentUser();
  if (!room || !room.host || room.players?.[room.host]?.online === true) return;
  const candidate = oldestOnlinePlayer(room.players, null);
  if (!candidate || candidate[0] !== uid) return;

  await runTransaction(ref(db, `${roomPath(code)}/host`), (currentHost) => {
    if (room.players?.[currentHost]?.online === true) return;
    if (room.players?.[candidate[0]]?.online !== true) return;
    return candidate[0];
  }, { applyLocally: false });
}

export async function onRoomChange(callback, onError) {
  if (!activeRoomCode) throw new Error("Você não está em uma sala.");
  if (typeof callback !== "function") {
    throw new TypeError("O callback da sala deve ser uma função.");
  }
  if (onError !== undefined && typeof onError !== "function") {
    throw new TypeError("O callback de erro da sala deve ser uma função.");
  }

  const code = activeRoomCode;
  const uid = await requireUid();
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
    callback({ ...room, state: { ...room.state } }, uid);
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
            room.state.votes = ownVote === undefined ? {} : { [uid]: ownVote };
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
    ref(db, `${roomPath(code)}/state/votes/${uid}`),
    (snapshot) => {
      ownVote = snapshot.val() || undefined;
      ownVoteLoaded = true;
      if (room.state.revealed !== true) {
        room.state.votes = ownVote === undefined ? {} : { [uid]: ownVote };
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
  const uid = await requireUid();
  if (latestRoom?.host !== uid) {
    throw new Error("Apenas o anfitrião pode alterar o estado da sala.");
  }
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new TypeError("O estado da sala deve ser um objeto.");
  }
  await requireCurrentUser(uid);
  await update(ref(db, `${roomPath(code)}/state`), patch);
}

export async function submitVote(option) {
  const code = requireActiveRoom();
  const uid = await requireUid();
  if (option !== "a" && option !== "b") {
    throw new Error("Escolha a opção A ou B.");
  }
  if (latestRoom?.status !== "playing") {
    throw new Error("A partida ainda não começou.");
  }
  await requireCurrentUser(uid);
  await update(ref(db), {
    [`${roomPath(code)}/state/votes/${uid}`]: option,
    [`${roomPath(code)}/state/voted/${uid}`]: true
  });
}

export async function startGame() {
  const code = requireActiveRoom();
  const uid = await requireUid();
  if (latestRoom?.host !== uid) {
    throw new Error("Apenas o anfitrião pode iniciar a partida.");
  }

  const statusRef = ref(db, `${roomPath(code)}/status`);
  await requireCurrentUser(uid);
  const statusSnapshot = await get(statusRef);
  if (statusSnapshot.val() !== "lobby") {
    throw new Error("A sala já foi iniciada.");
  }
  await requireCurrentUser(uid);
  await update(ref(db), {
    [`${roomPath(code)}/status`]: "playing",
    [`${directoryPath(code)}/status`]: "playing"
  });
}

export async function leaveRoom() {
  const code = activeRoomCode;
  if (!code) return;
  const uid = await requireUid();
  const playerRef = ref(db, `${roomPath(code)}/players/${uid}`);
  await requireCurrentUser(uid);
  const playersSnapshot = await get(ref(db, `${roomPath(code)}/players`));
  const players = playersSnapshot.val() || {};
  const playerIds = Object.keys(players);
  const isSolePlayer = playerIds.length === 1 && playerIds[0] === uid;

  await requireCurrentUser(uid);
  await onDisconnect(playerRef).cancel();
  if (isSolePlayer) {
    await requireCurrentUser(uid);
    await update(ref(db), {
      [roomPath(code)]: null,
      [directoryPath(code)]: null
    });
  } else {
    const nextHost = players[uid]?.online === true
      ? oldestOnlinePlayer(players, uid)
      : null;
    if (players[uid] && latestRoom?.host === uid && nextHost) {
      await requireCurrentUser(uid);
      await runTransaction(ref(db, `${roomPath(code)}/host`), (host) => {
        if (host !== uid) return;
        return nextHost[0];
      }, { applyLocally: false });
    }
    const countUpdated = await updatePlayerCount(code, -1);
    if (!countUpdated.committed) {
      throw new Error("Não foi possível atualizar a quantidade de jogadores.");
    }
    await requireCurrentUser(uid);
    await remove(playerRef);
  }

  activeRoomCode = null;
  latestRoom = null;
}

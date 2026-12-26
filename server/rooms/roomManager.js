
const rooms = new Map();

function generateRoomCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;

  do {
    code = "";

    for (let i = 0; i < 6; i++) {
      code += characters[
        Math.floor(Math.random() * characters.length)
      ];
    }
  } while (rooms.has(code));

  return code;
}

// CREATE ROOM
export function createRoom(playerName, socketId) {
  const roomCode = generateRoomCode();

  const room = {
    roomCode,
    status: "waiting",
    players: [
      {
        socketId,
        name: playerName,
        role: "host"
      }
    ],
    round: 1,
    scores: {
      player1: 0,
      player2: 0
    }
  };

  rooms.set(roomCode, room);

  return room;
}

// JOIN ROOM
export function joinRoom(roomCode, playerName, socketId) {
  const code = roomCode.trim().toUpperCase();
  const room = rooms.get(code);

  if (!room) {
    return {
      success: false,
      message: "Room not found. Check the room code."
    };
  }

  if (room.players.length >= 2) {
    return {
      success: false,
      message: "This room is already full."
    };
  }

  if (room.status !== "waiting") {
    return {
      success: false,
      message: "This room is no longer accepting players."
    };
  }

  room.players.push({
    socketId,
    name: playerName,
    role: "guest"
  });

  room.status = "ready";

  return {
    success: true,
    room
  };
}

// GET ROOM
export function getRoom(roomCode) {
  return rooms.get(roomCode);
}

// REMOVE PLAYER
export function removePlayer(socketId) {
  for (const [code, room] of rooms.entries()) {
    const playerIndex = room.players.findIndex(
      (player) => player.socketId === socketId
    );

    if (playerIndex === -1) continue;

    const leavingPlayer = room.players[playerIndex];

    room.players.splice(playerIndex, 1);

    if (room.players.length === 0) {
      rooms.delete(code);

      return {
        roomCode: code,
        deleted: true,
        leavingPlayer
      };
    }

    room.players[0].role = "host";
    room.status = "waiting";

    return {
      roomCode: code,
      deleted: false,
      leavingPlayer,
      room
    };
  }

  return null;
}

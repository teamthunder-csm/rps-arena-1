
import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";

import {
  createRoom,
  joinRoom,
  getRoom,
  removePlayer
} from "./rooms/roomManager.js";

import {
  createGameState,
  isValidChoice,
  calculateRound
} from "./game.js";

dotenv.config();

const app = express();
const httpServer = createServer(app);

// ==========================================
// EXPRESS CONFIGURATION
// ==========================================

app.use(cors({ origin: "*" }));
app.use(express.json());

// ==========================================
// SOCKET.IO CONFIGURATION
// ==========================================

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// ==========================================
// PUBLIC ROOM DATA
// ==========================================

function getPublicRoom(room) {
  return {
    roomCode: room.roomCode,
    status: room.status,
    players: room.players.map((player) => ({
      name: player.name,
      role: player.role
    }))
  };
}

// ==========================================
// RESET GAME WHEN A PLAYER LEAVES
// ==========================================

function resetRoomGame(room) {
  room.status = "waiting";
  room.round = 1;
  room.scores = {
    player1: 0,
    player2: 0
  };
  room.game = null;
}

// ==========================================
// API ROUTES
// ==========================================

app.get("/", (req, res) => {
  res.json({
    message: "RPS ARENA server is running!",
    status: "online"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy"
  });
});

// ==========================================
// SOCKET CONNECTION
// ==========================================

io.on("connection", (socket) => {

  console.log("Player connected:", socket.id);

  // ========================================
  // CREATE ROOM
  // ========================================

  socket.on("create_room", (data, callback) => {

    const reply = typeof callback === "function" ? callback : () => {};
    const playerName = String(data?.playerName || "").trim();

    if (playerName.length < 2 || playerName.length > 18) {
      return reply({
        success: false,
        message: "Player name must contain 2–18 characters."
      });
    }

    if (socket.data.roomCode) {
      const existingRoom = getRoom(socket.data.roomCode);

      if (existingRoom) {
        const existingPlayer = existingRoom.players.find(
          (player) => player.socketId === socket.id
        );

        if (existingPlayer) {
          return reply({
            success: true,
            message: "You are already in your room.",
            room: getPublicRoom(existingRoom)
          });
        }
      }

      delete socket.data.roomCode;
      delete socket.data.role;
    }

    const room = createRoom(playerName, socket.id);

    socket.join(room.roomCode);

    socket.data.roomCode = room.roomCode;
    socket.data.role = "host";

    console.log("Room created:", room.roomCode);

    reply({
      success: true,
      message: "Room created successfully!",
      room: getPublicRoom(room)
    });
  });

  // ========================================
  // JOIN ROOM
  // ========================================

  socket.on("join_room", (data, callback) => {

    const reply = typeof callback === "function" ? callback : () => {};

    const playerName = String(data?.playerName || "").trim();
    const roomCode = String(data?.roomCode || "").trim().toUpperCase();

    if (playerName.length < 2 || playerName.length > 18) {
      return reply({
        success: false,
        message: "Player name must contain 2–18 characters."
      });
    }

    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(roomCode)) {
      return reply({
        success: false,
        message: "Enter a valid six-character room code."
      });
    }

    if (socket.data.roomCode) {
      return reply({
        success: false,
        message: "You are already in a room."
      });
    }

    const result = joinRoom(roomCode, playerName, socket.id);

    if (!result.success) {
      return reply(result);
    }

    socket.join(roomCode);

    socket.data.roomCode = roomCode;
    socket.data.role = "guest";

    const publicRoom = getPublicRoom(result.room);

    io.to(roomCode).emit("room_updated", publicRoom);

    console.log(playerName, "joined room:", roomCode);

    reply({
      success: true,
      message: "You joined the room!",
      room: publicRoom
    });
  });

  // ========================================
  // LEAVE ROOM
  // ========================================

  socket.on("leave_room", (callback) => {

    const reply = typeof callback === "function" ? callback : () => {};

    const roomCode = socket.data.roomCode;

    if (!roomCode) {
      return reply({
        success: false,
        message: "You are not currently in a room."
      });
    }

    const result = removePlayer(socket.id);

    socket.leave(roomCode);

    delete socket.data.roomCode;
    delete socket.data.role;

    if (result && !result.deleted) {
      resetRoomGame(result.room);

      io.to(roomCode).emit(
        "room_updated",
        getPublicRoom(result.room)
      );
    }

    console.log("Player left room:", roomCode);

    reply({
      success: true,
      message: "You left the room successfully."
    });
  });

  // ========================================
  // START GAME
  // ========================================

  socket.on("start_game", (callback) => {

    const reply = typeof callback === "function" ? callback : () => {};

    const roomCode = socket.data.roomCode;
    const room = roomCode ? getRoom(roomCode) : null;

    if (!roomCode || !room) {
      return reply({
        success: false,
        message: "Room not found. Please create or join a room again."
      });
    }

    if (socket.data.role !== "host") {
      return reply({
        success: false,
        message: "Only the host can start the game."
      });
    }

    // Prevent duplicate game starts.
    if (room.status === "playing") {
      return reply({
        success: true,
        message: "The game has already started."
      });
    }

    if (room.players.length !== 2 || room.status !== "ready") {
      return reply({
        success: false,
        message: "Wait until both players have joined."
      });
    }

    room.game = createGameState();
    room.status = "playing";
    room.round = 1;
    room.scores = { ...room.game.scores };

    const gameData = {
      roomCode: room.roomCode,
      status: room.status,
      round: room.game.round,
      scores: { ...room.game.scores },
      players: room.players.map((player) => ({
        name: player.name,
        role: player.role
      }))
    };

    io.to(roomCode).emit("game_started", gameData);

    console.log("Game started:", roomCode);

    reply({
      success: true,
      message: "Game started successfully!"
    });
  });

  // ========================================
  // SUBMIT PLAYER CHOICE
  // ========================================

  socket.on("submit_choice", (data, callback) => {

    const reply = typeof callback === "function" ? callback : () => {};

    const roomCode = socket.data.roomCode;
    const room = roomCode ? getRoom(roomCode) : null;

    if (!room || room.status !== "playing" || !room.game) {
      return reply({
        success: false,
        message: "No active game found."
      });
    }

    const player = room.players.find(
      (item) => item.socketId === socket.id
    );

    if (!player) {
      return reply({
        success: false,
        message: "You are not a player in this room."
      });
    }

    const choice = String(data?.choice || "").toLowerCase();

    if (!isValidChoice(choice)) {
      return reply({
        success: false,
        message: "Invalid choice. Select rock, paper, or scissors."
      });
    }

    const game = room.game;

    if (game.roundResult) {
      return reply({
        success: false,
        message: "This round has already finished."
      });
    }

    const playerKey = player.role === "host" ? "player1" : "player2";

    if (game.choices[playerKey]) {
      return reply({
        success: false,
        message: "You have already submitted your choice."
      });
    }

    // Store the choice privately on the server.
    game.choices[playerKey] = choice;

    console.log(
      `${player.name} submitted a choice in ${roomCode}`
    );

    reply({
      success: true,
      message: "Choice submitted. Waiting for the other player."
    });

    // Tell only this player that their choice was received.
    socket.emit("choice_submitted", {
      message: "Choice locked in. Waiting for opponent..."
    });

    const bothPlayersSubmitted =
      Boolean(game.choices.player1) &&
      Boolean(game.choices.player2);

    // Do not reveal either choice before both players submit.
    if (!bothPlayersSubmitted) {
      return;
    }

    // Calculate the result on the server.
    const result = calculateRound(game);

    game.roundResult = result;

    room.round = game.round;
    room.scores = { ...game.scores };

    const resultData = {
      round: result.round,
      player1Choice: result.player1Choice,
      player2Choice: result.player2Choice,
      winner: result.winner,
      scores: { ...result.scores },
      status: result.status,
      matchWinner: result.matchWinner,
      players: room.players.map((item) => ({
        name: item.name,
        role: item.role
      }))
    };

    io.to(roomCode).emit("round_result", resultData);

    console.log("Round completed:", resultData);
  });

  // ========================================
  // NEXT ROUND
  // ========================================

  socket.on("next_round", (callback) => {

    const reply = typeof callback === "function" ? callback : () => {};

    const roomCode = socket.data.roomCode;
    const room = roomCode ? getRoom(roomCode) : null;

    if (!room || room.status !== "playing" || !room.game) {
      return reply({
        success: false,
        message: "No active game found."
      });
    }

    const player = room.players.find(
      (item) => item.socketId === socket.id
    );

    if (!player) {
      return reply({
        success: false,
        message: "You are not a player in this room."
      });
    }

    const game = room.game;

    if (!game.roundResult || game.status === "finished") {
      return reply({
        success: false,
        message: "The next round is not available."
      });
    }

    if (!game.nextRoundReady) {
      game.nextRoundReady = new Set();
    }

    const playerKey = player.role === "host" ? "player1" : "player2";

    if (game.nextRoundReady.has(playerKey)) {
      return reply({
        success: false,
        message: "You are already ready for the next round."
      });
    }

    game.nextRoundReady.add(playerKey);

    reply({
      success: true,
      message: "Waiting for the other player."
    });

    // Both players must be ready before advancing.
    if (game.nextRoundReady.size < 2) {
      socket.emit("waiting_for_next_round", {
        message: "Waiting for your opponent..."
      });

      return;
    }

    game.round++;
    game.choices = {};
    game.roundResult = null;
    game.nextRoundReady.clear();

    room.round = game.round;

    io.to(roomCode).emit("next_round_started", {
      round: game.round,
      scores: { ...game.scores }
    });

    console.log("Next round started:", game.round);
  });

  // ========================================
  // PLAYER DISCONNECTION
  // ========================================

  socket.on("disconnect", () => {

    console.log("Player disconnected:", socket.id);

    const result = removePlayer(socket.id);

    if (result && !result.deleted) {
      resetRoomGame(result.room);

      io.to(result.roomCode).emit(
        "room_updated",
        getPublicRoom(result.room)
      );
    }
  });

});

// ==========================================
// START SERVER
// ==========================================

const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`RPS ARENA server running on port ${PORT}`);
});

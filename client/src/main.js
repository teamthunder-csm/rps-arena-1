
import { gsap } from "gsap";
import { io } from "socket.io-client";
import { createScene } from "./game/scene.js";
import "./style.css";

// ==========================================
// INITIALIZATION
// ==========================================

createScene();

const socket = io(
import.meta.env.VITE_SERVER_URL || "https://rps-arena-suzu.onrender.com"
);

const eventController = new AbortController();
const eventOptions = { signal: eventController.signal };

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    eventController.abort();
    socket.disconnect();
  });
}

// ==========================================
// APPLICATION STATE
// ==========================================

const screens = [
  "home-screen",
  "name-screen",
  "room-options-screen",
  "join-screen",
  "waiting-screen",
  "battle-screen"
];

let playerName = "";
let isCreatingRoom = false;
let gameStarted = false;
let myChoiceSubmitted = false;
let currentRole = null;
let currentPlayers = [];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function getElement(id) {
  return document.getElementById(id);
}

function showScreen(screenId) {
  screens.forEach((id) => {
    getElement(id)?.classList.add("hidden");
  });

  const selectedScreen = getElement(screenId);

  if (!selectedScreen) {
    console.error("Screen not found:", screenId);
    return;
  }

  selectedScreen.classList.remove("hidden");

  gsap.killTweensOf(selectedScreen);

  gsap.fromTo(
    selectedScreen,
    { opacity: 0, y: 20 },
    {
      opacity: 1,
      y: 0,
      duration: 0.5,
      ease: "power2.out",
      clearProps: "transform"
    }
  );
}

function setText(id, value) {
  const element = getElement(id);

  if (element) {
    element.textContent = value;
  }
}

function hideElement(id) {
  getElement(id)?.classList.add("hidden");
}

function showElement(id) {
  getElement(id)?.classList.remove("hidden");
}

function resetBattleUI() {
  myChoiceSubmitted = false;

  hideElement("choice-confirmation");
  hideElement("round-result");
  hideElement("match-result");

  showElement("battle-status");
  showElement("choice-area");

  setText("battle-status", "CHOOSE YOUR MOVE");

  const choices = [
    "rock-choice",
    "paper-choice",
    "scissors-choice"
  ];

  choices.forEach((id) => {
    const button = getElement(id);

    if (button) {
      button.disabled = false;
      button.classList.remove("selected");
    }
  });

  const nextButton = getElement("next-round-button");

  if (nextButton) {
    nextButton.disabled = false;
    nextButton.textContent = "NEXT ROUND →";
  }
}

// ==========================================
// LANDING PAGE ANIMATIONS
// ==========================================

gsap.from(".navbar", {
  y: -30,
  opacity: 0,
  duration: 1,
  ease: "power3.out"
});

gsap.from(".hero-content", {
  y: 35,
  opacity: 0,
  duration: 1,
  delay: 0.3,
  ease: "power3.out"
});

// ==========================================
// SOCKET CONNECTION
// ==========================================

socket.on("connect", () => {
  console.log("Connected to RPS ARENA:", socket.id);
});

socket.on("connect_error", (error) => {
  console.error("Connection failed:", error.message);
});

// ==========================================
// LANDING BUTTONS
// ==========================================

getElement("create-room").addEventListener(
  "click",
  () => showScreen("name-screen"),
  eventOptions
);

getElement("join-room").addEventListener(
  "click",
  () => showScreen("name-screen"),
  eventOptions
);

// ==========================================
// PLAYER REGISTRATION
// ==========================================

getElement("continue-button").addEventListener(
  "click",
  () => {
    const input = getElement("player-name");
    const error = getElement("name-error");

    playerName = input.value.trim();

    if (playerName.length < 2 || playerName.length > 18) {
      error.textContent = "Name must contain 2–18 characters.";
      return;
    }

    error.textContent = "";

    showScreen("room-options-screen");
  },
  eventOptions
);

getElement("player-name").addEventListener(
  "keydown",
  (event) => {
    if (event.key === "Enter") {
      getElement("continue-button").click();
    }
  },
  eventOptions
);

// ==========================================
// BACK NAVIGATION
// ==========================================

getElement("back-home").addEventListener(
  "click",
  () => showScreen("home-screen"),
  eventOptions
);

getElement("back-name").addEventListener(
  "click",
  () => showScreen("name-screen"),
  eventOptions
);

getElement("back-options").addEventListener(
  "click",
  () => showScreen("room-options-screen"),
  eventOptions
);

// ==========================================
// ROOM DISPLAY
// ==========================================

function renderRoom(room) {
  if (!room || !Array.isArray(room.players)) {
    console.error("Invalid room data:", room);
    return;
  }

  setText("display-room-code", room.roomCode);

  const host = room.players.find(
    (player) => player.role === "host"
  );

  const guest = room.players.find(
    (player) => player.role === "guest"
  );

  setText("host-player", host?.name || "Waiting...");
  setText("guest-player", guest?.name || "Waiting...");

  const heading = document.querySelector("#waiting-screen h2");

  const message = getElement("waiting-message");
  const startButton = getElement("start-game-button");
  const guestMessage = getElement("guest-waiting-message");

  if (room.status === "ready") {
    heading.textContent = "BATTLE IS READY!";
    message.textContent = "Both players have joined. Get ready!";

    if (host?.name === playerName) {
      showElement("start-game-button");
      hideElement("guest-waiting-message");
    } else {
      hideElement("start-game-button");
      showElement("guest-waiting-message");
    }
  } else {
    heading.textContent = "WAITING FOR OPPONENT";
    message.textContent = "Waiting for another player to join...";

    hideElement("start-game-button");
    hideElement("guest-waiting-message");

    gameStarted = false;
  }

  startButton.disabled = false;
  startButton.textContent = "START GAME";

  showScreen("waiting-screen");

  console.log("Room displayed:", room.roomCode);
}

// ==========================================
// CREATE ROOM
// ==========================================

const createRoomButton = getElement("create-final");

createRoomButton.addEventListener(
  "click",
  () => {
    if (isCreatingRoom) return;

    if (!playerName) {
      alert("Please enter your name first.");
      showScreen("name-screen");
      return;
    }

    isCreatingRoom = true;

    createRoomButton.disabled = true;
    createRoomButton.textContent = "CREATING ROOM...";

    socket.timeout(5000).emit(
      "create_room",
      { playerName },
      (timeoutError, response) => {
        isCreatingRoom = false;

        createRoomButton.disabled = false;
        createRoomButton.textContent = "CREATE ROOM";

        if (timeoutError) {
          alert("Server did not respond. Please try again.");
          return;
        }

        if (!response?.success) {
          alert(response?.message || "Room creation failed.");
          return;
        }

        gameStarted = false;

        console.log("Room created:", response.room.roomCode);

        renderRoom(response.room);
      }
    );
  },
  eventOptions
);

// ==========================================
// OPEN JOIN SCREEN
// ==========================================

getElement("join-final").addEventListener(
  "click",
  () => {
    setText("join-error", "");
    showScreen("join-screen");
  },
  eventOptions
);

// ==========================================
// JOIN ROOM
// ==========================================

getElement("join-confirm").addEventListener(
  "click",
  () => {
    const code = getElement("room-code").value.trim().toUpperCase();

    const error = getElement("join-error");
    const button = getElement("join-confirm");

    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
      error.textContent = "Enter a valid six-character room code.";
      return;
    }

    error.textContent = "";
    button.disabled = true;

    socket.timeout(5000).emit(
      "join_room",
      {
        playerName,
        roomCode: code
      },
      (timeoutError, response) => {
        button.disabled = false;

        if (timeoutError) {
          error.textContent = "Server did not respond. Try again.";
          return;
        }

        if (!response?.success) {
          error.textContent =
            response?.message || "Unable to join room.";
          return;
        }

        gameStarted = false;

        console.log("Joined room:", response.room.roomCode);

        renderRoom(response.room);
      }
    );
  },
  eventOptions
);

getElement("room-code").addEventListener(
  "keydown",
  (event) => {
    if (event.key === "Enter") {
      getElement("join-confirm").click();
    }
  },
  eventOptions
);

// ==========================================
// LEAVE ROOM
// ==========================================

function leaveCurrentRoom() {
  socket.timeout(5000).emit(
    "leave_room",
    (timeoutError, response) => {
      if (timeoutError) {
        alert("Server did not respond. Please try again.");
        return;
      }

      if (!response?.success) {
        alert(response?.message || "Unable to leave room.");
        return;
      }

      gameStarted = false;
      currentRole = null;
      currentPlayers = [];

      setText("display-room-code", "------");
      setText("host-player", "Waiting...");
      setText("guest-player", "Waiting...");
      setText("waiting-message", "Waiting for another player to join...");

      hideElement("start-game-button");
      hideElement("guest-waiting-message");

      resetBattleUI();

      showScreen("home-screen");

      console.log("Successfully left room.");
    }
  );
}

getElement("leave-room-button").addEventListener(
  "click",
  () => {
    const button = getElement("leave-room-button");

    button.disabled = true;
    button.textContent = "LEAVING...";

    socket.timeout(5000).emit(
      "leave_room",
      (timeoutError, response) => {
        button.disabled = false;
        button.textContent = "LEAVE ROOM";

        if (timeoutError) {
          alert("Server did not respond. Please try again.");
          return;
        }

        if (!response?.success) {
          alert(response?.message || "Unable to leave room.");
          return;
        }

        gameStarted = false;
        currentRole = null;
        currentPlayers = [];

        setText("display-room-code", "------");
        setText("host-player", "Waiting...");
        setText("guest-player", "Waiting...");

        hideElement("start-game-button");
        hideElement("guest-waiting-message");

        showScreen("home-screen");

        console.log("Successfully left room.");
      }
    );
  },
  eventOptions
);

// ==========================================
// START GAME
// ==========================================

getElement("start-game-button").addEventListener(
  "click",
  () => {
    const button = getElement("start-game-button");

    if (gameStarted || button.disabled) return;

    button.disabled = true;
    button.textContent = "STARTING...";

    socket.timeout(5000).emit(
      "start_game",
      (timeoutError, response) => {
        if (timeoutError) {
          button.disabled = false;
          button.textContent = "START GAME";

          alert("Server did not respond. Please try again.");
          return;
        }

        if (!response?.success) {
          if (response?.message?.includes("already started")) {
            button.disabled = true;
            button.textContent = "GAME STARTED";
            return;
          }

          button.disabled = false;
          button.textContent = "START GAME";

          alert(response?.message || "Unable to start game.");
          return;
        }

        console.log("Start request accepted.");
      }
    );
  },
  eventOptions
);

// ==========================================
// UPDATE BATTLE PLAYERS
// ==========================================

function updateBattlePlayers(players) {
  if (!Array.isArray(players)) return;

  currentPlayers = players;

  const host = players.find(
    (player) => player.role === "host"
  );

  const guest = players.find(
    (player) => player.role === "guest"
  );

  setText("battle-host-name", host?.name || "HOST");
  setText("battle-guest-name", guest?.name || "GUEST");
}

// ==========================================
// UPDATE SCOREBOARD
// ==========================================

function updateScoreboard(scores) {
  if (!scores) return;

  setText("host-score", scores.player1 ?? 0);
  setText("guest-score", scores.player2 ?? 0);
}

// ==========================================
// GAME START EVENT
// ==========================================

socket.on("game_started", (gameData) => {
  gameStarted = true;

  const host = gameData.players?.find(
    (player) => player.role === "host"
  );

  const guest = gameData.players?.find(
    (player) => player.role === "guest"
  );

  currentRole = host?.name === playerName ? "host" : "guest";

  updateBattlePlayers(gameData.players);
  updateScoreboard(gameData.scores);

  setText("round-number", String(gameData.round).padStart(2, "0"));

  resetBattleUI();

  showScreen("battle-screen");

  console.log("Battle started:", gameData);
});

// ==========================================
// PLAYER CHOICE
// ==========================================

function submitChoice(choice) {
  if (!gameStarted || myChoiceSubmitted) return;

  if (!["rock", "paper", "scissors"].includes(choice)) {
    return;
  }

  const button = getElement(`${choice}-choice`);

  if (button) {
    button.disabled = true;
    button.classList.add("selected");
  }

  socket.timeout(5000).emit(
    "submit_choice",
    { choice },
    (timeoutError, response) => {
      if (timeoutError) {
        if (!myChoiceSubmitted) {
          if (button) {
            button.disabled = false;
            button.classList.remove("selected");
          }

          alert("Server did not respond. Please try again.");
        }

        return;
      }

      if (!response?.success) {
        if (button) {
          button.disabled = false;
          button.classList.remove("selected");
        }

        alert(response?.message || "Unable to submit choice.");
        return;
      }

      myChoiceSubmitted = true;

      setText("selected-choice-display", choice.toUpperCase());

      showElement("choice-confirmation");
      hideElement("battle-status");

      setText("battle-status", "WAITING FOR OPPONENT");
    }
  );
}

// ==========================================
// CHOICE BUTTONS
// ==========================================

["rock", "paper", "scissors"].forEach((choice) => {
  getElement(`${choice}-choice`).addEventListener(
    "click",
    () => submitChoice(choice),
    eventOptions
  );
});

// ==========================================
// CHOICE SUBMITTED EVENT
// ==========================================

socket.on("choice_submitted", (data) => {
  setText(
    "battle-status",
    data?.message || "Waiting for opponent..."
  );
});

// ==========================================
// ROUND RESULT
// ==========================================

socket.on("round_result", (result) => {
  console.log("Round result:", result);

  updateScoreboard(result.scores);

  setText(
    "round-number",
    String(result.round).padStart(2, "0")
  );

  hideElement("choice-area");
  hideElement("battle-status");
  showElement("round-result");

  const myChoice =
    currentRole === "host"
      ? result.player1Choice
      : result.player2Choice;

  const opponentChoice =
    currentRole === "host"
      ? result.player2Choice
      : result.player1Choice;

  const title = getElement("round-result-title");
  const message = getElement("round-result-message");

  if (result.winner === "tie") {
    title.textContent = "IT'S A TIE!";
    message.textContent =
      `Both players selected ${myChoice.toUpperCase()}. No points awarded.`;
  } else {
    const iWon =
      (currentRole === "host" && result.winner === "player1") ||
      (currentRole === "guest" && result.winner === "player2");

    title.textContent = iWon ? "ROUND WON!" : "ROUND LOST!";

    message.textContent =
      `${myChoice.toUpperCase()} vs ${opponentChoice.toUpperCase()}. ` +
      `${iWon ? "You won this round!" : "Your opponent won this round."}`;
  }

  if (result.status === "finished") {
    hideElement("round-result");
    showElement("match-result");

    const matchWon =
      (currentRole === "host" && result.matchWinner === "player1") ||
      (currentRole === "guest" && result.matchWinner === "player2");

    setText(
      "match-result-title",
      matchWon ? "VICTORY!" : "DEFEAT!"
    );

    setText(
      "match-result-message",
      matchWon
        ? "Congratulations! You won the match!"
        : "Your opponent won the match. Better luck next time!"
    );

    const rematchButton = getElement("rematch-button");

    if (rematchButton) {
      rematchButton.disabled = true;
      rematchButton.textContent = "REMATCH COMING SOON";
    }

    return;
  }

  const nextButton = getElement("next-round-button");

  if (nextButton) {
    nextButton.disabled = false;
    nextButton.textContent = "NEXT ROUND →";
    showElement("next-round-button");
  }
});

// ==========================================
// NEXT ROUND BUTTON
// ==========================================

getElement("next-round-button").addEventListener(
  "click",
  () => {
    const button = getElement("next-round-button");

    if (button.disabled) return;

    button.disabled = true;
    button.textContent = "WAITING...";

    socket.timeout(5000).emit(
      "next_round",
      (timeoutError, response) => {
        if (timeoutError) {
          button.disabled = false;
          button.textContent = "NEXT ROUND →";

          alert("Server did not respond. Please try again.");
          return;
        }

        if (!response?.success) {
          button.disabled = false;
          button.textContent = "NEXT ROUND →";

          alert(response?.message || "Unable to continue.");
        }
      }
    );
  },
  eventOptions
);

// ==========================================
// WAITING FOR NEXT ROUND
// ==========================================

socket.on("waiting_for_next_round", (data) => {
  const button = getElement("next-round-button");

  button.disabled = true;
  button.textContent = "WAITING FOR OPPONENT...";

  setText(
    "round-result-message",
    data?.message || "Waiting for your opponent..."
  );
});

// ==========================================
// NEXT ROUND STARTED
// ==========================================

socket.on("next_round_started", (data) => {
  console.log("Next round started:", data);

  updateScoreboard(data.scores);

  setText(
    "round-number",
    String(data.round).padStart(2, "0")
  );

  resetBattleUI();
});

// ==========================================
// LEAVE BATTLE
// ==========================================

getElement("battle-leave-button").addEventListener(
  "click",
  () => {
    const button = getElement("battle-leave-button");

    button.disabled = true;
    button.textContent = "LEAVING...";

    leaveCurrentRoom();

    button.disabled = false;
    button.textContent = "LEAVE BATTLE";
  },
  eventOptions
);

// ==========================================
// ROOM UPDATES
// ==========================================

socket.on("room_updated", (room) => {
  console.log("Room updated:", room);

  // Opponent has left
  if (room.status === "waiting" && room.players.length === 1) {
    gameStarted = false;
    alert("Your opponent has left the room!");
    renderRoom(room);
    return;
  }

  // Second player has joined
  if (room.status === "ready" && room.players.length === 2) {
    renderRoom(room);
  }
});

// ==========================================
// COPY ROOM CODE
// ==========================================

getElement("copy-code").addEventListener(
  "click",
  async () => {
    const code = getElement("display-room-code").textContent;
    const button = getElement("copy-code");

    try {
      await navigator.clipboard.writeText(code);

      button.textContent = "COPIED";

      setTimeout(() => {
        button.textContent = "COPY";
      }, 1500);
    } catch (error) {
      console.error("Copy failed:", error);
      button.textContent = "COPY FAILED";
    }
  },
  eventOptions
);

// ==========================================
// APPLICATION READY
// ==========================================

console.log("RPS ARENA multiplayer initialized!");

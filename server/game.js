
const winningChoices = {
  rock: "scissors",
  paper: "rock",
  scissors: "paper"
};

export function getRoundWinner(player1Choice, player2Choice) {
  if (
    !winningChoices[player1Choice] ||
    !winningChoices[player2Choice]
  ) {
    return null;
  }

  if (player1Choice === player2Choice) {
    return "tie";
  }

  return winningChoices[player1Choice] === player2Choice
    ? "player1"
    : "player2";
}

export function isValidChoice(choice) {
  return ["rock", "paper", "scissors"].includes(choice);
}

export function createGameState() {
  return {
    round: 1,
    scores: {
      player1: 0,
      player2: 0
    },
    choices: {},
    status: "playing",
    winner: null
  };
}

export function calculateRound(game) {
  const player1Choice = game.choices.player1;
  const player2Choice = game.choices.player2;

  const winner = getRoundWinner(
    player1Choice,
    player2Choice
  );

  if (winner === "player1") {
    game.scores.player1++;
  } else if (winner === "player2") {
    game.scores.player2++;
  }

  if (game.scores.player1 >= 5) {
    game.status = "finished";
    game.winner = "player1";
  } else if (game.scores.player2 >= 5) {
    game.status = "finished";
    game.winner = "player2";
  }

  return {
    round: game.round,
    player1Choice,
    player2Choice,
    winner,
    scores: { ...game.scores },
    status: game.status,
    matchWinner: game.winner
  };
}

// ------------------- GAME STATE -------------------
  let board = Array(9).fill(null);
  let currentPlayer = 'X';       // X always starts
  let gameActive = true;
  let winnerCombination = null;
  let aiMode = false;             // AI controls 'O' when activated
  let scores = { X: 0, O: 0 };

  // DOM elements
  const boardElement = document.getElementById('board');
  const turnIndicator = document.getElementById('turnIndicator');
  const turnIconSpan = document.getElementById('turnIcon');
  const turnTextSpan = document.getElementById('turnText');
  const scoreXSpan = document.getElementById('scoreX');
  const scoreOSpan = document.getElementById('scoreO');
  const restartBtn = document.getElementById('restartBtn');
  const aiModeBtn = document.getElementById('aiModeBtn');
  const resetScoreBtn = document.getElementById('resetScoreBtn');
  const statusMsgDiv = document.getElementById('statusMsg');

  // sound effects using Web Audio (light click + win + place)
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  
  function playBeep(frequency = 660, duration = 0.12, type = 'sine', volume = 0.25) {
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = frequency;
    osc.type = type;
    gain.gain.value = volume;
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);
    osc.stop(audioCtx.currentTime + duration);
  }

  function playPlaceSound() {
    playBeep(520, 0.1, 'sine', 0.2);
  }
  function playWinSound() {
    playBeep(880, 0.2, 'triangle', 0.3);
    setTimeout(() => playBeep(1200, 0.25, 'triangle', 0.3), 150);
  }
  function playClickSound() {
    playBeep(440, 0.05, 'sine', 0.15);
  }
  function playErrorSound() {
    playBeep(220, 0.2, 'sawtooth', 0.2);
  }

  // Render board UI with fresh cells
  function renderBoard() {
    boardElement.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('div');
      cell.classList.add('cell');
      if (board[i] === 'X') cell.classList.add('X');
      if (board[i] === 'O') cell.classList.add('O');
      cell.textContent = board[i] || '';
      cell.dataset.index = i;
      cell.addEventListener('click', () => handleCellClick(i));
      boardElement.appendChild(cell);
    }
    // highlight winning cells if exist
    if (winnerCombination) {
      const cells = document.querySelectorAll('.cell');
      winnerCombination.forEach(idx => {
        cells[idx].classList.add('win-highlight');
      });
    }
  }

  // update turn indicator with glow
  function updateTurnUI() {
    if (!gameActive) return;
    turnIconSpan.textContent = currentPlayer === 'X' ? '❌' : '⭕';
    turnTextSpan.textContent = currentPlayer === 'X' ? "X's Turn" : "O's Turn";
    turnIndicator.style.borderColor = currentPlayer === 'X' ? '#ff4d8c' : '#3eff9e';
    turnIndicator.style.boxShadow = currentPlayer === 'X' ? '0 0 12px #ff4d8c' : '0 0 12px #3eff9e';
    turnIconSpan.style.color = currentPlayer === 'X' ? '#ff4d8c' : '#3eff9e';
  }

  // check winner & return winning combo or null
  function checkWinner(boardState) {
    const winPatterns = [
      [0,1,2], [3,4,5], [6,7,8],
      [0,3,6], [1,4,7], [2,5,8],
      [0,4,8], [2,4,6]
    ];
    for (let pattern of winPatterns) {
      const [a,b,c] = pattern;
      if (boardState[a] && boardState[a] === boardState[b] && boardState[a] === boardState[c]) {
        return { winner: boardState[a], combination: pattern };
      }
    }
    if (boardState.every(cell => cell !== null)) return { winner: 'tie', combination: null };
    return null;
  }

  // update scores UI
  function updateScoresUI() {
    scoreXSpan.textContent = scores.X;
    scoreOSpan.textContent = scores.O;
  }

  // end game handler (win/tie)
  function handleGameEnd(winner, winCombo) {
    gameActive = false;
    if (winner === 'tie') {
      statusMsgDiv.innerHTML = "🤝 It's a Tie! 🤝";
      playErrorSound();
      turnIndicator.style.borderColor = '#aaa';
      turnTextSpan.textContent = "Game Tied";
      winnerCombination = null;
      renderBoard();
    } else {
      winnerCombination = winCombo;
      playWinSound();
      // increase score
      scores[winner]++;
      updateScoresUI();
      statusMsgDiv.innerHTML = winner === 'X' ? "❌ Player X Wins! ✨" : "⭕ Player O Wins! 🌟";
      turnTextSpan.textContent = `${winner} Wins! 🎉`;
      turnIndicator.style.borderColor = winner === 'X' ? '#ff4d8c' : '#3eff9e';
      renderBoard(); // re-render with highlights
    }
    // disable further moves until restart
  }

  // reset game board (keep scores) & reactivate
  function resetGame() {
    board = Array(9).fill(null);
    currentPlayer = 'X';
    gameActive = true;
    winnerCombination = null;
    renderBoard();
    updateTurnUI();
    statusMsgDiv.innerHTML = "🎮 New round! X starts.";
    if (aiMode && currentPlayer === 'O') {
      // If AI mode and it's O's turn, make AI move (only after reset, but X always starts)
      setTimeout(() => makeAIMove(), 200);
    }
  }

  // full reset with scores (optional)
  function resetScores() {
    scores = { X: 0, O: 0 };
    updateScoresUI();
    resetGame();
    statusMsgDiv.innerHTML = "🏆 Scores reset! Play again 💖";
  }

  // handle cell click logic
  function handleCellClick(index) {
    if (!gameActive) {
      playErrorSound();
      statusMsgDiv.innerHTML = "⚠️ Game over! Press restart ⚠️";
      return;
    }
    if (board[index] !== null) {
      playErrorSound();
      return;
    }
    // block if AI mode and it's O's turn and we are not letting manual O
    if (aiMode && currentPlayer === 'O') {
      playErrorSound();
      statusMsgDiv.innerHTML = "🤖 AI controls O! Click Restart or disable AI mode.";
      return;
    }
    // valid move
    makeMove(index, currentPlayer);
  }

  // core move logic
  function makeMove(index, player) {
    if (!gameActive) return false;
    if (board[index] !== null) return false;
    if (player !== currentPlayer) return false;

    board[index] = player;
    playPlaceSound();
    renderBoard();

    const result = checkWinner(board);
    if (result) {
      if (result.winner === 'tie') {
        handleGameEnd('tie', null);
      } else {
        handleGameEnd(result.winner, result.combination);
      }
      return true;
    }

    // switch player
    currentPlayer = (currentPlayer === 'X') ? 'O' : 'X';
    updateTurnUI();

    // after switching, if AI mode active and currentPlayer === 'O' and gameActive, call AI
    if (aiMode && gameActive && currentPlayer === 'O') {
      setTimeout(() => makeAIMove(), 180);
    }
    return true;
  }

  // AI: smart enough to block & win (easy but effective)
  function makeAIMove() {
    if (!gameActive) return;
    if (currentPlayer !== 'O') return;
    if (aiMode === false) return;

    // check if board full maybe...
    if (board.every(cell => cell !== null)) return;

    // 1. Win if possible
    let move = getBestMove('O');
    if (move === -1) {
      // 2. Block X win
      move = getBestMove('X');
    }
    if (move === -1) {
      // 3. take center or random available
      const emptyIndices = board.reduce((arr, cell, idx) => { if(cell === null) arr.push(idx); return arr; }, []);
      if (emptyIndices.length === 0) return;
      if (board[4] === null) move = 4;
      else move = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    }
    if (move !== -1 && board[move] === null) {
      makeMove(move, 'O');
    }
  }

  // returns index where given player can win, else -1
  function getBestMove(player) {
    const winPatterns = [
      [0,1,2], [3,4,5], [6,7,8],
      [0,3,6], [1,4,7], [2,5,8],
      [0,4,8], [2,4,6]
    ];
    for (let pattern of winPatterns) {
      const [a,b,c] = pattern;
      const values = [board[a], board[b], board[c]];
      if (values.filter(v => v === player).length === 2 && values.filter(v => v === null).length === 1) {
        if (board[a] === null) return a;
        if (board[b] === null) return b;
        if (board[c] === null) return c;
      }
    }
    return -1;
  }

  // toggle AI Mode: if active AI controls O, else normal 2-player
  function toggleAIMode() {
    aiMode = !aiMode;
    if (aiMode) {
      aiModeBtn.classList.add('ai-mode-active');
      aiModeBtn.innerHTML = '<span>🧠</span> AI Mode ON';
      statusMsgDiv.innerHTML = "🤖 AI Mode ACTIVE (O is AI). Restart game to play vs AI.";
      // reset game to apply fresh start but keep score?
      resetGame();
      // if after reset X starts, okay. If AI mode and currentPlayer O? but X always starts.
    } else {
      aiModeBtn.classList.remove('ai-mode-active');
      aiModeBtn.innerHTML = '<span>🤖</span> AI Mode (O)';
      statusMsgDiv.innerHTML = "👥 2-Player mode. Challenge a friend!";
      resetGame();
    }
  }

  // restart event with full game reset
  function restartGameHandler() {
    resetGame();
    playClickSound();
    statusMsgDiv.innerHTML = "↻ Game restarted! X begins.";
  }

  // initialize board / event listeners
  function init() {
    renderBoard();
    updateTurnUI();
    updateScoresUI();
    restartBtn.addEventListener('click', () => {
      restartGameHandler();
    });
    aiModeBtn.addEventListener('click', () => {
      toggleAIMode();
      playClickSound();
    });
    resetScoreBtn.addEventListener('click', () => {
      resetScores();
      playClickSound();
    });
    // preload audio context on first user interaction
    document.body.addEventListener('click', () => {
      if (audioCtx.state === 'suspended') audioCtx.resume();
    }, { once: true });
    statusMsgDiv.innerHTML = "✨ Classic Tic Tac Toe with Neon Vibe ✨";
  }

  init();
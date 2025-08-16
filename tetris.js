#!/usr/bin/env node

const readline = require('readline');
const process = require('process');

// Game configuration
const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;
const TICK_SPEED = 500; // milliseconds

// Tetromino pieces
const PIECES = {
  I: {
    shape: [[1,1,1,1]],
    color: '\x1b[36m' // Cyan
  },
  O: {
    shape: [[1,1],[1,1]],
    color: '\x1b[33m' // Yellow
  },
  T: {
    shape: [[0,1,0],[1,1,1]],
    color: '\x1b[35m' // Magenta
  },
  S: {
    shape: [[0,1,1],[1,1,0]],
    color: '\x1b[32m' // Green
  },
  Z: {
    shape: [[1,1,0],[0,1,1]],
    color: '\x1b[31m' // Red
  },
  J: {
    shape: [[1,0,0],[1,1,1]],
    color: '\x1b[34m' // Blue
  },
  L: {
    shape: [[0,0,1],[1,1,1]],
    color: '\x1b[37m' // White
  }
};

class Tetris {
  constructor() {
    this.board = Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(0));
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.gameOver = false;
    this.currentPiece = null;
    this.currentX = 0;
    this.currentY = 0;
    this.currentColor = '';
    this.nextPiece = null;
    this.colorBoard = Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(''));
    this.paused = false;
  }

  init() {
    // Setup keyboard input
    readline.emitKeypressEvents(process.stdin);
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    
    process.stdin.on('keypress', (str, key) => {
      if (key.ctrl && key.name === 'c') {
        this.exit();
      }
      
      if (this.gameOver) {
        if (key.name === 'r') {
          this.restart();
        }
        return;
      }

      if (key.name === 'p') {
        this.paused = !this.paused;
        return;
      }

      if (this.paused) return;
      
      // Controls: WASD or Arrow keys
      switch(key.name) {
        case 'left':
        case 'a':
          this.movePiece(-1, 0);
          break;
        case 'right':
        case 'd':
          this.movePiece(1, 0);
          break;
        case 'down':
        case 's':
          this.dropPiece();
          break;
        case 'up':
        case 'w':
          this.rotatePiece();
          break;
        case 'space':
          this.hardDrop();
          break;
      }
      this.render();
    });

    // Hide cursor
    process.stdout.write('\x1B[?25l');
    
    // Clear screen
    console.clear();
    
    this.spawnPiece();
    this.gameLoop();
  }

  exit() {
    // Show cursor
    process.stdout.write('\x1B[?25h');
    console.clear();
    process.exit();
  }

  restart() {
    this.board = Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(0));
    this.colorBoard = Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(''));
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.gameOver = false;
    this.currentPiece = null;
    this.nextPiece = null;
    this.paused = false;
    this.spawnPiece();
  }

  gameLoop() {
    setInterval(() => {
      if (!this.gameOver && !this.paused) {
        this.tick();
        this.render();
      }
    }, TICK_SPEED / this.level);
  }

  tick() {
    if (!this.movePiece(0, 1)) {
      this.lockPiece();
      this.clearLines();
      this.spawnPiece();
    }
  }

  spawnPiece() {
    const pieces = Object.keys(PIECES);
    const pieceType = pieces[Math.floor(Math.random() * pieces.length)];
    const piece = PIECES[pieceType];
    
    this.currentPiece = piece.shape;
    this.currentColor = piece.color;
    this.currentX = Math.floor((BOARD_WIDTH - this.currentPiece[0].length) / 2);
    this.currentY = 0;
    
    if (!this.isValidPosition(this.currentPiece, this.currentX, this.currentY)) {
      this.gameOver = true;
    }
  }

  movePiece(dx, dy) {
    const newX = this.currentX + dx;
    const newY = this.currentY + dy;
    
    if (this.isValidPosition(this.currentPiece, newX, newY)) {
      this.currentX = newX;
      this.currentY = newY;
      return true;
    }
    return false;
  }

  dropPiece() {
    while (this.movePiece(0, 1)) {
      this.score += 1;
    }
  }

  hardDrop() {
    while (this.movePiece(0, 1)) {
      this.score += 2;
    }
    this.lockPiece();
    this.clearLines();
    this.spawnPiece();
  }

  rotatePiece() {
    const rotated = this.rotate(this.currentPiece);
    if (this.isValidPosition(rotated, this.currentX, this.currentY)) {
      this.currentPiece = rotated;
    } else {
      // Try wall kicks
      if (this.isValidPosition(rotated, this.currentX - 1, this.currentY)) {
        this.currentPiece = rotated;
        this.currentX -= 1;
      } else if (this.isValidPosition(rotated, this.currentX + 1, this.currentY)) {
        this.currentPiece = rotated;
        this.currentX += 1;
      } else if (this.isValidPosition(rotated, this.currentX - 2, this.currentY)) {
        this.currentPiece = rotated;
        this.currentX -= 2;
      } else if (this.isValidPosition(rotated, this.currentX + 2, this.currentY)) {
        this.currentPiece = rotated;
        this.currentX += 2;
      }
    }
  }

  rotate(piece) {
    const rows = piece.length;
    const cols = piece[0].length;
    const rotated = Array(cols).fill(null).map(() => Array(rows).fill(0));
    
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        rotated[x][rows - 1 - y] = piece[y][x];
      }
    }
    
    return rotated;
  }

  isValidPosition(piece, x, y) {
    for (let py = 0; py < piece.length; py++) {
      for (let px = 0; px < piece[py].length; px++) {
        if (piece[py][px]) {
          const boardX = x + px;
          const boardY = y + py;
          
          if (boardX < 0 || boardX >= BOARD_WIDTH || 
              boardY >= BOARD_HEIGHT ||
              (boardY >= 0 && this.board[boardY][boardX])) {
            return false;
          }
        }
      }
    }
    return true;
  }

  lockPiece() {
    for (let py = 0; py < this.currentPiece.length; py++) {
      for (let px = 0; px < this.currentPiece[py].length; px++) {
        if (this.currentPiece[py][px]) {
          const boardY = this.currentY + py;
          const boardX = this.currentX + px;
          if (boardY >= 0) {
            this.board[boardY][boardX] = 1;
            this.colorBoard[boardY][boardX] = this.currentColor;
          }
        }
      }
    }
  }

  clearLines() {
    let linesCleared = 0;
    
    for (let y = BOARD_HEIGHT - 1; y >= 0; y--) {
      if (this.board[y].every(cell => cell === 1)) {
        this.board.splice(y, 1);
        this.board.unshift(Array(BOARD_WIDTH).fill(0));
        this.colorBoard.splice(y, 1);
        this.colorBoard.unshift(Array(BOARD_WIDTH).fill(''));
        linesCleared++;
        y++; // Check the same row again
      }
    }
    
    if (linesCleared > 0) {
      this.lines += linesCleared;
      this.score += [40, 100, 300, 1200][linesCleared - 1] * this.level;
      this.level = Math.floor(this.lines / 10) + 1;
    }
  }

  render() {
    console.clear();
    
    // Create display board
    const displayBoard = this.board.map(row => [...row]);
    const displayColors = this.colorBoard.map(row => [...row]);
    
    // Add current piece to display
    if (this.currentPiece) {
      for (let py = 0; py < this.currentPiece.length; py++) {
        for (let px = 0; px < this.currentPiece[py].length; px++) {
          if (this.currentPiece[py][px]) {
            const boardY = this.currentY + py;
            const boardX = this.currentX + px;
            if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
              displayBoard[boardY][boardX] = 2;
              displayColors[boardY][boardX] = this.currentColor;
            }
          }
        }
      }
    }
    
    // Add ghost piece
    let ghostY = this.currentY;
    while (this.isValidPosition(this.currentPiece, this.currentX, ghostY + 1)) {
      ghostY++;
    }
    
    if (ghostY !== this.currentY) {
      for (let py = 0; py < this.currentPiece.length; py++) {
        for (let px = 0; px < this.currentPiece[py].length; px++) {
          if (this.currentPiece[py][px]) {
            const boardY = ghostY + py;
            const boardX = this.currentX + px;
            if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH && displayBoard[boardY][boardX] === 0) {
              displayBoard[boardY][boardX] = 3;
            }
          }
        }
      }
    }
    
    // Draw board
    console.log('\n  TETRIS CLI GAME\n');
    console.log('  ┌' + '─'.repeat(BOARD_WIDTH * 2) + '┐');
    
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      let row = '  │';
      for (let x = 0; x < BOARD_WIDTH; x++) {
        if (displayBoard[y][x] === 0) {
          row += '  ';
        } else if (displayBoard[y][x] === 3) {
          row += '\x1b[2m::\x1b[0m'; // Ghost piece
        } else {
          row += displayColors[y][x] + '██\x1b[0m';
        }
      }
      row += '│';
      console.log(row);
    }
    
    console.log('  └' + '─'.repeat(BOARD_WIDTH * 2) + '┘');
    
    // Display stats
    console.log(`\n  Score: ${this.score}`);
    console.log(`  Lines: ${this.lines}`);
    console.log(`  Level: ${this.level}`);
    
    if (this.paused) {
      console.log('\n  \x1b[33mPAUSED\x1b[0m');
    }
    
    if (this.gameOver) {
      console.log('\n  \x1b[31mGAME OVER!\x1b[0m');
      console.log('  Press R to restart');
    } else {
      console.log('\n  Controls:');
      console.log('  A/← : Move left');
      console.log('  D/→ : Move right');
      console.log('  S/↓ : Soft drop');
      console.log('  W/↑ : Rotate');
      console.log('  Space: Hard drop');
      console.log('  P: Pause');
      console.log('  Ctrl+C: Exit');
    }
  }
}

// Start game
const game = new Tetris();
game.init();
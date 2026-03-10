import { BOARD_SIZE, type CellState, type Ship } from './types';

export const generateRandomBoard = (): CellState[] => {
  const board: CellState[] = Array(BOARD_SIZE * BOARD_SIZE).fill('empty');
  const ships = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1]; // Стандартный набор

  ships.forEach(size => {
    let placed = false;
    while (!placed) {
      const isVertical = Math.random() > 0.5;
      const x = Math.floor(Math.random() * (isVertical ? BOARD_SIZE : BOARD_SIZE - size + 1));
      const y = Math.floor(Math.random() * (isVertical ? BOARD_SIZE - size + 1 : BOARD_SIZE));
      const indices: number[] = [];

      for (let i = 0; i < size; i++) {
        indices.push(isVertical ? (y + i) * BOARD_SIZE + x : y * BOARD_SIZE + (x + i));
      }

      const canPlace = indices.every(idx => {
        const row = Math.floor(idx / BOARD_SIZE);
        const col = idx % BOARD_SIZE;
        for (let r = row - 1; r <= row + 1; r++) {
          for (let c = col - 1; c <= col + 1; c++) {
            if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
              if (board[r * BOARD_SIZE + c] === 'ship') return false;
            }
          }
        }
        return true;
      });

      if (canPlace) {
        indices.forEach(idx => board[idx] = 'ship');
        placed = true;
      }
    }
  });
  return board;
};

// Умный AI для стрельбы
export const getSmartAIMove = (
  playerBoard: CellState[],
  lastHitIndex: number | null,
  aiAccuracy: number
): number => {
  // Если у ИИ была последняя попытка - ищем соседние клетки
  const hits = playerBoard.map((s, i) => s === 'hit' ? i : null).filter((v): v is number => v !== null);
  const available = playerBoard.map((s, i) => (s === 'empty' || s === 'ship' ? i : null)).filter((v): v is number => v !== null);

  if (available.length === 0) return -1;

  // Решаем, использует ли AI умный ход
  if (Math.random() < aiAccuracy && lastHitIndex !== null && hits.length > 0) {
    
    // Ищем соседние клетки последнего попадания
    const neighbors = [
      lastHitIndex - BOARD_SIZE, // верхняя
      lastHitIndex + BOARD_SIZE, // нижняя
      lastHitIndex - 1,          // левая
      lastHitIndex + 1           // правая
    ].filter(idx => 
      idx >= 0 && 
      idx < BOARD_SIZE * BOARD_SIZE && 
      playerBoard[idx] === 'empty' || playerBoard[idx] === 'ship'
    );

    if (neighbors.length > 0) {
      return neighbors[Math.floor(Math.random() * neighbors.length)];
    }
  }

  // Иначе - случайный выстрел
  return available[Math.floor(Math.random() * available.length)];
};

// Получить информацию о кораблях на доске и их статус
export const getShipsInfo = (playerBoard: CellState[], enemyBoard: CellState[]): { playerShips: Ship[], enemyShips: Ship[] } => {
  const getShipsFromBoard = (board: CellState[]): Ship[] => {
    const visited = new Set<number>();
    const ships: Ship[] = [];

    board.forEach((cell, idx) => {
      if ((cell === 'ship' || cell === 'hit') && !visited.has(idx)) {
        const shipIndices: number[] = [];
        const queue = [idx];

        while (queue.length > 0) {
          const current = queue.shift()!;
          if (visited.has(current)) continue;
          if (board[current] !== 'ship' && board[current] !== 'hit') continue;

          visited.add(current);
          shipIndices.push(current);

          // Проверяем только горизонтальные и вертикальные соседей
          const neighbors = [
            current - BOARD_SIZE, // вверх
            current + BOARD_SIZE, // вниз
            current - 1,          // влево
            current + 1           // вправо
          ];

          neighbors.forEach(neighbor => {
            if (neighbor >= 0 && neighbor < BOARD_SIZE * BOARD_SIZE && !visited.has(neighbor)) {
              if (board[neighbor] === 'ship' || board[neighbor] === 'hit') {
                queue.push(neighbor);
              }
            }
          });
        }

        if (shipIndices.length > 0) {
          const sunk = shipIndices.every(idx => board[idx] === 'hit');
          ships.push({ indices: shipIndices, sunk });
        }
      }
    });

    return ships;
  };

  return {
    playerShips: getShipsFromBoard(playerBoard),
    enemyShips: getShipsFromBoard(enemyBoard)
  };
};

// Проверить, был ли только что потопленный корабль
export const checkIfShipJustSunk = (board: CellState[], targetIndex: number): { sunk: boolean, size: number } => {
  if (board[targetIndex] !== 'hit') return { sunk: false, size: 0 };

  // Ищем все части корабля
  const visited = new Set<number>();
  const shipIndices: number[] = [];
  const queue = [targetIndex];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    if (board[current] !== 'ship' && board[current] !== 'hit') continue;

    visited.add(current);
    shipIndices.push(current);

    // Проверяем только горизонтальные и вертикальные соседей
    const neighbors = [
      current - BOARD_SIZE, // вверх
      current + BOARD_SIZE, // вниз
      current - 1,          // влево
      current + 1           // вправо
    ];

    neighbors.forEach(neighbor => {
      if (neighbor >= 0 && neighbor < BOARD_SIZE * BOARD_SIZE && !visited.has(neighbor)) {
        if (board[neighbor] === 'ship' || board[neighbor] === 'hit') {
          queue.push(neighbor);
        }
      }
    });
  }

  // Проверяем потопля ли весь корабль
  const allSunk = shipIndices.every(idx => board[idx] === 'hit');
  return { sunk: allSunk, size: shipIndices.length };
};

// Получить название корабля по размеру
export const getShipNameBySize = (size: number): string => {
  const shipNames: { [key: number]: string } = {
    1: 'подводную лодку (1 клетка)',
    2: 'эскадренник (2 клетки)',
    3: 'крейсер (3 клетки)',
    4: 'линейный корабль (4 клетки)',
    5: 'флагман (5 клеток)'
  };
  return shipNames[size] || 'корабль';
};

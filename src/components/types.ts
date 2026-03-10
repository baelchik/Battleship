export type CellState = 'empty' | 'ship' | 'hit' | 'miss';
export const BOARD_SIZE = 10;

export interface Ship {
  indices: number[];
  sunk: boolean;
}

export interface Notification {
  id: string;
  message: string;
  type: 'shipSunk' | 'shipHit' | 'gameEvent' | 'damage' | 'shipDamaged';
  timestamp: number;
}

export interface MatchResult {
  date: string;
  level: string;
  result: 'win' | 'loss';
  playerHits: number;
  enemyHits: number;
  duration: string;
}

export interface GameLevel {
  level: number;
  name: string;
  aiAccuracy: number; // 0-1 probability of smart move
  description: string;
}

export const GAME_LEVELS: GameLevel[] = [
  { level: 1, name: 'НОВИЧОК', aiAccuracy: 0, description: 'Противник стреляет случайно' },
  { level: 2, name: 'БОЕЦ', aiAccuracy: 0.4, description: 'Противник изучает карту' },
  { level: 3, name: 'АДМИРАЛ', aiAccuracy: 0.7, description: 'Противник ищет закономерности' },
  { level: 4, name: 'ЛЕГЕНДА', aiAccuracy: 1.0, description: 'Противник предсказывает ваши ходы' }
];
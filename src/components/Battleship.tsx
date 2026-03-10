import React, { useState, useEffect, useCallback } from 'react';
import { generateRandomBoard, getSmartAIMove, checkIfShipJustSunk, getShipNameBySize } from './utils';
import type { CellState, MatchResult, Notification } from './types';
import { GAME_LEVELS } from './types';
import './Battleship.css';

// Симуляция звуков (без реальных файлов)
const playSound = (type: 'hit' | 'miss') => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    if (type === 'hit') {
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.1);
    } else {
      oscillator.frequency.setValueAtTime(200, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(100, audioContext.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.15);
    }
  } catch (e) {
    // Audio API не поддерживается
  }
};

const Battleship: React.FC = () => {
  const [playerBoard, setPlayerBoard] = useState<CellState[]>([]);
  const [enemyBoard, setEnemyBoard] = useState<CellState[]>([]);
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [gameOver, setGameOver] = useState<string | null>(null);
  const [gameLevel, setGameLevel] = useState(1);
  const [matchHistory, setMatchHistory] = useState<MatchResult[]>([]);
  const [lastEnemyHit, setLastEnemyHit] = useState<number | null>(null);
  const [gameStartTime, setGameStartTime] = useState<number>(Date.now());
  const [gameState, setGameState] = useState<'setup' | 'playing' | 'gameover' | 'manual-setup'>('setup');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [shipsToPlace, setShipsToPlace] = useState<{size: number, count: number}[]>([]);
  const [workingBoard, setWorkingBoard] = useState<CellState[]>([]);
  const [isShaking, setIsShaking] = useState(false);

  const checkGameOver = useCallback((board: CellState[]) => {
    const hitCount = board.filter(cell => cell === 'hit').length;
    if (hitCount === 20) return true;
    return false;
  }, []);

  const triggerShake = useCallback((duration: number = 300) => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), duration);
  }, []);

  const addNotification = useCallback((message: string, type: 'shipSunk' | 'shipHit' | 'gameEvent' | 'damage' | 'shipDamaged' = 'gameEvent') => {
    setNotifications(prev => {
      // Проверяем, есть ли уже такое же уведомление (дедупликация)
      const isDuplicate = prev.some(n => n.message === message && n.type === type);
      if (isDuplicate) return prev;

      const id = Math.random().toString();
      const newNotifications = [...prev, { id, message, type, timestamp: Date.now() }];
      setTimeout(() => {
        setNotifications(prevNotifs => prevNotifs.filter(n => n.id !== id));
      }, 3000);
      return newNotifications;
    });
  }, []);

  const startNewGame = useCallback(() => {
    setPlayerBoard(generateRandomBoard());
    setEnemyBoard(generateRandomBoard());
    setIsPlayerTurn(true);
    setGameOver(null);
    setLastEnemyHit(null);
    setGameStartTime(Date.now());
    setGameState('playing');
    setNotifications([]);
  }, []);

  const startGameWithAutoShips = useCallback(() => {
    startNewGame();
  }, [startNewGame]);

  const startManualSetup = useCallback(() => {
    setWorkingBoard(Array(100).fill('empty'));
    setGameState('manual-setup');
    // Корабли для расстановки: 1 линкор (4), 2 крейсера (3), 3 эсминца (2), 4 катера (1)
    setShipsToPlace([
      { size: 4, count: 1 },
      { size: 3, count: 2 },
      { size: 2, count: 3 },
      { size: 1, count: 4 }
    ]);
  }, []);

  useEffect(() => { 
    // Инициалиизируем игру при загрузке - показываем экран выбора
    setGameState('setup');
  }, []);

  const computerMove = useCallback(() => {
    if (gameState !== 'playing' || gameOver || isPlayerTurn) return;
    
    const aiAccuracy = GAME_LEVELS[gameLevel - 1].aiAccuracy;
    const target = getSmartAIMove(playerBoard, lastEnemyHit, aiAccuracy);
    
    if (target === -1) return;

    setTimeout(() => {
      setPlayerBoard(prev => {
        const next = [...prev];
        const hit = prev[target] === 'ship';
        next[target] = hit ? 'hit' : 'miss';
        
        playSound(hit ? 'hit' : 'miss');
        
        if (hit) {
          setLastEnemyHit(target);
          const { sunk, size } = checkIfShipJustSunk(next, target);
          
          if (sunk) {
            addNotification(`💀 ВРАГ ПОТОПИЛ ВАШ ${getShipNameBySize(size).toUpperCase()}!`, 'shipDamaged');
            triggerShake(500);
          } else {
            addNotification(`⚠️ Враг попал по вашему кораблю!`, 'shipDamaged');
            triggerShake(300);
          }
          
          if (checkGameOver(next)) {
            const finalStatus = '💀 ПОРАЖЕНИЕ! Все корабли потоплены.';
            setGameOver(finalStatus);
            setGameState('gameover');
            const now = new Date();
            const duration = Math.floor((Date.now() - gameStartTime) / 1000);
            const minutes = Math.floor(duration / 60);
            const seconds = duration % 60;
            
            const match: MatchResult = {
              date: `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
              level: GAME_LEVELS[gameLevel - 1].name,
              result: 'loss',
              playerHits: enemyBoard.filter(c => c === 'hit').length,
              enemyHits: next.filter(c => c === 'hit').length,
              duration: `${minutes}:${String(seconds).padStart(2, '0')}`
            };
            setMatchHistory(prev => [match, ...prev].slice(0, 20));
          }
          // Враг стреляет снова после попадания!
        } else {
          setLastEnemyHit(null);
          addNotification(`💧 Враг промахнулся!`, 'gameEvent');
          setIsPlayerTurn(true);
        }
        
        return next;
      });
    }, 700);
  }, [playerBoard, gameOver, gameLevel, lastEnemyHit, checkGameOver, enemyBoard, gameStartTime, gameState, addNotification]);

  useEffect(() => { 
    if (!isPlayerTurn) {
      const timer = setTimeout(() => computerMove(), 100);
      return () => clearTimeout(timer);
    }
  }, [isPlayerTurn, computerMove]);

  const handleBackToMenu = useCallback(() => {
    setGameState('setup');
    setNotifications([]);
  }, []);

  const handleShoot = (idx: number) => {
    if (gameState !== 'playing' || !isPlayerTurn || gameOver || enemyBoard[idx] === 'hit' || enemyBoard[idx] === 'miss') return;
    
    const next = [...enemyBoard];
    const hit = enemyBoard[idx] === 'ship';
    next[idx] = hit ? 'hit' : 'miss';
    setEnemyBoard(next);
    
    playSound(hit ? 'hit' : 'miss');

    // Проверяем потопленные корабли
    if (hit) {
      const { sunk, size } = checkIfShipJustSunk(next, idx);
      triggerShake(200);
      
      if (sunk) {
        // Весь корабль потопленn
        addNotification(`⚓ Вы потопили вражеский ${getShipNameBySize(size)}!`, 'shipSunk');
      } else {
        // Просто попали
        addNotification(`🎯 Вы попали по вражескому кораблю!`, 'shipHit');
      }
    }

    if (checkGameOver(next)) {
      const finalStatus = '🏆 ПОБЕДА! Все вражеские корабли уничтожены!';
      setGameOver(finalStatus);
      setGameState('gameover');
      const now = new Date();
      const duration = Math.floor((Date.now() - gameStartTime) / 1000);
      const minutes = Math.floor(duration / 60);
      const seconds = duration % 60;
      
      const match: MatchResult = {
        date: `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        level: GAME_LEVELS[gameLevel - 1].name,
        result: 'win',
        playerHits: next.filter(c => c === 'hit').length,
        enemyHits: playerBoard.filter(c => c === 'hit').length,
        duration: `${minutes}:${String(seconds).padStart(2, '0')}`
      };
      setMatchHistory(prev => [match, ...prev].slice(0, 20));
    } else if (!hit) {
      // Если промахнулся - ход переходит врагу
      setIsPlayerTurn(false);
    }
    // Если попал - остаёшься на ходе (isPlayerTurn остаётся true)
  };

  const renderCell = (state: CellState, isEnemy: boolean, index?: number) => {
    const isShip = state === 'ship' && !isEnemy;
    // Скрываем корабли врага - показываем их как пустые клетки
    const displayState = (state === 'ship' && isEnemy) ? 'empty' : state;
    
    return (
      <div 
        key={index}
        className={`cell ${displayState} ${isShip ? 'visible-ship' : ''} ${isEnemy ? 'enemy-cell' : ''}`}
        onClick={isEnemy ? () => handleShoot(index!) : undefined}
      >
        {displayState === 'hit' && <span className="icon-hit">🔥</span>}
        {displayState === 'miss' && <span className="icon-miss">💧</span>}
        {isShip && <span className="icon-ship">🚢</span>}
      </div>
    );
  };

  const placeShipOnBoard = (board: CellState[], startIdx: number, size: number, isHorizontal: boolean): CellState[] | null => {
    const row = Math.floor(startIdx / 10);
    const col = startIdx % 10;

    if (isHorizontal) {
      if (col + size > 10) return null; // Выходит за границу
      for (let i = 0; i < size; i++) {
        const idx = startIdx + i;
        if (board[idx] === 'ship') return null; // Там уже корабль
        // Проверяем соседние клетки
        const checkIdx = idx - 11;
        if (checkIdx >= 0 && Math.floor(checkIdx / 10) === row - 1 && board[checkIdx] === 'ship') return null;
        const checkIdx2 = idx - 9;
        if (checkIdx2 >= 0 && Math.floor(checkIdx2 / 10) === row - 1 && board[checkIdx2] === 'ship') return null;
      }
      for (let i = 0; i < size; i++) {
        const idx = startIdx + i;
        const checkIdx = idx + 11;
        if (checkIdx < 100 && Math.floor(checkIdx / 10) === row + 1 && board[checkIdx] === 'ship') return null;
        const checkIdx2 = idx + 9;
        if (checkIdx2 < 100 && Math.floor(checkIdx2 / 10) === row + 1 && board[checkIdx2] === 'ship') return null;
      }
    } else {
      if (row + size > 10) return null; // Выходит за границу
      for (let i = 0; i < size; i++) {
        const idx = startIdx + i * 10;
        if (board[idx] === 'ship') return null;
        const checkIdx = idx - 1;
        if (checkIdx >= 0 && Math.floor(checkIdx / 10) === row && board[checkIdx] === 'ship') return null;
      }
      for (let i = 0; i < size; i++) {
        const idx = startIdx + i * 10;
        const checkIdx = idx + 1;
        if (checkIdx < 100 && Math.floor(checkIdx / 10) === row && board[checkIdx] === 'ship') return null;
      }
    }

    const newBoard = [...board];
    if (isHorizontal) {
      for (let i = 0; i < size; i++) {
        newBoard[startIdx + i] = 'ship';
      }
    } else {
      for (let i = 0; i < size; i++) {
        newBoard[startIdx + i * 10] = 'ship';
      }
    }
    return newBoard;
  };

  const handleManualCellClick = (idx: number) => {
    if (!shipsToPlace || shipsToPlace.length === 0) return;
    
    const currentShip = shipsToPlace[0];
    // Пытаемся разместить горизонтально
    let newBoard = placeShipOnBoard(workingBoard, idx, currentShip.size, true);
    
    if (newBoard) {
      const updatedShips = [...shipsToPlace];
      updatedShips[0].count--;
      if (updatedShips[0].count === 0) {
        updatedShips.shift();
      }
      setShipsToPlace(updatedShips);
      setWorkingBoard(newBoard);
    }
  };

  const resetManualSetup = useCallback(() => {
    startManualSetup();
  }, [startManualSetup]);

  const finishManualSetup = useCallback(() => {
    if (shipsToPlace && shipsToPlace.length === 0) {
      setPlayerBoard(workingBoard);
      setEnemyBoard(generateRandomBoard());
      setIsPlayerTurn(true);
      setGameOver(null);
      setLastEnemyHit(null);
      setGameStartTime(Date.now());
      setGameState('playing');
      setNotifications([]);
    }
  }, [workingBoard, shipsToPlace]);

  const renderManualSetupCell = (state: CellState, index: number) => {
    return (
      <div 
        key={index}
        className={`cell ${state} ${state === 'ship' ? 'visible-ship' : ''}`}
        onClick={() => handleManualCellClick(index)}
      >
        {state === 'ship' && <span className="icon-ship">🚢</span>}
      </div>
    );
  };

  if (gameState === 'manual-setup') {
    const currentShip = shipsToPlace && shipsToPlace.length > 0 ? shipsToPlace[0] : null;
    const shipNames: {[key: number]: string} = {
      4: 'ЛИНКОР',
      3: 'КРЕЙСЕР',
      2: 'ЭСМИНЕЦ',
      1: 'КАТЕР'
    };

    return (
      <div className={`game-wrapper ${isShaking ? 'shake' : ''}`}>
        <div className="radar-overlay"></div>
        <h1 className="game-title">⚓ РАССТАНОВКА КОРАБЛЕЙ ⚓</h1>
        
        <div className="setup-screen">
          <h2>РАССТАВЬТЕ ВАШИ КОРАБЛИ</h2>
          
          {currentShip ? (
            <div className="manual-setup-info">
              <p>Кликните на доску чтобы разместить:</p>
              <h3>{shipNames[currentShip.size]} (размер: {currentShip.size})</h3>
              <p>Осталось: {currentShip.count} шт.</p>
            </div>
          ) : (
            <div className="manual-setup-info">
              <h3>✓ ВСЕ КОРАБЛИ РАССТАВЛЕНЫ!</h3>
            </div>
          )}

          <div className="grid" style={{margin: '20px 0'}}>
            {workingBoard.map((state, i) => renderManualSetupCell(state, i))}
          </div>

          <div style={{display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '20px'}}>
            <button className="setup-btn" onClick={resetManualSetup}>
              🔄 ОЧИСТИТЬ
            </button>
            <button 
              className="setup-btn" 
              onClick={finishManualSetup}
              disabled={shipsToPlace && shipsToPlace.length > 0}
            >
              ✓ НАЧАТЬ ИГРУ
            </button>
            <button className="setup-btn" onClick={() => setGameState('setup')}>
              ← НАЗАД
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'setup') {
    return (
      <div className={`game-wrapper ${isShaking ? 'shake' : ''}`}>
        <div className="radar-overlay"></div>
        <h1 className="game-title">⚓ SEA BATTLE: TACTICAL RADAR ⚓</h1>
        
        <div className="setup-screen">
          <h2>ВЫБЕРИТЕ СПОСОБ РАССТАНОВКИ КОРАБЛЕЙ</h2>
          
          <div className="setup-buttons">
            <button 
              className="setup-btn auto"
              onClick={() => startGameWithAutoShips()}
            >
              <div className="setup-btn-title">🤖 АВТОМАТИЧЕСКИ</div>
              <div className="setup-btn-desc">Компьютер расставит корабли</div>
            </button>
            
            <button 
              className="setup-btn manual"
              onClick={() => startManualSetup()}
            >
              <div className="setup-btn-title">✋ ВРУЧНУЮ</div>
              <div className="setup-btn-desc">Расставьте корабли сами</div>
            </button>
          </div>

          <div className="level-selector">
            <h3>ВЫБЕРИТЕ УРОВЕНЬ</h3>
            {GAME_LEVELS.map(lvl => (
              <button
                key={lvl.level}
                className={`level-btn ${gameLevel === lvl.level ? 'active' : ''}`}
                onClick={() => setGameLevel(lvl.level)}
              >
                {lvl.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`game-wrapper ${isShaking ? 'shake' : ''}`}>
      <div className="radar-overlay"></div>
      <h1 className="game-title">⚓ SEA BATTLE: TACTICAL RADAR ⚓</h1>
      
      <div className="level-selector">
        {GAME_LEVELS.map(lvl => (
          <button
            key={lvl.level}
            className={`level-btn ${gameLevel === lvl.level ? 'active' : ''}`}
            onClick={() => { setGameLevel(lvl.level); startNewGame(); }}
          >
            {lvl.name}
          </button>
        ))}
      </div>
      
      <div className="status-panel">
        {gameOver ? (
          <h2 className="game-over">{gameOver}</h2>
        ) : (
          <h3>{isPlayerTurn ? "🎯 ВАШ ХОД" : "⏳ ПРОТИВНИК ДУМАЕТ..."}</h3>
        )}
      </div>

      <div className="notifications-container">
        {notifications.map(notif => (
          <div key={notif.id} className={`notification ${notif.type}`}>
            {notif.message}
          </div>
        ))}
      </div>

      <div className="main-container">
        <div className="boards-container">
          <div className="board-box">
            <span>DEFS_SYSTEM_01</span>
            <div className="grid">
              {playerBoard.map((state, i) => renderCell(state, false, i))}
            </div>
          </div>

          <div className="board-box">
            <span>TARGET_ZONE_02</span>
            <div className="grid enemy-grid">
              {enemyBoard.map((state, i) => renderCell(state, true, i))}
            </div>
          </div>
        </div>

        <div className="match-history-panel">
          <h4>📊 ИСТОРИЯ МАТЧЕЙ</h4>
          <div className="history-content">
            {matchHistory.length === 0 ? (
              <div className="history-entry">Матчи не сыграны</div>
            ) : (
              matchHistory.map((match, idx) => (
                <div key={idx} className={`history-entry ${match.result}`}>
                  <div className="history-result">{match.result === 'win' ? '✅ ПОБЕДА' : '❌ ПОРАЖЕНИЕ'}</div>
                  <div className="history-level">{match.level}</div>
                  <div className="history-date">{match.date}</div>
                  <div className="history-stats">
                    <span>Вы: {match.playerHits}</span>
                    <span>Враг: {match.enemyHits}</span>
                    <span>{match.duration}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="button-controls">
        <button className="neon-btn back-btn" onClick={handleBackToMenu}>← ГЛАВНОЕ МЕНЮ</button>
        <button className="neon-btn" onClick={() => { setGameState('setup'); }}>↻ НОВАЯ ИГРА</button>
      </div>
    </div>
  );
};

export default Battleship;
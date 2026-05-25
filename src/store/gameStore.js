import { create } from 'zustand'

export const useGameStore = create((set) => ({
  gameState: 'menu',

  playerHP: 100,
  enemyHP: 100,

  stamina: 100,
  combo: 0,
  score: 0,

  setGameState: (gameState) =>
    set({ gameState }),

  damageEnemy: (amount) =>
    set((state) => ({
      enemyHP: Math.max(0, state.enemyHP - amount),
    })),

  damagePlayer: (amount) =>
    set((state) => ({
      playerHP: Math.max(0, state.playerHP - amount),
    })),

  resetGame: () =>
    set({
      playerHP: 100,
      enemyHP: 100,
      stamina: 100,
      combo: 0,
      score: 0,
      gameState: 'menu',
    }),
}))

// This hook has been deprecated.
// Logic has been moved to context/GameContext.tsx
// Please use `import { useGame } from '../context/GameContext'` instead.
export const useGameEngine = () => {
    throw new Error("useGameEngine is deprecated. Use useGame from GameContext.");
};

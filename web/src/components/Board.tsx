import type { Level, RobotState } from '../game/engine.ts';

interface Props {
  level: Level;
  robot: RobotState;
  collided: boolean;
  visited: Set<string>;
}

export default function Board({ level, robot, collided, visited }: Props) {
  const cells = [];
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const k = `${x},${y}`;
      const isWall = level.walls.some((w) => w.x === x && w.y === y);
      const isGem = level.gems.some((g) => g.x === x && g.y === y) && !visited.has(k);
      const isGoal = level.goal.x === x && level.goal.y === y;
      const isRobot = robot.x === x && robot.y === y;

      cells.push(
        <div key={k} className="cell" data-wall={isWall || undefined}>
          {isWall && <span className="obj">🪨</span>}
          {isGem && <span className="obj">💎</span>}
          {isGoal && <span className="obj">🍎</span>}
          {isRobot && (
            <span
              className={collided ? 'robot hit' : 'robot'}
              style={{ transform: `rotate(${(robot.dir - 1) * 90}deg)` }}
            >
              ➤
            </span>
          )}
        </div>,
      );
    }
  }

  return (
    <div
      className="board"
      style={{ gridTemplateColumns: `repeat(${level.width}, 1fr)` }}
    >
      {cells}
    </div>
  );
}
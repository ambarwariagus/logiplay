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
      const isTrail = visited.has(k) && !isRobot;

      cells.push(
        <div
          key={k}
          className={isTrail ? 'cell trail' : 'cell'}
          data-wall={isWall || undefined}
          data-x={x}
          data-y={y}
        >
          {y === 0 && <span className="tick tick-top">{x + 1}</span>}
          {x === 0 && <span className="tick tick-left">{y + 1}</span>}
          {isWall && <span className="obj">🪨</span>}
          {isGem && <span className="obj gem">💎</span>}
          {isGoal && <span className="obj goal">🍎</span>}
          {isRobot && (
            <span className={collided ? 'robot hit' : 'robot'}>
              <span className="robot-dir" style={{ transform: `rotate(${robot.dir * 90}deg)` }}>
                <span className="robot-arrow">▲</span>
              </span>
              <span className="robot-face">🤖</span>
            </span>
          )}
        </div>,
      );
    }
  }

  return (
    <div
      className="board"
      style={{
        gridTemplateColumns: `repeat(${level.width}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${level.height}, minmax(0, 1fr))`,
      }}
      role="img"
      aria-label="Papan permainan robot"
    >
      {cells}
    </div>
  );
}

import type { PillarTag } from '../game/types.ts';
import { PILLAR_TAG_META } from '../game/types.ts';

export type ProblemStep = 'understand' | 'plan' | 'test' | 'improve' | 'done';

interface Props {
  step: ProblemStep;
  pillarTags?: PillarTag[];
  objective?: string;
}

const STEPS: { id: ProblemStep; icon: string; label: string }[] = [
  { id: 'understand', icon: '👀', label: 'Pahami' },
  { id: 'plan', icon: '🧩', label: 'Susun' },
  { id: 'test', icon: '▶', label: 'Uji' },
  { id: 'improve', icon: '🛠️', label: 'Perbaiki' },
];

/** Compact Polya 4-step problem-solving strip + learning objective + pillar badges (CT, M, L, PS). */
export default function ProblemSolvingStrip({ step, pillarTags = [], objective }: Props) {
  const order: ProblemStep[] = ['understand', 'plan', 'test', 'improve', 'done'];
  const curIdx = order.indexOf(step);

  return (
    <div className="ps-strip" aria-label="Alur pemecahan masalah">
      <div className="ps-steps">
        {STEPS.map((s, i) => {
          const active = s.id === step;
          const passed =
            step === 'done' ||
            (i < curIdx && step !== 'improve') ||
            (step === 'improve' && i < 3);
          return (
            <span
              key={s.id}
              className={`ps-step${active ? ' active' : ''}${passed ? ' passed' : ''}`}
            >
              <span>{s.icon}</span>
              <span>{s.label}</span>
            </span>
          );
        })}
      </div>
      {objective && <span className="ps-objective">🎯 {objective}</span>}
      {pillarTags.length > 0 && (
        <div className="pillar-tags" aria-label="Pilar belajar">
          {pillarTags.map((t) => (
            <span
              key={t}
              className={`pillar-tag tag-${t}`}
              title={PILLAR_TAG_META[t].full}
            >
              {PILLAR_TAG_META[t].label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

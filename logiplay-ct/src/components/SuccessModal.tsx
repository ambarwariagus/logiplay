import { useEffect, useRef } from 'react';
import { BADGES } from '../game/adventure.ts';
import AvatarFace from './AvatarFace.tsx';

interface Props {
  avatar: string;
  accessory: string;
  stars: number;
  primaryLabel: string;
  placementSummary?: string;
  rankUp: boolean;
  rankLabel?: string;
  newBadges: string[];
  showReplay: boolean;
  replayLabel?: string;
  onNext: () => void;
  onReplay: () => void;
  onMap: () => void;
}

export default function SuccessModal({
  avatar,
  accessory,
  stars,
  primaryLabel,
  placementSummary,
  rankUp,
  rankLabel,
  newBadges,
  showReplay,
  replayLabel = 'Main Lagi',
  onNext,
  onReplay,
  onMap,
}: Props) {
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    nextBtnRef.current?.focus();
  }, []);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="success-heading">
      <div className="success-card">
        <div className="success-hero">
          <div className="success-halo">
            <AvatarFace avatar={avatar} accessory={accessory} size="lg" />
          </div>
          <h2 id="success-heading" className="success-title">
            Hebat!
          </h2>
        </div>

        <div className="success-stars stars" aria-label={`${stars} dari 3 bintang`}>
          {[1, 2, 3].map((i) => (
            <span
              key={i}
              className={i <= stars ? 'star on' : 'star'}
              style={{ animationDelay: `${i * 90}ms` }}
            >
              ★
            </span>
          ))}
        </div>

        {placementSummary && <p className="success-note">{placementSummary}</p>}

        {rankUp && rankLabel && (
          <div className="rank-up-pill">🎉 Naik Jenjang: {rankLabel}!</div>
        )}

        {newBadges.length > 0 && (
          <div className="new-badges">
            {newBadges.map((id) => {
              const b = BADGES.find((x) => x.id === id);
              return b ? (
                <span key={id} className="new-badge-pill">
                  {b.icon} Stiker Baru: {b.title}
                </span>
              ) : null;
            })}
          </div>
        )}

        <div className="success-actions">
          <button
            ref={nextBtnRef}
            className="ctrl play success-primary"
            onClick={onNext}
          >
            <span>{primaryLabel}</span>
            <span className="btn-arrow" aria-hidden="true">
              ▶
            </span>
          </button>

          <div className={showReplay ? 'success-secondary-row two-col' : 'success-secondary-row'}>
            {showReplay && (
              <button className="success-sec replay-btn" onClick={onReplay}>
                <span aria-hidden="true">↺</span>
                <span>{replayLabel}</span>
              </button>
            )}
            <button className="ctrl success-sec map-btn" onClick={onMap}>
              <span aria-hidden="true">🗺️</span>
              <span>Peta</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import type { PlayerSkillProfile } from '../game/adaptive.ts';
import { DOMAINS, DOMAIN_META, domainRating, ratingToRank } from '../game/adaptive.ts';
import { ACCESSORIES, BADGES, WORLDS } from '../game/adventure.ts';
import type { Challenge, SkillTag } from '../game/types.ts';
import AvatarFace from './AvatarFace.tsx';

export const AVATARS = ['🦊', '🐼', '🐸', '🐵', '🦁', '🐧', '🐯', '🐰'];

function StarRow({ n }: { n: number }) {
  return (
    <span className="stars" aria-label={`${n} dari 3 bintang`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? 'star on' : 'star'}>
          ★
        </span>
      ))}
    </span>
  );
}

interface Props {
  progress: Record<string, number>;
  profile: PlayerSkillProfile;
  avatar: string;
  accessory: string;
  soundOn: boolean;
  onSelectChallenge: (c: Challenge) => void;
  onStartAdaptive: (skill?: SkillTag) => void;
  onStartPlacement: () => void;
  onChangeAvatar: (a: string) => void;
  onChangeAccessory: (id: string) => void;
  onToggleSound: () => void;
}

export default function AdventureMap({
  progress,
  profile,
  avatar,
  accessory,
  soundOn,
  onSelectChallenge,
  onStartAdaptive,
  onStartPlacement,
  onChangeAvatar,
  onChangeAccessory,
  onToggleSound,
}: Props) {
  const [modal, setModal] = useState<'none' | 'avatar' | 'badges'>('none');

  const totalStars = Object.values(progress).reduce((a, b) => a + b, 0);
  const avgRating = Math.round(
    DOMAINS.reduce((sum, d) => sum + domainRating(profile, d), 0) / DOMAINS.length,
  );
  const overallRank = ratingToRank(avgRating);

  return (
    <div className="screen map-screen">
      <header className="topbar map-topbar">
        <button
          className="avatar-trigger"
          onClick={() => setModal('avatar')}
          aria-label="Ganti avatar dan aksesori"
        >
          <AvatarFace avatar={avatar} accessory={accessory} size="md" />
        </button>
        <div className="brand-block">
          <h1>LogiPlay</h1>
          <span className="rank-chip">
            {overallRank.icon} {overallRank.label}
          </span>
        </div>
        <div className="top-actions">
          <span className="star-pill" aria-label={`Total ${totalStars} bintang`}>
            ★ {totalStars}
          </span>
          <button
            className="top-btn"
            onClick={() => setModal('badges')}
            aria-label="Buka buku stiker"
          >
            🏅 {profile.badges.length}/{BADGES.length}
          </button>
          <button
            className="top-btn placement-btn"
            onClick={onStartPlacement}
            aria-label="Mulai tes cepat penyesuaian level"
          >
            🚀 Tes Cepat
          </button>
          <button
            className="top-btn sound-btn"
            onClick={onToggleSound}
            aria-label={soundOn ? 'Matikan suara' : 'Nyalakan suara'}
          >
            {soundOn ? '🔊' : '🔇'}
          </button>
        </div>
      </header>

      <div className="map-scroll">
        <section className="adaptive-hero">
          <div className="hero-left">
            <div className="hero-title">🧭 Petualangan Adaptif</div>
            <p className="hero-desc">
              Tantangan otomatis menyesuaikan kemampuanmu — dari TK sampai SD!
            </p>
            <button className="adaptive-hero-btn" onClick={() => onStartAdaptive()}>
              Mulai Petualangan Adaptif ▶
            </button>
          </div>
          <div className="domain-meters" aria-label="Perkembangan kemampuan">
            {DOMAINS.map((d) => {
              const r = domainRating(profile, d);
              const rank = ratingToRank(r);
              const pct = Math.max(12, Math.min(100, Math.round(((r - 650) / 850) * 100)));
              return (
                <div key={d} className="domain-meter">
                  <div className="meter-head">
                    <span>
                      {DOMAIN_META[d].icon} {DOMAIN_META[d].label}
                    </span>
                    <span className="meter-rank">
                      {rank.icon} {rank.label}
                    </span>
                  </div>
                  <div className="meter-bar">
                    <div className="meter-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {WORLDS.map((w) => {
          const earned = w.challenges.reduce((sum, c) => sum + (progress[c.id] ?? 0), 0);
          const maxStars = w.challenges.length * 3;
          return (
            <section key={w.id} className={`world-card ${w.themeClass}`} data-world={w.id}>
              <div className="world-head">
                <div className="world-info">
                  <span className="world-icon">{w.icon}</span>
                  <div>
                    <h2 className="world-title">{w.title}</h2>
                    <div className="world-sub">{w.subtitle}</div>
                  </div>
                </div>
                <div className="world-actions">
                  <span className="world-stars">
                    ★ {earned}/{maxStars}
                  </span>
                  <button
                    className="world-adapt-btn"
                    onClick={() => onStartAdaptive(w.adaptiveSkill)}
                    aria-label={`Latihan adaptif ${w.title}`}
                  >
                    🧭 Latihan Adaptif
                  </button>
                </div>
              </div>
              <p className="world-story">{w.storyIntro}</p>
              <div className="level-grid">
                {w.challenges.map((c, idx) => (
                  <button
                    key={c.id}
                    className={c.isBoss ? 'level-card boss' : 'level-card'}
                    data-challenge-id={c.id}
                    onClick={() => onSelectChallenge(c)}
                  >
                    <div className="level-top">
                      <span className={`phase-badge phase-${c.curriculumPhase}`}>
                        {c.curriculumPhase}
                      </span>
                      {c.isBoss && (
                        <span className="boss-crown" aria-label="Tantangan Boss">
                          👑
                        </span>
                      )}
                    </div>
                    <span className="level-num">{idx + 1}</span>
                    <span className="level-name">{c.title}</span>
                    <StarRow n={progress[c.id] ?? 0} />
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {modal === 'avatar' && (
        <div className="overlay" onClick={() => setModal('none')}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Pilih Karakter & Aksesori</h3>
              <button className="close-btn" onClick={() => setModal('none')} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div className="modal-preview">
              <AvatarFace avatar={avatar} accessory={accessory} size="lg" />
            </div>
            <div className="avatar-row">
              {AVATARS.map((a) => (
                <button
                  key={a}
                  className={a === avatar ? 'avatar on' : 'avatar'}
                  onClick={() => onChangeAvatar(a)}
                  aria-label={`Pilih avatar ${a}`}
                >
                  {a}
                </button>
              ))}
            </div>
            <h4 className="modal-sub">Aksesori (terbuka dengan Bintang ★)</h4>
            <div className="acc-row">
              {ACCESSORIES.map((acc) => {
                const unlocked = totalStars >= acc.stars;
                return (
                  <button
                    key={acc.id}
                    className={`acc-btn${accessory === acc.id ? ' on' : ''}${unlocked ? '' : ' locked'}`}
                    disabled={!unlocked}
                    onClick={() => onChangeAccessory(acc.id)}
                  >
                    <span className="acc-icon">{acc.icon}</span>
                    <span className="acc-title">{acc.title}</span>
                    {!unlocked && <span className="acc-req">★ {acc.stars}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {modal === 'badges' && (
        <div className="overlay" onClick={() => setModal('none')}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>🏅 Buku Stiker Petualangan</h3>
              <button className="close-btn" onClick={() => setModal('none')} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div className="badge-grid">
              {BADGES.map((b) => {
                const earned = profile.badges.includes(b.id);
                return (
                  <div key={b.id} className={earned ? 'badge-item earned' : 'badge-item'}>
                    <span className="badge-icon">{earned ? b.icon : '🔒'}</span>
                    <div className="badge-title">{b.title}</div>
                    <div className="badge-desc">{b.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

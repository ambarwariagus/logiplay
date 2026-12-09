import { useState } from 'react';
import type { PlayerSkillProfile } from '../game/adaptive.ts';
import { DOMAINS, DOMAIN_META, domainRating, ratingToRank } from '../game/adaptive.ts';
import {
  ACCESSORIES,
  BADGES,
  CHAPTERS,
  WORLDS,
  phaseMastery,
  worldMastery,
} from '../game/adventure.ts';
import { sessionSizeFor } from '../game/session.ts';
import type { Challenge, CurriculumPhase, SkillTag } from '../game/types.ts';
import { KISHO_META, PHASE_META, PILLAR_TAG_META } from '../game/types.ts';
import AvatarFace from './AvatarFace.tsx';

export const AVATARS = ['🦊', '🐼', '🐸', '🐵', '🦁', '🐧', '🐯', '🐰'];

const PHASE_FILTERS: { id: 'all' | CurriculumPhase; icon: string; label: string }[] = [
  { id: 'all', icon: '🗺️', label: 'Semua Fase' },
  { id: 'F', icon: '🌱', label: PHASE_META.F },
  { id: 'A', icon: '🛠️', label: PHASE_META.A },
  { id: 'B', icon: '🏗️', label: PHASE_META.B },
  { id: 'C', icon: '🚀', label: PHASE_META.C },
];

const PHASES: CurriculumPhase[] = ['F', 'A', 'B', 'C'];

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
  const [phaseFilter, setPhaseFilter] = useState<'all' | CurriculumPhase>('all');

  const totalStars = Object.values(progress).reduce((a, b) => a + b, 0);
  const avgRating = Math.round(
    DOMAINS.reduce((sum, d) => sum + domainRating(profile, d), 0) / DOMAINS.length,
  );
  const overallRank = ratingToRank(avgRating);

  const masteryByWorld = new Map(WORLDS.map((w) => [w.id, worldMastery(w, progress)]));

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
            {overallRank.icon} {overallRank.label} · Logika, Matematika &amp; Kode
          </span>
        </div>
        <div className="top-actions">
          <span className="star-pill" aria-label={`Total ${totalStars} bintang`}>
            ★ {totalStars}
          </span>
          <button
            className="top-btn"
            onClick={() => setModal('badges')}
            aria-label="Buka laporan penguasaan dan stiker"
          >
            🏅 Laporan ({profile.badges.length}/{BADGES.length})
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
              Setiap dunia melatih 1 jenis permainan secara berjenjang (Fase F → A → B → C). Atau
              mulai mode adaptif agar kesulitan menyesuaikan kemampuanmu otomatis!
            </p>
            <button className="adaptive-hero-btn" onClick={() => onStartAdaptive()}>
              Mulai Petualangan Adaptif ▶
            </button>
          </div>
          <div className="domain-meters" aria-label="Perkembangan empat pilar belajar">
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

        <div className="phase-filter-bar" role="tablist" aria-label="Filter fase Kurikulum Merdeka">
          {PHASE_FILTERS.map((pf) => (
            <button
              key={pf.id}
              role="tab"
              aria-selected={phaseFilter === pf.id}
              className={phaseFilter === pf.id ? 'filter-chip on' : 'filter-chip'}
              onClick={() => setPhaseFilter(pf.id)}
            >
              <span>{pf.icon}</span>
              <span>{pf.label}</span>
            </button>
          ))}
        </div>

        {CHAPTERS.map((chap) => {
          const chapWorlds = WORLDS.filter((w) => w.chapter === chap.id).filter((w) =>
            phaseFilter === 'all'
              ? true
              : w.challenges.some((c) => c.curriculumPhase === phaseFilter),
          );
          if (chapWorlds.length === 0) return null;

          return (
            <div key={chap.id} className="chapter-group" data-chapter={chap.id}>
              <div className="chapter-header">
                <span className="chapter-icon">{chap.icon}</span>
                <div>
                  <h2 className="chapter-title">{chap.title}</h2>
                  <div className="chapter-sub">{chap.subtitle}</div>
                </div>
              </div>

              {chapWorlds.map((w) => {
                const visibleChallenges =
                  phaseFilter === 'all'
                    ? w.challenges
                    : w.challenges.filter((c) => c.curriculumPhase === phaseFilter);
                const m = masteryByWorld.get(w.id)!;
                const nextIdx = visibleChallenges.findIndex((c) => (progress[c.id] ?? 0) === 0);
                const prereqWorld = w.prerequisiteWorldId
                  ? WORLDS.find((x) => x.id === w.prerequisiteWorldId)
                  : undefined;
                const prereqMet =
                  !prereqWorld ||
                  ['tuntas', 'dikuasai'].includes(masteryByWorld.get(prereqWorld.id)!.status);

                return (
                  <section key={w.id} className={`world-card ${w.themeClass}`} data-world={w.id}>
                    <div className="world-head">
                      <div className="world-info">
                        <span className="world-icon">{w.icon}</span>
                        <div>
                          <div className="world-title-row">
                            <span className="stage-pill">Tahap {w.stageOrder}</span>
                            <h3 className="world-title">{w.title}</h3>
                            <span className="mechanic-pill">🎮 {w.mechanicLabel}</span>
                            <span className="pillar-tags">
                              {w.pillarTags.map((t) => (
                                <span
                                  key={t}
                                  className={`pillar-tag tag-${t}`}
                                  title={PILLAR_TAG_META[t].full}
                                >
                                  {t}
                                </span>
                              ))}
                            </span>
                          </div>
                          <div className="world-sub">{w.subtitle}</div>
                        </div>
                      </div>
                      <div className="world-actions">
                        <span className={`mastery-pill status-${m.status}`}>
                          {m.statusLabel} · {m.percent}%
                        </span>
                        <span className="world-stars">
                          ★ {m.earnedStars}/{m.maxStars}
                        </span>
                        <button
                          className="world-adapt-btn"
                          onClick={() => onStartAdaptive(w.adaptiveSkill)}
                          aria-label={`Latihan adaptif ${w.title}`}
                        >
                          🧭 Adaptif
                        </button>
                      </div>
                    </div>

                    <div className="world-mastery-bar" aria-label={`Penguasaan ${w.title} ${m.percent}%`}>
                      <div className="world-mastery-fill" style={{ width: `${m.percent}%` }} />
                    </div>

                    <div className="world-meta-row">
                      <p className="world-story">{w.storyIntro}</p>
                      {prereqWorld && !prereqMet && (
                        <span className="prereq-nudge">
                          📌 Disarankan selesaikan <strong>{prereqWorld.title}</strong> dulu
                        </span>
                      )}
                    </div>

                    <div className="adventure-path">
                      {visibleChallenges.map((c, idx) => {
                        const stars = progress[c.id] ?? 0;
                        const isNext = idx === nextIdx;
                        const globalNum = w.challenges.findIndex((x) => x.id === c.id) + 1;
                        const kInfo = c.kStage ? KISHO_META[c.kStage] : null;
                        return (
                          <div key={c.id} className="path-step">
                            <button
                              className={`level-card${c.isBoss ? ' boss' : ''}${stars > 0 ? ' solved' : ''}${isNext ? ' next-node' : ''}`}
                              data-challenge-id={c.id}
                              title={c.objective}
                              onClick={() => onSelectChallenge(c)}
                            >
                              {isNext && (
                                <span className="here-pin" aria-label="Tantangan berikutnya">
                                  {avatar}
                                </span>
                              )}
                              <div className="level-top">
                                <span className={`phase-badge phase-${c.curriculumPhase}`}>
                                  {c.curriculumPhase}
                                </span>
                                {kInfo && (
                                  <span
                                    className="kisho-badge"
                                    title={kInfo.label}
                                    aria-label={kInfo.label}
                                  >
                                    {kInfo.icon}
                                  </span>
                                )}
                              </div>
                              <span className="level-num">{globalNum}</span>
                              <span className="level-name">{c.title}</span>
                              <span className="level-cases">{sessionSizeFor(c)} kasus</span>
                              <StarRow n={stars} />
                            </button>
                            {idx < visibleChallenges.length - 1 && (
                              <span
                                className={stars > 0 ? 'path-link done' : 'path-link'}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          );
        })}
      </div>

      {modal === 'avatar' && (
        <div className="overlay" onClick={() => setModal('none')}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Pilih Karakter &amp; Aksesori</h3>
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
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>🏅 Laporan Penguasaan &amp; Stiker</h3>
              <button className="close-btn" onClick={() => setModal('none')} aria-label="Tutup">
                ✕
              </button>
            </div>

            <div className="phase-report" aria-label="Penguasaan per fase kurikulum">
              {PHASES.map((ph) => {
                const pm = phaseMastery(ph, progress);
                return (
                  <div key={ph} className="phase-report-item">
                    <div className="phase-report-head">
                      <span className={`phase-badge phase-${ph}`}>{PHASE_META[ph]}</span>
                      <strong>
                        {pm.solved}/{pm.total} ({pm.percent}%)
                      </strong>
                    </div>
                    <div className="world-mastery-bar">
                      <div className="world-mastery-fill" style={{ width: `${pm.percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="habits-row" aria-label="Kebiasaan pemecahan masalah">
              <div className="habit-card">
                <span className="habit-icon">👣</span>
                <span className="habit-val">{profile.habits.stepUsed}</span>
                <span className="habit-lbl">Uji Bertahap</span>
              </div>
              <div className="habit-card">
                <span className="habit-icon">💪</span>
                <span className="habit-val">{profile.habits.selfRecovered}</span>
                <span className="habit-lbl">Pantang Menyerah</span>
              </div>
              <div className="habit-card">
                <span className="habit-icon">⭐</span>
                <span className="habit-val">{profile.habits.optimalWins}</span>
                <span className="habit-lbl">Solusi Optimal</span>
              </div>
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

import AvatarFace from './AvatarFace.tsx';

interface Props {
  avatar: string;
  accessory: string;
  message: string;
  hintBlink: boolean;
  onRepeat: () => void;
  onHint: () => void;
}

/** Friendly guide: avatar + speech bubble + repeat-voice and hint buttons. */
export default function MascotBar({ avatar, accessory, message, hintBlink, onRepeat, onHint }: Props) {
  return (
    <div className="mascot-bar">
      <AvatarFace avatar={avatar} accessory={accessory} size="lg" />
      <div className="bubble" role="status" aria-live="polite">
        {message}
      </div>
      <button className="icon-btn" onClick={onRepeat} aria-label="Ulangi instruksi suara">
        🔊
      </button>
      <button
        className={hintBlink ? 'icon-btn hint-btn blink' : 'icon-btn hint-btn'}
        onClick={onHint}
        aria-label="Minta bantuan"
      >
        💡
      </button>
    </div>
  );
}

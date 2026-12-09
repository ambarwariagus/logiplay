import { ACCESSORIES } from '../game/adventure.ts';

interface Props {
  avatar: string;
  accessory: string;
  size?: 'sm' | 'md' | 'lg';
}

/** Avatar emoji with an optional accessory layered on top. */
export default function AvatarFace({ avatar, accessory, size = 'md' }: Props) {
  const acc = ACCESSORIES.find((a) => a.id === accessory);
  const showAcc = acc && acc.id !== 'none';
  return (
    <span className={`avatar-face size-${size}`} aria-hidden="true">
      <span className="avatar-emoji">{avatar}</span>
      {showAcc && <span className={`avatar-acc acc-${acc.id}`}>{acc.icon}</span>}
    </span>
  );
}

import { TONES } from '@/lib/design/tones';
import type { LinkData, Tone } from '@/types/content';

import { SmartLink } from './SmartLink';

interface ButtonProps {
  link: LinkData;
  /** Background the button sits on; picks a contrasting style. */
  tone: Tone;
  className?: string;
}

/** A call-to-action link styled as a button. */
export function Button({ link, tone, className = '' }: ButtonProps) {
  return (
    <SmartLink
      href={link.href}
      className={`inline-flex min-h-12 items-center justify-center rounded-control px-8 py-3 text-base font-normal tracking-wide transition-colors duration-200 ${TONES[tone].button} ${className}`}
    >
      {link.label}
    </SmartLink>
  );
}

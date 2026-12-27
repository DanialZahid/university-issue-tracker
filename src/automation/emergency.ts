import { normalizeText, phraseRegex } from './text';

export const EMERGENCY_WORDS = [
  'fire',
  'smoke',
  'gas leak',
  'short circuit',
  'electric shock',
  'sparks',
  'sparking',
  'injured',
  'injury',
  'unconscious',
  'ambulance',
  'assault',
];

const EMERGENCY = EMERGENCY_WORDS.map(phraseRegex);

export function hasEmergency(text: string): boolean {
  // "Fire extinguisher expired" and "fire drill schedule" are not fires.
  const cleaned = normalizeText(text)
    .replace(/fire extinguishers?/g, 'extinguisher')
    .replace(/fire drills?/g, 'drill');
  return EMERGENCY.some((rx) => rx.test(cleaned));
}

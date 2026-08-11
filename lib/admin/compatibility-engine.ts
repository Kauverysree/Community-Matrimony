export interface CompatibilityHighlight {
  label: string;
  emoji: string;
  score: number;
}

export interface CompatibilityResult {
  overall: number;
  highlights: CompatibilityHighlight[];
  message: string;
}

const CUTE_MESSAGES = [
  "You two could finish each other's sentences.",
  "Looks like destiny had a plan.",
  "A beautiful beginning is waiting.",
  "This match has serious soulmate vibes.",
  "Wedding bells might not be too far away.",
  "Stars seem to be cheering for this pair.",
];

function seededRandom(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function hashPair(nameA: string, nameB: string): number {
  const combined = [nameA.trim().toLowerCase(), nameB.trim().toLowerCase()].sort().join("|");
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    hash = (hash * 31 + combined.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(hash) || 1;
}

export function getCompatibility(nameA: string, nameB: string): CompatibilityResult {
  const rnd = seededRandom(hashPair(nameA, nameB));
  const scoreIn = (min: number, max: number) => Math.round(min + rnd() * (max - min));

  const highlights: CompatibilityHighlight[] = [
    { label: "Chemistry", emoji: "❤️", score: scoreIn(78, 99) },
    { label: "Communication", emoji: "💬", score: scoreIn(70, 96) },
    { label: "Family Values", emoji: "👨‍👩‍👧", score: scoreIn(75, 98) },
    { label: "Life Goals", emoji: "🎯", score: scoreIn(70, 95) },
  ];

  const overall = Math.round(highlights.reduce((sum, c) => sum + c.score, 0) / highlights.length);
  const message = CUTE_MESSAGES[Math.floor(rnd() * CUTE_MESSAGES.length)];

  return { overall, highlights, message };
}

export function matchLabel(score: number): string {
  if (score >= 90) return "Excellent Match";
  if (score >= 80) return "Highly Compatible";
  if (score >= 65) return "Good Match";
  return "Worth Exploring";
}

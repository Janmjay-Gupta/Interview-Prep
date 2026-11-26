import { Badge } from './ui';
import type { Difficulty, Frequency } from '../lib/types';

export function FrequencyBadge({ value }: { value: Frequency }) {
  const label = { high: 'Asked often', medium: 'Asked sometimes', low: 'Occasional' }[value];
  return <Badge tone={value === 'high' ? 'accent' : 'neutral'}>{label}</Badge>;
}

export function DifficultyBadge({ value }: { value: Difficulty }) {
  return <Badge tone={value === 'easy' ? 'teal' : value === 'medium' ? 'warn' : 'danger'}>{value[0]?.toUpperCase()}{value.slice(1)}</Badge>;
}

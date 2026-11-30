import { Blocks, Briefcase, Coffee, Database, Leaf, Network, Sparkles, Triangle, type LucideIcon } from 'lucide-react';

const map: Record<string, LucideIcon> = {
  coffee: Coffee, leaf: Leaf, network: Network, triangle: Triangle, blocks: Blocks, briefcase: Briefcase, database: Database, sparkles: Sparkles,
};

export const subjectIcon = (name: string): LucideIcon => map[name] ?? Blocks;

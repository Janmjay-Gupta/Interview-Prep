import { Blocks, Briefcase, Coffee, Leaf, Network, Triangle, type LucideIcon } from 'lucide-react';

const map: Record<string, LucideIcon> = {
  coffee: Coffee, leaf: Leaf, network: Network, triangle: Triangle, blocks: Blocks, briefcase: Briefcase,
};

export const subjectIcon = (name: string): LucideIcon => map[name] ?? Blocks;

export type Frequency = 'high' | 'medium' | 'low';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface GroupMeta { id: string; title: string }
export interface SubjectMeta { id: string; title: string; icon: string; description: string; groups: GroupMeta[] }

export interface Heading { id: string; text: string; depth: 2 | 3 }
export interface QAItem { id: string; q: string; a: string }
export interface QuizQuestion {
  id: string;
  prompt: string;
  options: { text: string; correct: boolean }[];
  explanation: string;
}

export interface Topic {
  kind: 'topic';
  id: string;
  subject: string;
  group: string;
  title: string;
  summary: string;
  order: number;
  level: string;
  frequency: Frequency;
  tags: string[];
  body: string;
  headings: Heading[];
  minutes: number;
  questions: QAItem[];
  quiz: QuizQuestion[];
}

export interface Problem {
  kind: 'problem';
  id: string;
  title: string;
  difficulty: Difficulty;
  pattern: string;
  frequency: Frequency;
  companies: string[];
  tags: string[];
  summary: string;
  sections: Record<string, string>;
}

export interface CompanyPage {
  id: string;
  title: string;
  order: number;
  body: string;
  headings: Heading[];
  questions: QAItem[];
}

export interface Company {
  id: string;
  name: string;
  tagline: string;
  pages: CompanyPage[];
}

export interface IndexedQuestion {
  id: string;
  q: string;
  a: string;
  url: string;
  context: string;
}

export interface Content {
  subjects: SubjectMeta[];
  topics: Topic[];
  topicById: Map<string, Topic>;
  problems: Problem[];
  problemById: Map<string, Problem>;
  companies: Company[];
  companyById: Map<string, Company>;
  questionById: Map<string, IndexedQuestion>;
  errors: string[];
}

export type Language = 'English' | 'German' | 'Latin' | 'Chinese';
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export interface Scene {
  title: string;
  description: string;
  coreSentences: string[];
  dialogue: {
    speaker: string;
    text: string;
  }[];
  extensions: string[];
}

export interface VocabularyItem {
  id?: number;
  word: string;
  translations: Record<Language, string>;
  pos: string;
  etymology?: string;
  collocations: string[];
  examples: string[];
  notes?: string;
  mastery: number;
}

export interface SentenceItem {
  id?: number;
  original: string;
  context?: string;
  rewritten?: string;
  corrected?: string;
  explanation?: string;
  pronunciation_score?: number;
  created_at?: string;
}

export interface PatternItem {
  id?: number;
  name: string;
  template: string;
  examples: string[];
  multilingual: Record<Language, string>;
}

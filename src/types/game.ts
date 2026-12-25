export interface VocabEntry {
  word: string;
  thaiTranslation: string;
  englishDefinition: string;
  thaiDefinition: string;
  exampleSentence: string;
  exampleThai: string;
  partOfSpeech?: string;
  note?: string;
}

export interface WordDefinition {
  word: string;
  partOfSpeech: string;
  englishDefinition: string;
  thaiDefinition: string;
  exampleSentence: string;
  exampleThai: string;
}

export type SvgPrimitive =
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
      rotate?: number;
    }
  | {
      type: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      type: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
      rotate?: number;
    }
  | {
      type: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      strokeWidth?: number;
      opacity?: number;
      roundCap?: boolean;
    }
  | {
      type: 'polygon';
      points: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      type: 'polyline';
      points: string;
      fill?: string;
      stroke: string;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      type: 'path';
      d: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
    };

export interface GeneratedIllustration {
  word: string;
  title: string;
  moodCaption: string;
  backgroundStart: string;
  backgroundEnd: string;
  accentColor: string;
  shapes: SvgPrimitive[];
}

export interface RoundResult {
  word: string;
  thaiTranslation: string;
  note?: string;
  partOfSpeech: string;
  englishDefinition: string;
  thaiDefinition: string;
  exampleSentence: string;
  exampleThai: string;
  wrongAttempts: number;
  hintsUsed: number;
  pointsDelta: number;
  illustration: GeneratedIllustration | null;
}

export interface CompletedSession {
  id: string;
  finishedAt: string;
  finalScore: number;
  startingScore: number;
  hintsRemaining: number;
  hintsUsedTotal: number;
  wrongAttemptsTotal: number;
  wordsCount: number;
  correctCount: number;
  performancePercent: number;
  results: RoundResult[];
}

export type ActiveTab = 'play' | 'rules' | 'vocabulary' | 'history';

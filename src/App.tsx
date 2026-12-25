/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { VOCAB_LIST, pickRandomSessionWords } from './data/vocab';
import type {
  ActiveTab,
  CompletedSession,
  GeneratedIllustration,
  RoundResult,
  VocabEntry,
  WordDefinition,
} from './types/game';
import {
  blankWordInSentence,
  countExactMatches,
  formatMaskedWord,
  getAlphaIndices,
  getInitialRevealedIndices,
  getNextUnveilIndex,
  isLetter,
  normalizeWord,
} from './utils/mask';
import {
  playCorrectChime,
  playHintChime,
  playKeyTap,
  playVictoryFanfare,
  playWrongChime,
  speakWord,
} from './utils/sound';
import { GeneratedArtwork } from './components/GeneratedArtwork';
import { WordTiles } from './components/WordTiles';
import { SessionSummary } from './components/SessionSummary';
import { RulesView } from './components/RulesView';
import { VocabularyView } from './components/VocabularyView';
import { HistoryView } from './components/HistoryView';

const SESSION_LENGTH = 10;
const STARTING_SCORE = 100;
const MAX_HINTS = 3;
const CORRECT_BONUS = 10;
const WRONG_PENALTY = 2;
const HINT_PENALTY = 1;
const MAX_POSSIBLE_SCORE = STARTING_SCORE + SESSION_LENGTH * CORRECT_BONUS;
const HISTORY_STORAGE_KEY = 'gwc_completed_sessions_v2';
const MUTE_STORAGE_KEY = 'gwc_muted_v1';
const LEXICON_COVER_SRC = '/src/assets/images/gwc_lexicon_cover_1798194520673.jpg';

function loadSavedHistory(): CompletedSession[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(sessions: CompletedSession[]): void {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

function buildInitialChars(word: string, revealed: Set<number>): string[] {
  return word.split('').map((ch, idx) => {
    if (!isLetter(ch)) return ch;
    return revealed.has(idx) ? ch.toUpperCase() : '';
  });
}

function entryToDefinition(entry: VocabEntry): WordDefinition {
  return {
    word: entry.word,
    partOfSpeech: entry.partOfSpeech ?? 'Word',
    englishDefinition: entry.englishDefinition,
    thaiDefinition: entry.thaiDefinition,
    exampleSentence: entry.exampleSentence,
    exampleThai: entry.exampleThai,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('play');
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Session state
  const [sessionWords, setSessionWords] = useState<VocabEntry[]>(() =>
    pickRandomSessionWords(SESSION_LENGTH),
  );
  const [roundIndex, setRoundIndex] = useState(0);
  const [score, setScore] = useState(STARTING_SCORE);
  const [hintsLeft, setHintsLeft] = useState(MAX_HINTS);
  const [roundResults, setRoundResults] = useState<RoundResult[]>([]);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [completedSession, setCompletedSession] = useState<CompletedSession | null>(null);
  const [history, setHistory] = useState<CompletedSession[]>(() => loadSavedHistory());

  const currentEntry = sessionWords[roundIndex] ?? sessionWords[0];
  const currentWord = currentEntry.word;

  const initialRevealed = useMemo(() => getInitialRevealedIndices(currentWord), [currentWord]);
  const [unveiledIndices, setUnveiledIndices] = useState<Set<number>>(() => new Set());
  const [chars, setChars] = useState<string[]>(() =>
    buildInitialChars(currentWord, getInitialRevealedIndices(currentWord)),
  );
  const [solved, setSolved] = useState(false);
  const scoredRoundRef = useRef<number | null>(null);
  const [roundHintsUsed, setRoundHintsUsed] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [previousWrongGuesses, setPreviousWrongGuesses] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{
    kind: 'error' | 'hint' | 'success';
    message: string;
    detail?: string;
  } | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [lastScoreDelta, setLastScoreDelta] = useState<{ amount: number; id: number } | null>(null);

  // Instant local definitions, with optional on-demand Gemini clue refresh
  const aiDefCacheRef = useRef<Map<string, WordDefinition>>(new Map());
  const illustrationCacheRef = useRef<Map<string, GeneratedIllustration>>(new Map());

  const [definition, setDefinition] = useState<WordDefinition>(() =>
    entryToDefinition(sessionWords[0]),
  );
  const [defRefreshing, setDefRefreshing] = useState(false);
  const [defNote, setDefNote] = useState<string | null>(null);

  const [illustration, setIllustration] = useState<GeneratedIllustration | null>(null);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  // Keep definition synced instantly when round changes (zero API call needed!)
  useEffect(() => {
    const cachedAi = aiDefCacheRef.current.get(currentWord.toLowerCase());
    setDefinition(cachedAi ?? entryToDefinition(currentEntry));
    setDefRefreshing(false);
    setDefNote(null);
  }, [currentWord, currentEntry]);

  const bestScore = useMemo(() => {
    const scores = history.map((s) => s.finalScore);
    if (completedSession) scores.push(completedSession.finalScore);
    return scores.length > 0 ? Math.max(...scores) : STARTING_SCORE;
  }, [history, completedSession]);

  const allRevealed = useMemo(() => {
    const merged = new Set(initialRevealed);
    unveiledIndices.forEach((idx) => merged.add(idx));
    return merged;
  }, [initialRevealed, unveiledIndices]);

  const nextUnveilIdx = useMemo(
    () => (solved ? null : getNextUnveilIndex(currentWord, allRevealed)),
    [currentWord, allRevealed, solved],
  );

  const flashScoreDelta = useCallback((amount: number) => {
    setLastScoreDelta({ amount, id: Date.now() });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  // Optional Gemini call to enrich or rephrase current word's definition
  const handleRefreshClueWithGemini = useCallback(async () => {
    if (defRefreshing) return;
    setDefRefreshing(true);
    setDefNote(null);
    try {
      const res = await fetch('/api/word/define', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: currentWord }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not reach Gemini right now.');
      const nextDef = data as WordDefinition;
      aiDefCacheRef.current.set(currentWord.toLowerCase(), nextDef);
      setDefinition(nextDef);
      setDefNote('Updated with a fresh Gemini definition.');
    } catch {
      setDefNote('Using built-in dictionary definition (offline fallback).');
    } finally {
      setDefRefreshing(false);
    }
  }, [defRefreshing, currentWord]);

  // Fetch custom illustration ONLY after player answers correctly
  const loadSolvedIllustration = useCallback(async (word: string, refresh = false) => {
    const key = word.toLowerCase();
    if (!refresh) {
      const cached = illustrationCacheRef.current.get(key);
      if (cached) {
        setIllustration(cached);
        setImgLoading(false);
        setImgError(null);
        return;
      }
    }

    setImgLoading(true);
    setImgError(null);
    if (refresh) setIllustration(null);

    try {
      const res = await fetch('/api/word/illustrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word, refresh }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Illustration unavailable.');
      }
      const ill = data as GeneratedIllustration;
      illustrationCacheRef.current.set(key, ill);
      setIllustration(ill);
      setRoundResults((prev) =>
        prev.map((r) => (r.word.toLowerCase() === key ? { ...r, illustration: ill } : r)),
      );
      setCompletedSession((prev) =>
        prev
          ? {
              ...prev,
              results: prev.results.map((r) =>
                r.word.toLowerCase() === key ? { ...r, illustration: ill } : r,
              ),
            }
          : prev,
      );
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Illustration unavailable.');
    } finally {
      setImgLoading(false);
    }
  }, []);

  const resetRoundInputs = useCallback((word: string) => {
    const init = getInitialRevealedIndices(word);
    setUnveiledIndices(new Set());
    setChars(buildInitialChars(word, init));
    setSolved(false);
    scoredRoundRef.current = null;
    setRoundHintsUsed(0);
    setWrongAttempts(0);
    setPreviousWrongGuesses([]);
    setFeedback(null);
    setShakeKey(0);
    setIllustration(null);
    setImgLoading(false);
    setImgError(null);
  }, []);

  const handleStartNewGame = useCallback(() => {
    const fresh = pickRandomSessionWords(SESSION_LENGTH);
    setSessionWords(fresh);
    setRoundIndex(0);
    setScore(STARTING_SCORE);
    setHintsLeft(MAX_HINTS);
    setRoundResults([]);
    setSessionComplete(false);
    setCompletedSession(null);
    setLastScoreDelta(null);
    resetRoundInputs(fresh[0].word);
    setActiveTab('play');
  }, [resetRoundInputs]);

  const handleChangeChar = useCallback(
    (index: number, value: string) => {
      if (solved || allRevealed.has(index) || !isLetter(currentWord[index])) return;
      if (value && !muted) playKeyTap();
      setChars((prev) => {
        const next = [...prev];
        next[index] = value.toUpperCase();
        return next;
      });
    },
    [solved, allRevealed, currentWord, muted],
  );

  // Sync full-word input field cleanly into letter tiles
  const handleFullInputChange = useCallback(
    (raw: string) => {
      if (solved) return;
      const lettersOnly = raw.replace(/[^a-zA-Z]/g, '').toUpperCase();
      setChars((prev) => {
        const next = [...prev];
        let ptr = 0;
        for (let i = 0; i < currentWord.length; i++) {
          if (!isLetter(currentWord[i])) {
            next[i] = currentWord[i];
            continue;
          }
          const chFromInput = lettersOnly[ptr] ?? '';
          if (allRevealed.has(i)) {
            next[i] = currentWord[i].toUpperCase();
            if (chFromInput === currentWord[i].toUpperCase()) {
              ptr++;
            }
          } else {
            next[i] = chFromInput;
            ptr++;
          }
        }
        return next;
      });
    },
    [solved, currentWord, allRevealed],
  );

  const currentGuessString = useMemo(() => {
    return currentWord
      .split('')
      .map((ch, idx) => {
        if (!isLetter(ch)) return ch;
        if (allRevealed.has(idx)) return ch.toUpperCase();
        return (chars[idx] || '').toUpperCase();
      })
      .join('');
  }, [currentWord, allRevealed, chars]);

  const hasEmptyEditableSlot = useMemo(() => {
    for (let i = 0; i < currentWord.length; i++) {
      if (isLetter(currentWord[i]) && !allRevealed.has(i) && !(chars[i] || '').trim()) {
        return true;
      }
    }
    return false;
  }, [currentWord, allRevealed, chars]);

  const handleUnveilLetter = useCallback(() => {
    if (solved || hintsLeft <= 0 || nextUnveilIdx === null) return;
    const revealedChar = currentWord[nextUnveilIdx].toUpperCase();

    if (!muted) playHintChime();
    const deducted = Math.min(score, HINT_PENALTY);
    setHintsLeft((prev) => Math.max(0, prev - 1));
    setRoundHintsUsed((prev) => prev + 1);
    setScore((prev) => Math.max(0, prev - HINT_PENALTY));
    flashScoreDelta(-deducted);
    setUnveiledIndices((prev) => {
      const next = new Set(prev);
      next.add(nextUnveilIdx);
      return next;
    });
    setChars((prev) => {
      const next = [...prev];
      next[nextUnveilIdx] = revealedChar;
      return next;
    });
    const remaining = Math.max(0, hintsLeft - 1);
    setFeedback({
      kind: 'hint',
      message: `Revealed “${revealedChar}” in position ${nextUnveilIdx + 1} (${deducted > 0 ? '−1 point' : 'score stays at 0'}).`,
      detail: `${remaining} ${remaining === 1 ? 'hint' : 'hints'} remaining in this session.`,
    });
  }, [solved, hintsLeft, nextUnveilIdx, currentWord, muted, score, flashScoreDelta]);

  const handleSubmitGuess = useCallback(() => {
    // Prevent multiple scoring for the same question
    if (solved || scoredRoundRef.current === roundIndex) return;

    if (hasEmptyEditableSlot) {
      setShakeKey((k) => k + 1);
      setFeedback({
        kind: 'error',
        message: 'Fill every blank letter before submitting your guess.',
      });
      return;
    }

    const guessedNorm = normalizeWord(currentGuessString);
    const targetNorm = normalizeWord(currentWord);

    if (guessedNorm === targetNorm) {
      scoredRoundRef.current = roundIndex;
      if (!muted) playCorrectChime();
      setScore((prev) => prev + CORRECT_BONUS);
      flashScoreDelta(CORRECT_BONUS);
      setSolved(true);
      setFeedback({
        kind: 'success',
        message: `Correct! +${CORRECT_BONUS} points.`,
        detail: 'Official Thai translation, example sentences, and artwork unlocked.',
      });

      const pointsDelta = CORRECT_BONUS - wrongAttempts * WRONG_PENALTY - roundHintsUsed * HINT_PENALTY;
      const result: RoundResult = {
        word: currentEntry.word,
        thaiTranslation: currentEntry.thaiTranslation,
        note: currentEntry.note,
        partOfSpeech: definition.partOfSpeech,
        englishDefinition: definition.englishDefinition,
        thaiDefinition: definition.thaiDefinition,
        exampleSentence: definition.exampleSentence,
        exampleThai: definition.exampleThai,
        wrongAttempts,
        hintsUsed: roundHintsUsed,
        pointsDelta,
        illustration: illustrationCacheRef.current.get(targetNorm) ?? null,
      };
      setRoundResults((prev) => [...prev, result]);

      // Fetch generative illustration ONLY after a correct answer
      loadSolvedIllustration(currentEntry.word, false);
    } else {
      if (!muted) playWrongChime();
      const deducted = Math.min(score, WRONG_PENALTY);
      setScore((prev) => Math.max(0, prev - WRONG_PENALTY));
      flashScoreDelta(-deducted);
      setWrongAttempts((prev) => prev + 1);
      setShakeKey((k) => k + 1);
      setPreviousWrongGuesses((prev) =>
        prev.includes(currentGuessString.toUpperCase())
          ? prev
          : [currentGuessString.toUpperCase(), ...prev].slice(0, 5),
      );
      const exactMatches = countExactMatches(currentWord, chars, allRevealed);
      const editableCount = currentWord
        .split('')
        .filter((ch, idx) => isLetter(ch) && !allRevealed.has(idx)).length;
      setFeedback({
        kind: 'error',
        message: `Nice try! “${currentGuessString.toUpperCase()}” isn’t quite right (${deducted > 0 ? `−${deducted} points` : 'score stays at 0'}).`,
        detail:
          editableCount > 0
            ? `${exactMatches} of ${editableCount} blank ${editableCount === 1 ? 'letter matches' : 'letters match'} the exact spot — keep going!`
            : 'Take another look at the definitions and try again!',
      });
    }
  }, [
    solved,
    roundIndex,
    hasEmptyEditableSlot,
    currentGuessString,
    currentWord,
    muted,
    flashScoreDelta,
    wrongAttempts,
    roundHintsUsed,
    currentEntry,
    definition,
    loadSolvedIllustration,
    score,
    chars,
    allRevealed,
  ]);

  const handleNextQuestion = useCallback(() => {
    if (!solved) return;
    if (roundIndex + 1 >= SESSION_LENGTH) {
      if (!muted) playVictoryFanfare();
      const perf = Math.min(
        100,
        Math.max(0, Math.round((score / MAX_POSSIBLE_SCORE) * 100)),
      );
      const finished: CompletedSession = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        finishedAt: new Date().toISOString(),
        finalScore: score,
        startingScore: STARTING_SCORE,
        hintsRemaining: hintsLeft,
        hintsUsedTotal: MAX_HINTS - hintsLeft,
        wrongAttemptsTotal: roundResults.reduce((acc, r) => acc + r.wrongAttempts, 0),
        wordsCount: SESSION_LENGTH,
        correctCount: roundResults.length,
        performancePercent: perf,
        results: roundResults,
      };
      setCompletedSession(finished);
      setSessionComplete(true);
      const nextHistory = [finished, ...history].slice(0, 30);
      setHistory(nextHistory);
      saveHistory(nextHistory);
      return;
    }

    const nextIdx = roundIndex + 1;
    setRoundIndex(nextIdx);
    resetRoundInputs(sessionWords[nextIdx].word);
  }, [solved, roundIndex, muted, score, hintsLeft, roundResults, history, sessionWords, resetRoundInputs]);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
  }, []);

  useEffect(() => {
    if (!solved || sessionComplete || activeTab !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNextQuestion();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [solved, sessionComplete, activeTab, handleNextQuestion]);

  const alphaCount = getAlphaIndices(currentWord).length;
  const progressPercent = Math.round(((roundIndex + (solved ? 1 : 0)) / SESSION_LENGTH) * 100);
  const preAnswerExample = useMemo(
    () => blankWordInSentence(definition.exampleSentence, currentWord),
    [definition.exampleSentence, currentWord],
  );

  return (
    <div className="min-h-screen flex flex-col gwc-canvas-bg text-white">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 bg-[#0B122B]/85 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className="font-display text-base sm:text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            The Gemini Word Challenge
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {(
              [
                { id: 'play', label: 'Play' },
                { id: 'rules', label: 'How to Play' },
                { id: 'vocabulary', label: 'Vocabulary' },
                { id: 'history', label: 'History' },
              ] as Array<{ id: ActiveTab; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[#E5B84B] text-white'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary gold action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleStartNewGame}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#0E1530] bg-[#E5B84B] rounded-xl hover:bg-[#F0C962] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              New Game
            </button>
          </div>
        </div>
      </header>

      {/* Mobile navigation row */}
      <nav
        className="flex md:hidden items-center justify-around border-b border-white/10 bg-[#0B122B]/70 px-2 py-2 text-xs font-medium"
        aria-label="Mobile navigation"
      >
        {(
          [
            { id: 'play', label: 'Play' },
            { id: 'rules', label: 'Rules' },
            { id: 'vocabulary', label: 'Words' },
            { id: 'history', label: 'History' },
          ] as Array<{ id: ActiveTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTab === item.id
                ? 'bg-[#E5B84B] text-[#0E1530] font-semibold'
                : 'text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'rules' && (
          <RulesView totalVocabCount={VOCAB_LIST.length} onStartGame={() => setActiveTab('play')} />
        )}

        {activeTab === 'vocabulary' && <VocabularyView words={VOCAB_LIST} />}

        {activeTab === 'history' && (
          <HistoryView
            sessions={history}
            bestScore={bestScore}
            onClearHistory={handleClearHistory}
            onStartGame={() => setActiveTab('play')}
          />
        )}

        {activeTab === 'play' && sessionComplete && completedSession && (
          <SessionSummary
            session={completedSession}
            bestScore={bestScore}
            onPlayAgain={handleStartNewGame}
            onViewHistory={() => setActiveTab('history')}
          />
        )}

        {activeTab === 'play' && !sessionComplete && (
          <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-7 sm:py-9 space-y-6 animate-gwc-fade-up">
            {/* Unboxed Status Strip + Gold Progress Bar */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300 tabular-nums">
                  <span className="font-semibold text-white">
                    Round {roundIndex + 1}/{SESSION_LENGTH}
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span>
                    Score:{' '}
                    <strong className="font-mono text-[#F2CD6B] font-semibold">{score}</strong>
                    {lastScoreDelta && (
                      <span
                        key={lastScoreDelta.id}
                        className={`ml-1.5 font-mono text-xs font-semibold animate-gwc-pop inline-block ${
                          lastScoreDelta.amount > 0
                            ? 'text-emerald-300'
                            : lastScoreDelta.amount === -1
                              ? 'text-[#F2CD6B]'
                              : lastScoreDelta.amount === 0
                                ? 'text-slate-300'
                                : 'text-rose-300'
                        }`}
                      >
                        {lastScoreDelta.amount > 0
                          ? `+${lastScoreDelta.amount}`
                          : lastScoreDelta.amount}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span>
                    Hints Left:{' '}
                    <strong className="font-mono text-white font-semibold">{hintsLeft}/3</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={toggleMute}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
                </button>
              </div>

              {/* Smooth Gold Progress Bar */}
              <div
                className="w-full h-2 rounded-full bg-white/15 overflow-hidden"
                role="progressbar"
                aria-valuenow={roundIndex + (solved ? 1 : 0)}
                aria-valuemin={0}
                aria-valuemax={SESSION_LENGTH}
                aria-label="10-question progress bar"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#D4A024] via-[#E5B84B] to-[#F5D67A] transition-all duration-300"
                  style={{ width: `${Math.max(4, progressPercent)}%` }}
                />
              </div>
            </div>

            {/* Balanced 2-Column White Cards Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left White Card: Interactive Word Guessing Desk */}
              <div className="lg:col-span-7 bg-white text-[#12182B] rounded-2xl shadow-[0_24px_60px_-20px_rgba(5,8,25,0.5)] p-6 sm:p-8 flex flex-col justify-between gap-7">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#525C72] tabular-nums">
                      <span>
                        {alphaCount} {alphaCount === 1 ? 'letter' : 'letters'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {initialRevealed.size} starter {initialRevealed.size === 1 ? 'hint' : 'hints'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{definition.partOfSpeech}</span>
                      {currentEntry.note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{currentEntry.note}</span>
                        </>
                      )}
                    </div>

                    <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#12182B] leading-tight">
                      {solved
                        ? currentEntry.word
                        : `Question ${roundIndex + 1} of ${SESSION_LENGTH}`}
                    </h1>

                    {!solved && (
                      <p
                        className="font-mono text-sm tracking-widest text-[#525C72]"
                        aria-hidden="true"
                      >
                        {formatMaskedWord(currentWord, allRevealed)}
                      </p>
                    )}
                  </div>

                  {/* Tactile Letter Tiles */}
                  <WordTiles
                    word={currentWord}
                    chars={chars}
                    initialRevealed={initialRevealed}
                    unveiledIndices={unveiledIndices}
                    solved={solved}
                    shakeKey={shakeKey}
                    onChangeChar={handleChangeChar}
                    onSubmit={handleSubmitGuess}
                  />

                  {!solved ? (
                    <div className="space-y-4 pt-1">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="answer-input"
                          className="block text-xs font-medium text-[#525C72]"
                        >
                          Answer Input (type directly in tiles or here)
                        </label>
                        <input
                          id="answer-input"
                          type="text"
                          value={currentGuessString}
                          onChange={(e) => handleFullInputChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSubmitGuess();
                            }
                          }}
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          placeholder={`Enter ${alphaCount}-letter word…`}
                          className="w-full px-4 py-3 font-mono text-base uppercase tracking-wider bg-[#F4F6FB] border border-[#D4DAE8] rounded-xl text-[#12182B] focus:outline-none focus:bg-white focus:border-[#4F46A5] focus:ring-3 focus:ring-[#4F46A5]/15 transition-colors"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleSubmitGuess}
                          className="px-6 py-3 text-sm font-semibold text-white bg-[#1B2150] rounded-xl hover:bg-[#272F6B] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                        >
                          Submit
                        </button>
                        <button
                          type="button"
                          onClick={handleUnveilLetter}
                          disabled={hintsLeft <= 0 || nextUnveilIdx === null}
                          className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#8A5D0A] bg-[#FEF6DF] border border-[#E5B84B] rounded-xl hover:bg-[#FCEEC6] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Lightbulb className="w-4 h-4" aria-hidden="true" />
                          <span>Unveil a Letter</span>
                          <span className="font-mono text-xs tabular-nums">({hintsLeft})</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Post-Answer Official Reveal (ONLY shown after correct answer!) */
                    <div className="space-y-5 pt-4 border-t border-[#E4E7F0] animate-gwc-fade-up">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-[#525C72]">
                          Official Thai Translation (คำแปลภาษาไทย)
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-2xl sm:text-3xl font-semibold text-[#0F7A5A]">
                            {currentEntry.thaiTranslation}
                          </p>
                          <button
                            type="button"
                            onClick={() => speakWord(currentEntry.word)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#12182B] bg-[#F3F5FA] border border-[#DCE1EE] rounded-lg hover:bg-[#E7EBF5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Pronounce
                          </button>
                        </div>
                      </div>

                      <div className="bg-[#F6F8FC] border border-[#E4E7F0] rounded-xl p-4 space-y-1.5">
                        <p className="text-xs font-medium text-[#525C72]">Example Sentence</p>
                        <p className="text-sm sm:text-base font-medium text-[#12182B] leading-relaxed">
                          “{definition.exampleSentence}”
                        </p>
                        <p className="text-sm text-[#525C72] leading-relaxed">
                          {definition.exampleThai}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleNextQuestion}
                          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0E1530] bg-[#E5B84B] rounded-xl hover:bg-[#F0C962] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                        >
                          {roundIndex + 1 >= SESSION_LENGTH ? 'See Results' : 'Next Question'}
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Feedback Area */}
                <div className="space-y-2.5 pt-4 border-t border-[#E4E7F0]">
                  {feedback ? (
                    <div
                      className={`flex items-start gap-2.5 text-sm rounded-xl px-4 py-3 border ${
                        feedback.kind === 'success'
                          ? 'bg-[#E8F6F0] border-[#0F7A5A]/25 text-[#0F7A5A]'
                          : feedback.kind === 'hint'
                            ? 'bg-[#FEF6DF] border-[#E5B84B]/55 text-[#8A5D0A]'
                            : 'bg-[#FDEEEF] border-[#B42E36]/25 text-[#B42E36]'
                      }`}
                      role="status"
                      aria-live="polite"
                    >
                      {feedback.kind === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      ) : feedback.kind === 'hint' ? (
                        <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <XCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                      )}
                      <div className="space-y-0.5">
                        <p className="font-semibold">{feedback.message}</p>
                        {feedback.detail && <p className="text-xs opacity-90">{feedback.detail}</p>}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#525C72] tabular-nums">
                      <span>Correct: +10</span>
                      <span aria-hidden="true">·</span>
                      <span>Wrong: −2</span>
                      <span aria-hidden="true">·</span>
                      <span>Unveil a Letter: −1</span>
                      <span aria-hidden="true">·</span>
                      <span>Min Score: 0</span>
                    </div>
                  )}

                  {previousWrongGuesses.length > 0 && !solved && (
                    <p className="text-xs text-[#525C72]">
                      Previous tries:{' '}
                      <span className="font-mono font-medium text-[#B42E36]">
                        {previousWrongGuesses.join(' · ')}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Right White Card: Bilingual Definitions + Post-Answer Illustration Stage */}
              <div className="lg:col-span-5 bg-white text-[#12182B] rounded-2xl shadow-[0_24px_60px_-20px_rgba(5,8,25,0.5)] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-medium text-[#8A5D0A]">Bilingual Definitions</p>
                    <button
                      type="button"
                      onClick={handleRefreshClueWithGemini}
                      disabled={defRefreshing}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#525C72] hover:text-[#1B2150] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      title="Optionally ask Gemini for an alternative clue"
                    >
                      {defRefreshing ? (
                        <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                      )}
                      {defRefreshing ? 'Updating…' : 'AI Clue'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[#525C72]">English Definition</p>
                    <p className="text-base sm:text-[17px] leading-relaxed text-[#12182B] font-medium">
                      {definition.englishDefinition}
                    </p>
                  </div>

                  <div className="border-t border-[#E4E7F0] pt-4 space-y-1.5">
                    <p className="text-xs font-medium text-[#525C72]">Thai Definition</p>
                    <p className="text-base leading-relaxed text-[#12182B]">
                      {definition.thaiDefinition}
                    </p>
                  </div>

                  {!solved && preAnswerExample && (
                    <div className="border-t border-[#E4E7F0] pt-4 space-y-1">
                      <p className="text-xs font-medium text-[#525C72]">Context Hint</p>
                      <p className="text-sm italic leading-relaxed text-[#525C72]">
                        “{preAnswerExample}”
                      </p>
                    </div>
                  )}

                  {defNote && <p className="text-xs text-[#525C72]">{defNote}</p>}
                </div>

                {/* Visual Stage: Locked preview while guessing -> Generated Illustration ONLY after correct answer */}
                <div className="border-t border-[#E4E7F0] pt-5">
                  {solved ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#525C72]">
                        Word Illustration · {currentEntry.word}
                      </p>
                      <GeneratedArtwork
                        illustration={illustration}
                        loading={imgLoading}
                        error={imgError}
                        word={currentEntry.word}
                        onRetry={() => loadSolvedIllustration(currentEntry.word, true)}
                      />
                    </div>
                  ) : (
                    <div className="relative w-full aspect-[4/3] max-h-[210px] rounded-xl overflow-hidden border border-[#E4E7F0] bg-[#F3F5FA]">
                      <img
                        src={LEXICON_COVER_SRC}
                        alt="Minimalist wooden letter blocks and linen dictionary cover"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B122B]/85 via-[#0B122B]/50 to-transparent px-4 py-3">
                        <p className="text-xs text-white leading-snug">
                          Solve this word to reveal its Thai translation, example sentences, and
                          illustration.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quiet utility strip below the board */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs text-slate-300">
              <p className="tabular-nums">
                Instant 10-word randomized challenge from {VOCAB_LIST.length} English-Thai entries.
              </p>
              <button
                type="button"
                onClick={handleStartNewGame}
                className="inline-flex items-center gap-1.5 font-medium text-slate-200 hover:text-[#F2CD6B] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Shuffle a new 10-word session
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-white/10 mt-10">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
          <span>The Gemini Word Challenge (GWC)</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Rules &amp; Scoring
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vocabulary')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Vocabulary ({VOCAB_LIST.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              History
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

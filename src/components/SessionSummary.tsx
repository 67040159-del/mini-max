import { RotateCcw, Volume2 } from 'lucide-react';
import type { CompletedSession } from '../types/game';
import { speakWord } from '../utils/sound';
import { GeneratedArtwork } from './GeneratedArtwork';

interface SessionSummaryProps {
  session: CompletedSession;
  bestScore: number;
  onPlayAgain: () => void;
  onViewHistory: () => void;
}

const VICTORY_CREST_SRC = '/src/assets/images/gwc_victory_crest_1798194522085.jpg';

function getFeedbackMessage(percent: number): { heading: string; message: string } {
  if (percent >= 95) {
    return {
      heading: 'Outstanding Mastery!',
      message:
        'Exceptional command of English-Thai vocabulary. You breezed through the challenge with precision and poise.',
    };
  }
  if (percent >= 80) {
    return {
      heading: 'Great Work!',
      message:
        'A strong session across 10 randomized words. Keep exploring new entries to push closer to a perfect 200.',
    };
  }
  if (percent >= 60) {
    return {
      heading: 'Solid Progress!',
      message:
        'You completed every word and grew your bilingual recall. Review the example sentences below to lock them in.',
    };
  }
  return {
    heading: 'Keep Practicing!',
    message:
      'Every solved word strengthens your memory. Start another randomized round to beat this score!',
  };
}

export function SessionSummary({
  session,
  bestScore,
  onPlayAgain,
  onViewHistory,
}: SessionSummaryProps) {
  const isPersonalBest = session.finalScore >= bestScore;
  const feedback = getFeedbackMessage(session.performancePercent);

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 animate-gwc-fade-up">
      {/* Main Results White Card */}
      <div className="bg-white text-[#12182B] rounded-2xl shadow-[0_24px_60px_-20px_rgba(5,8,25,0.5)] p-6 sm:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#525C72] tabular-nums">
              <span>Session Complete</span>
              <span aria-hidden="true">·</span>
              <span>{session.wordsCount} Questions Finished</span>
              {isPersonalBest && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#8A5D0A]">Personal Best</span>
                </>
              )}
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#12182B] leading-tight">
                {feedback.heading}
              </h1>
              <p className="text-base text-[#525C72] max-w-xl leading-relaxed">
                {feedback.message}
              </p>
            </div>

            {/* Key Results Row */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-[#E4E7F0]">
              <div>
                <div className="text-xs text-[#525C72]">Final Score</div>
                <div className="font-mono text-2xl font-semibold text-[#8A5D0A] tabular-nums">
                  {session.finalScore}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#525C72]">Correct Answers</div>
                <div className="font-mono text-2xl font-semibold text-[#0F7A5A] tabular-nums">
                  {session.correctCount}/{session.wordsCount}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#525C72]">Incorrect Tries</div>
                <div className="font-mono text-2xl font-semibold text-[#B42E36] tabular-nums">
                  {session.wrongAttemptsTotal}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#525C72]">Hints Used</div>
                <div className="font-mono text-2xl font-semibold text-[#12182B] tabular-nums">
                  {session.hintsUsedTotal}/3
                </div>
              </div>
              <div>
                <div className="text-xs text-[#525C72]">Performance</div>
                <div className="font-mono text-2xl font-semibold text-[#1B2150] tabular-nums">
                  {session.performancePercent}%
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-3">
              <button
                type="button"
                onClick={onPlayAgain}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0E1530] bg-[#E5B84B] rounded-xl hover:bg-[#F0C962] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onViewHistory}
                className="px-4 py-3 text-sm font-medium text-[#12182B] bg-[#F3F5FA] border border-[#DCE1EE] rounded-xl hover:bg-[#E7EBF5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                View History
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="w-52 h-52 sm:w-60 sm:h-60 rounded-full overflow-hidden border-2 border-[#E5B84B]/50 bg-[#F7F7F5] shadow-md">
              <img
                src={VICTORY_CREST_SRC}
                alt="Laurel wreath crest celebrating session completion"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover mix-blend-multiply"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Reviewed 10 Words Grid */}
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Session Word Review
          </h2>
          <p className="text-xs text-slate-300 tabular-nums">Best Score: {bestScore}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {session.results.map((item, idx) => (
            <article
              key={`${item.word}-${idx}`}
              className="bg-white text-[#12182B] rounded-2xl p-5 flex flex-col gap-4 shadow-[0_14px_32px_-12px_rgba(5,8,25,0.4)]"
            >
              <GeneratedArtwork
                illustration={item.illustration}
                loading={false}
                error={null}
                compact
                word={item.word}
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#525C72] tabular-nums">
                  <span>
                    Q{idx + 1}/10 · {item.partOfSpeech}
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      item.pointsDelta >= 0 ? 'text-[#0F7A5A]' : 'text-[#B42E36]'
                    }`}
                  >
                    {item.pointsDelta >= 0 ? `+${item.pointsDelta}` : item.pointsDelta} pts
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-[#12182B]">{item.word}</h3>
                  <button
                    type="button"
                    onClick={() => speakWord(item.word)}
                    className="p-1.5 text-[#525C72] hover:text-[#1B2150] rounded-lg hover:bg-[#F3F5FA] transition-colors cursor-pointer"
                    aria-label={`Pronounce ${item.word}`}
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <p className="text-sm font-semibold text-[#0F7A5A]">{item.thaiTranslation}</p>
                <p className="text-xs text-[#525C72] italic leading-relaxed">
                  “{item.exampleSentence}”
                </p>
                <p className="text-xs text-[#525C72] leading-relaxed">{item.exampleThai}</p>
              </div>
              <div className="mt-auto pt-3 border-t border-[#E4E7F0] flex items-center gap-3 text-xs text-[#525C72] tabular-nums">
                <span>Wrong tries: {item.wrongAttempts}</span>
                <span aria-hidden="true">·</span>
                <span>Hints: {item.hintsUsed}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

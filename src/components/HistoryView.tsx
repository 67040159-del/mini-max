import { Trash2 } from 'lucide-react';
import type { CompletedSession } from '../types/game';

interface HistoryViewProps {
  sessions: CompletedSession[];
  bestScore: number;
  onClearHistory: () => void;
  onStartGame: () => void;
}

export function HistoryView({
  sessions,
  bestScore,
  onClearHistory,
  onStartGame,
}: HistoryViewProps) {
  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 animate-gwc-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[#E5B84B] tabular-nums">
            Saved Locally · {sessions.length} Completed {sessions.length === 1 ? 'Session' : 'Sessions'}
            {sessions.length > 0 ? ` · Best Score ${bestScore}` : ''}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
            Session History
          </h1>
        </div>
        {sessions.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-white/10 border border-white/20 rounded-xl hover:bg-[#B42E36]/80 hover:border-[#B42E36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear History
          </button>
        )}
      </div>

      {sessions.length === 0 ? (
        <div className="bg-white text-[#12182B] rounded-2xl shadow-[0_24px_60px_-20px_rgba(5,8,25,0.5)] p-12 text-center space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#12182B]">
            No completed sessions yet
          </h2>
          <p className="text-sm text-[#525C72] max-w-md mx-auto">
            Finish a 10-word session to save your final score, performance percentage, wrong tries,
            and hints used in your browser.
          </p>
          <button
            type="button"
            onClick={onStartGame}
            className="px-6 py-2.5 text-sm font-semibold text-[#0E1530] bg-[#E5B84B] rounded-xl hover:bg-[#F0C962] transition-colors cursor-pointer"
          >
            Continue Playing
          </button>
        </div>
      ) : (
        <div className="bg-white text-[#12182B] rounded-2xl shadow-[0_24px_60px_-20px_rgba(5,8,25,0.5)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E4E7F0] bg-[#F6F8FC] text-xs font-medium text-[#525C72]">
                  <th className="py-3 px-4">Completed</th>
                  <th className="py-3 px-4 text-right">Final Score</th>
                  <th className="py-3 px-4 text-right">Performance</th>
                  <th className="py-3 px-4 text-right">Hints</th>
                  <th className="py-3 px-4 text-right">Wrong Tries</th>
                  <th className="py-3 px-4">Words Played</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7F0] text-sm tabular-nums">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F6F8FC] transition-colors">
                    <td className="py-3 px-4 text-[#525C72] whitespace-nowrap">
                      {formatDate(s.finishedAt)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#8A5D0A]">
                      {s.finalScore}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#1B2150]">
                      {s.performancePercent ?? Math.round((s.finalScore / 200) * 100)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#12182B]">
                      {s.hintsUsedTotal}/3
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#12182B]">
                      {s.wrongAttemptsTotal}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#525C72]">
                      {s.results.map((r) => r.word).join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

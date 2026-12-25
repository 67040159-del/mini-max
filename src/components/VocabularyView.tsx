import { useMemo, useState } from 'react';
import { Search, Volume2 } from 'lucide-react';
import type { VocabEntry } from '../types/game';
import { formatMaskedWord, getAlphaIndices, getInitialRevealedIndices } from '../utils/mask';
import { speakWord } from '../utils/sound';

interface VocabularyViewProps {
  words: VocabEntry[];
}

export function VocabularyView({ words }: VocabularyViewProps) {
  const [query, setQuery] = useState('');
  const [letterFilter, setLetterFilter] = useState<string>('ALL');

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    words.forEach((w) => {
      const ch = w.word[0]?.toUpperCase();
      if (ch) set.add(ch);
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [words]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return words.filter((entry) => {
      if (letterFilter !== 'ALL' && entry.word[0]?.toUpperCase() !== letterFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.word.toLowerCase().includes(q) ||
        entry.thaiTranslation.toLowerCase().includes(q) ||
        entry.englishDefinition.toLowerCase().includes(q)
      );
    });
  }, [words, query, letterFilter]);

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 animate-gwc-fade-up">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[#E5B84B] tabular-nums">
            Complete Database · {words.length} Unique Entries
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
            Vocabulary Bank
          </h1>
        </div>
        <div className="relative w-full md:w-80">
          <Search
            className="w-4 h-4 text-[#525C72] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search English, Thai, or definition…"
            aria-label="Search vocabulary bank"
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-white/20 rounded-xl text-[#12182B] placeholder:text-[#525C72]/70 focus:outline-none focus:ring-2 focus:ring-[#E5B84B]"
          />
        </div>
      </div>

      {/* Alphabet Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white/10 backdrop-blur rounded-xl w-fit">
        {availableLetters.map((letter) => (
          <button
            key={letter}
            type="button"
            onClick={() => setLetterFilter(letter)}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              letterFilter === letter
                ? 'bg-[#E5B84B] text-[#0E1530] shadow-sm'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            {letter === 'ALL' ? 'All' : letter}
          </button>
        ))}
      </div>

      <div className="bg-white text-[#12182B] rounded-2xl shadow-[0_24px_60px_-20px_rgba(5,8,25,0.5)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E4E7F0] text-xs text-[#525C72] tabular-nums">
          Showing {filtered.length} of {words.length} entries
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E4E7F0] bg-[#F6F8FC] text-xs font-medium text-[#525C72]">
                <th className="py-3 px-4">Word</th>
                <th className="py-3 px-4">Hint Pattern</th>
                <th className="py-3 px-4 text-right">Letters</th>
                <th className="py-3 px-4">Official Thai Translation</th>
                <th className="py-3 px-4 text-right">Audio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7F0] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#525C72]">
                    No words matched “{query}”.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => {
                  const alphaLen = getAlphaIndices(entry.word).length;
                  const revealed = getInitialRevealedIndices(entry.word);
                  return (
                    <tr key={entry.word} className="hover:bg-[#F6F8FC] transition-colors">
                      <td className="py-2.5 px-4 font-semibold text-[#12182B] whitespace-nowrap">
                        {entry.word}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#525C72] whitespace-nowrap">
                        {formatMaskedWord(entry.word, revealed)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-[#525C72] tabular-nums">
                        {alphaLen}
                      </td>
                      <td className="py-2.5 px-4 text-[#12182B]">{entry.thaiTranslation}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => speakWord(entry.word)}
                          className="p-1.5 text-[#525C72] hover:text-[#1B2150] rounded-lg hover:bg-[#EDF0F7] transition-colors cursor-pointer"
                          aria-label={`Pronounce ${entry.word}`}
                        >
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

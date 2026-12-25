import { useEffect, useRef } from 'react';
import { isLetter } from '../utils/mask';

interface WordTilesProps {
  word: string;
  chars: string[];
  initialRevealed: Set<number>;
  unveiledIndices: Set<number>;
  solved: boolean;
  shakeKey: number;
  onChangeChar: (index: number, value: string) => void;
  onSubmit: () => void;
}

export function WordTiles({
  word,
  chars,
  initialRevealed,
  unveiledIndices,
  solved,
  shakeKey,
  onChangeChar,
  onSubmit,
}: WordTilesProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const isLong = word.length >= 10;

  useEffect(() => {
    if (solved) return;
    const firstBlank = word
      .split('')
      .findIndex((ch, idx) => isLetter(ch) && !initialRevealed.has(idx) && !unveiledIndices.has(idx));
    if (firstBlank >= 0) {
      inputRefs.current[firstBlank]?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, solved]);

  const findNextEditable = (fromIdx: number, direction: 1 | -1): number => {
    let i = fromIdx + direction;
    while (i >= 0 && i < word.length) {
      if (isLetter(word[i]) && !initialRevealed.has(i) && !unveiledIndices.has(i)) {
        return i;
      }
      i += direction;
    }
    return -1;
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSubmit();
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = findNextEditable(idx, 1);
      if (next >= 0) inputRefs.current[next]?.focus();
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = findNextEditable(idx, -1);
      if (prev >= 0) inputRefs.current[prev]?.focus();
      return;
    }
    if (e.key === 'Backspace') {
      if (!chars[idx]) {
        e.preventDefault();
        const prev = findNextEditable(idx, -1);
        if (prev >= 0) {
          onChangeChar(prev, '');
          inputRefs.current[prev]?.focus();
        }
      } else {
        e.preventDefault();
        onChangeChar(idx, '');
      }
    }
  };

  const handleInput = (idx: number, raw: string) => {
    const cleaned = raw.replace(/[^a-zA-Z]/g, '');
    if (!cleaned) {
      onChangeChar(idx, '');
      return;
    }
    const lastChar = cleaned[cleaned.length - 1].toUpperCase();
    onChangeChar(idx, lastChar);
    const next = findNextEditable(idx, 1);
    if (next >= 0) {
      inputRefs.current[next]?.focus();
    }
  };

  const tileSize = isLong
    ? 'w-9 h-12 sm:w-11 sm:h-14 text-lg sm:text-xl'
    : 'w-11 h-14 sm:w-13 sm:h-16 text-xl sm:text-2xl';

  return (
    <div
      key={shakeKey}
      className={`flex flex-wrap items-center justify-start gap-2 sm:gap-2.5 ${
        shakeKey > 0 && !solved ? 'animate-gwc-shake' : ''
      }`}
      role="group"
      aria-label="Fill in the blank letter tiles"
    >
      {word.split('').map((ch, idx) => {
        if (!isLetter(ch)) {
          return (
            <span
              key={`sep-${idx}`}
              className="w-5 text-center font-mono text-2xl font-semibold text-[#525C72] select-none"
              aria-hidden="true"
            >
              {ch}
            </span>
          );
        }

        const isInitial = initialRevealed.has(idx);
        const isUnveiled = unveiledIndices.has(idx);
        const locked = isInitial || isUnveiled || solved;
        const displayChar = locked ? ch.toUpperCase() : (chars[idx] || '').toUpperCase();

        if (solved) {
          return (
            <div
              key={`tile-${idx}`}
              className={`${tileSize} font-mono font-semibold flex items-center justify-center rounded-xl border-2 bg-[#E8F6F0] border-[#0F7A5A] text-[#0F7A5A] animate-gwc-pop select-none shadow-sm`}
              style={{ animationDelay: `${idx * 25}ms` }}
            >
              {ch.toUpperCase()}
            </div>
          );
        }

        if (isInitial) {
          return (
            <div
              key={`tile-${idx}`}
              aria-label={`Hint letter ${idx + 1}: ${ch.toUpperCase()}`}
              className={`${tileSize} font-mono font-semibold flex items-center justify-center rounded-xl border-2 bg-[#EEF1F8] border-[#CBD3E6] text-[#171E3E] select-none`}
            >
              {ch.toUpperCase()}
            </div>
          );
        }

        if (isUnveiled) {
          return (
            <div
              key={`tile-${idx}`}
              aria-label={`Unveiled letter ${idx + 1}: ${ch.toUpperCase()}`}
              className={`${tileSize} font-mono font-semibold flex items-center justify-center rounded-xl border-2 bg-[#FEF6DF] border-[#E5B84B] text-[#8A5D0A] animate-gwc-pop select-none shadow-sm`}
            >
              {ch.toUpperCase()}
            </div>
          );
        }

        return (
          <input
            key={`tile-${idx}`}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={2}
            value={displayChar}
            onChange={(e) => handleInput(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={`Letter ${idx + 1} of ${word.length}`}
            className={`${tileSize} font-mono font-semibold text-center uppercase rounded-xl border-2 bg-white text-[#12182B] border-[#C5CDE0] focus:outline-none focus:border-[#4F46A5] focus:ring-3 focus:ring-[#4F46A5]/20 transition-colors cursor-text`}
          />
        );
      })}
    </div>
  );
}

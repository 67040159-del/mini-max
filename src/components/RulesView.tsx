interface RulesViewProps {
  totalVocabCount: number;
  onStartGame: () => void;
}

const STUDY_DESK_SRC = '/src/assets/images/gwc_study_desk_1798194522000.jpg';

export function RulesView({ totalVocabCount, onStartGame }: RulesViewProps) {
  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 animate-gwc-fade-up">
      <div className="bg-white text-[#12182B] rounded-2xl shadow-[0_24px_60px_-20px_rgba(5,8,25,0.5)] p-6 sm:p-10 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#8A5D0A]">Rules &amp; Scoring</p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#12182B] leading-tight">
              How to Play The Gemini Word Challenge
            </h1>
            <p className="text-base text-[#525C72] leading-relaxed">
              Each session randomly selects{' '}
              <strong className="text-[#12182B]">10 unique vocabulary words</strong> from our{' '}
              <span className="tabular-nums">{totalVocabCount}</span>-word English-Thai database.
              Read both definitions carefully, complete the missing letters, and unlock the full
              translation, example sentence, and illustration.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onStartGame}
                className="px-6 py-2.5 text-sm font-semibold text-[#0E1530] bg-[#E5B84B] rounded-xl hover:bg-[#F0C962] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Return to Game
              </button>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="h-full min-h-[250px] rounded-xl overflow-hidden border border-[#E4E7F0] bg-[#F3F5FA]">
              <img
                src={STUDY_DESK_SRC}
                alt="Open English dictionary, fountain pen, and teacup on a study desk"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-[#E4E7F0] pt-8">
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#12182B]">
              01. Scoring System
            </h2>
            <dl className="space-y-2.5 text-sm text-[#525C72] tabular-nums">
              <div className="flex justify-between border-b border-[#E4E7F0] pb-2">
                <dt>Starting Score</dt>
                <dd className="font-mono font-semibold text-[#12182B]">100</dd>
              </div>
              <div className="flex justify-between border-b border-[#E4E7F0] pb-2">
                <dt>Correct Answer</dt>
                <dd className="font-mono font-semibold text-[#0F7A5A]">+10</dd>
              </div>
              <div className="flex justify-between border-b border-[#E4E7F0] pb-2">
                <dt>Wrong Answer</dt>
                <dd className="font-mono font-semibold text-[#B42E36]">-2</dd>
              </div>
              <div className="flex justify-between border-b border-[#E4E7F0] pb-2">
                <dt>Unveil a Letter (Hint)</dt>
                <dd className="font-mono font-semibold text-[#8A5D0A]">-1</dd>
              </div>
              <p className="text-xs text-[#525C72] pt-1">
                Your score can never drop below zero.
              </p>
            </dl>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#12182B]">
              02. Initial Letter Hints
            </h2>
            <p className="text-sm text-[#525C72] leading-relaxed">
              Every word shows starter letters based on length:
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between border-b border-[#E4E7F0] pb-2">
                <span className="text-[#525C72]">≤ 5 letters</span>
                <span className="font-mono font-semibold text-[#12182B]">2 hints · A _ K</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#E4E7F0] pb-2">
                <span className="text-[#525C72]">&gt; 5 letters</span>
                <span className="font-mono font-semibold text-[#12182B]">3 hints · A N _ _ _ R</span>
              </div>
              <p className="text-xs text-[#525C72] pt-1 leading-relaxed">
                Two-letter words reveal 1 letter so there is always a blank to guess. Hyphens (e.g.{' '}
                <span className="font-mono text-[#12182B]">X-ray</span>) remain visible.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#12182B]">
              03. Post-Answer Reveal
            </h2>
            <p className="text-sm text-[#525C72] leading-relaxed">
              Use <strong className="text-[#8A5D0A]">Unveil a Letter</strong> up to{' '}
              <strong className="text-[#12182B]">3 times per session</strong> to expose the next
              blank from left to right (−1 point each).
            </p>
            <p className="text-sm text-[#525C72] leading-relaxed">
              Only after a correct guess do the full English word, official Thai translation,
              example sentence (with Thai translation), and illustration appear.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

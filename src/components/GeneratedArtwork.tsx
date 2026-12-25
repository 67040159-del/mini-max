import { RefreshCw, Sparkles } from 'lucide-react';
import type { GeneratedIllustration, SvgPrimitive } from '../types/game';

interface GeneratedArtworkProps {
  illustration: GeneratedIllustration | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  compact?: boolean;
  word: string;
}

function renderShape(shape: SvgPrimitive, index: number) {
  const key = `${shape.type}-${index}`;
  const opacity = shape.opacity;

  switch (shape.type) {
    case 'rect': {
      const cx = shape.x + shape.width / 2;
      const cy = shape.y + shape.height / 2;
      const transform = shape.rotate ? `rotate(${shape.rotate} ${cx} ${cy})` : undefined;
      return (
        <rect
          key={key}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          fill={shape.fill}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    }
    case 'circle':
      return (
        <circle
          key={key}
          cx={shape.cx}
          cy={shape.cy}
          r={shape.r}
          fill={shape.fill}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          opacity={opacity}
        />
      );
    case 'ellipse': {
      const transform = shape.rotate ? `rotate(${shape.rotate} ${shape.cx} ${shape.cy})` : undefined;
      return (
        <ellipse
          key={key}
          cx={shape.cx}
          cy={shape.cy}
          rx={shape.rx}
          ry={shape.ry}
          fill={shape.fill}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          opacity={opacity}
          transform={transform}
        />
      );
    }
    case 'line':
      return (
        <line
          key={key}
          x1={shape.x1}
          y1={shape.y1}
          x2={shape.x2}
          y2={shape.y2}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth ?? 3}
          strokeLinecap={shape.roundCap === false ? 'butt' : 'round'}
          opacity={opacity}
        />
      );
    case 'polygon':
      return (
        <polygon
          key={key}
          points={shape.points}
          fill={shape.fill}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          strokeLinejoin="round"
          opacity={opacity}
        />
      );
    case 'polyline':
      return (
        <polyline
          key={key}
          points={shape.points}
          fill="none"
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth ?? 3}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={opacity}
        />
      );
    case 'path':
      return (
        <path
          key={key}
          d={shape.d}
          fill={shape.fill ?? 'none'}
          stroke={shape.stroke}
          strokeWidth={shape.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={opacity}
        />
      );
    default:
      return null;
  }
}

export function GeneratedArtwork({
  illustration,
  loading,
  error,
  onRetry,
  compact = false,
  word,
}: GeneratedArtworkProps) {
  const gradientId = `gwc-bg-${word.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}-${compact ? 'sm' : 'lg'}`;

  if (loading) {
    return (
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-[#E4E7F0] bg-[#F3F5FA] flex flex-col items-center justify-center gap-2 ${
          compact ? 'aspect-[4/3]' : 'aspect-[4/3] max-h-[260px]'
        }`}
      >
        <div className="w-8 h-8 rounded-full border-2 border-[#1B2150]/20 border-t-[#E5B84B] animate-spin" />
        <p className="text-xs text-[#525C72] font-medium">Illustrating “{word}”…</p>
      </div>
    );
  }

  if (error || !illustration) {
    return (
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-[#E4E7F0] bg-gradient-to-br from-[#F3F5FA] to-[#E8ECF7] flex flex-col items-center justify-center gap-2.5 px-4 text-center ${
          compact ? 'aspect-[4/3]' : 'aspect-[4/3] max-h-[260px]'
        }`}
      >
        <div className="w-10 h-10 rounded-full bg-[#FEF6DF] border border-[#E5B84B]/60 flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-[#8A5D0A]" aria-hidden="true" />
        </div>
        <div className="space-y-0.5">
          <p className="font-display text-lg font-semibold text-[#12182B]">{word}</p>
          <p className="text-xs text-[#525C72]">
            {error ? 'Live artwork unavailable right now.' : 'Tap generate for a custom word illustration.'}
          </p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#12182B] bg-white border border-[#D4DAE8] rounded-lg hover:border-[#E5B84B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Generate Artwork
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-2 animate-gwc-fade-up">
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-[#E4E7F0] shadow-sm ${
          compact ? 'aspect-[4/3]' : 'aspect-[4/3] max-h-[280px]'
        }`}
      >
        <svg
          viewBox="0 0 320 240"
          role="img"
          aria-label={`Illustration representing ${word}`}
          className="w-full h-full block"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={illustration.backgroundStart} />
              <stop offset="100%" stopColor={illustration.backgroundEnd} />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="320" height="240" fill={`url(#${gradientId})`} />
          {illustration.shapes.map((shape, idx) => renderShape(shape, idx))}
        </svg>
      </div>
      {!compact && (
        <div className="flex items-start justify-between gap-4 text-xs text-[#525C72]">
          <p className="leading-relaxed">
            <span className="font-semibold text-[#12182B]">{illustration.title}</span>
            {illustration.moodCaption ? ` · ${illustration.moodCaption}` : ''}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#525C72] hover:text-[#12182B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Generate a fresh illustration"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              Redraw
            </button>
          )}
        </div>
      )}
    </div>
  );
}

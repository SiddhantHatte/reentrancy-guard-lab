import React from 'react';

interface HighlightInfo {
  tone: 'red' | 'amber' | 'emerald' | 'slate';
  note?: string;
}

interface CodeViewerProps {
  source: string;
  filename: string;
  highlights?: Record<number, HighlightInfo>;
  maxHeightClass?: string;
}

export const CodeViewer: React.FC<CodeViewerProps> = ({
  source,
  filename,
  highlights = {},
  maxHeightClass = 'max-h-[480px]',
}) => {
  const lines = source.split('\n');

  const getRowClass = (tone?: HighlightInfo['tone']) => {
    switch (tone) {
      case 'red':
        return 'bg-red-500/10 border-l-2 border-red-500';
      case 'amber':
        return 'bg-amber-500/10 border-l-2 border-amber-500';
      case 'emerald':
        return 'bg-emerald-500/10 border-l-2 border-emerald-500';
      case 'slate':
        return 'bg-zinc-500/10 border-l-2 border-zinc-400';
      default:
        return 'border-l-2 border-transparent hover:bg-zinc-100/60 dark:hover:bg-white/[0.02]';
    }
  };

  return (
    <div className="rounded-lg border border-zinc-200 dark:border-charcoal-700 bg-zinc-50 dark:bg-[#0D0F13] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-200 dark:border-charcoal-700 bg-zinc-100 dark:bg-charcoal-800">
        <span className="font-mono text-xs font-medium text-zinc-700 dark:text-zinc-300">
          {filename}
        </span>
        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          {lines.length} lines · Solidity ^0.8.20
        </span>
      </div>
      <div className={`overflow-auto ${maxHeightClass} font-mono text-xs leading-6`}>
        {lines.map((line, idx) => {
          const lineNum = idx + 1;
          const hl = highlights[lineNum];
          return (
            <div key={lineNum} className={`group ${getRowClass(hl?.tone)}`}>
              <div className="flex items-start px-3 py-0.5">
                <span className="w-10 shrink-0 select-none text-right pr-4 text-zinc-400 dark:text-zinc-600">
                  {lineNum}
                </span>
                <pre className="whitespace-pre text-zinc-800 dark:text-zinc-200 flex-1">
                  {line || ' '}
                </pre>
              </div>
              {hl?.note && (
                <div className="ml-14 mr-4 mb-1.5 px-2.5 py-1 rounded text-[11px] font-sans bg-white dark:bg-charcoal-800 border border-zinc-200 dark:border-charcoal-700 text-zinc-700 dark:text-zinc-300">
                  {hl.note}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

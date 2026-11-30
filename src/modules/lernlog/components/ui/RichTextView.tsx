import React from 'react';

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-hbs-slate-dark">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[0.9em] font-bold text-hbs-blue-deep"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export const RichTextView: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => {
  const lines = (content || '').split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Callout / Merksatz (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <div
          key={`q_${i}`}
          className="p-3 rounded-xl bg-hbs-blue-soft/70 border-l-4 border-hbs-blue text-hbs-slate-dark text-sm sm:text-base space-y-1"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{renderInlineFormatting(ql)}</p>
          ))}
        </div>
      );
      continue;
    }

    // Heading (### ...)
    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      const headingText = trimmed.replace(/^#{2,3}\s+/, '');
      blocks.push(
        <h6
          key={`h_${i}`}
          className="text-sm sm:text-base font-black text-hbs-slate-dark pt-1"
        >
          {renderInlineFormatting(headingText)}
        </h6>
      );
      i++;
      continue;
    }

    // Bullet list (- , * , • )
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul_${i}`} className="list-disc pl-5 space-y-1">
          {items.map((it, idx) => (
            <li key={idx}>{renderInlineFormatting(it)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list (1. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol_${i}`} className="list-decimal pl-5 space-y-1">
          {items.map((it, idx) => (
            <li key={idx}>{renderInlineFormatting(it)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    blocks.push(<p key={`p_${i}`}>{renderInlineFormatting(trimmed)}</p>);
    i++;
  }

  return (
    <div className={`space-y-2 text-sm sm:text-base text-hbs-slate leading-relaxed ${className}`}>
      {blocks}
    </div>
  );
};

import React from 'react';

interface SafeMarkdownProps {
  content: string;
  className?: string;
}

const SAFE_PROTOCOL_RE = /^(https?:|mailto:)/i;

/**
 * Adds a missing space after sentence punctuation when immediately followed by a letter
 * (e.g., "oferta.Pulso" -> "oferta. Pulso"), without modifying URLs, emails, decimals, or code.
 */
export function normalizePunctuationSpacing(text: string): string {
  const protectedTokens: string[] = [];
  const mask = (input: string, re: RegExp) =>
    input.replace(re, (m) => {
      const id = protectedTokens.push(m) - 1;
      return `\u0000TK${id}\u0000`;
    });

  let safe = text;
  // Protect inline code, markdown links, bare URLs, and emails first
  safe = mask(safe, /`[^`\n]+`/g);
  safe = mask(safe, /\[[^\]\n]+\]\([^\s)]+\)/g);
  safe = mask(safe, /https?:\/\/[^\s<>)]+/gi);
  safe = mask(safe, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g);

  // Insert space when sentence punctuation touches a following letter (ignore digits/decimals like 1.5)
  safe = safe.replace(/([.!?])([A-ZÁÉÍÓÚÑÜÀÂÇÊÈËÎÏÔÙÛ])/g, '$1 $2');
  safe = safe.replace(/([,;:])([A-Za-zÁÉÍÓÚÑÜÀÂÇÊÈËÎÏÔÙÛáéíóúñüàâçêèëîïôùû])/g, '$1 $2');

  // Restore protected tokens verbatim
  return safe.replace(/\u0000TK(\d+)\u0000/g, (_m, i) => protectedTokens[Number(i)] ?? '');
}

function renderSafeLink(label: string, rawUrl: string, key: string): React.ReactNode {
  const trimmedUrl = rawUrl.trim();
  if (!SAFE_PROTOCOL_RE.test(trimmedUrl)) {
    return label;
  }
  return (
    <a
      key={key}
      href={trimmedUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="text-cyan-300 underline decoration-cyan-400/50 underline-offset-2 hover:text-cyan-200 break-all"
    >
      {label}
    </a>
  );
}

/**
 * Pure React recursive inline renderer for **bold**, *italic*, `code`, [links](https://...),
 * and bare https:// URLs. Never uses dangerouslySetInnerHTML or executes raw HTML.
 */
function renderInline(input: string, keyPrefix: string, depth = 0): React.ReactNode[] {
  if (!input || depth > 4) return [input];
  const nodes: React.ReactNode[] = [];
  const tokenRe =
    /(`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\)|https?:\/\/[^\s<>)]+|\*\*(?!\s)(?:(?!\*\*).)+(?<!\s)\*\*|\*(?!\s|\*)(?:[^*\n])+?(?<!\s|\*)\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(input)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(input.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${depth}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-slate-950/80 border border-slate-700/80 px-1.5 py-0.5 font-mono text-[0.88em] text-cyan-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]\n]+)\]\(([^\s)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(renderSafeLink(linkMatch[1], linkMatch[2], key));
      } else {
        nodes.push(token);
      }
    } else if (/^https?:\/\//i.test(token)) {
      // Avoid including trailing sentence punctuation in bare URLs
      const urlClean = token.replace(/[.,;:!?)]+$/, '');
      const trailing = token.slice(urlClean.length);
      nodes.push(renderSafeLink(urlClean, urlClean, key));
      if (trailing) nodes.push(trailing);
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {renderInline(token.slice(2, -2), key, depth + 1)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={key} className="italic text-cyan-100">
          {renderInline(token.slice(1, -1), key, depth + 1)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    nodes.push(input.slice(lastIndex));
  }
  return nodes;
}

export const SafeMarkdown: React.FC<SafeMarkdownProps> = ({ content, className = '' }) => {
  const normalized = normalizePunctuationSpacing(content);
  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      blocks.push(<div key={`sp-${i}`} className="h-2" />);
      i += 1;
      continue;
    }

    // Bullet list (note: require whitespace after * so *italic* lines are never treated as bullets)
    if (/^[•\-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^[•\-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[•\-*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${start}`} className="list-disc pl-5 space-y-1 my-1">
          {items.map((item, idx) => (
            <li key={`li-${start}-${idx}`} className="leading-relaxed">
              {renderInline(item, `li-${start}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${start}`} className="list-decimal pl-5 space-y-1 my-1">
          {items.map((item, idx) => (
            <li key={`oli-${start}-${idx}`} className="leading-relaxed">
              {renderInline(item, `oli-${start}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Heading
    if (/^#{1,3}\s+/.test(trimmed)) {
      const heading = trimmed.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <p key={`h-${i}`} className="font-display font-semibold text-white mt-1">
          {renderInline(heading, `h-${i}`)}
        </p>
      );
      i += 1;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed">
        {renderInline(line, `p-${i}`)}
      </p>
    );
    i += 1;
  }

  return <div className={`space-y-1 ${className}`}>{blocks}</div>;
};

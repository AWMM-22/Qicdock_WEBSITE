import React from 'react';
import { Link } from 'react-router-dom';
import { sanitizeHref, sanitizeImageSrc } from '../lib/blogs/types';

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches **bold**, [label](url), or `code` safely without raw HTML injection
  const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${tokenIdx++}`} className="font-bold text-[#0A1E3F]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        const label = m[1];
        const safeUrl = sanitizeHref(m[2]);
        if (safeUrl) {
          if (safeUrl.startsWith('/')) {
            nodes.push(
              <Link
                key={`${keyPrefix}-l-${tokenIdx++}`}
                to={safeUrl}
                className="font-semibold text-[#0A1E3F] underline decoration-[#0A1E3F]/50 underline-offset-2 hover:decoration-[#0A1E3F]"
              >
                {label}
              </Link>
            );
          } else {
            const sameSite = safeUrl.toLowerCase().includes('qicdock.store');
            nodes.push(
              <a
                key={`${keyPrefix}-a-${tokenIdx++}`}
                href={safeUrl}
                target={sameSite ? undefined : '_blank'}
                rel={sameSite ? undefined : 'noopener noreferrer'}
                className="font-semibold text-[#0A1E3F] underline decoration-[#0A1E3F]/50 underline-offset-2 hover:decoration-[#0A1E3F]"
              >
                {label}
              </a>
            );
          }
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function isMarkdownSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') && !trimmed.includes('-')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitMarkdownTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isTabTableRow(line: string): boolean {
  return line.includes('\t') && line.split('\t').length >= 2;
}

interface SimpleContentProps {
  text: string;
  className?: string;
}

/**
 * Safely renders pasted Markdown / plain text / tables (Markdown or Excel/Docs TSV)
 * as clean semantic React JSX elements with zero raw HTML injection.
 */
export default function SimpleMarkdownContent({ text, className = '' }: SimpleContentProps) {
  const raw = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return null;

  const lines = raw.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip blank lines & HTML comments (like <!-- ... -->)
    if (!trimmed || (trimmed.startsWith('<!--') && trimmed.endsWith('-->'))) {
      i++;
      continue;
    }

    // Standalone Markdown image: ![alt](url)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1].trim();
      const src = sanitizeImageSrc(imgMatch[2]);
      if (src) {
        blocks.push(
          <figure key={`b-${blockKey++}`} className="my-5">
            <img
              src={src}
              alt={alt || 'Guide illustration'}
              loading="lazy"
              className="w-full rounded-2xl border border-[#D6CDB8] object-cover max-h-[440px] bg-[#FAF7F0]"
            />
            {alt && (
              <figcaption className="mt-2 text-xs text-gray-500 text-center">{alt}</figcaption>
            )}
          </figure>
        );
      }
      i++;
      continue;
    }

    // Subheading ### or ##
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h3
          key={`b-${blockKey++}`}
          className="text-lg sm:text-xl font-bold text-[#0A1E3F] pt-2"
        >
          {renderInline(trimmed.slice(4).trim(), `h3-${blockKey}`)}
        </h3>
      );
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push(
        <h3
          key={`b-${blockKey++}`}
          className="text-xl sm:text-2xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] pt-3"
        >
          {trimmed.slice(3).trim()}
        </h3>
      );
      i++;
      continue;
    }

    // Markdown table: | col | col |
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isMarkdownSeparatorRow(lines[i + 1])
    ) {
      const headerCells = splitMarkdownTableRow(trimmed);
      i += 2; // skip header & separator row
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        bodyRows.push(splitMarkdownTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`b-${blockKey++}`}
          className="overflow-x-auto rounded-2xl border border-[#D6CDB8] bg-[#FAF7F0] my-4"
        >
          <table className="w-full text-left border-collapse min-w-[480px]">
            <thead>
              <tr className="bg-[#0A1E3F] text-[#F4F0E6]">
                {headerCells.map((cell, ci) => (
                  <th
                    key={ci}
                    className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider"
                  >
                    {renderInline(cell, `th-${blockKey}-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DAC8]">
              {bodyRows.map((row, ri) => (
                <tr key={ri} className="align-top">
                  {headerCells.map((_, ci) => {
                    const cellVal = row[ci] || '';
                    if (ci === 0) {
                      return (
                        <th
                          key={ci}
                          className="py-3.5 px-4 text-sm font-bold text-[#0A1E3F] bg-[#F4F0E6]/60"
                        >
                          {renderInline(cellVal, `tr-${blockKey}-${ri}-${ci}`)}
                        </th>
                      );
                    }
                    return (
                      <td
                        key={ci}
                        className="py-3.5 px-4 text-sm text-gray-800 leading-relaxed"
                      >
                        {renderInline(cellVal, `td-${blockKey}-${ri}-${ci}`)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Tab-separated pasted table (e.g., straight from Google Sheets / Excel / Docs)
    if (isTabTableRow(line) && i + 1 < lines.length && isTabTableRow(lines[i + 1])) {
      const headerCells = line.split('\t').map((c) => c.trim());
      i++;
      const bodyRows: string[][] = [];
      while (i < lines.length && isTabTableRow(lines[i])) {
        bodyRows.push(lines[i].split('\t').map((c) => c.trim()));
        i++;
      }
      blocks.push(
        <div
          key={`b-${blockKey++}`}
          className="overflow-x-auto rounded-2xl border border-[#D6CDB8] bg-[#FAF7F0] my-4"
        >
          <table className="w-full text-left border-collapse min-w-[480px]">
            <thead>
              <tr className="bg-[#0A1E3F] text-[#F4F0E6]">
                {headerCells.map((cell, ci) => (
                  <th
                    key={ci}
                    className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider"
                  >
                    {renderInline(cell, `tth-${blockKey}-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DAC8]">
              {bodyRows.map((row, ri) => (
                <tr key={ri} className="align-top">
                  {headerCells.map((_, ci) => {
                    const cellVal = row[ci] || '';
                    if (ci === 0) {
                      return (
                        <th
                          key={ci}
                          className="py-3.5 px-4 text-sm font-bold text-[#0A1E3F] bg-[#F4F0E6]/60"
                        >
                          {renderInline(cellVal, `ttr-${blockKey}-${ri}-${ci}`)}
                        </th>
                      );
                    }
                    return (
                      <td
                        key={ci}
                        className="py-3.5 px-4 text-sm text-gray-800 leading-relaxed"
                      >
                        {renderInline(cellVal, `ttd-${blockKey}-${ri}-${ci}`)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Bullet list: - / * / •
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul
          key={`b-${blockKey++}`}
          className="space-y-2.5 bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5"
        >
          {items.map((item, li) => (
            <li
              key={li}
              className="text-sm sm:text-base text-gray-800 leading-relaxed flex gap-2.5"
            >
              <span className="text-[#0A1E3F] font-bold shrink-0">•</span>
              <span>{renderInline(item, `ul-${blockKey}-${li}`)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list: 1. ...
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={`b-${blockKey++}`}
          className="space-y-3 bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5"
        >
          {items.map((item, li) => (
            <li
              key={li}
              className="flex items-start gap-3 text-sm sm:text-base text-gray-800 leading-relaxed"
            >
              <span className="w-7 h-7 rounded-full bg-[#0A1E3F] text-[#F4F0E6] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {li + 1}
              </span>
              <span>{renderInline(item, `ol-${blockKey}-${li}`)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Plain paragraph (group consecutive non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curr = lines[i].trim();
      if (
        !curr ||
        curr.startsWith('## ') ||
        curr.startsWith('### ') ||
        /^[-*•]\s+/.test(curr) ||
        /^\d+\.\s+/.test(curr) ||
        /^!\[[^\]]*\]\([^)]+\)$/.test(curr) ||
        (curr.includes('|') && i + 1 < lines.length && isMarkdownSeparatorRow(lines[i + 1])) ||
        isTabTableRow(lines[i])
      ) {
        break;
      }
      paraLines.push(curr);
      i++;
    }
    blocks.push(
      <p
        key={`b-${blockKey++}`}
        className="text-sm sm:text-base text-gray-800 leading-relaxed"
      >
        {renderInline(paraLines.join(' '), `p-${blockKey}`)}
      </p>
    );
  }

  return <div className={`space-y-4 ${className}`}>{blocks}</div>;
}

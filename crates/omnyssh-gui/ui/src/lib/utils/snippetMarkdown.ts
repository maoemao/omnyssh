// Lightweight, dependency-free Markdown renderer for snippet command output.
// Also normalizes CLI Unicode box-drawing tables (such as `pm2 status`) into
// standard Markdown tables so tabular command output renders cleanly.

const ANSI_RE = /\x1b\[[0-9;]*[a-zA-Z]/g;
const BOX_BORDER_RE = /^[\s┌┬┐├┼┤└┴┘─═━╔╦╗╠╬╣╚╩╝]+$/;
const BOX_ROW_RE = /^\s*[│║┃](.*)[│║┃]\s*$/;

function stripAnsi(input: string): string {
  return input.replace(ANSI_RE, '');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCell(cell: string): string {
  return cell.trim().replace(/\|/g, '\\|');
}

/**
 * Converts Unicode box-drawing tables (e.g. `pm2 status`) into GitHub-flavored
 * Markdown tables while leaving surrounding text intact.
 */
export function normalizeCliTables(raw: string): string {
  const lines = stripAnsi(raw).replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    // Detect start of a box-drawing table (border line or │-delimited row)
    if (BOX_BORDER_RE.test(lines[i]) && lines[i].trim().length > 0) {
      const tableRows: string[][] = [];
      let j = i;

      while (j < lines.length) {
        const line = lines[j];
        if (BOX_BORDER_RE.test(line) && line.trim().length > 0) {
          j++;
          continue;
        }
        const m = BOX_ROW_RE.exec(line);
        if (m) {
          const cells = m[1].split(/[│║┃]/).map(escapeCell);
          tableRows.push(cells);
          j++;
          continue;
        }
        break;
      }

      if (tableRows.length >= 2) {
        const colCount = Math.max(...tableRows.map((r) => r.length));
        const padRow = (row: string[]) => {
          const padded = [...row];
          while (padded.length < colCount) padded.push('');
          return `| ${padded.join(' | ')} |`;
        };
        out.push(padRow(tableRows[0]));
        out.push(`| ${Array(colCount).fill('---').join(' | ')} |`);
        for (let r = 1; r < tableRows.length; r++) {
          out.push(padRow(tableRows[r]));
        }
        i = j;
        continue;
      }
    }

    out.push(lines[i]);
    i++;
  }

  return out.join('\n');
}

function renderInline(escaped: string): string {
  // Inline code first so formatting inside backticks is untouched
  const codeSlots: string[] = [];
  let text = escaped.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codeSlots.length;
    codeSlots.push(`<code>${code}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  // Links: [label](https://...)
  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );

  // Bold & italic
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Restore inline code
  return text.replace(/\u0000CODE(\d+)\u0000/g, (_m, idx: string) => codeSlots[Number(idx)]);
}

function formatTableCell(rawCell: string): string {
  const trimmed = rawCell.trim();
  const escaped = escapeHtml(trimmed);
  const lower = trimmed.toLowerCase();

  if (lower === 'online' || lower === 'active' || lower === 'running' || lower === 'ok') {
    return `<span class="md-badge md-badge-ok">${escaped}</span>`;
  }
  if (lower === 'errored' || lower === 'failed' || lower === 'stopped' || lower === 'error') {
    return `<span class="md-badge md-badge-crit">${escaped}</span>`;
  }
  if (lower === 'stopping' || lower === 'restarting' || lower === 'launching' || lower === 'warning') {
    return `<span class="md-badge md-badge-warn">${escaped}</span>`;
  }
  return renderInline(escaped);
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += trimmed[i];
    }
  }
  cells.push(current.trim());
  return cells;
}

const TABLE_SEP_RE = /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/;

export function renderSnippetMarkdown(raw: string): string {
  const normalized = normalizeCliTables(raw);
  const lines = normalized.split('\n');
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Fenced code block
    const fence = /^```([\w-]*)\s*$/.exec(line.trim());
    if (fence) {
      const lang = fence[1] ? ` class="language-${escapeHtml(fence[1])}"` : '';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      html.push(`<pre><code${lang}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Markdown table (header row + separator row)
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      TABLE_SEP_RE.test(lines[i + 1])
    ) {
      const headers = splitMarkdownTableRow(line);
      i += 2; // skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitMarkdownTableRow(lines[i]));
        i++;
      }

      const thead = `<thead><tr>${headers
        .map((h) => `<th>${renderInline(escapeHtml(h))}</th>`)
        .join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map(
          (row) =>
            `<tr>${headers
              .map((_, idx) => `<td>${formatTableCell(row[idx] ?? '')}</td>`)
              .join('')}</tr>`
        )
        .join('')}</tbody>`;
      html.push(`<div class="md-table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Heading (# .. ####)
    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(escapeHtml(heading[2]))}</h${level}>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      html.push('<hr />');
      i++;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(renderInline(escapeHtml(lines[i].replace(/^\s*>\s?/, ''))));
        i++;
      }
      html.push(`<blockquote>${quoteLines.join('<br />')}</blockquote>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(escapeHtml(lines[i].replace(/^\s*[-*+]\s+/, '')))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(escapeHtml(lines[i].replace(/^\s*\d+\.\s+/, '')))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (consecutive non-block lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^```/.test(lines[i].trim()) &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1]))
    ) {
      paraLines.push(renderInline(escapeHtml(lines[i])));
      i++;
    }
    html.push(`<p>${paraLines.join('<br />')}</p>`);
  }

  return html.join('\n');
}

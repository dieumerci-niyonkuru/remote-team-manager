import { useMemo } from 'react';

// A small, safe Markdown renderer for notes. It builds React elements (never
// HTML strings), so nothing typed into a note can run as code. Links only
// work for http(s), mailto and paths inside the app.
//
// Supported: # headings, **bold**, *italic*, _italic_, ~~strike~~, `code`,
// [links](https://…), bare https:// links, - bullets, 1. numbers (nested by
// indenting), - [ ] checklists, > quotes, ``` code blocks, --- dividers and
// | simple | tables |.

const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/))/i;
export const LIST_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(\[( |x|X)\]\s+)?(.*)$/;
export const CHECK_ITEM = /^(\s*)([-*+])\s+\[( |x|X)\](\s+|$)(.*)$/;
const HR = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const FENCE = /^\s{0,3}(```|~~~)\s*([\w+#.-]*)\s*$/;
const TABLE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const INLINE = [
  '`([^`\\n]+)`',                                                 // 1 code
  '\\[([^\\]\\n]+)\\]\\(([^)\\s]+)\\)',                           // 2 text, 3 url
  '\\*\\*(?=\\S)([^\\n]*?\\S)\\*\\*',                             // 4 bold
  '~~(?=\\S)([^\\n]*?\\S)~~',                                      // 5 strike
  '\\*(?=[^\\s*])([^*\\n]*?[^\\s*])\\*',                           // 6 italic
  '(^|[^A-Za-z0-9])_(?=[^\\s_])([^_\\n]*?[^\\s_])_(?![A-Za-z0-9])', // 7 prefix, 8 italic
  '(https?:\\/\\/[^\\s<>]*[^\\s<>.,:;!?"\')\\]])',                // 9 bare link
].join('|');

const BLUE = '#1976D2';
const codeStyle = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: '0.88em',
  background: 'rgba(25,118,210,0.08)', border: '1px solid rgba(25,118,210,0.14)', borderRadius: 5, padding: '1px 5px',
};
const linkStyle = { color: BLUE, textDecoration: 'underline', textUnderlineOffset: 2, wordBreak: 'break-word' };

function Link({ href, children }) {
  if (!SAFE_URL.test(href)) return <span>{children}</span>;
  const external = !href.startsWith('/');
  return (
    <a href={href} style={linkStyle} onClick={e => e.stopPropagation()}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {children}
    </a>
  );
}

export function inline(text, key = 'i') {
  const re = new RegExp(INLINE, 'g');
  const out = [];
  let last = 0;
  let n = 0;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index + (m[7] !== undefined ? m[7].length : 0);
    if (start > last) out.push(text.slice(last, start));
    const k = `${key}.${n++}`;
    if (m[1] !== undefined) out.push(<code key={k} style={codeStyle}>{m[1]}</code>);
    else if (m[2] !== undefined) out.push(<Link key={k} href={m[3]}>{inline(m[2], k)}</Link>);
    else if (m[4] !== undefined) out.push(<strong key={k} style={{ fontWeight: 700 }}>{inline(m[4], k)}</strong>);
    else if (m[5] !== undefined) out.push(<s key={k}>{inline(m[5], k)}</s>);
    else if (m[6] !== undefined) out.push(<em key={k}>{inline(m[6], k)}</em>);
    else if (m[8] !== undefined) out.push(<em key={k}>{inline(m[8], k)}</em>);
    else if (m[9] !== undefined) out.push(<Link key={k} href={m[9]}>{m[9]}</Link>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function withBreaks(text, key) {
  const lines = text.split('\n');
  return lines.flatMap((line, i) => (i ? [<br key={`${key}br${i}`} />, ...inline(line, `${key}l${i}`)] : inline(line, `${key}l${i}`)));
}

const splitRow = (line) => {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  // Split on | but not on an escaped \| (no lookbehind, for older Safari).
  const cells = [''];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cells[cells.length - 1] += '|'; i++; }
    else if (s[i] === '|') cells.push('');
    else cells[cells.length - 1] += s[i];
  }
  return cells.map(c => c.trim());
};

function isTableStart(lines, i) {
  return lines[i].includes('|') && i + 1 < lines.length && lines[i + 1].includes('|') && TABLE_SEP.test(lines[i + 1]);
}

function startsBlock(lines, i) {
  const line = lines[i];
  return FENCE.test(line) || HEADING.test(line) || HR.test(line) || QUOTE.test(line) || LIST_ITEM.test(line) || isTableStart(lines, i);
}

function buildTree(items) {
  const root = { indent: -1, children: [] };
  const stack = [root];
  for (const item of items) {
    const node = { ...item, children: [] };
    while (stack.length > 1 && item.indent <= stack[stack.length - 1].indent) stack.pop();
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  }
  return root.children;
}

export function parseBlocks(source) {
  const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m = FENCE.exec(line);
    if (m) {
      const fence = m[1];
      const body = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) body.push(lines[i++]);
      i++;
      blocks.push({ type: 'code', lang: m[2], text: body.join('\n'), line: i });
      continue;
    }
    m = HEADING.exec(line);
    if (m) { blocks.push({ type: 'heading', level: m[1].length, text: m[2], line: i }); i++; continue; }
    if (HR.test(line)) { blocks.push({ type: 'hr', line: i }); i++; continue; }
    if (QUOTE.test(line)) {
      const start = i;
      const body = [];
      while (i < lines.length && QUOTE.test(lines[i])) body.push(QUOTE.exec(lines[i++])[1]);
      blocks.push({ type: 'quote', text: body.join('\n'), line: start });
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const start = i;
      const items = [];
      while (i < lines.length) {
        const lm = LIST_ITEM.exec(lines[i]);
        if (lm && !HR.test(lines[i])) {
          items.push({
            indent: lm[1].replace(/\t/g, '    ').length,
            ordered: /\d/.test(lm[2]),
            start: parseInt(lm[2], 10) || 1,
            checked: lm[4] === undefined ? null : lm[4].toLowerCase() === 'x',
            text: lm[5],
            line: i,
          });
          i++;
        } else if (items.length && lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && !startsBlock(lines, i)) {
          items[items.length - 1].text += `\n${lines[i].trim()}`;
          i++;
        } else break;
      }
      blocks.push({ type: 'list', tree: buildTree(items), line: start });
      continue;
    }
    if (isTableStart(lines, i)) {
      const start = i;
      const header = splitRow(line);
      const align = splitRow(lines[i + 1]).map(c => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : 'left'));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(splitRow(lines[i++]));
      blocks.push({ type: 'table', header, align, rows, line: start });
      continue;
    }
    const start = i;
    const body = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines, i)) body.push(lines[i++]);
    blocks.push({ type: 'p', text: body.join('\n'), line: start });
  }
  return blocks;
}

const HEADING_STYLE = {
  1: { fontSize: 22, fontWeight: 800, margin: '18px 0 8px', letterSpacing: '-0.01em' },
  2: { fontSize: 18, fontWeight: 750, margin: '16px 0 6px' },
  3: { fontSize: 15.5, fontWeight: 700, margin: '14px 0 4px' },
  4: { fontSize: 14, fontWeight: 700, margin: '12px 0 4px' },
};

function ListView({ nodes, onToggle, depth = 0 }) {
  const groups = [];
  for (const node of nodes) {
    const last = groups[groups.length - 1];
    if (last && last.ordered === node.ordered) last.items.push(node);
    else groups.push({ ordered: node.ordered, items: [node] });
  }
  return groups.map(group => {
    const Tag = group.ordered ? 'ol' : 'ul';
    const first = group.items[0];
    return (
      <Tag key={first.line} start={group.ordered && first.start !== 1 ? first.start : undefined}
        style={{ margin: depth ? '2px 0' : '6px 0 10px', paddingLeft: 22, listStyleType: group.ordered ? 'decimal' : depth ? 'circle' : 'disc' }}>
        {group.items.map(node => (
          <li key={node.line} style={{ margin: '3px 0', listStyle: node.checked === null ? undefined : 'none', marginLeft: node.checked === null ? 0 : -20 }}>
            {node.checked === null ? withBreaks(node.text, `li${node.line}`) : (
              <label style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 8, cursor: onToggle ? 'pointer' : 'default' }}>
                <input type="checkbox" checked={node.checked} disabled={!onToggle} data-check-line={node.line}
                  onChange={() => onToggle?.(node.line)}
                  style={{ width: 16, height: 16, marginTop: 3, accentColor: BLUE, cursor: onToggle ? 'pointer' : 'default', flexShrink: 0 }} />
                <span style={node.checked ? { textDecoration: 'line-through', color: 'var(--text3)' } : null}>
                  {node.text ? withBreaks(node.text, `li${node.line}`) : <span style={{ color: 'var(--text3)' }}>Empty item</span>}
                </span>
              </label>
            )}
            {node.children.length > 0 && <ListView nodes={node.children} onToggle={onToggle} depth={depth + 1} />}
          </li>
        ))}
      </Tag>
    );
  });
}

function Block({ block, onToggle }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${Math.min(block.level, 6)}`;
      return <Tag style={{ ...HEADING_STYLE[Math.min(block.level, 4)], color: 'var(--text)', lineHeight: 1.3 }}>{inline(block.text, `h${block.line}`)}</Tag>;
    }
    case 'hr':
      return <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '16px 0' }} />;
    case 'code':
      return (
        <pre style={{ ...codeStyle, display: 'block', padding: '10px 12px', margin: '8px 0 12px', overflowX: 'auto', lineHeight: 1.55, whiteSpace: 'pre', fontSize: 12.5 }}>
          <code>{block.text}</code>
        </pre>
      );
    case 'quote':
      return (
        <blockquote style={{ margin: '8px 0 12px', padding: '6px 14px', borderLeft: `3px solid ${BLUE}`, background: 'rgba(25,118,210,0.05)', borderRadius: '0 8px 8px 0', color: 'var(--text2)' }}>
          {withBreaks(block.text, `q${block.line}`)}
        </blockquote>
      );
    case 'list':
      return <ListView nodes={block.tree} onToggle={onToggle} />;
    case 'table':
      return (
        <div style={{ overflowX: 'auto', margin: '8px 0 14px' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 13, minWidth: '50%' }}>
            <thead>
              <tr>
                {block.header.map((cell, c) => (
                  <th key={c} style={{ textAlign: block.align[c] || 'left', padding: '7px 10px', borderBottom: `2px solid rgba(25,118,210,0.35)`, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>
                    {inline(cell, `th${block.line}.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {block.header.map((_, c) => (
                    <td key={c} style={{ textAlign: block.align[c] || 'left', padding: '7px 10px', borderBottom: '1px solid var(--border)', color: 'var(--text2)', verticalAlign: 'top' }}>
                      {inline(row[c] || '', `td${block.line}.${r}.${c}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <p style={{ margin: '0 0 10px' }}>{withBreaks(block.text, `p${block.line}`)}</p>;
  }
}

export default function Markdown({ source, onToggle, empty = null, style }) {
  const blocks = useMemo(() => parseBlocks(source), [source]);
  if (!blocks.length) return empty;
  return (
    <div style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--text2)', wordBreak: 'break-word', ...style }}>
      {blocks.map(block => <Block key={`${block.type}${block.line}`} block={block} onToggle={onToggle} />)}
    </div>
  );
}

// Plain text of a note for list previews, search and word counts.
export function plainText(source) {
  return String(source || '')
    .replace(/```[\s\S]*?```/g, m => m.replace(/```[\w+#.-]*/g, ''))
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*([-*+]|\d{1,9}[.)])\s+(\[( |x|X)\]\s+)?/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*([-*_])(\s*\1){2,}\s*$/gm, '')
    .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[\s(])[*_]([^\s*_][^*_\n]*?)[*_](?=[\s).,!?:;]|$)/gm, '$1$2')
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, '')
    .replace(/\|/g, ' ');
}

export function checklistCounts(source) {
  let done = 0;
  let total = 0;
  for (const line of String(source || '').split('\n')) {
    const m = CHECK_ITEM.exec(line);
    if (m) { total++; if (m[3].toLowerCase() === 'x') done++; }
  }
  return { done, total };
}

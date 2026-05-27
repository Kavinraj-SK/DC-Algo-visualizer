// ═══════════════════════════════════════════════════════════
//  DATA COMPRESSION LAB — Algorithm Implementations
//  compression.js
// ═══════════════════════════════════════════════════════════

'use strict';

// ── Shared state ─────────────────────────────────────────────
let results = {};
let currentTab = 'huffman';

function input() {
  return document.getElementById('inputText').value || '';
}

// ─────────────────────────────────────────────────────────────
//  ADAPTIVE HUFFMAN (FGK-style visual, static build for display)
// ─────────────────────────────────────────────────────────────
function adaptiveHuffman(text) {
  if (!text) return { codes: {}, encoded: '', original: 0, compressed: 0, steps: [], tree: null, freq: {} };

  // Build frequency table
  const freq = {};
  for (const c of text) freq[c] = (freq[c] || 0) + 1;
  const chars = Object.keys(freq).sort((a, b) => freq[b] - freq[a]);

  // Build Huffman tree
  class Node {
    constructor(ch, f, l, r) { this.ch = ch; this.f = f; this.l = l; this.r = r; }
  }

  let nodes = chars.map(c => new Node(c, freq[c], null, null));
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.f - b.f);
    const l = nodes.shift(), r = nodes.shift();
    nodes.push(new Node(null, l.f + r.f, l, r));
  }
  const root = nodes[0];

  // Generate codes
  const codes = {};
  function traverse(n, code) {
    if (!n) return;
    if (n.ch !== null) { codes[n.ch] = code || '0'; return; }
    traverse(n.l, code + '0');
    traverse(n.r, code + '1');
  }
  traverse(root, '');

  const encoded = text.split('').map(c => codes[c]).join('');
  const original = text.length * 8;
  const compressed = encoded.length;
  const steps = chars.map(c => ({ char: c, freq: freq[c], code: codes[c] }));

  return { codes, encoded, original, compressed, tree: root, freq, steps };
}

// Layout tree nodes for SVG rendering
function layoutTree(node, x, y, spread, nodes = [], edges = []) {
  if (!node) return { nodes, edges };
  const id = nodes.length;
  nodes.push({ id, x, y, ch: node.ch, f: node.f });
  if (node.l) {
    const cid = nodes.length;
    layoutTree(node.l, x - spread, y + 72, spread * 0.52, nodes, edges);
    edges.push({ from: id, to: cid, label: '0' });
  }
  if (node.r) {
    const cid = nodes.length;
    layoutTree(node.r, x + spread, y + 72, spread * 0.52, nodes, edges);
    edges.push({ from: id, to: cid, label: '1' });
  }
  return { nodes, edges };
}

// ─────────────────────────────────────────────────────────────
//  LZ77 — Sliding Window Compression
// ─────────────────────────────────────────────────────────────
function lz77(text, winSize = 16, laSize = 8) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const winStart = Math.max(0, i - winSize);
    const window = text.slice(winStart, i);
    const lookahead = text.slice(i, i + laSize);
    let bestOff = 0, bestLen = 0, bestChar = text[i] || '';

    for (let l = Math.min(lookahead.length, window.length); l >= 1; l--) {
      const pattern = lookahead.slice(0, l);
      const idx = window.lastIndexOf(pattern);
      if (idx !== -1 && l > bestLen) {
        bestOff = window.length - idx;
        bestLen = l;
        bestChar = text[i + l] || '';
        break;
      }
    }

    if (bestLen > 0) {
      tokens.push({ offset: bestOff, length: bestLen, next: bestChar, pos: i, isMatch: true });
      i += bestLen + 1;
    } else {
      tokens.push({ offset: 0, length: 0, next: text[i], pos: i, isMatch: false });
      i++;
    }
  }

  const bitsPerOffset = Math.ceil(Math.log2(winSize + 1));
  const bitsPerLen = Math.ceil(Math.log2(laSize + 1));
  const compressed = tokens.reduce((s) => s + bitsPerOffset + bitsPerLen + 8, 0);
  return { tokens, compressed, original: text.length * 8, winSize, laSize };
}

// ─────────────────────────────────────────────────────────────
//  LZ78 — Trie-based Dictionary
// ─────────────────────────────────────────────────────────────
function lz78(text) {
  const dict = {};
  let dictIdx = 1;
  const tokens = [];
  let current = '';

  for (const c of text) {
    const candidate = current + c;
    if (dict[candidate] !== undefined) {
      current = candidate;
    } else {
      tokens.push({ idx: dict[current] || 0, char: c, phrase: candidate });
      dict[candidate] = dictIdx++;
      current = '';
    }
  }
  if (current) tokens.push({ idx: dict[current] || 0, char: '', phrase: current });

  const compressed = tokens.reduce((s, t, i) => s + Math.ceil(Math.log2(i + 2)) + 8, 0);
  return { tokens, dict, compressed, original: text.length * 8 };
}

// ─────────────────────────────────────────────────────────────
//  LZSS — Improved Sliding Window (skip short matches)
// ─────────────────────────────────────────────────────────────
function lzss(text, winSize = 16, laSize = 8) {
  const tokens = [];
  let i = 0;
  const minMatch = 3;

  while (i < text.length) {
    const winStart = Math.max(0, i - winSize);
    const window = text.slice(winStart, i);
    const lookahead = text.slice(i, i + laSize);
    let bestOff = 0, bestLen = 0;

    for (let l = laSize; l >= minMatch; l--) {
      if (l > lookahead.length) continue;
      const pattern = lookahead.slice(0, l);
      const idx = window.lastIndexOf(pattern);
      if (idx !== -1) { bestOff = window.length - idx; bestLen = l; break; }
    }

    if (bestLen >= minMatch) {
      tokens.push({ type: 'ref', offset: bestOff, length: bestLen, pos: i });
      i += bestLen;
    } else {
      tokens.push({ type: 'lit', char: text[i], pos: i });
      i++;
    }
  }

  const bitsRef = 1 + Math.ceil(Math.log2(winSize)) + Math.ceil(Math.log2(laSize));
  const compressed = tokens.reduce((s, t) => t.type === 'lit' ? s + 9 : s + bitsRef, 0);
  return { tokens, compressed, original: text.length * 8, minMatch };
}

// ─────────────────────────────────────────────────────────────
//  LZW — Fixed-Dictionary Growth
// ─────────────────────────────────────────────────────────────
function lzw(text) {
  const dict = {};
  let code = 256;
  for (let i = 0; i < 256; i++) dict[String.fromCharCode(i)] = i;

  const codes = [];
  let w = '';

  for (const c of text) {
    const wc = w + c;
    if (dict[wc] !== undefined) {
      w = wc;
    } else {
      codes.push({ code: dict[w], string: w, new_entry: wc, new_code: code });
      dict[wc] = code++;
      w = c;
    }
  }
  if (w) codes.push({ code: dict[w], string: w, new_entry: '', new_code: null });

  const bits = codes.length * Math.ceil(Math.log2(code));
  return { codes, dict, compressed: bits, original: text.length * 8, finalDictSize: code };
}

// ─────────────────────────────────────────────────────────────
//  LZMW — Variable Match with Merge Dictionary
// ─────────────────────────────────────────────────────────────
function lzmw(text) {
  const dict = new Map();
  let code = 256;
  for (let i = 0; i < 256; i++) dict.set(String.fromCharCode(i), i);

  const tokens = [];
  let prev = '', i = 0;

  while (i < text.length) {
    let match = '', matchCode = -1;
    // Find longest match in dict
    for (let l = Math.min(text.length - i, 24); l >= 1; l--) {
      const s = text.slice(i, i + l);
      if (dict.has(s)) { match = s; matchCode = dict.get(s); break; }
    }
    if (!match) { match = text[i]; matchCode = text.charCodeAt(i); i++; }
    else i += match.length;

    tokens.push({ code: matchCode, string: match, prev, new_entry: prev + match, new_code: code });

    if (prev) {
      const ne = prev + match;
      if (!dict.has(ne)) { dict.set(ne, code++); }
    }
    prev = match;
  }

  const bits = tokens.length * Math.ceil(Math.log2(code));
  return { tokens, compressed: bits, original: text.length * 8, finalDictSize: code };
}

// ─────────────────────────────────────────────────────────────
//  RUN ALL
// ─────────────────────────────────────────────────────────────
function runAll() {
  const t = input();
  if (!t) return;

  results.huffman = adaptiveHuffman(t);
  results.lz77    = lz77(t);
  results.lz78    = lz78(t);
  results.lzss    = lzss(t);
  results.lzw     = lzw(t);
  results.lzmw    = lzmw(t);
  results.input   = t;

  document.getElementById('inputInfo').textContent = `${t.length} chars · ${t.length * 8} bits`;
  showTab(currentTab);
}

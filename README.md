# Data Compression Lab

A fully interactive, browser-based visualization tool for 6 classic data compression algorithms.

## Algorithms Included

| Algorithm | Type | Key Idea |
|-----------|------|----------|
| **Adaptive Huffman** | Entropy coding | Frequency-based variable-width binary codes |
| **LZ77** | Dictionary (sliding window) | Back-references via (offset, length) pairs |
| **LZ78** | Dictionary (trie) | Builds a trie dictionary incrementally |
| **LZSS** | Dictionary (improved window) | LZ77 variant that skips unprofitable references |
| **LZW** | Dictionary (implicit) | Dictionary growth without transmitting the dictionary |
| **LZMW** | Dictionary (merge-based) | LZW variant using phrase merging for longer matches |

## How to Run

### Option 1 — Just open in browser (simplest)
1. Extract the zip file
2. Double-click `index.html` to open it in your browser
3. That's it — no server, no install needed!

### Option 2 — Local server (recommended for Chrome)
Some browsers restrict local file access. If things look broken, use a local server:

```bash
# Python 3
cd data-compression-lab
python3 -m http.server 8080
# then open http://localhost:8080
```

```bash
# Node.js (npx)
cd data-compression-lab
npx serve .
# then open the URL shown
```

## File Structure

```
data-compression-lab/
├── index.html       — Main UI, layout, CSS
├── compression.js   — All 6 algorithm implementations
├── render.js        — Visualization & rendering logic
└── README.md        — This file
```

## Features

- **Real-time compression** of any text you type
- **Huffman tree visualization** with SVG rendering
- **LZ token stream visualization** with back-references highlighted
- **Dictionary inspection** for LZ78 / LZW / LZMW
- **Compare All** tab with bar charts and summary table
- **Dark mode** support (follows OS preference)
- Works entirely offline — no data sent anywhere

## Browser Compatibility

Works in all modern browsers: Chrome, Firefox, Safari, Edge.
Google fonts require an internet connection for the first load; after that the page works offline.

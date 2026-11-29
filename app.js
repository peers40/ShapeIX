'use strict';
// ShapeIX: shapes with a header and text items, joined by arrows.
// Everything is drawn into one SVG; render() rebuilds it from `doc`.

const $ = s => document.querySelector(s);
const canvas = $('#canvas'), world = $('#world'), board = $('#board'), panel = $('#panel');

const P = 12;                       // padding inside a shape
const HEAD_FS = 14, HEAD_LH = 19;   // header font size / line height
const ITEM_FS = 13, ITEM_LH = 18;   // item font size / line height
// Text sizes. Every shape uses 'normal'; a text-only shape can also be a heading or a title
// (s.size). hf/hl: header font size and line height, if/il: the items'.
const SIZES = {
	normal: {label: 'Normal', hf: HEAD_FS, hl: HEAD_LH, if: ITEM_FS, il: ITEM_LH},
	heading: {label: 'Heading', hf: 20, hl: 26, if: 15, il: 20},
	title: {label: 'Title', hf: 28, hl: 35, if: 17, il: 23},
};
const fonts = s => (s.type === 'text' && SIZES[s.size]) || SIZES.normal;
const GAP = 7;                      // space around the header divider
const HEX = 22, SKEW = 18, CYL = 10, FOLD = 16;
const GRID = 10, ARROW = 10;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const STORE = 'shapeix.doc';

const TYPES = {
	rect: {label: 'Rectangle', icon: '<rect x="2" y="2" width="22" height="14"/>'},
	round: {label: 'Rounded', icon: '<rect x="2" y="2" width="22" height="14" rx="5"/>'},
	ellipse: {label: 'Ellipse', icon: '<ellipse cx="13" cy="9" rx="11" ry="7"/>'},
	circle: {label: 'Circle', icon: '<circle cx="13" cy="9" r="7.5"/>'},
	diamond: {label: 'Diamond', icon: '<path d="M13 1 L25 9 L13 17 L1 9 Z"/>'},
	hexagon: {label: 'Hexagon', icon: '<path d="M6 2 H20 L25 9 L20 16 H6 L1 9 Z"/>'},
	parallelogram: {label: 'Parallelogram', icon: '<path d="M7 2 H25 L19 16 H1 Z"/>'},
	cylinder: {label: 'Database', icon: '<path d="M4 4 V14 A9 3 0 0 0 22 14 V4"/><ellipse cx="13" cy="4" rx="9" ry="3"/>'},
	note: {label: 'Note', icon: '<path d="M3 2 H18 L23 7 V16 H3 Z M18 2 V7 H23"/>'},
	text: {label: 'Text only', icon: '<path d="M7 4 H19 M13 4 V15"/>'},
	// The shapes under "More" in the top bar (more: true).
	email: {label: 'E-mail', more: true, icon: '<rect x="2" y="3" width="22" height="13" rx="1"/><path d="M2 3 L13 10 L24 3"/>'},
	cloud: {label: 'Cloud', more: true, icon: '<path d="M7.5 15.5 H19.5 A4 4 0 0 0 20 7.6 A6 6 0 0 0 8.6 6 A4.8 4.8 0 0 0 7.5 15.5 Z"/>'},
	folder: {label: 'File store', more: true, icon: '<path d="M2 3 H10 L12 5.5 H24 V16 H2 Z M2 7 H24"/>'},
	doc: {label: 'Document', more: true, icon: '<path d="M3 2 H23 V13.5 C18 10.5 15 17 10 15 C7 14 5 13.5 3 14.5 Z"/>'},
	docs: {label: 'Documents', more: true, icon: '<path d="M8 1 H25 V11 M5.5 3.5 H22.5 V13.5"/><path d="M2 6 H20 V15 C16 13 13 18 9 16.5 C6 15.5 4 15.5 2 16.5 Z"/>'},
	terminal: {label: 'Start / end', more: true, icon: '<rect x="2" y="4" width="22" height="11" rx="5.5"/>'},
	person: {label: 'Person', more: true, icon: '<circle cx="13" cy="4.6" r="3.4"/><path d="M5 17 V13 A4 4 0 0 1 9 9.5 H17 A4 4 0 0 1 21 13 V17 Z"/>'},
	timer: {label: 'Timer', more: true, icon: '<circle cx="13" cy="9" r="7.8"/><circle cx="13" cy="9" r="5.6"/><path d="M13 3.4 V5 M13 13 V14.6 M7.4 9 H9 M17 9 H18.6"/>'},
	// Made by the app inside a sub-diagram, one per line into or out of the shape that opens it.
	gate: {label: 'Entry or exit point', icon: '<path d="M2 3 H19 L24 9 L19 15 H2 Z"/>', hidden: true},
};
const PICK = () => Object.entries(TYPES).filter(([, t]) => !t.hidden);   // the types you can add
const TIP = 16;                     // depth of an entry/exit point's arrow tip
const FLAP = 18, TAB = 10, WAVE = 8, OFS = 6, HEAD = 15;   // e-mail flap, folder tab, document wave, stacked page offset, person's head radius
// Room the new shapes keep free above and below their text (flap, tab, wave, head, pages).
const ROOM = {email: [FLAP - 4, 0], folder: [TAB, 0], doc: [0, WAVE], docs: [2 * OFS, WAVE], person: [2 * HEAD + 4, 0]};
// A person's shoulder radius, and where the body starts (below the head, with a small gap).
const shoulder = (W, H) => Math.min(30, W / 4, (H - 2 * HEAD - 4) / 2), bodyTop = y => y + 2 * HEAD + 4;

// Diagram themes. Each has 8 colour pairs for shapes (same meaning in every theme: neutral, blue,
// green, yellow, orange, red, purple, dark), 8 line colours (the first is the default line) and
// the text colour. The paper under the drawing is not part of it: it follows the app theme (PAPERS).
const pairs = list => list.map(([fill, stroke]) => ({fill, stroke}));
const THEMES = {
	default: {name: 'Default', text: '#0f172a',
		colors: pairs([['#ffffff', '#475569'], ['#dbeafe', '#2563eb'], ['#dcfce7', '#16a34a'], ['#fef9c3', '#ca8a04'],
			['#ffedd5', '#ea580c'], ['#fee2e2', '#dc2626'], ['#f3e8ff', '#9333ea'], ['#e2e8f0', '#334155']]),
		lines: ['#475569', '#2563eb', '#16a34a', '#ca8a04', '#ea580c', '#dc2626', '#9333ea', '#0f172a']},
	// Soft: candy fills with borders in a slightly deeper pastel of the same hue, plum text.
	pastel: {name: 'Pastel', text: '#4c3b5e',
		colors: pairs([['#fdf6fb', '#e3b8d4'], ['#d4e1ff', '#9fb6f5'], ['#c9f2df', '#82d4ae'], ['#fff0b3', '#f0cf6a'],
			['#ffdcc2', '#f5ab7c'], ['#ffd3dc', '#f293a8'], ['#e6d9ff', '#b9a0f2'], ['#e4e1ec', '#a89fbd']]),
		lines: ['#a89fbd', '#8fa6ec', '#6cc79d', '#e0b94a', '#ef9a66', '#ea7d96', '#a98be6', '#4c3b5e']},
	// All blues, cyans and teals, deep navy text and lines.
	ocean: {name: 'Ocean', text: '#082f49',
		colors: pairs([['#f0f9ff', '#0e7490'], ['#bae6fd', '#0369a1'], ['#99f6e4', '#0f766e'], ['#a5f3fc', '#0891b2'],
			['#c7d2fe', '#4338ca'], ['#7dd3fc', '#075985'], ['#a5b4fc', '#3730a3'], ['#cbd5e1', '#1e3a5f']]),
		lines: ['#0e7490', '#0369a1', '#0f766e', '#0891b2', '#4338ca', '#075985', '#3730a3', '#082f49']},
	// Warm, strong mid-tone fills: sand, sage, mustard, apricot, terracotta, clay, heather, taupe.
	earth: {name: 'Earth', text: '#2b2118',
		colors: pairs([['#f2e8cf', '#7a5c3e'], ['#a9c5a0', '#4f6f46'], ['#c8d5a0', '#66722f'], ['#e9c46a', '#a6802a'],
			['#f4a261', '#b8622a'], ['#e07a5f', '#9c3d24'], ['#c3a6c9', '#6b5585'], ['#cbb89d', '#5c4a36']]),
		lines: ['#7a5c3e', '#4f6f46', '#66722f', '#a6802a', '#b8622a', '#9c3d24', '#6b5585', '#2b2118']},
	mono: {name: 'Mono', text: '#111111',
		colors: pairs([['#ffffff', '#111111'], ['#fafafa', '#3f3f46'], ['#f4f4f5', '#18181b'], ['#e4e4e7', '#27272a'],
			['#d4d4d8', '#3f3f46'], ['#ffffff', '#71717a'], ['#f4f4f5', '#52525b'], ['#e4e4e7', '#000000']]),
		lines: ['#3f3f46', '#18181b', '#52525b', '#71717a', '#a1a1aa', '#000000', '#27272a', '#111111']},
	midnight: {name: 'Midnight', text: '#e2e8f0',
		colors: pairs([['#1e293b', '#94a3b8'], ['#172554', '#60a5fa'], ['#052e16', '#4ade80'], ['#3a2f05', '#facc15'],
			['#431407', '#fb923c'], ['#450a0a', '#f87171'], ['#2e1065', '#c084fc'], ['#334155', '#cbd5e1']]),
		lines: ['#94a3b8', '#60a5fa', '#4ade80', '#facc15', '#fb923c', '#f87171', '#c084fc', '#e2e8f0']},
};
// The paper the drawing sits on, per app theme: on screen (board), in exports (bg), the grid, the
// box behind line labels, and the ink used where a line or loose text would not show on it.
const PAPERS = {
	light: {board: '#f8fafc', bg: '#ffffff', grid: 'rgba(15, 23, 42, .07)', label: '#ffffff', ink: '#0f172a'},
	dark: {board: '#1b2026', bg: '#1b2026', grid: 'rgba(255, 255, 255, .06)', label: '#1b2026', ink: '#e5e7eb'},
};
let THEME = THEMES.default, COLORS = THEME.colors, LINE_COLORS = THEME.lines, PAPER = PAPERS.light;
// How far apart two colours are in brightness (WCAG contrast ratio, 1..21).
const lum = c => { const v = String(c).replace('#', ''); if (!/^[0-9a-f]{6}$/i.test(v)) return null;
	return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
		.reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0); };
function contrast(a, b) { const A = lum(a), B = lum(b); return A === null || B === null ? 21 : (Math.max(A, B) + .05) / (Math.min(A, B) + .05); }
// A colour drawn straight on the paper (a line, loose text): kept unless it would hardly show.
const ink = c => contrast(c, PAPER.bg) < 3 ? PAPER.ink : c;
// The theme of the book on screen; prepare() calls it, so it is always current when drawing.
function useTheme() {
	THEME = THEMES[book && book.theme] || THEMES.default;
	COLORS = THEME.colors; LINE_COLORS = THEME.lines;
	PAPER = PAPERS[ui.theme === 'dark' ? 'dark' : 'light'];
}

// ---------- state ----------
// The file is a top-level diagram plus its sub-diagrams, stored side by side:
// book = {title, shapes, links, subs: {id: {shapes, links}}}; a shape opens one with `sub: id`.
// `doc` is the diagram on screen; the rest of the code reads and changes that.
let book = null;
let trail = [];                 // sub-diagram ids from the top level down to the one shown ([] = top)
const views = new Map();        // trail key -> view, to come back to the same spot
const here = () => trail.length ? book.subs[trail[trail.length - 1]] : book;
const doc = {
	get title() { return book.title; }, set title(v) { book.title = v; },
	get shapes() { return here().shapes; }, set shapes(v) { here().shapes = v; },
	get links() { return here().links; }, set links(v) { here().links = v; },
};
let view = {x: 80, y: 60, z: 1};
let sel = new Set();            // ids of selected shapes and links
let undoStack = [], redoStack = [];
let drag = null, temp = '';     // pointer gesture and its overlay
let lastColor = 1, lastType = 'round', lastLinkStyle = 'elbow';
let snapOn = true, spaceDown = false;   // snapOn is set from ui.snap at start-up
let fileHandle = null, savedSnap = null;
let panelBefore = null;         // snapshot taken when a panel field got focus
let clipboard = null;
let LAY = new Map();            // id -> layout of the last render
let GEOM = new Map();           // link id -> geometry of the last render
let ROUTES = new Map();         // link id -> right-angle route before spreading (this render)
let SPREAD = new Map();         // 'linkId:from' / 'linkId:to' -> how far that end moves along its side
let editing = null;             // inline text editor: {kind, id, el, before}
const UI_STORE = 'shapeix.ui';
const ui = Object.assign({panel: true, side: 'right', grid: true, snap: true, help: true, theme: 'light'},(() => { try { return JSON.parse(localStorage.getItem(UI_STORE)) || {}; } catch (e) { return {}; } })());
const CORNERS = ['top', 'right', 'bottom', 'left'];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // right, down, left, up
const SIDES = ['right', 'bottom', 'left', 'top']; // the side each of DIRS points out of
const SIDE_NAMES = ['auto', 'top', 'right', 'bottom', 'left'];
const MARGIN = 18;              // how far routed lines keep from shapes
const PAD = 6;                  // how close a routed line may pass a shape
const BEND = 24;                // route cost of one corner, in px

const uid = p => p + Math.random().toString(36).slice(2, 8);
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = n => Math.round(n * 10) / 10;
const byId = id => doc.shapes.find(s => s.id === id) || doc.links.find(l => l.id === id);
const selShapes = () => doc.shapes.filter(s => sel.has(s.id));
const selLinks = () => doc.links.filter(l => sel.has(l.id));
const snap = () => JSON.stringify({title: book.title, theme: book.theme, shapes: book.shapes, links: book.links, subs: book.subs});
const isGate = s => s && s.type === 'gate';
const notGates = list => list.filter(s => !isGate(s));

function toast(msg, kind = '') {
	const t = document.createElement('div');
	t.className = 'toast ' + kind; t.textContent = msg;
	$('#toasts').append(t);
	setTimeout(() => t.remove(), kind === 'err' ? 7000 : 2600);
}

// ---------- shapes ----------
function newShape(type, x, y, colorIndex = lastColor) {
	const c = COLORS[colorIndex] || COLORS[1];
	const w = {circle: 140, diamond: 220, text: 160, gate: 160, terminal: 160, person: 150, timer: 120, email: 170, cloud: 200}[type] || 180;
	return {id: uid('s'), type, x: Math.round(x / GRID) * GRID, y: Math.round(y / GRID) * GRID, w, minH: 0,
		header: type === 'text' ? 'Text' : TYPES[type].label, items: [],
		fill: type === 'text' ? 'none' : c.fill, stroke: c.stroke, color: THEME.text,
		align: 'center', bullets: 'none', divider: true,
		yn: {Y: 'bottom', N: 'right'}, showYN: true};   // the Y and N corners of a diamond
}

function newLink(from, to) {
	return {id: uid('l'), from, to, style: lastLinkStyle, start: 'none', end: 'arrow', dashed: false, label: '', color: THEME.lines[0], width: 1.6, pts: [], fromSide: 'auto', toSide: 'auto'};
}

// ---------- text layout ----------
const mctx = document.createElement('canvas').getContext('2d');
function textW(t, bold, fs) { mctx.font = `${bold ? '600 ' : ''}${fs}px ${FONT}`; return mctx.measureText(t).width; }

function wrap(text, maxW, bold, fs) {
	const out = [];
	for (const para of String(text).split('\n')) {
		const words = para.split(/\s+/).filter(Boolean);
		if (!words.length) { out.push(''); continue; }
		let line = '';
		for (const w of words) {
			const t = line ? line + ' ' + w : w;
			if (!line || textW(t, bold, fs) <= maxW) line = t;
			else { out.push(line); line = w; }
		}
		out.push(line);
	}
	return out;
}

function contentWidth(type, W) {
	switch (type) {
		case 'ellipse': case 'circle': return W / Math.SQRT2 - P;
		case 'diamond': return W / 2 - P / 2;
		case 'hexagon': return W - 2 * HEX - P;
		case 'parallelogram': return W - 2 * SKEW - P;
		case 'text': return W - 8;
		case 'gate': return W - 2 * P - TIP;
		case 'cloud': return W * .62 - P;
		case 'timer': return W / Math.SQRT2 - P - 8;
		case 'terminal': return W - 2 * P - 16;
		case 'docs': return W - 2 * P - 2 * OFS;
		default: return W - 2 * P;
	}
}

// Sizes and wrapped lines of a shape. W is the set width (a circle grows to fit).
function layout(s) {
	let W = s.w;
	const cw = Math.max(30, contentWidth(s.type, W));
	const f = fonts(s);
	const head = s.header ? wrap(s.header, cw, true, f.hf) : [];
	const items = s.items.map((t, i) => {
		const bullet = s.bullets === 'dot' ? '•' : s.bullets === 'num' ? (i + 1) + '.' : '';
		const bw = bullet ? textW(bullet + ' ', false, f.if) + 2 : 0;
		return {bullet, bw, lines: wrap(t, cw - (s.align === 'left' ? bw : 0), false, f.if)};
	});
	const itemLines = items.reduce((n, it) => n + it.lines.length, 0);
	let ch = head.length * f.hl + itemLines * f.il;
	const split = head.length > 0 && itemLines > 0;
	if (split) ch += 2 * GAP + 1;
	if (!ch) ch = f.hl;
	let H;
	switch (s.type) {
		case 'ellipse': H = ch * Math.SQRT2 + P; break;
		case 'circle': H = Math.max(W, ch * Math.SQRT2 + P); W = H; break;
		case 'diamond': H = 2 * ch + P; break;
		case 'cylinder': H = ch + 2 * P + 2 * CYL; break;
		case 'text': H = ch + 8; break;
		case 'cloud': H = ch * 1.55 + 2 * P; break;
		case 'timer': H = Math.max(W, ch * Math.SQRT2 + P + 12); W = H; break;
		default: H = ch + 2 * P + (ROOM[s.type] ? ROOM[s.type][0] + ROOM[s.type][1] : 0);
	}
	H = Math.max(H, s.minH || 0);
	if (s.type === 'circle' || s.type === 'timer') W = H;
	const [rt, rb] = ROOM[s.type] || [s.type === 'cylinder' ? 2 * CYL : 0, 0];
	const top = s.y + rt + (H - rt - rb - ch) / 2;
	// dx: the text sits that far off the middle (the front page of a stack).
	return {W, H, cw: contentWidth(s.type, W), head, items, ch, top, split, dx: s.type === 'docs' ? -OFS : 0, rt, rb, f};
}

// ---------- geometry ----------
function outline(s, L) {
	const x = s.x, y = s.y, W = L.W, H = L.H;
	switch (s.type) {
		case 'ellipse': case 'circle': {
			const pts = [];
			for (let i = 0; i < 64; i++) {
				const a = i / 64 * 2 * Math.PI;
				pts.push([x + W / 2 + W / 2 * Math.cos(a), y + H / 2 + H / 2 * Math.sin(a)]);
			}
			return pts;
		}
		case 'diamond': return [[x + W / 2, y], [x + W, y + H / 2], [x + W / 2, y + H], [x, y + H / 2]];
		case 'hexagon': return [[x + HEX, y], [x + W - HEX, y], [x + W, y + H / 2], [x + W - HEX, y + H], [x + HEX, y + H], [x, y + H / 2]];
		case 'parallelogram': return [[x + SKEW, y], [x + W, y], [x + W - SKEW, y + H], [x, y + H]];
		case 'gate': return [[x, y], [x + W - TIP, y], [x + W, y + H / 2], [x + W - TIP, y + H], [x, y + H]];
		case 'cloud': {
			// An ellipse with eight lobes: |sin| makes the dents between them sharp.
			const pts = [];
			for (let i = 0; i < 96; i++) {
				const a = i / 96 * 2 * Math.PI, k = .84 + .16 * Math.abs(Math.sin(4 * a + Math.PI / 8));
				pts.push([x + W / 2 + W / 2 * k * Math.cos(a), y + H / 2 + H / 2 * k * Math.sin(a)]);
			}
			return pts;
		}
		case 'timer': return outline(Object.assign({}, s, {type: 'circle'}), L);
		case 'terminal': {
			const r = Math.min(H / 2, W / 2), pts = [];
			for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + i / 16 * Math.PI; pts.push([x + W - r + r * Math.cos(a), y + H / 2 + r * Math.sin(a)]); }
			for (let i = 0; i <= 16; i++) { const a = Math.PI / 2 + i / 16 * Math.PI; pts.push([x + r + r * Math.cos(a), y + H / 2 + r * Math.sin(a)]); }
			return pts;
		}
		case 'folder': return [[x, y], [x + W * .38, y], [x + W * .38 + TAB, y + TAB], [x + W, y + TAB], [x + W, y + H], [x, y + H]];
		case 'doc': return [[x, y], [x + W, y], ...wave(x + W, x, y + H - WAVE)];
		case 'docs': return [[x, y + 2 * OFS], [x + OFS, y + 2 * OFS], [x + OFS, y + OFS], [x + 2 * OFS, y + OFS], [x + 2 * OFS, y], [x + W, y],
			[x + W, y + H - 2 * OFS - WAVE], [x + W - OFS, y + H - 2 * OFS - WAVE], [x + W - OFS, y + H - OFS - WAVE], [x + W - 2 * OFS, y + H - OFS - WAVE],
			...wave(x + W - 2 * OFS, x, y + H - WAVE)];
		case 'person': {
			const cx = x + W / 2, top = bodyTop(y), r = shoulder(W, H), pts = [[x, y + H], [x, top + r]];
			for (let i = 1; i < 8; i++) { const a = Math.PI + i / 8 * Math.PI / 2; pts.push([x + r + r * Math.cos(a), top + r + r * Math.sin(a)]); }
			pts.push([cx - 7, top]);
			// Round the head from where the neck meets it on the left, over the top, to the right
			// (angle from the top, clockwise).
			const t = Math.asin(7 / HEAD);
			for (let i = 0; i <= 24; i++) { const a = Math.PI + t + i / 24 * (2 * Math.PI - 2 * t); pts.push([cx + HEAD * Math.sin(a), y + HEAD - HEAD * Math.cos(a)]); }
			pts.push([cx + 7, top], [x + W - r, top]);
			for (let i = 1; i < 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; pts.push([x + W - r + r * Math.cos(a), top + r + r * Math.sin(a)]); }
			pts.push([x + W, y + H]);
			return pts;
		}
		default: return [[x, y], [x + W, y], [x + W, y + H], [x, y + H]];
	}
}

// The wavy bottom edge of a document, from x = xa back to xb, around height yb (one S curve).
function wave(xa, xb, yb) {
	const pts = [];
	for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push([xa + (xb - xa) * t, yb + WAVE * .9 * Math.sin(t * 2 * Math.PI)]); }
	return pts;
}

// Where a ray from the shape's centre (or from point `from` inside it) in direction (dx, dy)
// leaves its outline.
function rayHit(s, L, dx, dy, from) {
	const cx = from ? from[0] : s.x + L.W / 2, cy = from ? from[1] : s.y + L.H / 2, pts = outline(s, L);
	let best = null;
	for (let i = 0; i < pts.length; i++) {
		const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
		const ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex;
		if (Math.abs(den) < 1e-9) continue;
		const t = ((ax - cx) * ey - (ay - cy) * ex) / den;
		const u = ((ax - cx) * dy - (ay - cy) * dx) / den;
		if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && (best === null || t < best)) best = t;
	}
	return best === null ? [cx, cy] : [cx + dx * best, cy + dy * best];
}

const centre = (s, L) => [s.x + L.W / 2, s.y + L.H / 2];
const unit = (dx, dy) => { const n = Math.hypot(dx, dy) || 1; return [dx / n, dy / n]; };
const mid2 = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

// Drops repeated points and points in the middle of a straight run.
function simplify(pts) {
	const out = [];
	for (const p of pts) {
		const q = out[out.length - 1];
		if (q && Math.abs(q[0] - p[0]) < .5 && Math.abs(q[1] - p[1]) < .5) continue;
		if (out.length >= 2) {
			const o = out[out.length - 2];
			const cross = (q[0] - o[0]) * (p[1] - q[1]) - (q[1] - o[1]) * (p[0] - q[0]);
			const dot = (q[0] - o[0]) * (p[0] - q[0]) + (q[1] - o[1]) * (p[1] - q[1]);
			if (Math.abs(cross) < .5 && dot > 0) { out[out.length - 1] = p; continue; }
		}
		out.push(p);
	}
	return out;
}

// Right-angle route from shape a to shape b that goes around every shape on the board.
// A* over a sparse grid made of the shapes' edges (kept MARGIN away), their centres and the
// channels halfway between the two shapes. A state is a grid point plus the direction of travel,
// so corners can cost extra (BEND) and the line leaves and enters a shape straight on.
function autoRoute(a, LA, b, LB, ka0 = -1, kb0 = -1) {
	if (doc.shapes.length > 150) return null;
	const boxes = doc.shapes.map(s => { const L = LAY.get(s.id); return [s.x - PAD, s.y - PAD, s.x + L.W + PAD, s.y + L.H + PAD]; });
	const xs = new Set(), ys = new Set();
	for (const s of doc.shapes) {
		const L = LAY.get(s.id);
		xs.add(s.x - MARGIN); xs.add(s.x + L.W + MARGIN); ys.add(s.y - MARGIN); ys.add(s.y + L.H + MARGIN);
	}
	const ca = centre(a, LA), cb = centre(b, LB);
	xs.add(ca[0]); xs.add(cb[0]); ys.add(ca[1]); ys.add(cb[1]);
	if (a.x + LA.W < b.x) xs.add((a.x + LA.W + b.x) / 2);
	if (b.x + LB.W < a.x) xs.add((b.x + LB.W + a.x) / 2);
	if (a.y + LA.H < b.y) ys.add((a.y + LA.H + b.y) / 2);
	if (b.y + LB.H < a.y) ys.add((b.y + LB.H + a.y) / 2);
	const X = [...xs].sort((p, q) => p - q), Y = [...ys].sort((p, q) => p - q);
	const nx = X.length, ny = Y.length, xi = new Map(X.map((v, i) => [v, i])), yi = new Map(Y.map((v, i) => [v, i]));
	const inside = (x, y) => boxes.some(r => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
	// Edge memo: 0 unknown, 1 free, 2 blocked. Index (i*ny+j)*2 + (0 = to the right, 1 = downwards).
	const memo = new Uint8Array(nx * ny * 2);
	const blocked = (i, j, horiz) => {
		const k = (i * ny + j) * 2 + (horiz ? 0 : 1);
		if (!memo[k]) {
			let hit = false;
			if (horiz) { const y = Y[j], x0 = X[i], x1 = X[i + 1]; hit = boxes.some(r => y > r[1] && y < r[3] && x0 < r[2] && x1 > r[0]); }
			else { const x = X[i], y0 = Y[j], y1 = Y[j + 1]; hit = boxes.some(r => x > r[0] && x < r[2] && y0 < r[3] && y1 > r[1]); }
			memo[k] = hit ? 2 : 1;
		}
		return memo[k] === 2;
	};
	const sideNode = (s, L, k) => {
		const c = centre(s, L);
		const p = [[s.x + L.W + MARGIN, c[1]], [c[0], s.y + L.H + MARGIN], [s.x - MARGIN, c[1]], [c[0], s.y - MARGIN]][k];
		return xi.get(p[0]) * ny + yi.get(p[1]);
	};
	const goals = new Map();   // node -> [side of b]
	for (let k = 0; k < 4; k++) {
		if (kb0 >= 0 && k !== kb0) continue;
		const n = sideNode(b, LB, k);
		if (inside(X[n / ny | 0], Y[n % ny])) continue;
		if (!goals.has(n)) goals.set(n, []);
		goals.get(n).push(k);
	}
	if (!goals.size) return null;
	const gxy = [...goals.keys()].map(n => [X[n / ny | 0], Y[n % ny]]);
	const h = n => { const x = X[n / ny | 0], y = Y[n % ny]; let m = Infinity; for (const g of gxy) m = Math.min(m, Math.abs(x - g[0]) + Math.abs(y - g[1])); return m; };
	const GOAL = nx * ny * 4;
	const cost = new Map(), parent = new Map();
	const heap = [];
	const push = (f, s) => { heap.push([f, s]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
	const pop = () => {
		const top = heap[0], last = heap.pop();
		if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
			if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
			if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
		return top;
	};
	const relax = (s, c, from, f) => { if (c < (cost.has(s) ? cost.get(s) : Infinity)) { cost.set(s, c); parent.set(s, from); push(f, s); } };
	for (let k = 0; k < 4; k++) {
		if (ka0 >= 0 && k !== ka0) continue;
		const n = sideNode(a, LA, k);
		if (inside(X[n / ny | 0], Y[n % ny])) continue;
		relax(n * 4 + k, MARGIN, -1 - k, MARGIN + h(n));
	}
	let found = -1, steps = 0;
	while (heap.length && steps++ < 120000) {
		const [, s] = pop();
		if (s >= GOAL) { found = s; break; }
		const c = cost.get(s), n = s >> 2, d = s & 3, i = n / ny | 0, j = n % ny;
		if (goals.has(n)) for (const k of goals.get(n)) {
			const inDir = (k + 2) % 4;
			if (d !== (inDir + 2) % 4) relax(GOAL + k, c + MARGIN + (d === inDir ? 0 : BEND), s, c + MARGIN + (d === inDir ? 0 : BEND));
		}
		for (let nd = 0; nd < 4; nd++) {
			if (nd === (d + 2) % 4) continue;
			let i2 = i, j2 = j, ok;
			if (nd === 0) { i2++; ok = i2 < nx && !blocked(i, j, true); }
			else if (nd === 2) { i2--; ok = i2 >= 0 && !blocked(i2, j, true); }
			else if (nd === 1) { j2++; ok = j2 < ny && !blocked(i, j, false); }
			else { j2--; ok = j2 >= 0 && !blocked(i, j2, false); }
			if (!ok) continue;
			const n2 = i2 * ny + j2, c2 = c + Math.abs(X[i2] - X[i]) + Math.abs(Y[j2] - Y[j]) + (nd === d ? 0 : BEND);
			relax(n2 * 4 + nd, c2, s, c2 + h(n2));
		}
	}
	if (found < 0) return null;
	const kb = found - GOAL, out = [rayHit(b, LB, DIRS[kb][0], DIRS[kb][1])];
	let s = parent.get(found);
	while (s >= 0) { const n = s >> 2; out.push([X[n / ny | 0], Y[n % ny]]); s = parent.get(s); }
	const ka = -1 - s;
	out.push(rayHit(a, LA, DIRS[ka][0], DIRS[ka][1]));
	return simplify(out.reverse());
}

// The point in the middle of side k (index into DIRS / SIDES) of a shape.
const sidePt = (s, L, k) => rayHit(s, L, DIRS[k][0], DIRS[k][1]);
const sideOf = name => SIDES.indexOf(name);   // -1 for 'auto'
// Is point p at least a margin out in front of side k, whose middle is q?
const ahead = (p, q, k) => (p[0] - q[0]) * DIRS[k][0] + (p[1] - q[1]) * DIRS[k][1] > MARGIN;

// The plain route, used when no way around the shapes is found. ka/kb: chosen sides or -1.
function simpleElbow(a, LA, b, LB, ka = -1, kb = -1) {
	const ca = centre(a, LA), cb = centre(b, LB), dx = cb[0] - ca[0], dy = cb[1] - ca[1];
	const horiz = Math.abs(dx) >= Math.abs(dy);
	const autoA = horiz ? (dx >= 0 ? 0 : 2) : (dy >= 0 ? 1 : 3), autoB = (autoA + 2) % 4;
	if (ka < 0) ka = autoA;
	if (kb < 0) kb = autoB;
	const p1 = sidePt(a, LA, ka), p2 = sidePt(b, LB, kb);
	if (ka === autoA && kb === autoB) {
		if (horiz) { const mx = (p1[0] + p2[0]) / 2; return simplify([p1, [mx, p1[1]], [mx, p2[1]], p2]); }
		const my = (p1[1] + p2[1]) / 2;
		return simplify([p1, [p1[0], my], [p2[0], my], p2]);
	}
	// Step out of each chosen side, then join the two with one corner.
	const s1 = [p1[0] + DIRS[ka][0] * MARGIN, p1[1] + DIRS[ka][1] * MARGIN], s2 = [p2[0] + DIRS[kb][0] * MARGIN, p2[1] + DIRS[kb][1] * MARGIN];
	return simplify([p1, s1, ka % 2 === 0 ? [s2[0], s1[1]] : [s1[0], s2[1]], s2, p2]);
}

// Right angles through the user's bend points. Each leg keeps going along the axis it
// arrived on, then turns once. legs[i] tells which bend-point gap drawn segment i belongs to.
// ka/kb: the sides the line must leave a and enter b by, or -1 to pick the side facing the bends.
function elbowThrough(a, LA, b, LB, bends, ka = -1, kb = -1) {
	const ca = centre(a, LA), cb = centre(b, LB), first = bends[0], last = bends[bends.length - 1];
	if (ka < 0) { const ex = first[0] - ca[0], ey = first[1] - ca[1]; ka = Math.abs(ex) >= Math.abs(ey) ? (ex >= 0 ? 0 : 2) : (ey >= 0 ? 1 : 3); }
	if (kb < 0) { const fx = last[0] - cb[0], fy = last[1] - cb[1]; kb = Math.abs(fx) >= Math.abs(fy) ? (fx >= 0 ? 0 : 2) : (fy >= 0 ? 1 : 3); }
	const p0 = sidePt(a, LA, ka), pn = sidePt(b, LB, kb), endHoriz = kb % 2 === 0;
	let horiz = ka % 2 === 0;
	const pts = [p0], legs = [];
	let cur = p0;
	if (!ahead(first, p0, ka)) {
		// The first bend is behind or beside that side: step out, then turn.
		cur = [p0[0] + DIRS[ka][0] * MARGIN, p0[1] + DIRS[ka][1] * MARGIN];
		pts.push(cur); legs.push(0); horiz = !horiz;
	}
	const go = (t, leg) => {
		if (Math.abs(t[0] - cur[0]) > .5 && Math.abs(t[1] - cur[1]) > .5) {
			pts.push(horiz ? [t[0], cur[1]] : [cur[0], t[1]]); legs.push(leg);
			horiz = !horiz;
		} else horiz = Math.abs(t[0] - cur[0]) > .5;
		pts.push(t); legs.push(leg); cur = t;
	};
	bends.forEach((p, i) => go(p, i));
	// Arrive at b straight into its side; from behind or beside, come round to a point just in front of it.
	const n = bends.length;
	if (!ahead(cur, pn, kb)) {
		const s2 = [pn[0] + DIRS[kb][0] * MARGIN, pn[1] + DIRS[kb][1] * MARGIN];
		pts.push(endHoriz ? [s2[0], cur[1]] : [cur[0], s2[1]], s2); legs.push(n, n);
	} else if (Math.abs(pn[0] - cur[0]) > .5 && Math.abs(pn[1] - cur[1]) > .5) { pts.push(endHoriz ? [cur[0], pn[1]] : [pn[0], cur[1]]); legs.push(n); }
	pts.push(pn); legs.push(n);
	const keep = simplify(pts);
	if (keep.length === pts.length) return {pts, legs};
	// simplify() dropped points: rebuild legs for the points that are left.
	const out = {pts: [], legs: []};
	pts.forEach((p, i) => { if (keep.includes(p)) { out.pts.push(p); if (i < pts.length - 1) out.legs.push(legs[i]); } });
	return out;
}

function linkGeom(l) {
	if (!GEOM.has(l.id)) GEOM.set(l.id, buildGeom(l));
	return GEOM.get(l.id);
}

// ---------- lines keep apart ----------
// The right-angle route of a line before its ends are spread (elbow lines, and curves without bend
// points, which follow such a route); null for the others. Kept for the length of one render.
function rawRoute(l) {
	if (ROUTES.has(l.id)) return ROUTES.get(l.id);
	let r = null;
	const a = byId(l.from), b = byId(l.to), bends = l.pts || [];
	if (a && b && a !== b && l.style !== 'straight' && !(l.style === 'curve' && bends.length)) {
		const LA = LAY.get(a.id), LB = LAY.get(b.id), ka = sideOf(l.fromSide), kb = sideOf(l.toSide);
		if (bends.length) r = elbowThrough(a, LA, b, LB, bends, ka, kb);
		else r = {pts: autoRoute(a, LA, b, LB, ka, kb) || simpleElbow(a, LA, b, LB, ka, kb), legs: null};
	}
	ROUTES.set(l.id, r);
	return r;
}

// The side (index into DIRS) a route leaves its first point by, going towards q.
const legSide = (p, q) => Math.abs(q[0] - p[0]) >= Math.abs(q[1] - p[1]) ? (q[0] >= p[0] ? 0 : 2) : (q[1] >= p[1] ? 1 : 3);
// How much of a side line ends may spread over, by shape and side (k: 0 right, 1 bottom, 2 left, 3 top).
function spreadSpan(s, L, k) {
	const along = k % 2 ? L.W : L.H;
	const f = {diamond: .35, ellipse: .5, circle: .5, hexagon: k % 2 ? .6 : .25, parallelogram: .6}[s.type] || .8;
	return along * f;
}

// Several line ends on one side of a shape share its middle; spread them along the side instead,
// in the order of where the lines go, so they do not cross or run on top of each other.
function spreadEnds() {
	const groups = new Map(), out = new Map();
	for (const l of doc.links) {
		const r = rawRoute(l);
		if (!r || r.pts.length < 2) continue;
		const P = r.pts, n = P.length;
		const ends = [[l.from, legSide(P[0], P[1]), 'from', P[Math.min(2, n - 1)]], [l.to, legSide(P[n - 1], P[n - 2]), 'to', P[Math.max(n - 3, 0)]]];
		for (const [id, k, which, far] of ends) {
			const key = id + '|' + k;
			if (!groups.has(key)) groups.set(key, []);
			groups.get(key).push({key: l.id + ':' + which, by: k % 2 ? far[0] : far[1]});
		}
	}
	for (const [key, list] of groups) {
		if (list.length < 2) continue;
		const [id, k] = key.split('|'), s = byId(id), L = LAY.get(id);
		if (!s || !L) continue;
		list.sort((p, q) => p.by - q.by);
		const step = Math.min(24, spreadSpan(s, L, +k) / (list.length - 1));
		list.forEach((e, i) => out.set(e.key, (i - (list.length - 1) / 2) * step));
	}
	return out;
}

// Move a route's ends along their sides by the spread amounts. The first and last legs move with
// them so the route stays square; a straight two-point route gets a jog in the middle.
function spreadRoute(l, route, a, LA, b, LB, mayJog) {
	let r = route.map(p => p.slice());
	const oa = SPREAD.get(l.id + ':from') || 0, ob = SPREAD.get(l.id + ':to') || 0;
	if (!oa && !ob || r.length < 2) return r;
	if (r.length === 2) {
		if (!mayJog) return r;
		const m = mid2(r[0], r[1]);
		r = [r[0], m.slice(), m.slice(), r[1]];
	}
	const n = r.length;
	const move = (i, j, s, L, o) => {
		const k = legSide(r[i], r[j]), ax = k % 2 ? 0 : 1, c = centre(s, L);
		const from = ax === 0 ? [c[0] + o, c[1]] : [c[0], c[1] + o];
		const p = rayHit(s, L, DIRS[k][0], DIRS[k][1], from);
		if (p[0] === from[0] && p[1] === from[1]) return;   // past the edge of the shape: leave this end alone
		r[i] = p; r[j][ax] += o;
	};
	if (oa) move(0, 1, a, LA, oa);
	if (ob) move(n - 1, n - 2, b, LB, ob);
	return mayJog ? simplify(r) : r;   // with bend points, keep the points in step with their legs
}

// Geometry of a connection: kind ('line', 'curve', 'round' or 'spline'), the points it is drawn
// from, and the handles (on-screen spots to drag a bend point from) with the gap each one fills.
function buildGeom(l) {
	const a = byId(l.from), b = byId(l.to);
	if (!a || !b || a === b) return null;
	const LA = LAY.get(a.id), LB = LAY.get(b.id);
	const ca = centre(a, LA), cb = centre(b, LB);
	const bends = l.pts || [];
	const ka = sideOf(l.fromSide), kb = sideOf(l.toSide);
	const pa = ka >= 0 ? sidePt(a, LA, ka) : null, pb = kb >= 0 ? sidePt(b, LB, kb) : null;
	// An end without a chosen side points at q from the shape's centre.
	const endA = q => pa || rayHit(a, LA, ...unit(q[0] - ca[0], q[1] - ca[1]));
	const endB = q => pb || rayHit(b, LB, ...unit(q[0] - cb[0], q[1] - cb[1]));
	if (bends.length) {
		if (l.style === 'elbow') {
			const r0 = rawRoute(l), r = {pts: spreadRoute(l, r0.pts, a, LA, b, LB, false), legs: r0.legs};
			const handles = r.pts.slice(1).map((p, i) => ({p: mid2(r.pts[i], p), leg: r.legs[i]}))
				.filter((h, i) => Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]) > 24);
			return {kind: 'line', pts: r.pts, handles};
		}
		const pts = [endA(bends[0]), ...bends.map(p => p.slice()), endB(bends[bends.length - 1])];
		if (l.style === 'curve') {
			// A chosen side makes that end leave square to the side.
			const g = {kind: 'spline', pts, ends: [ka >= 0 ? DIRS[ka] : null, kb >= 0 ? DIRS[kb] : null]};
			const pieces = curvePieces(g);
			g.handles = pieces.map((q, i) => ({p: bezAt(q, .5), leg: i}));
			return g;
		}
		return {kind: 'line', pts, handles: pts.slice(1).map((p, i) => ({p: mid2(pts[i], p), leg: i}))};
	}
	if (l.style === 'straight') {
		const pts = [endA(pb || cb), endB(pa || ca)];
		return {kind: 'line', pts, handles: [{p: mid2(pts[0], pts[1]), leg: 0}]};
	}
	const route = spreadRoute(l, rawRoute(l).pts, a, LA, b, LB, true);
	if (l.style === 'elbow') {
		// Dragging a handle of an automatic route first keeps its corners as bend points.
		const handles = route.slice(1).map((p, i) => ({p: mid2(route[i], p), leg: i, freeze: route.slice(1, -1)}))
			.filter((h, i) => Math.hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]) > 24);
		return {kind: 'line', pts: route, handles};
	}
	let g;
	if (route.length === 2) g = {kind: 'line', pts: route};
	else if (route.length === 3) {
		const [p, c, q] = route;
		g = {kind: 'curve', pts: [p, [p[0] + (c[0] - p[0]) * .7, p[1] + (c[1] - p[1]) * .7], [q[0] + (c[0] - q[0]) * .7, q[1] + (c[1] - q[1]) * .7], q]};
	} else if (route.length === 4) g = {kind: 'curve', pts: route.map(p => p.slice())};
	else g = {kind: 'round', pts: route};
	if (g.kind === 'curve') g.pts = curvePieces(g)[0];
	g.handles = [{p: midPoint(g), leg: 0}];
	return g;
}

// Catmull-Rom spline through pts, as cubic Bezier pieces [from, c1, c2, to].
function splinePieces(pts) {
	const out = [];
	for (let i = 0; i < pts.length - 1; i++) {
		const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || pts[i + 1];
		out.push([p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2]);
	}
	return out;
}
// A curve's cubic pieces, with each end's control point pulled far enough out that the curve runs
// straight into the shape over its last stretch instead of hooking round in the last few pixels
// (which made arrowheads look bent). ends[i], when set, is the direction that end must leave by.
function curvePieces(g) {
	const pieces = g.kind === 'curve' ? [g.pts.map(p => p.slice())] : splinePieces(g.pts).map(q => q.map(p => p.slice()));
	const ends = g.ends || [null, null];
	const pull = (q, atEnd, dir) => {
		const tip = atEnd ? q[3] : q[0], other = atEnd ? q[0] : q[3], ci = atEnd ? 2 : 1, c = q[ci];
		const cur = Math.hypot(c[0] - tip[0], c[1] - tip[1]), chord = Math.hypot(other[0] - tip[0], other[1] - tip[1]);
		const u = dir || (cur > 0.5 ? [(c[0] - tip[0]) / cur, (c[1] - tip[1]) / cur] : null);
		if (!u) return;
		const h = Math.max(dir ? 0 : cur, Math.min(90, chord * .4));
		q[ci] = [tip[0] + u[0] * h, tip[1] + u[1] * h];
	};
	pull(pieces[0], false, ends[0]);
	pull(pieces[pieces.length - 1], true, ends[1]);
	return pieces;
}

function splineMid(pts, i) {
	const [a, b, c, d] = splinePieces(pts)[i];
	return [0, 1].map(k => (a[k] + 3 * b[k] + 3 * c[k] + d[k]) / 8);
}

// The SVG path text for a geometry (whose end points may have been pulled back for arrowheads).
function pathD(kind, pts) {
	const P2 = p => r1(p[0]) + ',' + r1(p[1]);
	if (kind === 'curve') return `M${P2(pts[0])} C${P2(pts[1])} ${P2(pts[2])} ${P2(pts[3])}`;
	if (kind === 'spline') return 'M' + P2(pts[0]) + splinePieces(pts).map(q => ` C${P2(q[1])} ${P2(q[2])} ${P2(q[3])}`).join('');
	if (kind === 'round') {
		let d = 'M' + P2(pts[0]);
		for (let i = 1; i < pts.length - 1; i++) {
			const a = pts[i - 1], p = pts[i], b = pts[i + 1];
			const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
			if (la < 1 || lb < 1) { d += ' L' + P2(p); continue; }
			const r = Math.min(40, la / 2, lb / 2);
			d += ` L${P2([p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r])} Q${P2(p)} ${P2([p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r])}`;
		}
		return d + ' L' + P2(pts[pts.length - 1]);
	}
	return 'M' + pts.map(P2).join(' L');
}

// Unit direction pointing into the end (or start) tip of a path.
function tipDir(pts, atEnd) {
	const list = atEnd ? pts : [...pts].reverse();
	const tip = list[list.length - 1];
	for (let i = list.length - 2; i >= 0; i--) {
		const dx = tip[0] - list[i][0], dy = tip[1] - list[i][1], len = Math.hypot(dx, dy);
		if (len > 0.5) return [dx / len, dy / len];
	}
	return [1, 0];
}

// A point on a cubic Bezier [a, b, c, d] at t.
function bezAt(q, t) {
	const m = 1 - t;
	return [0, 1].map(k => m * m * m * q[0][k] + 3 * m * m * t * q[1][k] + 3 * m * t * t * q[2][k] + t * t * t * q[3][k]);
}
// For a head at the end of the cubic q: a direction halfway between the tangent at the tip and
// the line from the point one head-length back along the curve to the tip, and the part of q that stops a little inside the head.
function trimEnd(q) {
	const tip = q[3], far = Math.hypot(tip[0] - q[0][0], tip[1] - q[0][1]);
	if (far < ARROW * 1.5) return {u: tipDir(q, true), piece: q};
	const tAt = len => {   // the t where the curve is len away from the tip (searching from the tip)
		let lo = 0, hi = 1;
		for (let i = 0; i < 30; i++) {
			const mid = (lo + hi) / 2, p = bezAt(q, mid);
			if (Math.hypot(tip[0] - p[0], tip[1] - p[1]) > len) lo = mid; else hi = mid;
		}
		return lo;
	};
	const base = bezAt(q, tAt(ARROW)), dx = tip[0] - base[0], dy = tip[1] - base[1], n = Math.hypot(dx, dy) || 1;
	// Split q at t with de Casteljau and keep the first part.
	const t = tAt(ARROW - 2), lerp = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
	const ab = lerp(q[0], q[1]), bc = lerp(q[1], q[2]), cd = lerp(q[2], q[3]), abc = lerp(ab, bc), bcd = lerp(bc, cd);
	// Halfway between the direction at the tip (square to the shape) and along the visible line.
	const tu = tipDir(q, true), hx = tu[0] + dx / n, hy = tu[1] + dy / n, hn = Math.hypot(hx, hy);
	const u = hn > 0.01 ? [hx / hn, hy / hn] : tu;
	return {u, piece: [q[0], ab, abc, lerp(abc, bcd)]};
}

function arrowHead(tip, u, kind, col) {
	const bx = tip[0] - u[0] * ARROW, by = tip[1] - u[1] * ARROW, nx = -u[1] * ARROW * .5, ny = u[0] * ARROW * .5;
	const a = `${r1(bx + nx)},${r1(by + ny)}`, b = `${r1(bx - nx)},${r1(by - ny)}`, t = `${r1(tip[0])},${r1(tip[1])}`;
	if (kind === 'open') return `<path d="M${a} L${t} L${b}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/>`;
	return `<path d="M${a} L${t} L${b} Z" fill="${col}"/>`;
}

// ---------- movable labels ----------
// A line as a list of points close enough together to measure along (curves are sampled).
function pathSamples(g) {
	if (g.kind === 'curve' || g.kind === 'spline') {
		const out = [];
		for (const q of curvePieces(g)) for (let i = out.length ? 1 : 0; i <= 16; i++) out.push(bezAt(q, i / 16));
		return out;
	}
	return g.pts;
}
// The label's spot: labelT is how far along the line (0 start, 1 end); the middle when unset.
function labelPoint(l, g) {
	if (l.labelT == null) return midPoint(g);
	const P = pathSamples(g), seg = [];
	let total = 0;
	for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); total += d; }
	let want = l.labelT * total;
	for (let i = 0; i < seg.length; i++) {
		if (want <= seg[i] && seg[i] > 0) { const f = want / seg[i]; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; }
		want -= seg[i];
	}
	return P[P.length - 1].slice();
}
// How far along the line (0..1) the point nearest to p is.
function nearestT(g, p) {
	const P = pathSamples(g);
	let total = 0, best = Infinity, at = 0;
	for (let i = 1; i < P.length; i++) {
		const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
		const f = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (len * len))) : 0;
		const d = Math.hypot(a[0] + dx * f - p[0], a[1] + dy * f - p[1]);
		if (d < best) { best = d; at = total + f * len; }
		total += len;
	}
	return total ? at / total : .5;
}

function midPoint(g) {
	const p = g.pts;
	if (g.kind === 'curve') {
		const t = .5, m = 1 - t;
		return [0, 1].map(k => m * m * m * p[0][k] + 3 * m * m * t * p[1][k] + 3 * m * t * t * p[2][k] + t * t * t * p[3][k]);
	}
	let total = 0;
	for (let i = 1; i < p.length; i++) total += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
	let half = total / 2;
	for (let i = 1; i < p.length; i++) {
		const seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
		if (seg >= half && seg > 0) {
			const f = half / seg;
			return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f];
		}
		half -= seg;
	}
	return p[0];
}

// ---------- SVG output ----------
function shapeBody(s, L) {
	const x = s.x, y = s.y, W = L.W, H = L.H;
	const fill = s.type === 'text' ? 'none' : s.fill;
	const stroke = s.type === 'text' ? 'none' : s.stroke;
	const A = `fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="1.5" stroke-linejoin="round"${s.type === 'gate' ? ' stroke-dasharray="5 3"' : ''}`;
	const poly = pts => `<path d="M${pts.map(p => r1(p[0]) + ',' + r1(p[1])).join(' L')} Z" ${A}/>`;
	switch (s.type) {
		case 'rect': return `<rect x="${x}" y="${y}" width="${r1(W)}" height="${r1(H)}" rx="2" ${A}/>`;
		case 'round': return `<rect x="${x}" y="${y}" width="${r1(W)}" height="${r1(H)}" rx="12" ${A}/>`;
		case 'ellipse': case 'circle':
			return `<ellipse cx="${r1(x + W / 2)}" cy="${r1(y + H / 2)}" rx="${r1(W / 2)}" ry="${r1(H / 2)}" ${A}/>`;
		case 'cylinder': {
			const rx = r1(W / 2);
			return `<path d="M${x},${y + CYL} A${rx},${CYL} 0 0 1 ${r1(x + W)},${y + CYL} V${r1(y + H - CYL)} A${rx},${CYL} 0 0 1 ${x},${r1(y + H - CYL)} Z" ${A}/>`
				+ `<ellipse cx="${r1(x + W / 2)}" cy="${y + CYL}" rx="${rx}" ry="${CYL}" ${A}/>`;
		}
		case 'note':
			return `<path d="M${x},${y} H${r1(x + W - FOLD)} L${r1(x + W)},${y + FOLD} V${r1(y + H)} H${x} Z" ${A}/>`
				+ `<path d="M${r1(x + W - FOLD)},${y} V${y + FOLD} H${r1(x + W)}" ${A}/>`;
		case 'text': return `<rect x="${x}" y="${y}" width="${r1(W)}" height="${r1(H)}" fill="transparent"/>`;
		case 'email': return `<rect x="${x}" y="${y}" width="${r1(W)}" height="${r1(H)}" rx="2" ${A}/>`
			+ `<path d="M${x + 1},${y + 1} L${r1(x + W / 2)},${y + FLAP} L${r1(x + W - 1)},${y + 1}" fill="none" stroke="${esc(stroke)}" stroke-width="1.5" stroke-linejoin="round"/>`;
		case 'person': {
			// The head floats just above rounded shoulders.
			const top = bodyTop(y), r = r1(shoulder(W, H));
			return `<circle cx="${r1(x + W / 2)}" cy="${y + HEAD}" r="${HEAD}" ${A}/>`
				+ `<path d="M${x},${r1(y + H)} V${r1(top + r)} A${r},${r} 0 0 1 ${r1(x + r)},${top} H${r1(x + W - r)} A${r},${r} 0 0 1 ${r1(x + W)},${r1(top + r)} V${r1(y + H)} Z" ${A}/>`;
		}
		case 'folder': return poly(outline(s, L)) + `<path d="M${x},${y + TAB} H${r1(x + W * .38 + TAB)}" stroke="${esc(stroke)}" stroke-width="1.5"/>`;
		case 'docs': {
			// Two pages behind the front one, each a step up and to the right.
			const page = k => `<rect x="${x + k * OFS}" y="${y + (2 - k) * OFS}" width="${r1(W - 2 * OFS)}" height="${r1(H - 2 * OFS - WAVE)}" ${A}/>`;
			return page(2) + page(1) + poly([[x, y + 2 * OFS], [x + W - 2 * OFS, y + 2 * OFS], ...wave(x + W - 2 * OFS, x, y + H - WAVE)]);
		}
		case 'timer': {
			const cx = x + W / 2, cy = y + H / 2, R = W / 2, r = R - 5;
			let ticks = '';
			for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, c = Math.cos(a), sn = Math.sin(a), k = i % 3 ? 3.5 : 6;
				ticks += `M${r1(cx + c * (r - 1))},${r1(cy + sn * (r - 1))} L${r1(cx + c * (r - 1 - k))},${r1(cy + sn * (r - 1 - k))} `; }
			return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(R)}" ${A}/><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="none" stroke="${esc(stroke)}" stroke-width="1.2"/>`
				+ `<path d="${ticks}" stroke="${esc(stroke)}" stroke-width="1.2" opacity=".7"/>`;
		}
		default: return poly(outline(s, L));
	}
}

// The small ⊞ on a shape that has a sub-diagram: inside the bottom-right corner of box-like
// shapes, at the bottom-left of the others' box (clear of the Y and N and the blue dots).
// Clicking it opens the sub-diagram.
function badgeAt(s, L) {
	const inside = ['rect', 'round', 'note', 'cylinder', 'text', 'email', 'folder', 'doc', 'docs'].includes(s.type);
	const up = s.type === 'doc' || s.type === 'docs' ? WAVE : 0, left = s.type === 'docs' ? 2 * OFS : 0;   // clear of the wave and the back pages
	return inside ? [s.x + L.W - 20 - left, s.y + L.H - 20 - up] : [s.x - 6, s.y + L.H - 8];
}
function subBadge(s, L, forExport) {
	if (!s.sub) return '';
	const [x, y] = badgeAt(s, L), st = esc(s.stroke && s.stroke !== 'none' ? s.stroke : THEME.lines[0]);
	const icon = `<rect x="${r1(x)}" y="${r1(y)}" width="14" height="14" rx="3" fill="${PAPER.bg}" stroke="${st}" stroke-width="1.2"/>`
		+ `<path d="M${r1(x + 7)} ${r1(y + 3.5)} V${r1(y + 10.5)} M${r1(x + 3.5)} ${r1(y + 7)} H${r1(x + 10.5)}" stroke="${st}" stroke-width="1.5"/>`;
	return forExport ? icon : `<g class="subopen" data-open="${s.id}"><title>Open the sub-diagram</title>${icon}</g>`;
}

function shapeText(s, L) {
	const col = esc(s.type === 'text' ? ink(s.color || THEME.text) : s.color || THEME.text);
	const left = s.align === 'left';
	const x0 = s.x + (L.W - L.cw) / 2 + L.dx, xc = s.x + L.W / 2 + L.dx;
	const tx = left ? x0 : xc, anchor = left ? 'start' : 'middle', f = L.f;
	let out = '', y = L.top;
	for (const line of L.head) {
		out += `<text x="${r1(tx)}" y="${r1(y + f.hl / 2 + f.hf * .35)}" font-size="${f.hf}" font-weight="${f.hf > HEAD_FS ? 700 : 600}" fill="${col}" text-anchor="${anchor}">${esc(line)}</text>`;
		y += f.hl;
	}
	if (L.split) {
		y += GAP;
		if (s.divider) {
			const full = ['rect', 'round', 'note', 'cylinder'].includes(s.type);
			const a = full ? s.x : x0, b = full ? s.x + L.W : x0 + L.cw;
			const stroke = s.type === 'text' ? col : esc(s.stroke);
			out += `<line x1="${r1(a)}" y1="${r1(y)}" x2="${r1(b)}" y2="${r1(y)}" stroke="${stroke}" stroke-width="1" opacity="${s.type === 'text' ? .4 : .8}"/>`;
		}
		y += GAP + 1;
	}
	for (const it of L.items) {
		it.lines.forEach((line, i) => {
			const by = r1(y + f.il / 2 + f.if * .35);
			if (left) {
				if (i === 0 && it.bullet) out += `<text x="${r1(x0)}" y="${by}" font-size="${f.if}" fill="${col}" opacity=".7">${esc(it.bullet)}</text>`;
				out += `<text x="${r1(x0 + it.bw)}" y="${by}" font-size="${f.if}" fill="${col}">${esc(line)}</text>`;
			} else {
				const t = i === 0 && it.bullet ? it.bullet + ' ' + line : line;
				out += `<text x="${r1(xc)}" y="${by}" font-size="${f.if}" fill="${col}" text-anchor="middle">${esc(t)}</text>`;
			}
			y += f.il;
		});
	}
	return out;
}

// Where the Y or N of a diamond sits, for each corner: just outside it, clear of the port.
function ynPos(s, L, corner) {
	const c = centre(s, L);
	switch (corner) {
		case 'top': return [c[0] + 16, s.y - 8];
		case 'bottom': return [c[0] + 16, s.y + L.H + 8];
		case 'left': return [s.x - 9, c[1] - 15];
		default: return [s.x + L.W + 9, c[1] - 15];
	}
}

function ynSVG(s, L, forExport) {
	if (s.type !== 'diamond' || s.showYN === false) return '';
	const col = esc(ink(s.color || THEME.text));
	const moving = drag && drag.kind === 'yn' && drag.id === s.id && drag.moved;
	let h = '';
	if (moving && !forExport) for (const c of CORNERS) {
		const p = ynPos(s, L, c);
		h += `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="11" fill="rgba(37,99,235,.08)" stroke="#2563eb" stroke-dasharray="3 2" pointer-events="none"/>`;
	}
	for (const k of ['Y', 'N']) {
		const p = moving && drag.letter === k ? [drag.x, drag.y] : ynPos(s, L, s.yn[k]);
		const t = `<text x="${r1(p[0])}" y="${r1(p[1] + 4.6)}" font-size="13" font-weight="700" fill="${col}" text-anchor="middle">${k}</text>`;
		h += forExport ? t : `<g class="yn" data-yn="${s.id}" data-letter="${k}"><circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="9" fill="transparent"/>${t}</g>`;
	}
	return h;
}

function shapeSVG(s, L, isSel, forExport) {
	const typing = !forExport && editing && editing.id === s.id;
	let h = shapeBody(s, L) + (typing ? '' : shapeText(s, L));
	if (forExport) return `<g>${h}${ynSVG(s, L, true)}${subBadge(s, L, true)}</g>`;
	if (isSel) {
		h = `<rect x="${s.x - 5}" y="${s.y - 5}" width="${r1(L.W + 10)}" height="${r1(L.H + 10)}" rx="6" fill="none" stroke="#2563eb" stroke-width="1.2" stroke-dasharray="4 3"/>` + h;
		h += `<rect data-handle="${s.id}" class="handle" x="${r1(s.x + L.W - 1)}" y="${r1(s.y + L.H - 1)}" width="9" height="9" rx="2"/>`;
	}
	for (const side of PORT_SIDES) {
		const p = portPt(s, L, side);
		h += `<circle class="port" data-port="${s.id}" data-side="${side}" cx="${r1(p[0])}" cy="${r1(p[1])}" r="5.5"/>`;
	}
	h += ynSVG(s, L, false) + subBadge(s, L, false);
	return `<g data-shape="${s.id}" class="${isSel ? 'sel' : ''}">${h}</g>`;
}

function linkSVG(l, isSel, forExport) {
	const g = linkGeom(l);
	if (!g) return '';
	if (!forExport && drag && drag.kind === 'reend' && drag.id === l.id && drag.moved) return '';   // drawn as a dashed line instead
	const col = esc(ink(l.color || THEME.lines[0]));
	let heads = '', d;
	if (g.kind === 'curve' || g.kind === 'spline') {
		// Curves: aim each head from the point one head-length back along the curve, and cut the
		// curve there, so the head lines up with the part of the line you can see.
		const pieces = curvePieces(g);
		if (l.end && l.end !== 'none') {
			const k = pieces.length - 1, r = trimEnd(pieces[k]);
			heads += arrowHead(pieces[k][3], r.u, l.end, col);
			if (l.end === 'arrow') pieces[k] = r.piece;
		}
		if (l.start && l.start !== 'none') {
			const r = trimEnd(pieces[0].slice().reverse());
			heads += arrowHead(pieces[0][0], r.u, l.start, col);
			if (l.start === 'arrow') pieces[0] = r.piece.reverse();
		}
		const P2 = p => r1(p[0]) + ',' + r1(p[1]);
		d = 'M' + P2(pieces[0][0]) + pieces.map(q => ` C${P2(q[1])} ${P2(q[2])} ${P2(q[3])}`).join('');
	} else {
		const pts = g.pts.map(p => p.slice());
		const ue = tipDir(pts, true), us = tipDir(pts, false);
		if (l.end && l.end !== 'none') {
			heads += arrowHead(pts[pts.length - 1], ue, l.end, col);
			if (l.end === 'arrow') { const t = pts[pts.length - 1]; pts[pts.length - 1] = [t[0] - ue[0] * (ARROW - 2), t[1] - ue[1] * (ARROW - 2)]; }
		}
		if (l.start && l.start !== 'none') {
			heads += arrowHead(pts[0], us, l.start, col);
			if (l.start === 'arrow') { const t = pts[0]; pts[0] = [t[0] - us[0] * (ARROW - 2), t[1] - us[1] * (ARROW - 2)]; }
		}
		d = pathD(g.kind, pts);
	}
	let h = '';
	if (isSel && !forExport) h += `<path d="${d}" fill="none" stroke="#2563eb" stroke-width="7" opacity=".25" stroke-linecap="round"/>`;
	h += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${+l.width || 1.6}"${l.dashed ? ' stroke-dasharray="6 4"' : ''} stroke-linejoin="round"/>` + heads;
	const typing = !forExport && editing && editing.id === l.id;
	if (l.label && !typing) {
		const m = labelPoint(l, g), lines = String(l.label).split('\n');
		const w = Math.max(...lines.map(t => textW(t, false, 12))) + 10, hh = lines.length * 15 + 4;
		if (!forExport) h += `<g data-label="${l.id}" class="label">`;
		h += `<rect x="${r1(m[0] - w / 2)}" y="${r1(m[1] - hh / 2)}" width="${r1(w)}" height="${hh}" rx="4" fill="${PAPER.label}" opacity=".92"/>`;
		lines.forEach((t, i) => {
			h += `<text x="${r1(m[0])}" y="${r1(m[1] - hh / 2 + 2 + i * 15 + 11.5)}" font-size="12" fill="${col}" text-anchor="middle">${esc(t)}</text>`;
		});
		if (!forExport) h += '</g>';
	}
	if (forExport) return `<g>${h}</g>`;
	if (isSel) {
		// Small ring: drag to add a bend point there. Filled dot: a bend point; drag it, double-click to remove.
		for (const [i, hd] of (g.handles || []).entries())
			h += `<circle class="addbend" data-addbend="${l.id}" data-i="${i}" cx="${r1(hd.p[0])}" cy="${r1(hd.p[1])}" r="4.5"><title>Drag to bend the line here</title></circle>`;
		(l.pts || []).forEach((p, i) => {
			h += `<circle class="bend" data-bend="${l.id}" data-i="${i}" cx="${r1(p[0])}" cy="${r1(p[1])}" r="5.5"><title>Drag to move · double-click to remove</title></circle>`;
		});
		// Square at each end: drag it onto another shape to connect the line there.
		const reending = drag && drag.kind === 'reend' && drag.id === l.id;
		for (const [which, p] of [['from', g.pts[0]], ['to', g.pts[g.pts.length - 1]]]) {
			if (reending && drag.which === which) continue;
			h += `<rect class="endh" data-end="${l.id}" data-which="${which}" x="${r1(p[0] - 5)}" y="${r1(p[1] - 5)}" width="10" height="10" rx="2"><title>Drag onto another shape to connect this end there</title></rect>`;
		}
	}
	return `<g data-link="${l.id}"><path d="${d}" class="hit"/>${h}</g>`;
}

// Layout and line geometry of the diagram on screen.
function prepare() {
	useTheme();
	LAY =new Map(doc.shapes.map(s => [s.id, layout(s)]));
	GEOM = new Map(); ROUTES = new Map();
	SPREAD = spreadEnds();
}

function render() {
	prepare();
	let h = '';
	for (const s of doc.shapes) h += shapeSVG(s, LAY.get(s.id), sel.has(s.id), false);
	// Selected lines last, so their rings, dots and end squares sit above every other line.
	for (const l of doc.links) if (!sel.has(l.id)) h += linkSVG(l, false, false);
	for (const l of doc.links) if (sel.has(l.id)) h += linkSVG(l, true, false);
	world.innerHTML = h + temp;
	world.setAttribute('transform', `translate(${r1(view.x)},${r1(view.y)}) scale(${view.z})`);
	world.setAttribute('font-family', FONT);
	const gs = GRID * 2 * view.z;
	board.style.backgroundColor = PAPER.board;
	board.style.setProperty('--grid', PAPER.grid);
	board.style.backgroundSize = `${gs}px ${gs}px`;
	board.style.backgroundPosition = `${view.x}px ${view.y}px`;
	$('#zoomPct').textContent = Math.round(view.z * 100) + '%';
	board.classList.toggle('nogrid', !ui.grid);
	const dirty = savedSnap !== snap();
	$('#saveState').textContent = fileHandle ? (dirty ? 'Not saved' : 'Saved') : '';
	$('#saveState').title = fileHandle ? fileHandle.name : '';
	$('#saveState').classList.toggle('dirty', dirty && !!fileHandle);
	placeEditor();
	renderCrumbs();
}

// ---------- undo and storage ----------
function keepLocal() { try { localStorage.setItem(STORE, snap()); } catch (e) { /* storage full or blocked */ } }

function pushUndo(before) {
	syncGates();
	if (before === snap()) return;
	undoStack.push({s: before, trail: trail.slice()});
	if (undoStack.length > 200) undoStack.shift();
	redoStack = [];
	keepLocal();
}

function change(fn) {
	commitPanel();
	const before = snap();
	fn();
	pushUndo(before);
	render();
}

function restore(step) {
	const d = JSON.parse(step.s);
	book = {title: d.title, theme: d.theme || 'default', shapes: d.shapes, links: d.links, subs: d.subs || {}};
	const t = [];
	for (const id of step.trail || []) { if (!book.subs[id]) break; t.push(id); }
	if (t.join('/') !== trail.join('/')) { trail = t; sel = new Set(); fitOrRestoreView(); }
	sel = new Set([...sel].filter(id => byId(id)));
	$('#title').value = book.title || '';
}

function undo() {
	commitPanel();
	if (!undoStack.length) return;
	const step = undoStack.pop();
	redoStack.push({s: snap(), trail: step.trail}); restore(step);
	keepLocal(); render(); renderPanel();
}

function redo() {
	commitPanel();
	if (!redoStack.length) return;
	const step = redoStack.pop();
	undoStack.push({s: snap(), trail: step.trail}); restore(step);
	keepLocal(); render(); renderPanel();
}

// Checks a loaded file and fills in anything missing. Returns a book (see the top of the file).
function clean(d) {
	if (!d || !Array.isArray(d.shapes)) throw new Error('This is not a ShapeIX diagram (no "shapes" list).');
	const top = cleanDiagram(d), subs = {};
	for (const [id, sd] of Object.entries(d.subs && typeof d.subs === 'object' ? d.subs : {})) {
		try { if (sd && Array.isArray(sd.shapes)) subs[id] = cleanDiagram(sd); } catch (e) { /* skip a broken one */ }
	}
	const b = {version: 2, title: String(d.title || 'Diagram'), theme: THEMES[d.theme] ? d.theme : 'default', shapes: top.shapes, links: top.links, subs};
	for (const dg of [b, ...Object.values(subs)]) for (const sh of dg.shapes) if (sh.sub && (!subs[sh.sub] || isGate(sh))) delete sh.sub;
	pruneSubs(b);
	syncGates(b);
	return b;
}

// ---------- entry and exit points of sub-diagrams ----------
// Every line into or out of a shape that opens a sub-diagram has a matching "gate" shape inside
// that sub-diagram ({type: 'gate', ref: the line's id, dir: 'in' or 'out'}), which the shapes in
// there can connect to. The app makes, names and removes them; you only move them and connect
// to them. Runs after every change (pushUndo) and on load.
const shapeName = s => !s ? '?' : isGate(s) ? String(s.header).replace(/^(From|To) /, '') : String(s.header || TYPES[s.type].label).split('\n')[0];
function syncGates(b = book) {
	const opened = new Set();
	for (const e of allDiagrams(b)) {
		for (const sh of e.dg.shapes) {
			if (!sh.sub || !b.subs[sh.sub]) continue;
			opened.add(sh.sub);
			const sub = b.subs[sh.sub];
			const outer = e.dg.links.filter(l => l.from === sh.id || l.to === sh.id);
			const want = new Set(outer.map(l => l.id)), seen = new Set();
			// Gates whose line is gone (or a second gate for the same line) go, with their lines.
			const gone = new Set(sub.shapes.filter(s => isGate(s) && (!want.has(s.ref) || seen.has(s.ref) || !seen.add(s.ref))).map(s => s.id));
			if (gone.size) {
				sub.shapes = sub.shapes.filter(s => !gone.has(s.id));
				sub.links = sub.links.filter(l => !gone.has(l.from) && !gone.has(l.to));
			}
			for (const l of outer) {
				const dir = l.to === sh.id ? 'in' : 'out', other = e.dg.shapes.find(s => s.id === (dir === 'in' ? l.from : l.to));
				const header = (dir === 'in' ? 'From ' : 'To ') + shapeName(other);
				const items = l.label ? [String(l.label).replace(/\s+/g, ' ')] : [];
				let g = sub.shapes.find(s => isGate(s) && s.ref === l.id);
				if (!g) {
					g = Object.assign(newShape('gate', 0, 0, 0), {ref: l.id, dir, header, items});
					placeGate(sub, g, gateSide(l, sh, other, dir));
					sub.shapes.push(g);
				}
				if (g.dir !== dir) g.dir = dir;
				if (g.header !== header) g.header = header;
				if (g.items.join('\n') !== items.join('\n')) g.items = items;
			}
		}
	}
	// Gates anywhere else (the top level, say) have no line to stand for.
	for (const dg of [b, ...Object.keys(b.subs).filter(id => !opened.has(id)).map(id => b.subs[id])]) {
		if (!dg.shapes.some(isGate)) continue;
		const gone = new Set(dg.shapes.filter(isGate).map(s => s.id));
		dg.shapes = dg.shapes.filter(s => !gone.has(s.id));
		dg.links = dg.links.filter(l => !gone.has(l.from) && !gone.has(l.to));
	}
}

// The side of the sub-diagram a new gate goes on: the side of the parent shape the line uses
// (chosen, or else the one facing the shape at its other end).
function gateSide(l, sh, other, dir) {
	const chosen = dir === 'in' ? l.toSide : l.fromSide;
	if (chosen && chosen !== 'auto') return chosen;
	if (!other) return dir === 'in' ? 'left' : 'right';
	const A = layout(sh), B = layout(other);
	const dx = other.x + B.W / 2 - (sh.x + A.W / 2), dy = other.y + B.H / 2 - (sh.y + A.H / 2);
	return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top');
}

// Puts gate g on that side of what is in the sub-diagram, clear of every shape there.
// near: a shape it should sit beside (when a shape was moved in with its line).
function placeGate(sub, g, side, near = null) {
	const L = layout(g), boxes = sub.shapes.filter(s => s !== g).map(s => { const M = layout(s); return {s, x: s.x, y: s.y, w: M.W, h: M.H}; });
	const real = boxes.filter(b => !isGate(b.s));
	const x0 = real.length ? Math.min(...real.map(b => b.x)) : 0, y0 = real.length ? Math.min(...real.map(b => b.y)) : 0;
	const x1 = real.length ? Math.max(...real.map(b => b.x + b.w)) : 400, y1 = real.length ? Math.max(...real.map(b => b.y + b.h)) : 200;
	const nb = near && boxes.find(b => b.s === near);
	const along = side === 'left' || side === 'right';
	let x = side === 'left' ? x0 - 90 - L.W : side === 'right' ? x1 + 90 : nb ? nb.x + nb.w / 2 - L.W / 2 : x0;
	let y = side === 'top' ? y0 - 80 - L.H : side === 'bottom' ? y1 + 80 : nb ? nb.y + nb.h / 2 - L.H / 2 : y0;
	const hits = () => boxes.some(b => x < b.x + b.w + 20 && x + L.W + 20 > b.x && y < b.y + b.h + 20 && y + L.H + 20 > b.y);
	for (let i = 0; i < 60 && hits(); i++) { if (along) y += L.H + 30; else x += L.W + 30; }
	g.x = Math.round(x / GRID) * GRID; g.y = Math.round(y / GRID) * GRID;
}

// The parent shape's line a gate stands for: {link, trail of the parent diagram}.
function gateLink(g) {
	if (!isGate(g) || !trail.length) return null;
	const up = trail.slice(0, -1), dg = up.length ? book.subs[up[up.length - 1]] : book;
	const link = dg && dg.links.find(l => l.id === g.ref);
	return link ? {link, trail: up} : null;
}
// Shows the parent diagram with the gate's line selected.
function showGateLink(g) {
	const r = gateLink(g);
	if (!r) return;
	goTo(r.trail);
	sel = new Set([r.link.id]); render(); renderPanel();
}

// Gates in sub-diagrams of copied shapes still name the original lines; point them at the copies.
// shapes: the copied shapes (their sub is already the copied sub-diagram); map: old line id -> new.
function remapGates(shapes, subs, map) {
	for (const sh of shapes) {
		const sub = sh.sub && subs[sh.sub];
		if (sub) for (const g of sub.shapes) if (isGate(g) && map[g.ref]) g.ref = map[g.ref];
	}
}

// One diagram's shapes and links, checked.
function cleanDiagram(d) {
	const shapes = d.shapes.map(s => Object.assign(newShape(TYPES[s.type] ? s.type : 'rect', 0, 0), s, {
		type: TYPES[s.type] ? s.type : 'rect',
		items: Array.isArray(s.items) ? s.items.map(String) : [],
		x: +s.x || 0, y: +s.y || 0, w: Math.max(40, +s.w || 180),
		yn: s.yn && CORNERS.includes(s.yn.Y) && CORNERS.includes(s.yn.N) && s.yn.Y !== s.yn.N ? {Y: s.yn.Y, N: s.yn.N} : {Y: 'bottom', N: 'right'},
		showYN: s.showYN !== false,
		size: s.type === 'text' && SIZES[s.size] && s.size !== 'normal' ? s.size : undefined,
	}));
	const ids = new Set(shapes.map(s => s.id));
	const links = (Array.isArray(d.links) ? d.links : [])
		.filter(l => ids.has(l.from) && ids.has(l.to) && l.from !== l.to)
		.map(l => Object.assign(newLink(l.from, l.to), l, {
			pts: Array.isArray(l.pts) ? l.pts.filter(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])).map(p => [+p[0], +p[1]]) : [],
			fromSide: SIDE_NAMES.includes(l.fromSide) ? l.fromSide : 'auto',
			toSide: SIDE_NAMES.includes(l.toSide) ? l.toSide : 'auto',
			labelT: isFinite(l.labelT) && l.labelT !== null ? Math.max(0, Math.min(1, +l.labelT)) : undefined,
		}));
	return {shapes, links};
}

// Every diagram in the book: [{id (null for the top level), dg, depth}], parents before children,
// each in the order of the shapes that open them.
function allDiagrams(b = book) {
	const out = [], seen = new Set();
	const walk = (id, dg, depth) => {
		out.push({id, dg, depth});
		for (const sh of dg.shapes) if (sh.sub && b.subs[sh.sub] && !seen.has(sh.sub)) { seen.add(sh.sub); walk(sh.sub, b.subs[sh.sub], depth + 1); }
	};
	walk(null, b, 0);
	return out;
}
// Drops sub-diagrams no shape opens any more (after a delete, say). Returns the book.
function pruneSubs(b = book) {
	const keep = new Set(allDiagrams(b).map(e => e.id).filter(Boolean));
	for (const id of Object.keys(b.subs)) if (!keep.has(id)) delete b.subs[id];
	return b;
}
// The shape that opens sub-diagram `id`, and the diagram that shape is in.
function opener(id) {
	for (const e of allDiagrams()) { const sh = e.dg.shapes.find(x => x.sub === id); if (sh) return {shape: sh, in: e.id}; }
	return null;
}
const subName = id => { const o = opener(id); return o ? (o.shape.header || TYPES[o.shape.type].label).split('\n')[0] : 'Sub-diagram'; };

function loadDoc(d, handle = null) {
	book = clean(d); trail = []; views.clear();
	sel = new Set(); undoStack = []; redoStack = [];
	fileHandle = handle;
	savedSnap = handle ? snap() : null;
	$('#title').value = doc.title;
	keepLocal(); render(); renderPanel(); fit();
}

function fileText() {
	pruneSubs();
	const out = {version: 2, app: 'ShapeIX', title: book.title, shapes: book.shapes, links: book.links};
	if (book.theme && book.theme !== 'default') out.theme = book.theme;
	if (Object.keys(book.subs).length) out.subs = book.subs;
	return JSON.stringify(out, null, '\t') + '\n';
}

function fileName(ext) { return (doc.title || 'diagram').replace(/[\\/:*?"<>|]+/g, '-').trim() + ext; }

function download(name, blob) {
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob); a.download = name; a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function saveFile(asNew) {
	commitPanel();
	const text = fileText();
	if (window.showSaveFilePicker) {
		try {
			if (!fileHandle || asNew) {
				fileHandle = await showSaveFilePicker({suggestedName: fileName('.json'),
					types: [{description: 'ShapeIX diagram', accept: {'application/json': ['.json']}}]});
			}
			const w = await fileHandle.createWritable();
			await w.write(text); await w.close();
			savedSnap = snap(); render();
			toast('Saved ' + fileHandle.name, 'ok');
			return true;
		} catch (e) {
			if (e.name !== 'AbortError') toast('Could not save: ' + e.message, 'err');
			return false;
		}
	}
	download(fileName('.json'), new Blob([text], {type: 'application/json'}));
	savedSnap = snap(); render();
	return true;
}

// ---------- dialog ----------
// A message box in the app's own style, in the middle of the window. Resolves with the value of
// the button chosen, or null for Esc / a click outside the box. Enter picks the first button.
let dialogOpen = false;
function ask(title, text, buttons) {
	return new Promise(done => {
		const cover = document.createElement('div');
		cover.className = 'dlgCover';
		cover.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">
			<h2 id="dlgTitle">${esc(title)}</h2><p>${esc(text)}</p>
			<div class="dlgBtns">${buttons.map((b, i) => `<button data-i="${i}" class="${b.kind || ''}">${esc(b.label)}</button>`).join('')}</div></div>`;
		const close = v => { dialogOpen = false; cover.remove(); document.removeEventListener('keydown', key, true); done(v); };
		const key = e => {
			e.stopPropagation();
			if (e.key === 'Escape') { e.preventDefault(); close(null); }
			else if (e.key === 'Enter' && !e.target.closest('.dlgBtns button')) { e.preventDefault(); close(buttons[0].value); }
			else if (e.key === 'Tab') {   // keep the focus inside the box
				const bs = [...cover.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
				e.preventDefault(); bs[(i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
			}
		};
		cover.addEventListener('pointerdown', e => { if (e.target === cover) close(null); });
		cover.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) close(buttons[+b.dataset.i].value); });
		document.addEventListener('keydown', key, true);
		document.body.appendChild(cover);
		dialogOpen = true;
		cover.querySelector('button').focus();
	});
}

// Before replacing the diagram: if it has changes not saved to a file, ask what to do.
// Resolves true when it is fine to go on.
async function okToReplace(title) {
	commitPanel();
	if (!book.shapes.length || savedSnap === snap()) return true;
	const name = doc.title || 'This diagram';
	const v = await ask(title, `"${name}" has changes that are not saved to a file.`, [
		{label: 'Save first', value: 'save', kind: 'primary'},
		{label: "Don't save", value: 'drop', kind: 'danger'},
		{label: 'Cancel', value: null}]);
	if (v === 'save') return saveFile(false);
	return v === 'drop';
}

async function openFile() {
	if (!await okToReplace('Open another diagram?')) return;
	if (window.showOpenFilePicker) {
		try {
			const [h] = await showOpenFilePicker({types: [{description: 'ShapeIX diagram', accept: {'application/json': ['.json']}}]});
			const f = await h.getFile();
			loadDoc(JSON.parse(await f.text()), h);
			toast('Opened ' + f.name, 'ok');
		} catch (e) {
			if (e.name !== 'AbortError') toast('Could not open: ' + e.message, 'err');
		}
		return;
	}
	$('#fileInput').click();
}

async function openPlainFile(f) {
	try { loadDoc(JSON.parse(await f.text())); toast('Opened ' + f.name + ' (Save will ask where to write)', 'ok'); }
	catch (e) { toast('Could not open ' + f.name + ': ' + e.message, 'err'); }
}

// ---------- export ----------
function drawingBounds() {
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const s of doc.shapes) {
		const L = LAY.get(s.id);
		x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x + L.W); y1 = Math.max(y1, s.y + L.H);
	}
	for (const l of doc.links) {
		const g = linkGeom(l);
		if (g) for (const p of g.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
	}
	if (x0 === Infinity) return null;
	return {x: x0 - 30, y: y0 - 30, w: x1 - x0 + 60, h: y1 - y0 + 60};
}

function exportSVG() {
	render();
	const b = drawingBounds();
	if (!b) return null;
	let h = '';
	for (const s of doc.shapes) h += shapeSVG(s, LAY.get(s.id), false, true);
	for (const l of doc.links) h += linkSVG(l, false, true);
	return {b, text: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r1(b.x)} ${r1(b.y)} ${r1(b.w)} ${r1(b.h)}" width="${Math.ceil(b.w)}" height="${Math.ceil(b.h)}" font-family='${FONT}'>`
		+ `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="${PAPER.bg}"/>${h}</svg>\n`};
}

function downloadSVG() {
	const e = exportSVG();
	if (!e) return toast('Nothing to export yet.', 'err');
	download(fileName('.svg'), new Blob([e.text], {type: 'image/svg+xml'}));
}

function downloadPNG() {
	const e = exportSVG();
	if (!e) return toast('Nothing to export yet.', 'err');
	const img = new Image(), scale = 2;
	img.onload = () => {
		const c = document.createElement('canvas');
		c.width = Math.ceil(e.b.w * scale); c.height = Math.ceil(e.b.h * scale);
		const ctx = c.getContext('2d');
		ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
		c.toBlob(blob => download(fileName('.png'), blob), 'image/png');
	};
	img.onerror = () => toast('Could not draw the PNG.', 'err');
	img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(e.text);
}

// ---------- view ----------
function toWorld(e) {
	const r = canvas.getBoundingClientRect();
	return {x: (e.clientX - r.left - view.x) / view.z, y: (e.clientY - r.top - view.y) / view.z};
}

function zoomAt(z, cx, cy) {
	z = Math.min(3, Math.max(.2, z));
	const wx = (cx - view.x) / view.z, wy = (cy - view.y) / view.z;
	view.z = z; view.x = cx - wx * z; view.y = cy - wy * z;
	render();
}

function fit() {
	render();
	const b = drawingBounds(), r = canvas.getBoundingClientRect();
	if (!b || !r.width) { view = {x: 80, y: 60, z: 1}; render(); return; }
	const z = Math.min(1.5, Math.max(.2, Math.min(r.width / b.w, r.height / b.h)));
	view = {z, x: (r.width - b.w * z) / 2 - b.x * z, y: (r.height - b.h * z) / 2 - b.y * z};
	render();
}

function viewCentre() {
	const r = canvas.getBoundingClientRect();
	return {x: (r.width / 2 - view.x) / view.z, y: (r.height / 2 - view.y) / view.z};
}

// ---------- editing actions ----------
function addShape(type, at) {
	const c = at || viewCentre();
	const s = newShape(type, c.x - 90, c.y - 25);
	if (!at) {
		// Step down and right until the new shape covers nothing.
		const L = layout(s);
		const hits = () => doc.shapes.some(o => { const M = LAY.get(o.id) || layout(o);
			return s.x < o.x + M.W + 10 && s.x + L.W + 10 > o.x && s.y < o.y + M.H + 10 && s.y + L.H + 10 > o.y; });
		for (let i = 0; i < 40 && hits(); i++) { s.y += 30; if (i % 8 === 7) { s.x += 60; s.y -= 240; } }
	}
	lastType = type;
	change(() => doc.shapes.push(s));
	sel = new Set([s.id]); render(); renderPanel();
	return s;
}

function deleteSelected(sure = false) {
	if (!sel.size) return;
	if (selShapes().some(isGate)) {
		// Entry and exit points belong to the lines one level up; they stay.
		for (const s of selShapes()) if (isGate(s)) sel.delete(s.id);
		toast('Entry and exit points follow the lines of the shape one level up. Change or delete that line there.');
		if (!sel.size) { render(); renderPanel(); return; }
	}
	const n = selShapes().reduce((k, s) => k + (s.sub ? countShapes(s.sub) : 0), 0);
	if (n && !sure) {
		ask('Delete with sub-diagrams?', `The selection has sub-diagrams with ${n} shape${n > 1 ? 's' : ''} in them; they are deleted too. Undo brings everything back.`,
			[{label: 'Delete', value: 'yes', kind: 'danger'}, {label: 'Cancel', value: null}]).then(v => { if (v === 'yes') deleteSelected(true); });
		return;
	}
	change(() => {
		doc.shapes = doc.shapes.filter(s => !sel.has(s.id));
		const ids = new Set(doc.shapes.map(s => s.id));
		doc.links = doc.links.filter(l => !sel.has(l.id) && ids.has(l.from) && ids.has(l.to));
		pruneSubs();
	});
	sel = new Set(); render(); renderPanel();
}

function copySelected() {
	const shapes = notGates(selShapes());
	if (!shapes.length) return false;
	const ids = new Set(shapes.map(s => s.id));
	const copies = JSON.parse(JSON.stringify(shapes));
	clipboard = JSON.stringify({shapes: copies, links: doc.links.filter(l => ids.has(l.from) && ids.has(l.to)), subs: cloneSubs(copies, book.subs)});
	return true;
}

function paste() {
	if (!clipboard) return;
	const c = JSON.parse(clipboard), map = {};
	for (const s of c.shapes) { map[s.id] = uid('s'); s.id = map[s.id]; s.x += 30; s.y += 30; }
	const lmap = {};
	for (const l of c.links) { l.id = lmap[l.id] = uid('l'); l.from = map[l.from]; l.to = map[l.to]; l.pts = (l.pts || []).map(p => [p[0] + 30, p[1] + 30]); }
	clipboard = JSON.stringify(c);          // the next paste lands further on
	const subs = cloneSubs(c.shapes, c.subs || {});
	remapGates(c.shapes, subs, lmap);
	change(() => { Object.assign(book.subs, subs); doc.shapes.push(...c.shapes); doc.links.push(...c.links); });
	sel = new Set(c.shapes.map(s => s.id)); render(); renderPanel();
}

function duplicate() { if (copySelected()) paste(); }

function alignSelected(how) {
	const shapes = selShapes();
	if (shapes.length < 2) return;
	const box = s => ({x: s.x, y: s.y, w: LAY.get(s.id).W, h: LAY.get(s.id).H});
	const bs = shapes.map(box);
	const minX = Math.min(...bs.map(b => b.x)), maxX = Math.max(...bs.map(b => b.x + b.w));
	const minY = Math.min(...bs.map(b => b.y)), maxY = Math.max(...bs.map(b => b.y + b.h));
	change(() => shapes.forEach((s, i) => {
		const b = bs[i];
		if (how === 'left') s.x = minX;
		if (how === 'right') s.x = maxX - b.w;
		if (how === 'hcentre') s.x = Math.round((minX + maxX) / 2 - b.w / 2);
		if (how === 'top') s.y = minY;
		if (how === 'bottom') s.y = maxY - b.h;
		if (how === 'vcentre') s.y = Math.round((minY + maxY) / 2 - b.h / 2);
	}));
	if (how === 'hspread' || how === 'vspread') {
		const k = how === 'hspread' ? 'x' : 'y', size = how === 'hspread' ? 'w' : 'h';
		const order = shapes.map((s, i) => ({s, b: bs[i]})).sort((a, b) => a.b[k] - b.b[k]);
		const first = order[0].b[k], last = order[order.length - 1].b[k] + order[order.length - 1].b[size];
		const used = order.reduce((n, o) => n + o.b[size], 0);
		const gap = (last - first - used) / (order.length - 1);
		change(() => { let at = first; for (const o of order) { o.s[k] = Math.round(at); at += o.b[size] + gap; } });
	}
}

// ---------- pointer ----------
// Selected shapes, and the bend points of connections whose two ends both move with them.
function moveStart() {
	const ids = new Set(selShapes().map(s => s.id));
	return {start: selShapes().map(s => ({s, x: s.x, y: s.y})),
		links: doc.links.filter(l => ids.has(l.from) && ids.has(l.to) && l.pts && l.pts.length).map(l => ({l, pts: l.pts.map(p => p.slice())}))};
}

// Smart guides: when the moved shapes' left, centre or right lines up with another shape's (or
// top, middle, bottom), within a few screen pixels, say how far to shift to match and draw the
// guide line across the shapes involved. start: [{s, x, y}] at the start of the drag.
function smartGuides(start, dx, dy) {
	if (!start.length) return null;
	const ids = new Set(start.map(o => o.s.id)), tol = 6 / view.z;
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const o of start) {
		const L = LAY.get(o.s.id);
		if (!L) continue;
		x0 = Math.min(x0, o.x + dx); y0 = Math.min(y0, o.y + dy); x1 = Math.max(x1, o.x + dx + L.W); y1 = Math.max(y1, o.y + dy + L.H);
	}
	const others = doc.shapes.filter(s => !ids.has(s.id) && LAY.has(s.id)).map(s => {
		const L = LAY.get(s.id);
		return {x0: s.x, x1: s.x + L.W, y0: s.y, y1: s.y + L.H};
	});
	const best = (mine, key) => {
		let b = null;
		for (const r of others) {
			const theirs = key === 'x' ? [r.x0, (r.x0 + r.x1) / 2, r.x1] : [r.y0, (r.y0 + r.y1) / 2, r.y1];
			for (const m of mine) for (const v of theirs) {
				const d = v - m;
				if (Math.abs(d) <= tol && (!b || Math.abs(d) < Math.abs(b.d))) b = {d, at: v};
			}
		}
		return b;
	};
	const bx = best([x0, (x0 + x1) / 2, x1], 'x'), by = best([y0, (y0 + y1) / 2, y1], 'y');
	if (!bx && !by) return null;
	const sw = r1(1 / view.z), col = '#e11d48';
	let svg = '';
	if (bx) {
		// Every shape (moved or not) with an edge or centre on this line, from the top one to the bottom one.
		const ax0 = x0 + bx.d, ax1 = x1 + bx.d, on = r => [r.x0, (r.x0 + r.x1) / 2, r.x1].some(v => Math.abs(v - bx.at) < .5);
		const hits = others.filter(on), ya = Math.min(y0 + (by ? by.d : 0), ...hits.map(r => r.y0)), yb = Math.max(y1 + (by ? by.d : 0), ...hits.map(r => r.y1));
		if ([ax0, (ax0 + ax1) / 2, ax1].some(v => Math.abs(v - bx.at) < .5))
			svg += `<line x1="${r1(bx.at)}" y1="${r1(ya - 10)}" x2="${r1(bx.at)}" y2="${r1(yb + 10)}" stroke="${col}" stroke-width="${sw}" pointer-events="none"/>`;
	}
	if (by) {
		const ay0 = y0 + by.d, ay1 = y1 + by.d, on = r => [r.y0, (r.y0 + r.y1) / 2, r.y1].some(v => Math.abs(v - by.at) < .5);
		const hits = others.filter(on), xa = Math.min(x0 + (bx ? bx.d : 0), ...hits.map(r => r.x0)), xb = Math.max(x1 + (bx ? bx.d : 0), ...hits.map(r => r.x1));
		if ([ay0, (ay0 + ay1) / 2, ay1].some(v => Math.abs(v - by.at) < .5))
			svg += `<line x1="${r1(xa - 10)}" y1="${r1(by.at)}" x2="${r1(xb + 10)}" y2="${r1(by.at)}" stroke="${col}" stroke-width="${sw}" pointer-events="none"/>`;
	}
	return {x: bx, y: by, svg};
}

// Ctrl+drag: put copies of the selected shapes (and the lines between them) on the board and move those.
function copyForDrag() {
	const shapes = notGates(selShapes()), map = {}, lmap = {};
	const copies = shapes.map(s => { const c = JSON.parse(JSON.stringify(s)); c.id = map[s.id] = uid('s'); return c; });
	const links = doc.links.filter(l => map[l.from] && map[l.to]).map(l => Object.assign(JSON.parse(JSON.stringify(l)), {id: lmap[l.id] = uid('l'), from: map[l.from], to: map[l.to]}));
	const subs = cloneSubs(copies, book.subs);
	remapGates(copies, subs, lmap);
	Object.assign(book.subs, subs);
	doc.shapes.push(...copies); doc.links.push(...links);
	sel = new Set(copies.map(s => s.id));
}

// The top shape under a drawing point (by its box, with a few px to spare), or null.
function shapeAt(w) {
	for (let i = doc.shapes.length - 1; i >= 0; i--) {
		const s = doc.shapes[i], L = LAY.get(s.id);
		if (L && w.x >= s.x - 4 && w.x <= s.x + L.W + 4 && w.y >= s.y - 4 && w.y <= s.y + L.H + 4) return s.id;
	}
	return null;
}

// What a line end is over: a shape's blue dot (which also names a side) or a shape's body.
// Over the body, the side is the one the pointer is nearest to; only the middle of the shape
// means "best side".
function dropTarget(e, w) {
	const el = document.elementFromPoint(e.clientX, e.clientY), port = el && el.closest && el.closest('[data-port]');
	if (port) return {id: port.dataset.port, side: port.dataset.side, at: [+port.getAttribute('cx'), +port.getAttribute('cy')]};
	const id = shapeAt(w);
	if (!id) return null;
	const s = byId(id), L = LAY.get(id);
	const u = (w.x - (s.x + L.W / 2)) / (L.W / 2), v = (w.y - (s.y + L.H / 2)) / (L.H / 2);
	if (Math.max(Math.abs(u), Math.abs(v)) < 0.4) return {id, side: null};
	const side = Math.abs(u) > Math.abs(v) ? (u > 0 ? 'right' : 'left') : (v > 0 ? 'bottom' : 'top');
	return {id, side, at: portPt(s, L, side)};
}

const PORT_SIDES = ['top', 'right', 'bottom', 'left'];
const PORT_DIR = {top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0]};
// Where a side's blue dot sits: just outside the outline, in the middle of that side.
function portPt(s, L, side) {
	const [dx, dy] = PORT_DIR[side], p = rayHit(s, L, dx, dy);
	return [p[0] + dx * 9, p[1] + dy * 9];
}

// Green outline for the shape a line end would attach to, plus a ring on the dot if it is over one.
function targetMark(tg) {
	const s = byId(tg.id), L = LAY.get(tg.id);
	let h = `<rect x="${s.x - 6}" y="${s.y - 6}" width="${r1(L.W + 12)}" height="${r1(L.H + 12)}" rx="7" fill="none" stroke="#16a34a" stroke-width="2" pointer-events="none"/>`;
	for (const side of PORT_SIDES) {
		const p = portPt(s, L, side);
		h += `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="4.5" fill="#fff" stroke="#16a34a" stroke-width="1.5" pointer-events="none"/>`;
	}
	if (!tg.at) h += `<text x="${r1(s.x + L.W / 2)}" y="${r1(s.y - 14)}" text-anchor="middle" font-size="11" fill="#16a34a" pointer-events="none">best side</text>`;
	if (tg.at) h += `<circle cx="${r1(tg.at[0])}" cy="${r1(tg.at[1])}" r="8" fill="rgba(22,163,74,.25)" stroke="#16a34a" stroke-width="2" pointer-events="none"/>`;
	return h;
}

const snapV = v => snapOn ? Math.round(v / GRID) * GRID : Math.round(v);

// The board is redrawn on every press, so the browser never sees a whole click on one element
// and sends no click or dblclick. Double presses are found here instead.
let lastDown = null;

canvas.addEventListener('pointerdown', e => {
	finishEdit();
	commitPanel();
	const now = performance.now();
	const dbl = e.button === 0 && lastDown && now - lastDown.t < 450 && Math.hypot(e.clientX - lastDown.x, e.clientY - lastDown.y) < 6;
	lastDown = dbl || e.button !== 0 ? null : {t: now, x: e.clientX, y: e.clientY};
	if (dbl) { const t = e.target; setTimeout(() => onDouble(t, e), 0); return; }
	const w = toWorld(e), t = e.target;
	if (e.button === 1 || (e.button === 0 && spaceDown)) {
		drag = {kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: true};
	} else if (e.button !== 0) {
		return;
	} else if (t.closest('[data-port]')) {
		// The line leaves from the side whose dot was dragged.
		const el = t.closest('[data-port]'), id = el.dataset.port;
		drag = {kind: 'link', from: id, side: el.dataset.side || 'auto', x0: +el.getAttribute('cx'), y0: +el.getAttribute('cy'), x: w.x, y: w.y};
	} else if (t.closest('[data-handle]')) {
		const id = t.closest('[data-handle]').dataset.handle, L = LAY.get(id);
		drag = {kind: 'resize', id, before: snap(), sx: w.x, sy: w.y, w0: L.W, h0: L.H, minH0: byId(id).minH || 0};
	} else if (t.closest('[data-end]')) {
		const el = t.closest('[data-end]'), l = byId(el.dataset.end), g = l && GEOM.get(l.id);
		if (g) {
			const which = el.dataset.which, fixed = which === 'from' ? g.pts[g.pts.length - 1] : g.pts[0];
			drag = {kind: 'reend', id: l.id, which, fx: fixed[0], fy: fixed[1], sx: w.x, sy: w.y, moved: false};
		}
	} else if (t.closest('[data-yn]')) {
		const g = t.closest('[data-yn]'), id = g.dataset.yn;
		if (!sel.has(id)) { sel = new Set([id]); renderPanel(); }
		drag = {kind: 'yn', id, letter: g.dataset.letter, before: snap(), sx: w.x, sy: w.y, x: w.x, y: w.y, moved: false};
	} else if (t.closest('[data-bend]')) {
		const el = t.closest('[data-bend]');
		drag = {kind: 'bend', id: el.dataset.bend, i: +el.dataset.i, before: snap(), sx: w.x, sy: w.y, moved: false};
	} else if (t.closest('[data-addbend]')) {
		const el = t.closest('[data-addbend]'), id = el.dataset.addbend, g = GEOM.get(id), hd = g && g.handles[+el.dataset.i];
		if (hd) drag = {kind: 'bend', id, add: hd, before: snap(), sx: w.x, sy: w.y, moved: false};
	} else if (t.closest('[data-open]')) {
		const id = t.closest('[data-open]').dataset.open;
		setTimeout(() => openSub(id), 0);
		return;
	} else if (t.closest('[data-label]')) {
		const id = t.closest('[data-label]').dataset.label;
		if (!sel.has(id)) { sel = new Set([id]); renderPanel(); }
		drag = {kind: 'label', id, before: snap(), sx: w.x, sy: w.y, moved: false};
	} else if (t.closest('[data-shape]')) {
		const id = t.closest('[data-shape]').dataset.shape, copy = e.ctrlKey || e.metaKey;
		let toggleOff = null;
		if (e.shiftKey) sel.has(id) ? sel.delete(id) : sel.add(id);
		else if (copy) { if (sel.has(id)) toggleOff = id; else sel.add(id); }
		else if (!sel.has(id)) sel = new Set([id]);
		drag = Object.assign({kind: 'move', before: snap(), sx: w.x, sy: w.y, moved: false, copy, toggleOff}, moveStart());
		renderPanel();
	} else if (t.closest('[data-link]')) {
		const id = t.closest('[data-link]').dataset.link;
		if (e.shiftKey || e.ctrlKey || e.metaKey) sel.has(id) ? sel.delete(id) : sel.add(id);
		else sel = new Set([id]);
		drag = null; renderPanel();
	} else if (e.shiftKey) {
		drag = {kind: 'box', x0: w.x, y0: w.y, x1: w.x, y1: w.y, base: new Set(sel)};
	} else {
		drag = {kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false};
	}
	if (drag) canvas.setPointerCapture(e.pointerId);
	if (drag && drag.kind === 'pan') canvas.classList.add('panning');
	render();
});

canvas.addEventListener('pointermove', e => {
	if (!drag) return;
	const w = toWorld(e);
	if (drag.kind === 'pan') {
		const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
		if (Math.hypot(dx, dy) > 3) drag.moved = true;
		view.x = drag.vx + dx; view.y = drag.vy + dy;
	} else if (drag.kind === 'move') {
		const dx = w.x - drag.sx, dy = w.y - drag.sy;
		if (!drag.moved && Math.hypot(dx, dy) * view.z < 3) return;
		if (!drag.moved && drag.copy && selShapes().length) {
			copyForDrag();
			Object.assign(drag, moveStart());
			canvas.classList.add('copying');
			renderPanel();
		}
		drag.moved = true;
		// Smart guides line the shapes up with others; where they do, the grid gives way. Alt: free.
		const g = e.altKey ? null : smartGuides(drag.start, dx, dy);
		const free = v => Math.round(v), sx = g && g.x ? free : e.altKey ? free : snapV, sy = g && g.y ? free : e.altKey ? free : snapV;
		const ax = g && g.x ? g.x.d : 0, ay = g && g.y ? g.y.d : 0;
		for (const o of drag.start) { o.s.x = sx(o.x + dx + ax); o.s.y = sy(o.y + dy + ay); }
		temp = g ? g.svg : '';
		if (drag.start.length) {
			const o = drag.start[0], mx = o.s.x - o.x, my = o.s.y - o.y;
			for (const k of drag.links) k.l.pts = k.pts.map(p => [p[0] + mx, p[1] + my]);
		}
	} else if (drag.kind === 'reend') {
		if (!drag.moved && Math.hypot(w.x - drag.sx, w.y - drag.sy) * view.z < 3) return;
		drag.moved = true;
		const l = byId(drag.id), tg = dropTarget(e, w);
		const other = l && (drag.which === 'from' ? l.to : l.from), ok = tg && tg.id !== other, end = ok && tg.at ? tg.at : [w.x, w.y];
		temp = `<line x1="${r1(drag.fx)}" y1="${r1(drag.fy)}" x2="${r1(end[0])}" y2="${r1(end[1])}" stroke="#2563eb" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`;
		if (ok) temp += targetMark(tg);
	} else if (drag.kind === 'label') {
		if (!drag.moved && Math.hypot(w.x - drag.sx, w.y - drag.sy) * view.z < 3) return;
		drag.moved = true;
		const l = byId(drag.id), g = l && linkGeom(l);
		if (g) l.labelT = Math.round(Math.max(.02, Math.min(.98, nearestT(g, [w.x, w.y]))) * 1000) / 1000;
	} else if (drag.kind === 'yn') {
		drag.x = w.x; drag.y = w.y;
		if (Math.hypot(w.x - drag.sx, w.y - drag.sy) * view.z > 3) drag.moved = true;
	} else if (drag.kind === 'bend') {
		const l = byId(drag.id);
		if (!l) return;
		if (!drag.moved && Math.hypot(w.x - drag.sx, w.y - drag.sy) * view.z < 3) return;
		if (!drag.moved && drag.add) {
			// First move of a "drag to bend" ring: make the bend point it stands for.
			if (drag.add.freeze && !(l.pts || []).length) l.pts = drag.add.freeze.map(p => p.slice());
			l.pts = l.pts || [];
			l.pts.splice(drag.add.leg, 0, [w.x, w.y]);
			drag.i = drag.add.leg;
		}
		drag.moved = true;
		l.pts[drag.i] = [snapV(w.x), snapV(w.y)];
	} else if (drag.kind === 'resize') {
		const s = byId(drag.id);
		s.w = Math.max(60, Math.round(drag.w0 + w.x - drag.sx));
		if (Math.abs(w.y - drag.sy) > 4 || drag.tall) { drag.tall = true; s.minH = Math.max(0, Math.round(drag.h0 + w.y - drag.sy)); }
	} else if (drag.kind === 'link') {
		drag.x = w.x; drag.y = w.y;
		const tg = dropTarget(e, w), ok = tg && tg.id !== drag.from, end = ok && tg.at ? tg.at : [w.x, w.y];
		temp = `<line x1="${r1(drag.x0)}" y1="${r1(drag.y0)}" x2="${r1(end[0])}" y2="${r1(end[1])}" stroke="#2563eb" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`;
		if (ok) temp += targetMark(tg);
	} else if (drag.kind === 'box') {
		drag.x1 = w.x; drag.y1 = w.y;
		const x = Math.min(drag.x0, w.x), y = Math.min(drag.y0, w.y), bw = Math.abs(w.x - drag.x0), bh = Math.abs(w.y - drag.y0);
		sel = new Set(drag.base);
		for (const s of doc.shapes) {
			const L = LAY.get(s.id);
			if (s.x < x + bw && s.x + L.W > x && s.y < y + bh && s.y + L.H > y) sel.add(s.id);
		}
		temp = `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(bh)}" fill="rgba(37,99,235,.08)" stroke="#2563eb" stroke-dasharray="4 3" pointer-events="none"/>`;
	}
	render();
});

canvas.addEventListener('pointerup', e => {
	if (!drag) return;
	const d = drag;
	drag = null; temp = '';
	canvas.classList.remove('panning', 'copying');
	if (d.kind === 'pan' && !d.moved) { sel = new Set(); renderPanel(); }
	if (d.kind === 'move' && d.moved) { pushUndo(d.before); renderPanel(); }
	if (d.kind === 'move' && !d.moved && d.toggleOff) { sel.delete(d.toggleOff); renderPanel(); }
	if (d.kind === 'bend' && d.moved) { pushUndo(d.before); renderPanel(); }
	if (d.kind === 'label' && d.moved) pushUndo(d.before);
	if (d.kind === 'reend' && d.moved) {
		// Dropped on a shape: that end of the line now attaches there, by the side nearest the pointer
		// (best side in the middle of the shape). Anywhere else: nothing changes.
		const l = byId(d.id), tg = dropTarget(e, toWorld(e)), sideKey = d.which === 'from' ? 'fromSide' : 'toSide';
		const to = tg && tg.id;
		if (l && to === l[d.which]) {
			const side = tg.side || 'auto';
			if (side !== l[sideKey]) { change(() => { l[sideKey] = side; }); renderPanel(); }
		} else if (l && to) {
			const nf = d.which === 'from' ? to : l.from, nt = d.which === 'to' ? to : l.to;
			if (nf === nt) toast('A line can\'t start and end on the same shape.');
			else if (doc.links.some(o => o !== l && o.from === nf && o.to === nt)) toast('Those two are already connected.');
			else { change(() => { l[d.which] = to; l[sideKey] = tg.side || 'auto'; }); renderPanel(); }
		}
	}
	if (d.kind === 'yn' && d.moved) {
		// Drop the letter on the nearest corner; if the other letter is there, it takes this one's old corner.
		const s = byId(d.id), L = LAY.get(d.id);
		if (s && L) {
			let best = null, bd = Infinity;
			for (const c of CORNERS) { const p = ynPos(s, L, c), dist = Math.hypot(p[0] - d.x, p[1] - d.y); if (dist < bd) { bd = dist; best = c; } }
			const other = d.letter === 'Y' ? 'N' : 'Y', from = s.yn[d.letter];
			if (best && bd < Math.max(80, (L.W + L.H) / 3) && best !== from) {
				if (s.yn[other] === best) s.yn[other] = from;
				s.yn[d.letter] = best;
				pushUndo(d.before);
			}
		}
	}
	if (d.kind === 'resize') { pushUndo(d.before); renderPanel(); }
	if (d.kind === 'box') renderPanel();
	if (d.kind === 'link') {
		// Leaves by the side of the dot it was dragged from; arrives by the dot it was dropped on, if any.
		const tg = dropTarget(e, toWorld(e)), to = tg && tg.id;
		if (to && to !== d.from) {
			if (doc.links.some(l => l.from === d.from && l.to === to)) toast('Those two are already connected.');
			else {
				const l = Object.assign(newLink(d.from, to), {fromSide: d.side, toSide: tg.side || 'auto'});
				change(() => doc.links.push(l));
				sel = new Set([l.id]); renderPanel();
			}
		} else if (!to) {
			// Dropped on empty space: offer a shape to add there, already connected.
			const w = toWorld(e);
			render();
			quickAdd(d.from, d.side, w, e.clientX, e.clientY);
			temp = `<line x1="${r1(d.x0)}" y1="${r1(d.y0)}" x2="${r1(w.x)}" y2="${r1(w.y)}" stroke="#2563eb" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`;
		}
	}
	render();
});

// ---------- quick-add ----------
const OPPOSITE = {top: 'bottom', bottom: 'top', left: 'right', right: 'left'};
let quick = null;   // {from, side, at} while the shape picker is open

function quickAdd(from, side, at, cx, cy) {
	const h = `<div class="mHead">Add a connected shape</div><div class="mTypes">${PICK().map(([k, t]) =>
		`<button data-m="qadd" data-v="${k}" class="${k === lastType ? 'on' : ''}" title="${t.label}"><svg viewBox="0 0 26 18">${t.icon}</svg></button>`).join('')}</div>`;
	showMenu(h, cx + 8, cy + 8);
	quick = {from, side, at};
}

// A new shape of this type beside shape `from`, joined to it from `side`. `at`: where its facing
// side should be (a drop point); without it, a gap away from that side, clear of other shapes.
function placeConnected(from, side, type, at) {
	const src = byId(from), LS = LAY.get(from);
	if (!src || !LS) return;
	if (!side || side === 'auto') side = 'right';
	const opp = OPPOSITE[side], k = sideOf(side), dir = DIRS[k];
	const s = newShape(type, 0, 0), L = layout(s);
	const put = p => {
		s.x = opp === 'left' ? p.x : opp === 'right' ? p.x - L.W : p.x - L.W / 2;
		s.y = opp === 'top' ? p.y : opp === 'bottom' ? p.y - L.H : p.y - L.H / 2;
		if (snapOn) { s.x = Math.round(s.x / GRID) * GRID; s.y = Math.round(s.y / GRID) * GRID; }
	};
	if (at) put(at);
	else {
		const q = sidePt(src, LS, k);
		const hits = () => doc.shapes.some(o => { const M = LAY.get(o.id) || layout(o);
			return s.x < o.x + M.W + 10 && s.x + L.W + 10 > o.x && s.y < o.y + M.H + 10 && s.y + L.H + 10 > o.y; });
		// Try spots out from that side, nearest first: straight out, then shifted sideways, then further out.
		const across = dir[0] ? L.H + 30 : L.W + 30, spots = [];
		for (let i = 0; i < 8; i++) for (const k of [0, 1, -1, 2, -2]) {
			const g = 70 + i * 60, sx = dir[0] ? 0 : k * across, sy = dir[0] ? k * across : 0;
			spots.push({x: q[0] + dir[0] * g + sx, y: q[1] + dir[1] * g + sy, d: g + Math.abs(k) * across * .8});
		}
		spots.sort((a, b) => a.d - b.d);
		for (const p of spots) { put(p); if (!hits()) break; }
	}
	const l = Object.assign(newLink(from, s.id), {fromSide: side, toSide: opp});
	lastType = type;
	change(() => { doc.shapes.push(s); doc.links.push(l); });
	sel = new Set([s.id]); render(); renderPanel();
	startEdit(s.id, true);
}

function onDouble(t, e) {
	if (t.closest('[data-bend]')) {
		const el = t.closest('[data-bend]'), l = byId(el.dataset.bend);
		if (l) change(() => l.pts.splice(+el.dataset.i, 1));
		renderPanel();
	}
	else if (t.closest('[data-addbend]') || t.closest('[data-yn]')) return;
	else if (t.closest('[data-shape]')) {
		const s = byId(t.closest('[data-shape]').dataset.shape);
		if (isGate(s)) showGateLink(s); else if (s) startEdit(s.id);
	}
	else if (t.closest('[data-link]')) startEdit(t.closest('[data-link]').dataset.link);
	else { const w = toWorld(e); const s = addShape(lastType, {x: w.x, y: w.y}); startEdit(s.id, true); }
}

canvas.addEventListener('wheel', e => {
	e.preventDefault();
	const r = canvas.getBoundingClientRect();
	if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) zoomAt(view.z * Math.exp(-e.deltaY * .0015), e.clientX - r.left, e.clientY - r.top);
	else { view.x -= e.deltaX; render(); }
}, {passive: false});

// ---------- keyboard ----------
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
document.addEventListener('keydown', e => {
	if (dialogOpen) return;
	if (e.key === 'F11') { e.preventDefault(); toggleFull(); return; }
	if (e.key === 'Escape' && fullMode && !typing(e) && !menuEl && !editing) { e.preventDefault(); toggleFull(); return; }
	const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
	if (mod && k === 's') { e.preventDefault(); finishEdit(); saveFile(e.shiftKey); return; }
	if (mod && k === 'o') { e.preventDefault(); finishEdit(); openFile(); return; }
	if (mod && (e.key === '\\' || e.code === 'Backslash' || e.code === 'IntlBackslash')) { e.preventDefault(); ui.panel = !ui.panel; applyUI(); return; }
	if (typing(e)) { if (e.key === 'Escape') e.target.blur(); return; }
	if (e.key === ' ') { spaceDown = true; e.preventDefault(); return; }
	if (trail.length && ((e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) || (e.key === 'Backspace' && !sel.size))) { e.preventDefault(); goUp(); return; }
	if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
	if (mod && k === 'y') { e.preventDefault(); redo(); return; }
	if (mod && e.shiftKey && k === 'l') { e.preventDefault(); tidyUp('TB'); return; }
	if (mod && k === 'a') { e.preventDefault(); sel = new Set(doc.shapes.map(s => s.id)); render(); renderPanel(); return; }
	if (mod && k === 'c') { copySelected(); return; }
	if (mod && k === 'x') { if (copySelected()) deleteSelected(); return; }
	if (mod && k === 'v') { paste(); return; }
	if (mod && k === 'd') { e.preventDefault(); duplicate(); return; }
	if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); return; }
	if (e.key === 'Escape') { sel = new Set(); render(); renderPanel(); return; }
	if (e.key === 'Enter' && sel.size === 1) { e.preventDefault(); const o = byId([...sel][0]); isGate(o) ? showGateLink(o) : startEdit(o.id); return; }
	const arrows = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
	if (mod && arrows[e.key] && sel.size === 1 && selShapes().length === 1) {
		e.preventDefault();
		const s = selShapes()[0];
		placeConnected(s.id, {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom'}[e.key], s.type === 'text' || isGate(s) ? lastType : s.type, null);
		return;
	}
	if (arrows[e.key] && selShapes().length) {
		e.preventDefault();
		const step = e.shiftKey ? GRID * 5 : snapOn ? GRID : 1;
		change(() => selShapes().forEach(s => { s.x += arrows[e.key][0] * step; s.y += arrows[e.key][1] * step; }));
	}
});
document.addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });

// ---------- side panel ----------
const opt = (v, cur, label) => `<option value="${v}"${v === cur ? ' selected' : ''}>${label}</option>`;
const sideOpts = cur => SIDE_NAMES.map(s => opt(s, cur || 'auto', s === 'auto' ? 'Best side' : s[0].toUpperCase() + s.slice(1))).join('');
const same = (list, k) => list.every(o => o[k] === list[0][k]) ? list[0][k] : '';

// One button per diagram theme for the View menu: a few of its shape colours on the paper.
function themeCards() {
	const cur = book.theme || 'default';
	return `<div class="themes">${Object.entries(THEMES).map(([k, t]) => `<button data-m="dtheme" data-v="${k}" class="${k === cur ? 'on' : ''}" title="${t.name} theme">`
		+ `<span class="tPaper" style="background:${PAPER.board}">${[0, 1, 2, 4, 5].map(i => `<i style="background:${t.colors[i].fill};border-color:${t.colors[i].stroke}"></i>`).join('')}</span>${t.name}</button>`).join('')}</div>`;
}

// Switches the file to another theme and recolours everything in it, hand-picked colours too:
// each shape takes the new theme's version of the old theme's colour pair nearest to its own
// (pair 3 stays pair 3), its text the new text colour, each line the nearest line colour's
// counterpart. Loose text (text-only shapes) is matched by its text colour. One undo step.
const rgb = c => { const v = String(c || '').replace('#', ''); return /^[0-9a-f]{6}$/i.test(v) ? [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16)) : null; };
const dist = (a, b) => { const p = rgb(a), q = rgb(b); return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) : 1e9; };
const nearest = (list, score) => list.reduce((best, x, i) => { const d = score(x); return d < best.d ? {i, d} : best; }, {i: 0, d: Infinity}).i;
function setTheme(key) {
	if (!THEMES[key] || (book.theme || 'default') === key) return;
	const A = THEMES[book.theme] || THEMES.default, B = THEMES[key];
	change(() => {
		for (const {dg} of allDiagrams()) {
			for (const s of dg.shapes) {
				if (s.type === 'text') {
					// Its colour is the text: the theme's text colour, or a pair's border colour.
					const opts = [A.text, ...A.colors.map(c => c.stroke)], i = nearest(opts, c => dist(c, s.color));
					s.color = i ? B.colors[i - 1].stroke : B.text;
					s.stroke = i ? B.colors[i - 1].stroke : B.colors[0].stroke;
					continue;
				}
				const i = nearest(A.colors, c => (s.fill === 'none' ? 0 : dist(c.fill, s.fill)) + dist(c.stroke, s.stroke));
				if (s.fill !== 'none') s.fill = B.colors[i].fill;
				s.stroke = B.colors[i].stroke;
				s.color = B.text;
			}
			for (const l of dg.links) l.color = B.lines[nearest(A.lines, c => dist(c, l.color))];
		}
		book.theme = key;
	});
	renderPanel();
	toast(`${B.name} theme`);
}

// Text-only shapes to size k (normal, heading, title). A shape too narrow for its header at the
// new size widens so the header fits on one line (up to 900 px). One undo step.
function setSize(list, k) {
	const shapes = list.filter(s => s.type === 'text');
	if (!shapes.length || !SIZES[k]) return;
	change(() => shapes.forEach(s => {
		if (k === 'normal') delete s.size; else s.size = k;
		const need = Math.ceil(Math.max(0, ...String(s.header || '').split(/\n/).map(t => textW(t, true, SIZES[k].hf))) + 30);   // room to spare: PowerPoint sets text a little wider
		if (need > s.w) s.w = Math.min(900, Math.ceil(need / GRID) * GRID);
	}));
	renderPanel();
}

// A shape takes colour pair c: fill and border, or for text-only shapes the text colour.
function paint(s, c) {
	if (s.type === 'text') { s.color = c.stroke; s.stroke = c.stroke; return; }
	s.fill = c.fill; s.stroke = c.stroke;
}

function swatches() {
	return `<div class="swatches">${COLORS.map((c, i) => `<button data-act="color" data-c="${i}" title="Colour ${i + 1}" style="background:${c.fill};border-color:${c.stroke}"></button>`).join('')}</div>`;
}

function shapeFields(list) {
	const one = list.length === 1 ? list[0] : null;
	const type = same(list, 'type');
	let h = '';
	if (one) {
		h += `<div class="f"><label>Header</label><input type="text" data-f="header" value="${esc(one.header)}" placeholder="Title of the shape"></div>`;
		h += `<div class="f"><label>Items, one per line</label><textarea data-f="items" rows="6" placeholder="First item&#10;Second item">${esc(one.items.join('\n'))}</textarea></div>`;
	}
	h += `<div class="two"><div class="f"><label>Shape</label><select data-f="type">${type ? '' : opt('', '', '(mixed)')}${PICK().map(([k, t]) => opt(k, type, t.label)).join('')}</select></div>`;
	h += `<div class="f"><label>Width</label><input type="number" data-f="w" min="40" step="10" value="${same(list, 'w')}"></div></div>`;
	h += `<div class="f"><label>Colour</label>${swatches()}</div>`;
	h += `<div class="three"><div class="f"><label>Fill</label><input type="color" data-f="fill" value="${/^#[0-9a-f]{6}$/i.test(same(list, 'fill')) ? same(list, 'fill') : '#ffffff'}"></div>`;
	h += `<div class="f"><label>Border</label><input type="color" data-f="stroke" value="${same(list, 'stroke') || '#475569'}"></div>`;
	h += `<div class="f"><label>Text</label><input type="color" data-f="color" value="${same(list, 'color') || '#0f172a'}"></div></div>`;
	h += `<div class="three"><div class="f"><label>Text align</label><select data-f="align">${opt('center', same(list, 'align'), 'Centre')}${opt('left', same(list, 'align'), 'Left')}</select></div>`;
	h += `<div class="f"><label>Item marks</label><select data-f="bullets">${opt('none', same(list, 'bullets'), 'None')}${opt('dot', same(list, 'bullets'), '• Dots')}${opt('num', same(list, 'bullets'), '1. Numbers')}</select></div>`;
	h += `<div class="f"><label>Min height</label><input type="number" data-f="minH" min="0" step="10" value="${same(list, 'minH')}"></div></div>`;
	if (list.every(s => s.type === 'text'))
		h += `<div class="f"><label>Text size</label><div class="row seg">${Object.entries(SIZES).map(([k, z]) =>
			`<button data-act="tsize" data-v="${k}" class="${(same(list, 'size') || 'normal') === k ? 'on' : ''}">${z.label}</button>`).join('')}</div></div>`;
	h += `<label class="check"><input type="checkbox" data-f="divider"${list.every(s => s.divider) ? ' checked' : ''}> Line under the header</label>`;
	if (list.some(s => s.type === 'diamond'))
		h += `<label class="check"><input type="checkbox" data-f="showYN"${list.every(s => s.type !== 'diamond' || s.showYN !== false) ? ' checked' : ''}> Y and N at the corners (drag them to move)</label>`;
	return h;
}

function renderPanel() {
	commitPanel();
	const links = selLinks(), gates = selShapes().filter(isGate);
	const shapes = gates.length && gates.length === sel.size ? [] : notGates(selShapes());
	let h = '';
	if (gates.length === 1 && sel.size === 1) {
		const g = gates[0], r = gateLink(g), parent = subName(trail[trail.length - 1]);
		const from = g.dir === 'in' ? shapeName(g) : parent, to = g.dir === 'in' ? parent : shapeName(g);
		h += `<div class="sec"><h2>${g.dir === 'in' ? 'Entry point' : 'Exit point'}</h2>
			<div class="hint">The line from <b>${esc(from)}</b> to <b>${esc(to)}</b>${r && r.link.label ? ` (“${esc(r.link.label)}”)` : ''} ${g.dir === 'in' ? 'comes in' : 'goes out'} here.
			Connect it to the shapes in this sub-diagram with its blue dots.</div>
			<div class="hint">It follows that line: to change or remove it, change the line one level up.</div>
			<div class="row"><button data-act="gateup">↑ Show the line</button></div></div>`;
	} else if (shapes.length === 1 && !links.length) {
		h += `<div class="sec"><h2>Shape</h2>${shapeFields(shapes)}
			<div class="row"><button data-act="dup" title="Ctrl+D">Duplicate</button><button data-act="front">To front</button><button data-act="back">To back</button></div>
			<div class="row"><button data-act="del" class="danger" title="Delete">Delete</button></div></div>`;
	} else if (links.length === 1 && !shapes.length) {
		const l = links[0], a = byId(l.from), b = byId(l.to);
		h += `<div class="sec"><h2>Connection</h2>
			<div class="hint">From <b>${esc(a.header || TYPES[a.type].label)}</b> to <b>${esc(b.header || TYPES[b.type].label)}</b></div>
			<div class="f"><label>Label</label><input type="text" data-f="label" data-kind="link" value="${esc(l.label)}" placeholder="Text on the line"></div>
			<div class="f"><label>Route</label><select data-f="style" data-kind="link">${opt('straight', l.style, 'Straight')}${opt('elbow', l.style, 'Right angles')}${opt('curve', l.style, 'Curved')}</select></div>
			<div class="two"><div class="f"><label>Leaves from</label><select data-f="fromSide" data-kind="link">${sideOpts(l.fromSide)}</select></div>
			<div class="f"><label>Arrives at</label><select data-f="toSide" data-kind="link">${sideOpts(l.toSide)}</select></div></div>
			<div class="two"><div class="f"><label>Start</label><select data-f="start" data-kind="link">${opt('none', l.start, 'Nothing')}${opt('arrow', l.start, 'Arrow')}${opt('open', l.start, 'Open arrow')}</select></div>
			<div class="f"><label>End</label><select data-f="end" data-kind="link">${opt('none', l.end, 'Nothing')}${opt('arrow', l.end, 'Arrow')}${opt('open', l.end, 'Open arrow')}</select></div></div>
			<div class="f"><label>Colour</label><div class="swatches">${LINE_COLORS.map(c => `<button data-act="lcolor" data-c="${c}" style="background:${c};border-color:${c === l.color ? '#2563eb' : 'transparent'}"></button>`).join('')}</div></div>
			<div class="two"><div class="f"><label>Thickness</label><input type="number" data-f="width" data-kind="link" min="0.5" max="8" step="0.5" value="${l.width}"></div>
			<label class="check" style="align-self:end;padding-bottom:6px"><input type="checkbox" data-f="dashed" data-kind="link"${l.dashed ? ' checked' : ''}> Dashed</label></div>
			<div class="hint">${l.pts && l.pts.length
				? `${l.pts.length} bend point${l.pts.length > 1 ? 's' : ''}. Drag a dot to move it, double-click it to remove it.`
				: (l.style === 'straight' ? 'Goes straight across.' : 'Goes around shapes by itself.') + ' Drag the small ring on the line to bend it by hand.'}</div>
			${l.pts && l.pts.length ? '<div class="row"><button data-act="unbend">Automatic route</button></div>' : ''}
			<div class="row"><button data-act="reverse">Reverse direction</button><button data-act="del" class="danger">Delete</button></div></div>`;
	} else if (sel.size) {
		const n = shapes.length || gates.length;
		h += `<div class="sec"><h2>${n} ${shapes.length ? 'shapes' : 'entry and exit points'}${links.length ? `, ${links.length} connections` : ''}</h2>`;
		if (gates.length && shapes.length) h += `<div class="hint">Entry and exit points move with the rest, but keep their own look.</div>`;
		if (shapes.length) {
			h += shapeFields(shapes);
			if (shapes.length > 1) h += `<div class="f"><label>Line up</label>
				<div class="row"><button data-act="align" data-how="left">Left</button><button data-act="align" data-how="hcentre">Centre</button><button data-act="align" data-how="right">Right</button><button data-act="align" data-how="hspread" title="Even gaps across">↔</button></div>
				<div class="row"><button data-act="align" data-how="top">Top</button><button data-act="align" data-how="vcentre">Middle</button><button data-act="align" data-how="bottom">Bottom</button><button data-act="align" data-how="vspread" title="Even gaps down">↕</button></div></div>`;
		}
		h += `<div class="row"><button data-act="dup">Duplicate</button><button data-act="del" class="danger">Delete</button></div></div>`;
	} else {
		h += `<div class="sec"><h2>${trail.length ? 'Sub-diagram' : 'Diagram'}</h2>`
			+ (trail.length ? `<div class="hint">Inside <b>${esc(subName(trail[trail.length - 1]))}</b>. <kbd>Alt</kbd>+<kbd>←</kbd> or the path at the top goes back.</div><div class="row"><button data-act="up">↑ Back to ${esc(trail.length > 1 ? subName(trail[trail.length - 2]) : 'the top level')}</button></div>` : '')
			+ `<div class="hint">${doc.shapes.filter(s => !isGate(s)).length} shapes, ${doc.links.length} connections${doc.shapes.some(isGate) ? `, ${doc.shapes.filter(isGate).length} entry and exit points` : ''}.</div></div>`;
	}
	h += `<div class="sec"><details id="howTo"${ui.help ? ' open' : ''}><summary>How to</summary><div class="hint"><ul>
		<li>Click a shape in the bar above, or double-click empty space, to add one.</li>
		<li>Double-click a shape (or press <kbd>Enter</kbd>) to type in it: the first line is the header, the next lines are items. <kbd>Esc</kbd> or a click outside finishes.</li>
		<li>Drag a blue <b>●</b> onto another shape to connect them; the line leaves by that dot's side, and drop it on a dot to pick the side it arrives at. Drop it on empty space to pick a new shape there, already connected. Lines go around shapes; select one and drag its small rings to bend it, drag an end square onto another shape to reconnect it, or drag its label along it.</li>
		<li><kbd>Ctrl</kbd>+<kbd>→</kbd> (or another arrow) adds a connected shape on that side of the selected one.</li>
		<li>A shape can hold a sub-diagram: right-click it and pick <b>Create sub-diagram</b>, or select several shapes and pick <b>Move into a sub-diagram</b>. Click the ⊞ on a shape to open it; <kbd>Alt</kbd>+<kbd>←</kbd> or the path at the top goes back. Inside, each line into or out of that shape shows as a dashed entry or exit point to connect to; double-click one to see its line.</li>
		<li><b>Tidy up</b> (Edit menu, right-click, or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd>) arranges the shapes along their lines, top to bottom or left to right; with several shapes selected, only those.</li>
		<li>View has the diagram themes (they recolour the whole file) and the app's light or dark look.</li>
		<li><kbd>Ctrl</kbd>+drag a shape to copy it. Red guides show when it lines up with another shape; hold <kbd>Alt</kbd> to move freely.</li>
		<li>Drag empty space to move around, wheel to zoom, <kbd>Shift</kbd>+drag to select several.</li>
		<li>Right-click a shape or line for its settings, or empty space for the file, export, grid and undo commands. The same commands are in the File, Edit and View menus.</li>
		<li><kbd>F11</kbd> full screen: only the drawing. <kbd>F11</kbd> or <kbd>Esc</kbd> to come back.</li>
		<li><kbd>Ctrl</kbd>+<kbd>\\</kbd> hides or shows this panel.</li>
		<li><kbd>Del</kbd> delete · <kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate · <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd> copy, paste · arrows nudge · <kbd>Enter</kbd> edit text</li>
		<li>Your work is kept in this browser between visits. <b>Save</b> writes a <code>.json</code> file you can open again; SVG and PNG are pictures; PPTX is a PowerPoint slide with editable shapes and attached lines.</li>
		</ul></div></details></div>`;
	panel.innerHTML = h;
}

function focusField(f) {
	const el = panel.querySelector(`[data-f="${f}"]`);
	if (el) { el.focus(); if (el.select) el.select(); }
}

// Panel edits change the drawing at once; one undo step per field visit.
function applyField(el) {
	const f = el.dataset.f;
	if (!f) return;
	const list = el.dataset.kind === 'link' ? selLinks() : notGates(selShapes());
	const v = el.type === 'checkbox' ? el.checked : el.value;
	for (const o of list) {
		if (f === 'items') o.items = v.split('\n');
		else if (f === 'w') { if (+v >= 40) o.w = +v; }
		else if (f === 'minH') o.minH = Math.max(0, +v || 0);
		else if (f === 'width') { if (+v > 0) o.width = +v; }
		else if (f === 'type') { if (v) o.type = v; }
		else o[f] = v;
	}
	if (f === 'style') lastLinkStyle = v;
	if (f === 'type' && v) lastType = v;
	render();
}

function commitPanel() {
	if (panelBefore === null) return;
	for (const s of doc.shapes) s.items = s.items.filter(t => t.trim() !== '');
	pushUndo(panelBefore);
	panelBefore = null;
	render();
}

panel.addEventListener('toggle', e => { if (e.target.id === 'howTo') { ui.help = e.target.open; saveUI(); } }, true);
panel.addEventListener('focusin', e => { if (e.target.dataset.f && panelBefore === null) panelBefore = snap(); });
panel.addEventListener('focusout', e => { if (e.target.dataset.f) commitPanel(); });
panel.addEventListener('input', e => applyField(e.target));
panel.addEventListener('change', e => {
	applyField(e.target);
	if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox') { commitPanel(); renderPanel(); }
});
panel.addEventListener('click', e => {
	const b = e.target.closest('[data-act]');
	if (!b) return;
	const act = b.dataset.act;
	if (act === 'color') {
		const c = COLORS[+b.dataset.c];
		lastColor = +b.dataset.c;
		change(() => notGates(selShapes()).forEach(s => paint(s, c)));
	}
	if (act === 'tsize') { setSize(notGates(selShapes()), b.dataset.v); return; }
	if (act === 'gateup') { showGateLink(selShapes()[0]); return; }
	if (act === 'lcolor') change(() => selLinks().forEach(l => { l.color = b.dataset.c; }));
	if (act === 'del') deleteSelected();
	if (act === 'dup') duplicate();
	if (act === 'front' || act === 'back') change(() => {
		const moving = selShapes(), rest = doc.shapes.filter(s => !sel.has(s.id));
		doc.shapes = act === 'front' ? [...rest, ...moving] : [...moving, ...rest];
	});
	if (act === 'reverse') change(() => selLinks().forEach(l => {
		[l.from, l.to] = [l.to, l.from]; [l.start, l.end] = [l.end, l.start]; [l.fromSide, l.toSide] = [l.toSide, l.fromSide];
		l.pts = (l.pts || []).reverse();
	}));
	if (act === 'unbend') change(() => selLinks().forEach(l => { l.pts = []; }));
	if (act === 'align') alignSelected(b.dataset.how);
	if (act === 'up') { goUp(); return; }
	renderPanel();
});

// ---------- right-click menus on shapes and lines ----------
// The panel's shape settings (except width and min height) in a menu at the pointer. It acts on
// the selection: right-clicking a shape outside the selection selects just that shape first.
let menuEl = null, menuBefore = null;

function closeMenu() {
	if (!menuEl) return;
	if (menuBefore !== null) { pushUndo(menuBefore); menuBefore = null; }
	menuEl.remove(); menuEl = null;
	if (menuOf) { menuOf.classList.remove('open'); menuOf = null; }
	if (quick) { quick = null; temp = ''; }
	document.removeEventListener('pointerdown', menuOutside, true);
	document.removeEventListener('keydown', menuKey, true);
	window.removeEventListener('blur', closeMenu);
	renderPanel(); render();
}
function menuOutside(e) { if (menuEl && !menuEl.contains(e.target) && !(menuOf && e.target.closest && e.target.closest('#menubar, #moreShapes'))) closeMenu(); }
function menuKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); } }

function openShapeMenu(id, x, y) {
	closeMenu();
	finishEdit(); commitPanel();
	if (!sel.has(id)) sel = new Set([id]);
	sel = new Set([...sel].filter(k => doc.shapes.some(s => s.id === k)));   // shapes only
	renderPanel(); render();
	const list = notGates(selShapes());
	if (!list.length) {
		const g = selShapes().find(isGate);
		if (g) showMenu(`<div class="mHead">${g.dir === 'in' ? 'Entry point' : 'Exit point'}: ${esc(shapeName(g))}</div>`
			+ `<button class="mItem" data-m="gateup">↑ Show the line one level up</button><div class="mSep"></div>`
			+ `<button class="mItem" data-m="front">To front</button><button class="mItem" data-m="back">To back</button>`, x, y);
		return;
	}
	const type = same(list, 'type'), align = same(list, 'align'), bullets = same(list, 'bullets');
	const on = (cur, v) => cur === v ? ' on' : '';
	const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
	let h = `<div class="mHead">${list.length === 1 ? esc(list[0].header || TYPES[list[0].type].label) : list.length + ' shapes'}</div>`;
	if (list.length === 1) h += `<button class="mItem" data-m="edit">Edit text<span class="mKey">Enter</span></button>`;
	h += `<div class="mSep"></div><div class="mLabel">Shape</div><div class="mTypes">${PICK().map(([k, t]) =>
		`<button data-m="type" data-v="${k}" class="${on(type, k)}" title="${t.label}"><svg viewBox="0 0 26 18">${t.icon}</svg></button>`).join('')}</div>`;
	h += `<div class="mLabel">Colour</div><div class="mSw">${COLORS.map((c, i) =>
		`<button data-m="color" data-v="${i}" title="Colour ${i + 1}" style="background:${c.fill};border-color:${c.stroke}"></button>`).join('')}</div>`;
	h += `<div class="mColors"><label>Fill<input type="color" data-mf="fill" value="${hex(same(list, 'fill'), '#ffffff')}"></label>
		<label>Border<input type="color" data-mf="stroke" value="${hex(same(list, 'stroke'), '#475569')}"></label>
		<label>Text<input type="color" data-mf="color" value="${hex(same(list, 'color'), '#0f172a')}"></label></div>`;
	h += `<div class="mLabel">Text align</div><div class="mSeg">
		<button data-m="align" data-v="center" class="${on(align, 'center')}">Centre</button><button data-m="align" data-v="left" class="${on(align, 'left')}">Left</button></div>`;
	h += `<div class="mLabel">Item marks</div><div class="mSeg">
		<button data-m="bullets" data-v="none" class="${on(bullets, 'none')}">None</button><button data-m="bullets" data-v="dot" class="${on(bullets, 'dot')}">• Dots</button><button data-m="bullets" data-v="num" class="${on(bullets, 'num')}">1. Numbers</button></div>`;
	if (list.every(s => s.type === 'text'))
		h += `<div class="mLabel">Text size</div><div class="mSeg">${Object.entries(SIZES).map(([k, z]) =>
			`<button data-m="tsize" data-v="${k}" class="${on(same(list, 'size') || 'normal', k)}">${z.label}</button>`).join('')}</div>`;
	h += `<div class="mSep"></div><button class="mItem" data-m="divider"><span class="mTick">${list.every(s => s.divider) ? '✓' : ''}</span>Line under the header</button>`;
	if (list.some(s => s.type === 'diamond'))
		h += `<button class="mItem" data-m="showYN"><span class="mTick">${list.every(s => s.type !== 'diamond' || s.showYN !== false) ? '✓' : ''}</span>Y and N at the corners</button>`;
	h += '<div class="mSep"></div>';
	if (list.length === 1 && list[0].sub) h += `<button class="mItem" data-m="subopen">⊞ Open sub-diagram</button><button class="mItem" data-m="subdel">Remove sub-diagram…</button>`;
	else if (list.length === 1) h += `<button class="mItem" data-m="subnew">⊞ Create sub-diagram</button>`;
	if (list.length > 1) h += `<button class="mItem" data-m="subwrap">⊞ Move into a sub-diagram</button><div class="mSep"></div>` + tidyItems();
	h += `<div class="mSep"></div>
		<button class="mItem" data-m="dup">Duplicate<span class="mKey">Ctrl+D</span></button>
		<button class="mItem" data-m="front">To front</button><button class="mItem" data-m="back">To back</button>
		<div class="mSep"></div><button class="mItem danger" data-m="del">Delete<span class="mKey">Del</span></button>`;
	showMenu(h, x, y);
}

// Puts a menu with this content on screen at x, y and wires it up.
function showMenu(h, x, y) {
	menuEl = document.createElement('div');
	menuEl.className = 'ctxMenu';
	menuEl.setAttribute('role', 'menu');
	menuEl.innerHTML = h;
	document.body.appendChild(menuEl);
	// Keep it inside the window: flip left or up when it would run off the edge.
	const r = menuEl.getBoundingClientRect(), W = innerWidth, H = innerHeight;
	menuEl.style.left = Math.max(4, x + r.width > W - 4 ? x - r.width : x) + 'px';
	menuEl.style.top = Math.max(4, y + r.height > H - 4 ? H - 4 - r.height : y) + 'px';
	menuEl.addEventListener('click', menuClick);
	menuEl.addEventListener('input', menuColor);
	menuEl.addEventListener('contextmenu', e => e.preventDefault());
	document.addEventListener('pointerdown', menuOutside, true);
	document.addEventListener('keydown', menuKey, true);
	window.addEventListener('blur', closeMenu);
}

const THICKNESS = [[1, 'Thin'], [1.6, 'Normal'], [2.5, 'Thick'], [4, 'Heavy']];

// The connection panel's settings in a menu at the pointer, for the selected lines.
function openLinkMenu(id, x, y) {
	closeMenu();
	finishEdit(); commitPanel();
	if (!sel.has(id)) sel = new Set([id]);
	sel = new Set([...sel].filter(k => doc.links.some(l => l.id === k)));   // lines only
	renderPanel(); render();
	const list = selLinks();
	if (!list.length) return;
	const on = (cur, v) => cur === v ? ' on' : '';
	const style = same(list, 'style'), fromSide = same(list, 'fromSide'), toSide = same(list, 'toSide');
	const start = same(list, 'start'), end = same(list, 'end'), color = same(list, 'color'), width = same(list, 'width');
	const seg = (m, cur, opts) => `<div class="mSeg">${opts.map(([v, t]) => `<button data-m="${m}" data-v="${v}" class="${on(String(cur), String(v))}">${t}</button>`).join('')}</div>`;
	const sides = [['auto', 'Best'], ['top', 'Top'], ['right', 'Right'], ['bottom', 'Bottom'], ['left', 'Left']];
	const heads = [['none', 'Nothing'], ['arrow', 'Arrow'], ['open', 'Open']];
	let title = list.length + ' lines';
	if (list.length === 1) {
		const l = list[0], a = byId(l.from), b = byId(l.to);
		title = l.label ? l.label : `${a.header || TYPES[a.type].label} → ${b.header || TYPES[b.type].label}`;
	}
	let h = `<div class="mHead">${esc(title)}</div>`;
	if (list.length === 1) h += `<button class="mItem" data-m="edit">Edit label<span class="mKey">Enter</span></button>`;
	h += `<div class="mSep"></div><div class="mLabel">Route</div>${seg('style', style, [['straight', 'Straight'], ['elbow', 'Right angles'], ['curve', 'Curved']])}`;
	h += `<div class="mLabel">Leaves from</div>${seg('fromSide', fromSide || '', sides)}`;
	h += `<div class="mLabel">Arrives at</div>${seg('toSide', toSide || '', sides)}`;
	h += `<div class="mLabel">Start</div>${seg('start', start, heads)}`;
	h += `<div class="mLabel">End</div>${seg('end', end, heads)}`;
	h += `<div class="mLabel">Colour</div><div class="mSw">${LINE_COLORS.map(c =>
		`<button data-m="lcolor" data-v="${c}" class="${on(color, c)}" style="background:${c};border-color:${c === color ? 'var(--accent)' : 'transparent'}"></button>`).join('')}</div>`;
	h += `<div class="mLabel">Thickness</div>${seg('width', width, THICKNESS)}`;
	h += `<div class="mSep"></div><button class="mItem" data-m="dashed"><span class="mTick">${list.every(l => l.dashed) ? '✓' : ''}</span>Dashed</button>`;
	if (list.some(l => l.pts && l.pts.length)) h += `<button class="mItem" data-m="unbend">Automatic route<span class="mKey">drop bend points</span></button>`;
	if (list.some(l => l.label && l.labelT != null)) h += `<button class="mItem" data-m="lmid">Label back to the middle</button>`;
	h += `<button class="mItem" data-m="reverse">Reverse direction</button>
		<div class="mSep"></div><button class="mItem danger" data-m="del">Delete<span class="mKey">Del</span></button>`;
	showMenu(h, x, y);
}

// The three colour pickers change the drawing live; one undo step when the menu closes.
function menuColor(e) {
	const f = e.target.dataset.mf;
	if (!f) return;
	if (menuBefore === null) menuBefore = snap();
	notGates(selShapes()).forEach(s => { s[f] = e.target.value; });
	render();
}

function menuClick(e) {
	const b = e.target.closest('[data-m]');
	if (!b) return;
	const m = b.dataset.m, v = b.dataset.v, all = selShapes(), list = notGates(all), lines = selLinks();
	if (m === 'gateup') { const g = all.find(isGate); closeMenu(); if (g) showGateLink(g); return; }
	if (m === 'dtheme') { closeMenu(); setTheme(v); return; }
	if (m === 'addtype') { closeMenu(); const s = addShape(v); startEdit(s.id, true); return; }
	if (m === 'apptheme') { closeMenu(); ui.theme = v; applyUI(); return; }
	const cmd = {new: newDiagram, open: openFile, save: () => saveFile(false), saveas: () => saveFile(true),
		svg: downloadSVG, png: downloadPNG, pptx: () => downloadPPTX(), snap: toggleSnap, grid: toggleGrid, full: toggleFull, undo, redo,
		cut: () => { if (copySelected()) deleteSelected(); }, copy: copySelected, paste, selall: () => { sel = new Set(doc.shapes.map(s => s.id)); renderPanel(); render(); },
		panel: () => { ui.panel = !ui.panel; applyUI(); }, side: () => { ui.side = ui.side === 'left' ? 'right' : 'left'; applyUI(); },
		tidyTB: () => tidyUp('TB'), tidyLR: () => tidyUp('LR'),
		zin: () => zoomBy(1.2), zout: () => zoomBy(1 / 1.2), fit}[m];
	if (cmd) { closeMenu(); cmd(); return; }
	if (m === 'qadd') { const q = quick; closeMenu(); if (q) placeConnected(q.from, q.side, v, q.at); return; }
	if (m === 'edit') { const id = (list[0] || lines[0] || {}).id; closeMenu(); if (id) startEdit(id); return; }
	if (m === 'del') { closeMenu(); deleteSelected(); return; }
	if (m === 'subopen' || m === 'subnew' || m === 'subdel') {
		const id = list[0] && list[0].id; closeMenu();
		if (id) ({subopen: openSub, subnew: createSub, subdel: removeSub})[m](id);
		return;
	}
	if (m === 'subwrap') { closeMenu(); moveIntoSub(); return; }
	if (m === 'dup') { closeMenu(); duplicate(); return; }
	if (menuBefore !== null) { pushUndo(menuBefore); menuBefore = null; }
	if (m === 'type') { lastType = v; change(() => list.forEach(s => { s.type = v; })); }
	if (m === 'color') {
		const c = COLORS[+v];
		lastColor = +v;
		change(() => list.forEach(s => paint(s, c)));
	}
	if (m === 'tsize') { closeMenu(); setSize(list, v); return; }
	if (m === 'align' || m === 'bullets') change(() => list.forEach(s => { s[m] = v; }));
	if (m === 'divider') { const all = list.every(s => s.divider); change(() => list.forEach(s => { s.divider = !all; })); }
	if (m === 'showYN') {
		const ds = list.filter(s => s.type === 'diamond'), all = ds.every(s => s.showYN !== false);
		change(() => ds.forEach(s => { s.showYN = !all; }));
	}
	if (m === 'front' || m === 'back') change(() => {
		const rest = doc.shapes.filter(s => !sel.has(s.id));
		doc.shapes = m === 'front' ? [...rest, ...all] : [...all, ...rest];
	});
	// Lines
	if (m === 'style') { lastLinkStyle = v; change(() => lines.forEach(l => { l.style = v; })); }
	if (m === 'fromSide' || m === 'toSide' || m === 'start' || m === 'end') change(() => lines.forEach(l => { l[m] = v; }));
	if (m === 'lcolor') change(() => lines.forEach(l => { l.color = v; }));
	if (m === 'width') change(() => lines.forEach(l => { l.width = +v; }));
	if (m === 'dashed') { const all = lines.every(l => l.dashed); change(() => lines.forEach(l => { l.dashed = !all; })); }
	if (m === 'unbend') change(() => lines.forEach(l => { l.pts = []; }));
	if (m === 'lmid') change(() => lines.forEach(l => { delete l.labelT; }));
	if (m === 'reverse') change(() => lines.forEach(l => {
		[l.from, l.to] = [l.to, l.from]; [l.start, l.end] = [l.end, l.start]; [l.fromSide, l.toSide] = [l.toSide, l.fromSide];
		l.pts = (l.pts || []).reverse();
	}));
	closeMenu();
}

// Right-click on empty space: the file, export, grid and undo commands.
function openCanvasMenu(x, y) {
	closeMenu();
	finishEdit(); commitPanel();
	const h = `<div class="mHead">${esc(doc.title || 'Diagram')}</div>` + MENUS.file() + '<div class="mSep"></div>'
		+ mTick('snap', 'Snap to grid', snapOn) + mTick('grid', 'Show grid', ui.grid) + mTick('full', 'Full screen', fullMode, 'F11')
		+ '<div class="mSep"></div>' + tidyItems() + '<div class="mSep"></div>' + mItem('undo', 'Undo', 'Ctrl+Z', !undoStack.length) + mItem('redo', 'Redo', 'Ctrl+Y', !redoStack.length);
	showMenu(h, x, y);
}

// ---------- tidy up (automatic layout) ----------
// Arranges the diagram on screen (or the selected shapes, when two or more are selected) in
// layers along the lines: top to bottom ('TB') or left to right ('LR'). Each group of connected
// shapes is laid out on its own, side by side in their current order; shapes with no lines keep
// their arrangement and go beside them. Lines lose their bend points and leave and arrive on the
// sides facing the flow. One undo step.
const TIDY = {layer: {TB: 70, LR: 100}, node: 40, dummy: 14, block: 100};

function tidyUp(dir) {
	finishEdit(); commitPanel(); render();
	const TB = dir !== 'LR';
	const pick = selShapes().length > 1 ? selShapes() : doc.shapes.slice();
	const ids = new Set(pick.map(s => s.id));
	const links = doc.links.filter(l => ids.has(l.from) && ids.has(l.to) && l.from !== l.to);
	if (!links.length) { toast(pick.length > 1 ? 'Tidy up arranges shapes along their lines; these have none.' : 'Add some shapes and lines first.'); return; }
	const box = s => LAY.get(s.id) || layout(s);
	const g = {dir: TB ? 'TB' : 'LR',
		M: s => TB ? box(s).H : box(s).W, C: s => TB ? box(s).W : box(s).H,                          // size along / across the flow
		m: s => TB ? s.y + box(s).H / 2 : s.x + box(s).W / 2, c: s => TB ? s.x + box(s).W / 2 : s.y + box(s).H / 2,   // current centre
	};
	const x0 = Math.min(...pick.map(s => s.x)), y0 = Math.min(...pick.map(s => s.y));
	// Groups of connected shapes (union-find).
	const up = new Map(pick.map(s => [s.id, s.id]));
	const root = a => { while (up.get(a) !== a) { up.set(a, up.get(up.get(a))); a = up.get(a); } return a; };
	for (const l of links) up.set(root(l.from), root(l.to));
	const linked = new Set(links.flatMap(l => [l.from, l.to])), groups = new Map();
	for (const s of pick) if (linked.has(s.id)) { const r = root(s.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(s); }
	const loose = pick.filter(s => !linked.has(s.id));
	const comps = [...groups.values()].map(nodes => {
		const set = new Set(nodes.map(s => s.id));
		return {nodes, at: Math.min(...nodes.map(g.c)), r: layered(nodes, links.filter(l => set.has(l.from)), g)};
	}).sort((a, b) => a.at - b.at);
	const S = v => Math.round(v / GRID) * GRID;
	// Which corner of its diamond each line leaves from now, to tell Y and N branches apart
	// when their labels don't say.
	const wasAt = new Map();
	for (const l of links) {
		const d = byId(l.from), gm = d && d.type === 'diamond' && linkGeom(l);
		if (gm) { const L = box(d); wasAt.set(l.id, CORNERS.reduce((b, c) => { const p = sidePt(d, L, sideOf(c)); const e = Math.hypot(p[0] - gm.pts[0][0], p[1] - gm.pts[0][1]); return e < b.e ? {c, e} : b; }, {c: null, e: Infinity}).c); }
	}
	change(() => {
		let across = 0;
		for (const k of comps) {
			for (const s of k.nodes) {
				const p = k.r.pos.get(s.id);
				if (TB) { s.x = S(x0 + across + p.c); s.y = S(y0 + p.m); } else { s.x = S(x0 + p.m); s.y = S(y0 + across + p.c); }
			}
			for (const l of links) if (k.r.flow.has(l.id)) {
				l.pts = [];
				const back = k.r.flow.get(l.id) === 'back';
				l.fromSide = back ? 'auto' : TB ? 'bottom' : 'right';
				l.toSide = back ? 'auto' : TB ? 'top' : 'left';
			}
			across += k.r.cSize + TIDY.block;
		}
		const flow = new Map(comps.flatMap(k => [...k.r.flow]));
		for (const d of pick) if (d.type === 'diamond') branchSides(d, links.filter(l => l.from === d.id && flow.get(l.id) === 'fwd'), TB, wasAt);
		if (loose.length) {
			// Shapes with no lines: as they were, as one block beside the rest.
			const lx = Math.min(...loose.map(s => s.x)), ly = Math.min(...loose.map(s => s.y));
			for (const s of loose) {
				if (TB) { s.x = S(x0 + across + s.x - lx); s.y = S(y0 + s.y - ly); } else { s.x = S(x0 + s.x - lx); s.y = S(y0 + across + s.y - ly); }
			}
		}
	});
	if (pick.length === doc.shapes.length) fit();
	renderPanel();
}

// After a tidy-up: a decision's branches leave from different corners of the diamond (two:
// straight on for the one most in line, sideways toward the other; three: side, straight on,
// side), and its Y and N move to the corners of their branches. The Y branch is the one labelled
// yes (y, ja, true, ok...), the N branch the one labelled no; without such labels, the branch
// that left from the Y (or N) corner before.
const YES = /^\s*(y|yes|ja|j|true|ok|oui|si|sí|da)\b/i, NO = /^\s*(n|no|nee|nein|false|non|nope)\b/i;
function branchSides(d, outs, TB, wasAt) {
	if (outs.length < 2 || outs.length > 3) return;
	const L = layout(d), dc = TB ? d.x + L.W / 2 : d.y + L.H / 2;
	const on = TB ? 'bottom' : 'right', lo = TB ? 'left' : 'top', hi = TB ? 'right' : 'bottom';
	const off = l => { const t = byId(l.to), M = layout(t); return (TB ? t.x + M.W / 2 : t.y + M.H / 2) - dc; };
	const list = outs.slice().sort((a, b) => off(a) - off(b));
	let sides;
	if (list.length === 3) sides = [lo, on, hi];
	else {
		const [a, b] = list.map(off), wide = (TB ? L.W : L.H) / 4;
		if (a < -wide && b > wide) sides = [lo, hi];
		else if (Math.abs(a) <= Math.abs(b)) sides = [on, b < 0 ? lo : hi];
		else sides = [a < 0 ? lo : hi, on];
	}
	list.forEach((l, i) => { l.fromSide = sides[i]; });
	// Y and N to their branches.
	const pickBy = (re, letter) => list.find(l => re.test(l.label || '')) || list.find(l => wasAt.get(l.id) === d.yn[letter]);
	let y = pickBy(YES, 'Y'), n = pickBy(NO, 'N');
	if (y && n === y) n = null;
	if (!y) y = list.find(l => l !== n);
	if (!n) n = list.find(l => l !== y);
	if (y && n && y !== n) d.yn = {Y: y.fromSide, N: n.fromSide};
}

// A layered ("Sugiyama") layout of one connected group. Returns, per shape id, the top-left
// {m, c} along and across the flow, the group's size across (cSize), and per line id whether it
// runs with the flow ('fwd') or against it ('back', a line that closes a loop).
function layered(nodes, links, g) {
	const ids = nodes.map(s => s.id), shape = new Map(nodes.map(s => [s.id, s]));
	const out = new Map(ids.map(k => [k, []])), indeg = new Map(ids.map(k => [k, 0]));
	for (const l of links) { out.get(l.from).push(l); indeg.set(l.to, indeg.get(l.to) + 1); }
	// 1. Loops: walk depth-first from the starts (entry points, then shapes with nothing coming
	// in, then the rest from the top); a line back to a shape still on the walk closes a loop
	// and is turned round for the layout.
	const first = s => (isGate(s) && s.dir === 'in' ? 0 : indeg.get(s.id) ? 2 : 1);
	const order = nodes.slice().sort((a, b) => first(a) - first(b) || g.m(a) - g.m(b) || g.c(a) - g.c(b));
	const state = new Map(), back = new Set();
	const visit = v => {
		state.set(v, 1);
		for (const l of out.get(v).slice().sort((a, b) => g.c(shape.get(a.to)) - g.c(shape.get(b.to)))) {
			if (state.get(l.to) === 1) back.add(l.id); else if (!state.has(l.to)) visit(l.to);
		}
		state.set(v, 2);
	};
	for (const s of order) if (!state.has(s.id)) visit(s.id);
	const edges = links.map(l => back.has(l.id) ? {a: l.to, b: l.from, l} : {a: l.from, b: l.to, l});
	// 2. Layers: each shape one past the furthest shape leading to it; starts then move down
	// next to what they lead to.
	const preds = new Map(ids.map(k => [k, []])), succs = new Map(ids.map(k => [k, []]));
	for (const e of edges) { succs.get(e.a).push(e.b); preds.get(e.b).push(e.a); }
	const layer = new Map(), left = new Map(ids.map(k => [k, preds.get(k).length])), topo = [];
	const queue = order.map(s => s.id).filter(k => !left.get(k));
	while (queue.length) {
		const v = queue.shift();
		topo.push(v);
		layer.set(v, Math.max(0, ...preds.get(v).map(p => layer.get(p) + 1)));
		for (const w of succs.get(v)) { left.set(w, left.get(w) - 1); if (!left.get(w)) queue.push(w); }
	}
	for (const v of topo.slice().reverse()) if (!preds.get(v).length && succs.get(v).length) layer.set(v, Math.min(...succs.get(v).map(w => layer.get(w))) - 1);
	const low = Math.min(...layer.values());
	for (const k of ids) layer.set(k, layer.get(k) - low);
	const top = Math.max(...layer.values());
	// 3. Long lines get a small stand-in in every layer they cross, so they keep a lane.
	const L = Array.from({length: top + 1}, () => []), info = new Map(), nbUp = new Map(), nbDown = new Map();
	const add = (k, lay, guess, real) => { info.set(k, {lay, guess, real}); L[lay].push(k); nbUp.set(k, []); nbDown.set(k, []); };
	for (const s of nodes) add(s.id, layer.get(s.id), g.c(s), s);
	let n = 0;
	for (const e of edges) {
		const la = layer.get(e.a), lb = layer.get(e.b), ca = g.c(shape.get(e.a)), cb = g.c(shape.get(e.b));
		let prev = e.a;
		for (let i = la + 1; i < lb; i++) {
			const k = '~' + n++;
			add(k, i, ca + (cb - ca) * (i - la) / (lb - la), null);
			nbDown.get(prev).push(k); nbUp.get(k).push(prev); prev = k;
		}
		nbDown.get(prev).push(e.b); nbUp.get(e.b).push(prev);
	}
	// 4. Order within each layer: start from where things are now, then sweep down and up
	// moving each to the average place of its neighbours; keep the order with fewest crossings.
	for (const row of L) row.sort((a, b) => info.get(a).guess - info.get(b).guess);
	const crossings = rows => {
		let c = 0;
		for (let i = 0; i + 1 < rows.length; i++) {
			const at = new Map(rows[i + 1].map((k, j) => [k, j])), segs = [];
			rows[i].forEach((k, j) => { for (const w of nbDown.get(k)) segs.push([j, at.get(w)]); });
			for (let a = 0; a < segs.length; a++) for (let b = a + 1; b < segs.length; b++)
				if ((segs[a][0] - segs[b][0]) * (segs[a][1] - segs[b][1]) < 0) c++;
		}
		return c;
	};
	let best = L.map(r => r.slice()), bestC = crossings(L);
	for (let it = 0; it < 24 && bestC; it++) {
		const down = it % 2 === 0;
		for (let i = down ? 1 : top - 1; down ? i <= top : i >= 0; i += down ? 1 : -1) {
			const ref = new Map(L[down ? i - 1 : i + 1].map((k, j) => [k, j])), nb = down ? nbUp : nbDown;
			const bary = new Map(L[i].map((k, j) => { const ps = nb.get(k).map(w => ref.get(w)); return [k, ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : j]; }));
			L[i].sort((a, b) => bary.get(a) - bary.get(b));
		}
		const c = crossings(L);
		if (c < bestC) { bestC = c; best = L.map(r => r.slice()); }
	}
	// 5. Places. Along the flow: each layer as deep as its deepest shape, shapes centred in it.
	// Across: each shape pulled toward its neighbours, keeping the order and the gaps; the average
	// of a left-packed and a right-packed placement keeps both.
	const size = k => info.get(k).real ? g.C(info.get(k).real) : TIDY.dummy;
	const sep = (a, b) => (size(a) + size(b)) / 2 + (info.get(a).real && info.get(b).real ? TIDY.node : 12);
	const X = new Map();
	for (const row of best) { let x = 0; row.forEach((k, j) => { if (j) x += sep(row[j - 1], k); X.set(k, x); }); const mid = x / 2; for (const k of row) X.set(k, X.get(k) - mid); }
	const settle = (row, want) => {
		const f = want.slice(), b = want.slice();
		for (let j = 1; j < row.length; j++) f[j] = Math.max(f[j], f[j - 1] + sep(row[j - 1], row[j]));
		for (let j = row.length - 2; j >= 0; j--) b[j] = Math.min(b[j], b[j + 1] - sep(row[j], row[j + 1]));
		row.forEach((k, j) => X.set(k, (f[j] + b[j]) / 2));
	};
	for (let it = 0; it < 12; it++) {
		const down = it % 2 === 0;
		for (let i = down ? 1 : top - 1; down ? i <= top : i >= 0; i += down ? 1 : -1) {
			const row = best[i], nb = down ? nbUp : nbDown;
			settle(row, row.map(k => { const ps = nb.get(k); return ps.length ? ps.reduce((a, w) => a + X.get(w), 0) / ps.length : X.get(k); }));
		}
	}
	const thick = best.map(row => Math.max(0, ...row.filter(k => info.get(k).real).map(k => g.M(info.get(k).real))));
	const start = [];
	thick.forEach((t, i) => start.push(i ? start[i - 1] + thick[i - 1] + TIDY.layer[g.dir] : 0));
	let cMin = Infinity, cMax = -Infinity;
	for (const s of nodes) { cMin = Math.min(cMin, X.get(s.id) - g.C(s) / 2); cMax = Math.max(cMax, X.get(s.id) + g.C(s) / 2); }
	const pos = new Map(nodes.map(s => { const i = layer.get(s.id); return [s.id, {m: start[i] + (thick[i] - g.M(s)) / 2, c: X.get(s.id) - g.C(s) / 2 - cMin}]; }));
	return {pos, cSize: cMax - cMin, flow: new Map(links.map(l => [l.id, back.has(l.id) ? 'back' : 'fwd']))};
}

// ---------- sub-diagrams ----------
const trailKey =() => trail.join('/') || 'top';
function fitOrRestoreView() { const v = views.get(trailKey()); if (v) { view = Object.assign({}, v); render(); } else fit(); }

// Show another level. t: the new trail (ids from the top level down).
function goTo(t) {
	finishEdit(); closeMenu(); commitPanel();
	views.set(trailKey(), Object.assign({}, view));
	trail = t; sel = new Set();
	fitOrRestoreView(); renderPanel();
}
function openSub(shapeId) { const s = byId(shapeId); if (s && s.sub && book.subs[s.sub]) goTo([...trail, s.sub]); }
function goUp() { if (trail.length) goTo(trail.slice(0, -1)); }

function createSub(shapeId) {
	const s = byId(shapeId);
	if (!s || s.sub || isGate(s)) return;
	const id = uid('d');
	change(() => { book.subs[id] = {shapes: [], links: []}; s.sub = id; });
	goTo([...trail, id]);
	toast(`Sub-diagram of "${subName(id)}". Alt+← or the path at the top goes back.`);
}

async function removeSub(shapeId) {
	const s = byId(shapeId);
	if (!s || !s.sub) return;
	const n = countShapes(s.sub);
	if (n) {
		const v = await ask('Remove the sub-diagram?', `The sub-diagram of "${subName(s.sub)}" and the ${n} shape${n > 1 ? 's' : ''} in it are deleted. Undo brings them back.`,
			[{label: 'Remove', value: 'yes', kind: 'danger'}, {label: 'Cancel', value: null}]);
		if (v !== 'yes') return;
	}
	change(() => { delete s.sub; pruneSubs(); });
	renderPanel();
}

// Shapes in a sub-diagram and in everything under it.
function countShapes(id) {
	const dg = book.subs[id];
	return dg ? dg.shapes.reduce((n, sh) => n + 1 + (sh.sub ? countShapes(sh.sub) : 0), 0) : 0;
}

// Copies of the sub-diagrams (taken from `src`) under these shapes, all levels, with new ids; the
// shapes are pointed at the copies. Returns the copies, to be added to book.subs.
function cloneSubs(shapes, src) {
	const out = {};
	const walk = list => {
		for (const sh of list) {
			if (!sh.sub) continue;
			if (!src[sh.sub]) { delete sh.sub; continue; }
			const copy = JSON.parse(JSON.stringify(src[sh.sub])), id = uid('d');
			sh.sub = id; out[id] = copy;
			walk(copy.shapes);
		}
	};
	walk(shapes);
	return out;
}

// The selected shapes (and the lines between them) go into a new sub-diagram; one new shape takes
// their place, and lines that went in or out of the group now attach to it.
function moveIntoSub() {
	const shapes = notGates(selShapes());
	if (!shapes.length) return;
	const ids = new Set(shapes.map(s => s.id));
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const s of shapes) { const L = LAY.get(s.id); x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x + L.W); y1 = Math.max(y1, s.y + L.H); }
	const P = newShape('round', 0, 0), LP = layout(P);
	P.header = 'Sub-process';
	P.x = Math.round(((x0 + x1) / 2 - LP.W / 2) / GRID) * GRID; P.y = Math.round(((y0 + y1) / 2 - LP.H / 2) / GRID) * GRID;
	const id = uid('d');
	change(() => {
		const inner = doc.links.filter(l => ids.has(l.from) && ids.has(l.to));
		const keep = doc.links.filter(l => !ids.has(l.from) && !ids.has(l.to));
		const sub = {shapes, links: inner};
		book.subs[id] = sub;
		for (const l of doc.links.filter(l => ids.has(l.from) !== ids.has(l.to))) {
			// Inside, the line now runs between the shape it was on and a new entry or exit point.
			const out = ids.has(l.from), mine = byId(out ? l.from : l.to), other = byId(out ? l.to : l.from);
			const twin = keep.find(k => k.from === (out ? P.id : l.from) && k.to === (out ? l.to : P.id));
			const ref = twin ? twin.id : l.id;
			let g = sub.shapes.find(s => isGate(s) && s.ref === ref);
			if (!g) {
				g = Object.assign(newShape('gate', 0, 0, 0), {ref, dir: out ? 'out' : 'in', header: (out ? 'To ' : 'From ') + shapeName(other), items: []});
				const ML = layout(mine), OL = layout(other), dx = other.x + OL.W / 2 - (mine.x + ML.W / 2), dy = other.y + OL.H / 2 - (mine.y + ML.H / 2);
				placeGate(sub, g, Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top'), mine);
				sub.shapes.push(g);
			}
			const inside = Object.assign(newLink(out ? mine.id : g.id, out ? g.id : mine.id),
				{style: l.style, color: l.color, width: l.width, dashed: l.dashed, start: l.start, end: l.end,
					fromSide: out ? l.fromSide : 'auto', toSide: out ? 'auto' : l.toSide});
			if (!sub.links.some(k => k.from === inside.from && k.to === inside.to)) sub.links.push(inside);
			if (out) { l.from = P.id; l.fromSide = 'auto'; } else { l.to = P.id; l.toSide = 'auto'; }
			l.pts = [];
			if (!twin) keep.push(l);
		}
		P.sub = id;
		doc.shapes = [...doc.shapes.filter(s => !ids.has(s.id)), P];
		doc.links = keep;
	});
	sel = new Set([P.id]); render(); renderPanel();
	startEdit(P.id, true);
}

// The path at the top: ⌂ Top › Order process › Payment (the last one is where you are).
function renderCrumbs() {
	const el = $('#crumbs');
	el.hidden = !trail.length;
	if (!trail.length) { el.innerHTML = ''; return; }
	el.innerHTML = `<button data-go="0" title="Back to the top level">⌂ Top</button>` + trail.map((id, i) => '<span>›</span>'
		+ (i === trail.length - 1 ? `<b>${esc(subName(id))}</b>` : `<button data-go="${i + 1}">${esc(subName(id))}</button>`)).join('');
}
$('#crumbs').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) goTo(trail.slice(0, +b.dataset.go)); });

// ---------- menu bar ----------
const mItem = (m, label, key = '', off = false) => `<button class="mItem" data-m="${m}"${off ? ' disabled' : ''}><span class="mTick"></span>${label}${key ? `<span class="mKey">${key}</span>` : ''}</button>`;
const mTick = (m, label, on, key = '') => `<button class="mItem" data-m="${m}"><span class="mTick">${on ? '✓' : ''}</span>${label}${key ? `<span class="mKey">${key}</span>` : ''}</button>`;
// Tidy up, for the whole diagram or (with two or more shapes selected) the selection.
const tidyItems = () => { const part = selShapes().length > 1, off = !doc.links.length;
	return `<div class="mLabel">Tidy up${part ? ' the selection' : ''}</div>` + mItem('tidyTB', '↓ Top to bottom', 'Ctrl+Shift+L', off) + mItem('tidyLR', '→ Left to right', '', off); };
const mPick = (m, v, label, on) => `<button class="mItem" data-m="${m}" data-v="${v}"><span class="mTick">${on ? '✓' : ''}</span>${label}</button>`;
const MENUS = {
	file: () => mItem('new', 'New') + mItem('open', 'Open…', 'Ctrl+O') + mItem('save', 'Save', 'Ctrl+S') + mItem('saveas', 'Save as…', 'Ctrl+Shift+S')
		+ '<div class="mSep"></div><div class="mLabel">Export</div>'
		+ mItem('svg', 'SVG picture', '', !doc.shapes.length) + mItem('png', 'PNG picture', '', !doc.shapes.length) + mItem('pptx', 'PowerPoint slide (PPTX)', '', !doc.shapes.length),
	edit: () => mItem('undo', 'Undo', 'Ctrl+Z', !undoStack.length) + mItem('redo', 'Redo', 'Ctrl+Y', !redoStack.length) + '<div class="mSep"></div>'
		+ mItem('cut', 'Cut', 'Ctrl+X', !sel.size) + mItem('copy', 'Copy', 'Ctrl+C', !sel.size) + mItem('paste', 'Paste', 'Ctrl+V', !clipboard)
		+ mItem('dup', 'Duplicate', 'Ctrl+D', !sel.size) + mItem('del', 'Delete', 'Del', !sel.size) + '<div class="mSep"></div>'
		+ mItem('selall', 'Select all shapes', 'Ctrl+A', !doc.shapes.length) + '<div class="mSep"></div>' + tidyItems(),
	view: () => mTick('snap', 'Snap to grid', snapOn) + mTick('grid', 'Show grid', ui.grid) + '<div class="mSep"></div>'
		+ mTick('panel', 'Panel', ui.panel, 'Ctrl+\\') + mItem('side', ui.side === 'left' ? 'Panel on the right' : 'Panel on the left') + '<div class="mSep"></div>'
		+ mItem('zin', 'Zoom in') + mItem('zout', 'Zoom out') + mItem('fit', 'Fit the drawing') + '<div class="mSep"></div>'
		+ mTick('full', 'Full screen', fullMode, 'F11') + '<div class="mSep"></div>'
		+ '<div class="mLabel">App</div>' + mPick('apptheme', 'light', 'Light', ui.theme !== 'dark') + mPick('apptheme', 'dark', 'Dark', ui.theme === 'dark')
		+ '<div class="mLabel">Diagram theme</div>' + themeCards(),
};
let menuOf = null;   // the menu-bar button whose menu is open
function openBarMenu(btn) {
	closeMenu();
	finishEdit(); commitPanel();
	const r = btn.getBoundingClientRect();
	showMenu(MENUS[btn.dataset.menu](), r.left, r.bottom + 4);
	menuEl.classList.add('barMenu');
	menuOf = btn; btn.classList.add('open');
}
const menubar = $('#menubar');
menubar.addEventListener('click', e => {
	const b = e.target.closest('[data-menu]');
	if (!b) return;
	if (menuOf === b) closeMenu(); else openBarMenu(b);
});
// While one is open, pointing at another title opens that one, as in a desktop menu bar.
menubar.addEventListener('pointerover', e => {
	const b = e.target.closest('[data-menu]');
	if (b && menuOf && menuOf !== b) openBarMenu(b);
});

canvas.addEventListener('contextmenu', e => {
	e.preventDefault();
	const ln = e.target.closest && e.target.closest('[data-link]');
	if (ln && byId(ln.dataset.link)) { openLinkMenu(ln.dataset.link, e.clientX, e.clientY); return; }
	const g = e.target.closest && e.target.closest('[data-shape]');
	const id = g ? g.dataset.shape : shapeAt(toWorld(e));
	if (id) openShapeMenu(id, e.clientX, e.clientY);
	else openCanvasMenu(e.clientX, e.clientY);
});
canvas.addEventListener('wheel', () => closeMenu(), {passive: true});

// ---------- header bar ----------
$('#shapeBar').innerHTML = PICK().filter(([, t]) => !t.more).map(([k, t]) =>
	`<button data-type="${k}" title="Add a ${t.label.toLowerCase()} shape"><svg viewBox="0 0 26 18">${t.icon}</svg></button>`).join('');
$('#shapeBar').insertAdjacentHTML('beforeend', '<button id="moreShapes" class="more" title="More shapes">More ▾</button>');
$('#shapeBar').addEventListener('click', e => {
	const b = e.target.closest('[data-type]');
	if (b) { finishEdit(); const s = addShape(b.dataset.type); startEdit(s.id, true); return; }
	if (e.target.closest('#moreShapes')) openMoreShapes();
});
// "More": the other shapes in a drop-down under the button, each with its name.
function openMoreShapes() {
	const btn = $('#moreShapes');
	if (menuOf === btn) { closeMenu(); return; }
	closeMenu(); finishEdit(); commitPanel();
	const r = btn.getBoundingClientRect();
	showMenu(`<div class="mMore">${PICK().filter(([, t]) => t.more).map(([k, t]) =>
		`<button class="mItem" data-m="addtype" data-v="${k}"><svg viewBox="0 0 26 18">${t.icon}</svg>${t.label}</button>`).join('')}</div>`, r.left, r.bottom + 4);
	menuOf = btn; btn.classList.add('open');
}
$('#title').addEventListener('focus', () => { panelBefore = snap(); });
$('#title').addEventListener('input', e => { doc.title = e.target.value; render(); });
$('#title').addEventListener('change', () => commitPanel());
$('#title').addEventListener('blur', () => commitPanel());
async function newDiagram() {
	finishEdit();
	if (!await okToReplace('Start a new diagram?')) return;
	const before = {s: snap(), trail: trail.slice()};
	book = {version: 2, title: 'Untitled diagram', theme: book.theme || 'default', shapes: [], links: [], subs: {}}; trail = []; views.clear();
	fileHandle = null; savedSnap = null; sel = new Set();
	undoStack.push(before); redoStack = [];
	$('#title').value = doc.title;
	keepLocal(); view = {x: 80, y: 60, z: 1}; render(); renderPanel();
}
const zoomBy = f => { const r = canvas.getBoundingClientRect(); zoomAt(view.z * f, r.width / 2, r.height / 2); };
$('#zoomIn').onclick = () => zoomBy(1.2);
$('#zoomOut').onclick = () => zoomBy(1 / 1.2);
$('#zoomFit').onclick = fit;
$('#fileInput').onchange = e => { if (e.target.files[0]) openPlainFile(e.target.files[0]); e.target.value = ''; };

// Drop a diagram file anywhere on the page to open it.
let dropDepth = 0;
document.addEventListener('dragenter', e => { if ([...e.dataTransfer.types].includes('Files')) { dropDepth++; document.body.classList.add('dropping'); } });
document.addEventListener('dragleave', () => { if (--dropDepth <= 0) { dropDepth = 0; document.body.classList.remove('dropping'); } });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', async e => {
	e.preventDefault(); dropDepth = 0; document.body.classList.remove('dropping');
	const item = [...e.dataTransfer.items].find(i => i.kind === 'file');
	if (!item) return;
	if (item.getAsFileSystemHandle) {
		const h = await item.getAsFileSystemHandle();
		if (h && h.kind === 'file') {
			try { const f = await h.getFile(); loadDoc(JSON.parse(await f.text()), h); toast('Opened ' + f.name, 'ok'); }
			catch (err) { toast('Could not open: ' + err.message, 'err'); }
			return;
		}
	}
	openPlainFile(item.getAsFile());
});
window.addEventListener('resize', render);

// ---------- typing on the shape ----------
// A text box laid over the shape (or the line's label) in the same font. The drawing
// follows as you type; the whole visit is one undo step.
function startEdit(id, selectAll = false) {
	finishEdit();
	commitPanel();
	const o = byId(id);
	if (!o) return;
	if (isGate(o)) { toast('An entry or exit point is named after its line one level up. Double-click it to go there.'); return; }
	const kind = doc.shapes.includes(o) ? 'shape' : 'link';
	sel = new Set([id]);
	const el = document.createElement('div');
	el.id = 'editor'; el.className = kind; el.spellcheck = false;
	try { el.contentEditable = 'plaintext-only'; } catch (e) { el.contentEditable = 'true'; }
	if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
	el.textContent = kind === 'shape' ? [o.header, ...o.items].join('\n') : (o.label || '');
	board.append(el);
	editing = {kind, id, el, before: snap()};
	el.addEventListener('input', () => { readEdit(editing); render(); syncPanel(); });
	// Clicking into the panel keeps the panel as it is, so the field clicked on stays there.
	el.addEventListener('blur', e => finishEdit(!!(e.relatedTarget && panel.contains(e.relatedTarget))));
	el.addEventListener('keydown', e => {
		if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); finishEdit(); }
	});
	el.addEventListener('pointerdown', e => e.stopPropagation());
	render(); renderPanel();
	el.focus();
	const r = document.createRange();
	r.selectNodeContents(el);
	if (!selectAll) r.collapse(false);
	const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}

function readEdit(ed) {
	const o = ed && byId(ed.id);
	if (!o) return;
	const t = ed.el.innerText.replace(/\r/g, '').replace(/\n$/, '');
	if (ed.kind === 'shape') { const lines = t.split('\n'); o.header = lines[0]; o.items = lines.slice(1); }
	else o.label = t;
}

function finishEdit(keepPanel = false) {
	if (!editing) return;
	const ed = editing;
	editing = null;
	readEdit(ed);
	const o = byId(ed.id);
	if (o && ed.kind === 'shape') { o.header = o.header.trim(); o.items = o.items.filter(t => t.trim() !== ''); }
	if (o && ed.kind === 'link') o.label = o.label.replace(/\s+$/, '');
	ed.el.remove();
	pushUndo(ed.before);
	render();
	if (keepPanel) syncPanelFrom(o, ed.kind); else renderPanel();
}

function syncPanelFrom(o, kind) {
	if (!o) return;
	const f = n => panel.querySelector(`[data-f="${n}"]`);
	if (kind === 'shape') { if (f('header')) f('header').value = o.header; if (f('items')) f('items').value = o.items.join('\n'); }
	else if (f('label')) f('label').value = o.label;
}

// Keeps the panel's text fields in step while typing on the shape.
function syncPanel() { if (editing) syncPanelFrom(byId(editing.id), editing.kind); }

function placeEditor() {
	if (!editing) return;
	const o = byId(editing.id), el = editing.el;
	if (!o) { editing.el.remove(); editing = null; return; }
	let x, y, extra = '';
	if (editing.kind === 'shape') {
		const L = LAY.get(o.id);
		x = o.x + (L.W - L.cw) / 2 + L.dx; y = L.top;
		el.style.width = Math.max(30, L.cw) + 'px';
		el.style.textAlign = o.align === 'left' ? 'left' : 'center';
		for (const [k, v] of Object.entries({'--hf': L.f.hf, '--hl': L.f.hl, '--if': L.f.if, '--il': L.f.il})) el.style.setProperty(k, v + 'px');
		el.style.color = o.type === 'text' ? ink(o.color || THEME.text) : o.color || THEME.text;
	} else {
		const g = linkGeom(o);
		if (!g) return;
		[x, y] = labelPoint(o, g);
		extra = ' translate(-50%, -50%)';
		el.style.color = ink(o.color || THEME.lines[0]);
		el.style.background = PAPER.label;
	}
	el.style.transform = `translate(${r1(view.x)}px, ${r1(view.y)}px) scale(${view.z}) translate(${r1(x)}px, ${r1(y)}px)${extra}`;
}

// ---------- the side panel: shown or hidden, left or right ----------
function applyUI() {
	const lay = $('.layout');
	document.documentElement.classList.toggle('dark', ui.theme === 'dark');
	lay.classList.toggle('left', ui.side === 'left');
	lay.classList.toggle('nopanel', !ui.panel);
	$('#sideBtn').textContent = ui.side === 'left' ? 'Move right ⇥' : '⇤ Move left';
	$('#sideBtn').title = ui.side === 'left' ? 'Put this panel on the right side' : 'Put this panel on the left side';
	saveUI();
	render();
}
function saveUI() {
	try { localStorage.setItem(UI_STORE, JSON.stringify({panel: ui.panel, side: ui.side, grid: ui.grid, snap: snapOn, help: ui.help, theme: ui.theme})); } catch (e) { /* blocked */ }
}
function toggleSnap() { snapOn = !snapOn; saveUI(); render(); }
function toggleGrid() { ui.grid = !ui.grid; saveUI(); render(); }

// Full screen shows only the drawing: the app hides its bars itself, and also asks the browser
// for real full screen where that is allowed. F11, the button or the canvas menu go in;
// F11 or Esc come out.
let fullMode = false;
const browserFull = window.matchMedia ? matchMedia('(display-mode: fullscreen)') : null;
function setFull(on) {
	fullMode = on;
	finishEdit(); closeMenu();
	document.body.classList.toggle('fs', on);
	render();
}
function toggleFull() {
	if (fullMode) {
		setFull(false);
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
	} else {
		setFull(true);
		toast('Full screen: F11 or Esc to come back.');
		if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
	}
}
// Leaving the browser's full screen (its own Esc) leaves ours too; the browser's own F11 enters it.
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && fullMode) setFull(false); });
if (browserFull) browserFull.addEventListener('change', () => { if (browserFull.matches !== fullMode && !document.fullscreenElement) setFull(browserFull.matches); });

$('#hideBtn').onclick = () => { ui.panel = false; applyUI(); toast('Panel hidden. Ctrl+\\ or View → Panel brings it back.'); };
$('#sideBtn').onclick = () => { ui.side = ui.side === 'left' ? 'right' : 'left'; applyUI(); };

// ---------- start ----------
snapOn = ui.snap !== false;
function sample() {
	const a = Object.assign(newShape('round', 0, 0, 1), {id: 'sa', header: 'Customer', items: ['Name', 'Email', 'Address'], align: 'left', bullets: 'dot'});
	const b = Object.assign(newShape('round', 320, 0, 2), {id: 'sb', header: 'Order', items: ['Date', 'Total', 'Status'], align: 'left', bullets: 'dot'});
	const c = Object.assign(newShape('diamond', 290, 190, 3), {id: 'sc', header: 'Paid?', w: 240});
	const d = Object.assign(newShape('cylinder', 640, 0, 7), {id: 'sd', header: 'Orders table', items: ['kept 7 years']});
	const e = Object.assign(newShape('note', 0, 220, 3), {id: 'se', header: 'Welcome', items: ['Click a shape to edit it on the right.', 'Drag a blue dot to connect.', 'Press New for an empty page.'], align: 'left'});
	const l1 = Object.assign(newLink('sa', 'sb'), {label: 'places'});
	const l2 = Object.assign(newLink('sb', 'sc'), {style: 'straight'});
	const l3 = Object.assign(newLink('sb', 'sd'), {style: 'curve', dashed: true, label: 'saved in'});
	return {version: 1, title: 'Example diagram', shapes: [a, b, c, d, e], links: [l1, l2, l3]};
}

(function start() {
	let d = null;
	try { d = JSON.parse(localStorage.getItem(STORE)); } catch (e) { d = null; }
	try { book = clean(d || sample()); } catch (e) { book = clean(sample()); }
	$('#title').value = doc.title;
	applyUI(); renderPanel();
	requestAnimationFrame(fit);
})();

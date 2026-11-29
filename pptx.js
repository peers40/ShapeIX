'use strict';
// PowerPoint export: the diagram as one 16:9 slide of real, editable PowerPoint shapes. Lines
// become connectors attached to the shapes' connection points, so they follow the shapes when
// they are moved in PowerPoint. Uses the globals of app.js (doc, LAY, autoRoute, ...).

const SLIDE_W = 12192000, SLIDE_H = 6858000;   // 13.333 x 7.5 inches, in EMU
const EMU_PX = 9525;                           // EMU per CSS pixel (96 per inch)

// ---------- a small ZIP writer (stored, no compression) ----------
const CRC_TABLE = (() => {
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		t[n] = c >>> 0;
	}
	return t;
})();
function crc32(bytes) {
	let c = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}
function zipFiles(files) {   // files: [[name, text]]
	const enc = new TextEncoder(), parts = [], central = [];
	let offset = 0;
	for (const [name, text] of files) {
		const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
		const local = new DataView(new ArrayBuffer(30));
		local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);   // UTF-8 names
		local.setUint16(8, 0, true); local.setUint16(10, 0, true); local.setUint16(12, 0x21, true);           // stored; 1980-01-01
		local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
		local.setUint16(26, nb.length, true); local.setUint16(28, 0, true);
		parts.push(local, nb, data);
		const cd = new DataView(new ArrayBuffer(46));
		cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
		cd.setUint16(10, 0, true); cd.setUint16(12, 0, true); cd.setUint16(14, 0x21, true);
		cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true);
		cd.setUint16(28, nb.length, true); cd.setUint32(42, offset, true);
		central.push(cd, nb);
		offset += 30 + nb.length + data.length;
	}
	const size = central.reduce((n, p) => n + p.byteLength, 0);
	const end = new DataView(new ArrayBuffer(22));
	end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
	end.setUint32(12, size, true); end.setUint32(16, offset, true);
	return new Blob([...parts, ...central, end], {type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
}

// ---------- the fixed package parts ----------
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const rels = list => XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
	+ list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type.startsWith('http') ? type : REL + type}" Target="${target}"/>`).join('') + '</Relationships>';
const EMPTY_TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

// slides: [{tree, links: [[rId, 'slideN.xml']]}] in order.
function pptxParts(slides, title) {
	const CT = 'application/vnd.openxmlformats-officedocument.';
	const clr = (n, v) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`;
	const theme = XML + `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="ShapeIX"><a:themeElements>`
		+ `<a:clrScheme name="ShapeIX"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>`
		+ clr('dk2', '0F172A') + clr('lt2', 'E2E8F0') + clr('accent1', '2563EB') + clr('accent2', '16A34A') + clr('accent3', 'CA8A04')
		+ clr('accent4', 'EA580C') + clr('accent5', 'DC2626') + clr('accent6', '9333EA') + clr('hlink', '2563EB') + clr('folHlink', '9333EA') + `</a:clrScheme>`
		+ `<a:fontScheme name="ShapeIX"><a:majorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>`
		+ `<a:minorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>`
		+ `<a:fmtScheme name="ShapeIX"><a:fillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:fillStyleLst>`
		+ `<a:lnStyleLst>${[9525, 19050, 28575].map(w => `<a:ln w="${w}"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>`).join('')}</a:lnStyleLst>`
		+ `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>`
		+ `<a:bgFillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>`
		+ `</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
	const lvl = sz => `<a:lvl1pPr><a:defRPr sz="${sz}"/></a:lvl1pPr>`;
	const master = XML + `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld>`
		+ `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>`
		+ `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>`
		+ `<p:txStyles><p:titleStyle>${lvl(4400)}</p:titleStyle><p:bodyStyle>${lvl(1800)}</p:bodyStyle><p:otherStyle>${lvl(1800)}</p:otherStyle></p:txStyles></p:sldMaster>`;
	const layout = XML + `<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
	const bg = `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${PAPER.bg.slice(1).toUpperCase()}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`;
	const slideXMLs = slides.map(sl => XML + `<p:sld ${NS}><p:cSld>${bg}<p:spTree>${EMPTY_TREE}${sl.tree}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`);
	const pres = XML + `<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>`
		+ `<p:sldIdLst>${slides.map((sl, i) => `<p:sldId id="${256 + i}" r:id="rIdS${i + 1}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${SLIDE_W}" cy="${SLIDE_H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;
	const core = XML + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`
		+ `<dc:title>${esc(title)}</dc:title><dc:creator>ShapeIX</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`;
	const types = XML + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
		+ `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
		+ `<Override PartName="/ppt/presentation.xml" ContentType="${CT}presentationml.presentation.main+xml"/>`
		+ `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}presentationml.slideMaster+xml"/>`
		+ `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${CT}presentationml.slideLayout+xml"/>`
		+ slides.map((sl, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${CT}presentationml.slide+xml"/>`).join('')
		+ `<Override PartName="/ppt/theme/theme1.xml" ContentType="${CT}theme+xml"/>`
		+ `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
	return [
		['[Content_Types].xml', types],
		['_rels/.rels', rels([['rId1', 'officeDocument', 'ppt/presentation.xml'],
			['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml']])],
		['docProps/core.xml', core],
		['ppt/presentation.xml', pres],
		['ppt/_rels/presentation.xml.rels', rels([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId3', 'theme', 'theme/theme1.xml'],
			...slides.map((sl, i) => [`rIdS${i + 1}`, 'slide', `slides/slide${i + 1}.xml`])])],
		['ppt/slideMasters/slideMaster1.xml', master],
		['ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']])],
		['ppt/slideLayouts/slideLayout1.xml', layout],
		['ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])],
		['ppt/theme/theme1.xml', theme],
		...slides.flatMap((sl, i) => [
			[`ppt/slides/slide${i + 1}.xml`, slideXMLs[i]],
			[`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ...sl.links.map(([id, target]) => [id, 'slide', target])])],
		]),
	];
}

// ---------- the slide ----------
// Connection point numbers of each side (top, right, bottom, left) per shape type. Built-in
// shapes number theirs their own way; the custom ones (made here) list them in this order.
const SITE = {
	rect: {top: 0, left: 1, bottom: 2, right: 3},
	ellipse: {top: 0, left: 2, bottom: 4, right: 6},
	custom: {top: 0, right: 1, bottom: 2, left: 3},
};
const PRESET = {rect: 'rect', round: 'roundRect', ellipse: 'ellipse', circle: 'ellipse', diamond: 'diamond', text: 'rect'};
const siteOf = (type, side) => (PRESET[type] ? (PRESET[type] === 'ellipse' ? SITE.ellipse : SITE.rect) : SITE.custom)[side];

// jump: shape id -> rId of the slide its sub-diagram is on (clicking it in a slide show goes there).
function slideXML(sc, ox, oy, bx, by, jump = new Map(), firstId = 2) {
	let nextId = firstId;
	const E = v => Math.round(v * EMU_PX * sc);               // a length in px -> EMU
	const X = x => ox + E(x - bx), Y = y => oy + E(y - by);    // a drawing point -> slide EMU
	const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || '') ? v.slice(1).toUpperCase() : d;
	const pt = px => Math.max(100, Math.round(px * .75 * sc * 100));   // font size px -> 1/100 pt
	const fillXML = (c, alpha) => `<a:solidFill><a:srgbClr val="${c}">${alpha ? `<a:alpha val="${alpha}"/>` : ''}</a:srgbClr></a:solidFill>`;
	const run = (t, px, col, bold) => `<a:r><a:rPr lang="en-US" sz="${pt(px)}"${bold ? ' b="1"' : ''} dirty="0">${fillXML(col)}<a:latin typeface="Segoe UI"/><a:cs typeface="Segoe UI"/></a:rPr><a:t>${esc(t)}</a:t></a:r>`;
	const spacing = lh => `<a:lnSpc><a:spcPts val="${Math.round(lh * .75 * sc * 100)}"/></a:lnSpc>`;
	const xfrm = (x, y, w, h, extra = '') => `<a:xfrm${extra}><a:off x="${x}" y="${y}"/><a:ext cx="${Math.max(0, w)}" cy="${Math.max(0, h)}"/></a:xfrm>`;
	const shapeIds = new Map();
	let tree = '';

	// A text box: [lines], centred on (cx, cy) in drawing px.
	const textBox = (name, cx, cy, w, h, lines, px, col, bold, bg) => {
		const id = nextId++;
		return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name} ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>`
			+ `<p:spPr>${xfrm(X(cx - w / 2), Y(cy - h / 2), E(w), E(h))}<a:prstGeom prst="${bg ? 'roundRect' : 'rect'}"><a:avLst/></a:prstGeom>`
			+ `${bg ? fillXML(hex(PAPER.label, 'FFFFFF'), 92000) : '<a:noFill/>'}<a:ln><a:noFill/></a:ln></p:spPr>`
			+ `<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>`
			+ lines.map(t => `<a:p><a:pPr algn="ctr">${spacing(px * 1.25)}</a:pPr>${run(t, px, col, bold)}</a:p>`).join('')
			+ `</p:txBody></p:sp>`;
	};

	// ---- shapes ----
	for (const s of doc.shapes) {
		const L = LAY.get(s.id), W = L.W, H = L.H, id = nextId++;
		shapeIds.set(s.id, id);
		const w = E(W), h = E(H), col = hex(s.type === 'text' ? ink(s.color || THEME.text) : s.color, '0F172A'), yn = hex(ink(s.color || THEME.text), '0F172A');
		let geom;
		if (s.type === 'round') geom = `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.round(12 / Math.min(W, H) * 100000)}"/></a:avLst></a:prstGeom>`;
		else if (PRESET[s.type]) geom = `<a:prstGeom prst="${PRESET[s.type]}"><a:avLst/></a:prstGeom>`;
		else geom = customGeom(s, L, w, h);
		const fill = s.type === 'text' || s.fill === 'none' ? '<a:noFill/>' : fillXML(hex(s.fill, 'FFFFFF'));
		const line = s.type === 'text' ? '<a:ln><a:noFill/></a:ln>' : `<a:ln w="${E(1.5)}">${fillXML(hex(s.stroke, '475569'))}${s.type === 'gate' ? '<a:prstDash val="dash"/>' : ''}<a:round/></a:ln>`;
		// Text: header bold, then the items, with the same insets and line heights as on screen.
		// PowerPoint's built-in shapes already keep text inside part of the shape (a diamond the
		// middle half, an ellipse the inner 71%, a rounded rectangle clear of its corners); the
		// insets add what is left to match ShapeIX's text width.
		const textArea = {diamond: W / 2, ellipse: W * .7071, circle: W * .7071, round: W - 2 * 12 * .2929}[s.type] || W;
		const inset = s.type === 'text' ? 4 : Math.max(0, (textArea - L.cw) / 2);
		const left = s.align === 'left', algn = left ? 'l' : 'ctr';
		let paras = '';
		const headText = String(s.header || '');
		const f = L.f;
		if (headText) paras += `<a:p><a:pPr algn="${algn}">${spacing(f.hl)}<a:buNone/></a:pPr>${headText.split('\n').map((t, i) => (i ? '<a:br><a:rPr lang="en-US" sz="' + pt(f.hf) + '"/></a:br>' : '') + run(t, f.hf, col, true)).join('')}</a:p>`;
		s.items.forEach((t, i) => {
			const it = L.items[i], before = i === 0 && L.split ? `<a:spcBef><a:spcPts val="${Math.round((2 * GAP + 1) * .75 * sc * 100)}"/></a:spcBef>` : '';
			const mark = it && it.bullet ? it.bullet : '';
			const mar = mark && left ? ` marL="${E(it.bw)}" indent="${-E(it.bw)}"` : '';
			const bu = !mark || !left ? '<a:buNone/>' : s.bullets === 'num' ? '<a:buFont typeface="+mj-lt"/><a:buAutoNum type="arabicPeriod"/>' : '<a:buFont typeface="Arial"/><a:buChar char="•"/>';
			paras += `<a:p><a:pPr${mar} algn="${algn}">${spacing(f.il)}${before}${bu}</a:pPr>${run(mark && !left ? mark + ' ' + t : t, f.if, col, false)}</a:p>`;
		});
		if (!paras) paras = `<a:p><a:endParaRPr lang="en-US" sz="${pt(f.if)}"/></a:p>`;
		// Room kept above and below the text (cylinder top, e-mail flap, wave...), and a stack's text
		// sits on its front page (dx).
		const body = `<p:txBody><a:bodyPr wrap="square" lIns="${E(Math.max(0, inset + L.dx))}" tIns="${E(L.rt)}" rIns="${E(Math.max(0, inset - L.dx))}" bIns="${E(L.rb)}" anchor="ctr" rtlCol="0"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paras}</p:txBody>`;
		const name = (s.header || TYPES[s.type].label).split('\n')[0].slice(0, 60);
		const link = jump.has(s.id) ? `<a:hlinkClick r:id="${jump.get(s.id)}" action="ppaction://hlinksldjump"/>` : '';
		const main = `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(name)}">${link}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr>`
			+ `<p:spPr>${xfrm(X(s.x), Y(s.y), w, h)}${geom}${fill}${line}</p:spPr>${body}</p:sp>`;

		// Extras that belong to the shape: the line under the header and a diamond's Y and N.
		// They are grouped with it so they move together.
		const extras = [];
		if (L.split && s.divider) {
			const full = ['rect', 'round', 'note', 'cylinder'].includes(s.type);
			const x0 = s.x + (W - L.cw) / 2, a = full ? s.x : x0, b = full ? s.x + W : x0 + L.cw;
			const yd = L.top + L.head.length * L.f.hl + GAP;
			const c = s.type === 'text' ? col : hex(s.stroke, '475569'), alpha = s.type === 'text' ? 40000 : 80000;
			const did = nextId++;
			extras.push({x0: a, y0: yd, x1: b, y1: yd, xml: `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${did}" name="Header line ${did}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr>`
				+ `<p:spPr>${xfrm(X(a), Y(yd), E(b - a), 0)}<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="${E(1)}">${fillXML(c, alpha)}</a:ln></p:spPr></p:cxnSp>`});
		}
		if (s.sub && jump.has(s.id)) {
			const [bx0, by0] = badgeAt(s, L), bid = nextId++, c = hex(s.stroke, '475569');
			extras.push({x0: bx0, y0: by0, x1: bx0 + 14, y1: by0 + 14, xml: `<p:sp><p:nvSpPr><p:cNvPr id="${bid}" name="Open sub-diagram ${bid}"><a:hlinkClick r:id="${jump.get(s.id)}" action="ppaction://hlinksldjump"/></p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr>`
				+ `<p:spPr>${xfrm(X(bx0), Y(by0), E(14), E(14))}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fillXML(hex(PAPER.bg, 'FFFFFF'))}<a:ln w="${E(1.2)}">${fillXML(c)}</a:ln></p:spPr>`
				+ `<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="ctr"/>${run('+', 13, c, true)}</a:p></p:txBody></p:sp>`});
		}
		if (s.type === 'diamond' && s.showYN !== false) for (const k of ['Y', 'N']) {
			const p = ynPos(s, L, s.yn[k]);
			extras.push({x0: p[0] - 10, y0: p[1] - 10, x1: p[0] + 10, y1: p[1] + 10, xml: textBox(k, p[0], p[1], 20, 20, [k], 13, yn, true, false)});
		}
		if (!extras.length) { tree += main; continue; }
		let gx0 = s.x, gy0 = s.y, gx1 = s.x + W, gy1 = s.y + H;
		for (const x of extras) { gx0 = Math.min(gx0, x.x0); gy0 = Math.min(gy0, x.y0); gx1 = Math.max(gx1, x.x1); gy1 = Math.max(gy1, x.y1); }
		const gid = nextId++, gb = `<a:off x="${X(gx0)}" y="${Y(gy0)}"/><a:ext cx="${E(gx1 - gx0)}" cy="${E(gy1 - gy0)}"/>`;
		tree += `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${gid}" name="${esc(name)} group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>`
			+ `<p:grpSpPr><a:xfrm>${gb}${gb.replace('<a:off', '<a:chOff').replace('<a:ext', '<a:chExt')}</a:xfrm></p:grpSpPr>`
			+ main + extras.map(x => x.xml).join('') + `</p:grpSp>`;
	}

	// ---- connectors ----
	for (const l of doc.links) {
		const a = byId(l.from), b = byId(l.to);
		if (!a || !b || a === b) continue;
		const LA = LAY.get(a.id), LB = LAY.get(b.id);
		const c = connectorFor(l, a, LA, b, LB);
		if (!c) continue;
		const id = nextId++;
		const end = k => k === 'arrow' ? '<a:headEnd type="triangle" w="med" len="med"/>' : k === 'open' ? '<a:headEnd type="arrow" w="med" len="med"/>' : '';
		const flips = (c.rot ? ` rot="${c.rot}"` : '') + (c.fh ? ' flipH="1"' : '') + (c.fv ? ' flipV="1"' : '');
		const av = (c.adj || []).map((v, i) => `<a:gd name="adj${i + 1}" fmla="val ${Math.round(v)}"/>`).join('');
		tree += `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="Connector ${id}"/><p:cNvCxnSpPr>`
			+ `<a:stCxn id="${shapeIds.get(a.id)}" idx="${siteOf(a.type, c.sideA)}"/><a:endCxn id="${shapeIds.get(b.id)}" idx="${siteOf(b.type, c.sideB)}"/></p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr>`
			+ `<p:spPr><a:xfrm${flips}><a:off x="${Math.round(ox + (c.x - bx * EMU_PX * sc))}" y="${Math.round(oy + (c.y - by * EMU_PX * sc))}"/><a:ext cx="${Math.round(c.w)}" cy="${Math.round(c.h)}"/></a:xfrm>`
			+ `<a:prstGeom prst="${c.prst}"><a:avLst>${av}</a:avLst></a:prstGeom>`
			+ `<a:ln w="${E(+l.width || 1.6)}">${fillXML(hex(ink(l.color), '475569'))}${l.dashed ? '<a:prstDash val="dash"/>' : ''}<a:round/>`
			+ end(l.start) + end(l.end).replace('headEnd', 'tailEnd') + `</a:ln></p:spPr></p:cxnSp>`;
		if (l.label) {
			const g = linkGeom(l), m = labelPoint(l, g), lines = String(l.label).split('\n');
			const w = Math.max(...lines.map(t => textW(t, false, 12))) + 10, hh = lines.length * 15 + 4;
			tree += textBox('Label', m[0], m[1], w, hh, lines, 12, hex(ink(l.color), '475569'), false, true);
		}
	}
	return {tree, nextId};

	// Connectors are placed in EMU of the drawing (scaled), relative to (bx, by); see above.
	function connectorFor(l, a, LA, b, LB) {
		const ka = sideOf(l.fromSide), kb = sideOf(l.toSide);
		let route;
		if (l.style === 'straight') {
			// PowerPoint draws a straight connector between two connection points: pick the sides.
			const ca = centre(a, LA), cb = centre(b, LB), dx = cb[0] - ca[0], dy = cb[1] - ca[1];
			const auto = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 2) : (dy >= 0 ? 1 : 3);
			const A = ka >= 0 ? ka : auto, B = kb >= 0 ? kb : (auto + 2) % 4;
			const p = sidePt(a, LA, A), q = sidePt(b, LB, B);
			return fit([p, q], 'straight', SIDES[A], SIDES[B]);
		}
		const bends = l.pts || [];
		route = bends.length ? elbowThrough(a, LA, b, LB, bends, ka, kb).pts : (autoRoute(a, LA, b, LB, ka, kb) || simpleElbow(a, LA, b, LB, ka, kb));
		route = simplify(route.map(p => p.slice()));
		if (route.length < 2) return null;
		const n = route.length;
		const sideA = dirSide(route[1][0] - route[0][0], route[1][1] - route[0][1]);
		const sideB = dirSide(route[n - 2][0] - route[n - 1][0], route[n - 2][1] - route[n - 1][1]);
		if (n > 6) {   // more corners than PowerPoint's connectors have: keep the first corner, then a Z
			const p0 = route[0], p1 = route[1], pn = route[n - 1];
			route = Math.abs(p1[1] - p0[1]) < .5 ? [p0, [p1[0], p0[1]], [p1[0], pn[1]], pn] : [p0, [p0[0], p1[1]], [pn[0], p1[1]], pn];
			route = simplify(route);
		}
		if (route.length === 2) {
			const [p, q] = route;
			route = Math.abs(p[1] - q[1]) < .5 ? [p, [(p[0] + q[0]) / 2, p[1]], [(p[0] + q[0]) / 2, q[1]], q] : [p, [p[0], (p[1] + q[1]) / 2], [q[0], (p[1] + q[1]) / 2], q];
		}
		return fit(route, l.style === 'curve' ? 'curved' : 'bent', sideA, sideB);
	}

	// The side a line leaves through when it starts off in direction (dx, dy).
	function dirSide(dx, dy) { return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top'); }

	// Find PowerPoint's connector shape, turn and flips that trace this route (drawing px).
	// PowerPoint's elbow connectors run from the top-left to the bottom-right of their box,
	// starting sideways; turning by 90 degrees and flipping covers every other direction.
	function fit(route, family, sideA, sideB) {
		const k = EMU_PX * sc, P = route.map(p => [p[0] * k, p[1] * k]), n = P.length;
		const S = P[0], T = P[n - 1], min = k;   // boxes at least 1 px across
		const prst = n === 2 || family === 'straight' ? 'straightConnector1' : family + 'Connector' + (n - 1);
		const cx = (S[0] + T[0]) / 2, cy = (S[1] + T[1]) / 2;
		const bw = Math.max(min, Math.abs(T[0] - S[0])), bh = Math.max(min, Math.abs(T[1] - S[1]));
		let best = null;
		for (const rot of [0, 1]) for (const fh of [0, 1]) for (const fv of [0, 1]) {
			const wl = rot ? bh : bw, hl = rot ? bw : bh;
			// visual -> local: undo the turn (90 degrees clockwise), then the flips
			const toLocal = p => {
				let x = p[0] - cx, y = p[1] - cy;
				if (rot) [x, y] = [y, -x];
				if (fh) x = -x;
				if (fv) y = -y;
				return [x + wl / 2, y + hl / 2];
			};
			const Lp = P.map(toLocal);
			let err = Math.hypot(Lp[0][0], Lp[0][1]) + Math.hypot(Lp[n - 1][0] - wl, Lp[n - 1][1] - hl);
			const adj = [];
			if (prst !== 'straightConnector1') {
				// The local shape: (0,0) -> (x1,0) -> (x1,y2) -> (x3,y2) -> ... ending at (wl,hl).
				const want = [[0, 0]];
				if (n === 3) want.push([wl, 0]);
				if (n >= 4) { adj.push(Lp[1][0] / wl * 100000); want.push([Lp[1][0], 0], [Lp[1][0], n === 4 ? hl : Lp[2][1]]); }
				if (n >= 5) { adj.push(Lp[2][1] / hl * 100000); want.push(n === 5 ? [wl, Lp[2][1]] : [Lp[3][0], Lp[2][1]]); }
				if (n === 6) { adj.push(Lp[3][0] / wl * 100000); want.push([Lp[3][0], hl]); }
				want.push([wl, hl]);
				for (let i = 1; i < n - 1; i++) err += Math.hypot(Lp[i][0] - want[i][0], Lp[i][1] - want[i][1]);
			}
			if (!best || err < best.err - 1e-6) best = {err, rot, fh, fv, wl, hl, adj};
		}
		return {prst, sideA, sideB, rot: best.rot ? 5400000 : 0, fh: best.fh, fv: best.fv, adj: best.adj,
			x: cx - best.wl / 2, y: cy - best.hl / 2, w: best.wl, h: best.hl};
	}
}

// A shape PowerPoint has no match for, drawn as a custom outline with its four connection points
// in the middle of each side (top, right, bottom, left), where ShapeIX's blue dots are.
function customGeom(s, L, w, h) {
	const W = L.W, H = L.H, fx = x => Math.round(x / W * w), fy = y => Math.round(y / H * h);
	const sites = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => rayHit(s, L, dx, dy)).map(p => [p[0] - s.x, p[1] - s.y]);
	const ang = [16200000, 0, 5400000, 10800000];
	const gd = sites.map((p, i) => `<a:gd name="sx${i}" fmla="*/ w ${Math.round(p[0] / W * 100000)} 100000"/><a:gd name="sy${i}" fmla="*/ h ${Math.round(p[1] / H * 100000)} 100000"/>`).join('');
	const cxn = sites.map((p, i) => `<a:cxn ang="${ang[i]}"><a:pos x="sx${i}" y="sy${i}"/></a:cxn>`).join('');
	const M = (x, y) => `<a:moveTo><a:pt x="${fx(x)}" y="${fy(y)}"/></a:moveTo>`, Ln = (x, y) => `<a:lnTo><a:pt x="${fx(x)}" y="${fy(y)}"/></a:lnTo>`;
	const poly = pts => M(...pts[0]) + pts.slice(1).map(p => Ln(...p)).join('') + '<a:close/>';
	let paths;
	if (s.type === 'cylinder') {
		const arc = (st, sw) => `<a:arcTo wR="${fx(W / 2)}" hR="${fy(CYL)}" stAng="${st}" swAng="${sw}"/>`;
		paths = `<a:path w="${w}" h="${h}">${M(0, CYL)}${arc(10800000, 10800000)}${Ln(W, H - CYL)}${arc(0, 10800000)}<a:close/></a:path>`
			+ `<a:path w="${w}" h="${h}" fill="none">${M(0, CYL)}${arc(10800000, -10800000)}</a:path>`;
	} else if (s.type === 'email') {
		paths = `<a:path w="${w}" h="${h}">${poly([[0, 0], [W, 0], [W, H], [0, H]])}</a:path>`
			+ `<a:path w="${w}" h="${h}" fill="none">${M(1, 1)}${Ln(W / 2, FLAP)}${Ln(W - 1, 1)}</a:path>`;
	} else if (s.type === 'folder') {
		paths = `<a:path w="${w}" h="${h}">${poly(outline(s, L).map(p => [p[0] - s.x, p[1] - s.y]))}</a:path>`
			+ `<a:path w="${w}" h="${h}" fill="none">${M(0, TAB)}${Ln(W * .38 + TAB, TAB)}</a:path>`;
	} else if (s.type === 'docs') {
		// PowerPoint fills every path of a shape before stroking any, so the pages can't hide each
		// other: draw the stack's outline, then only the edges of the pages that show.
		const O = OFS;
		paths = `<a:path w="${w}" h="${h}">${poly(outline(s, L).map(p => [p[0] - s.x, p[1] - s.y]))}</a:path>`
			+ `<a:path w="${w}" h="${h}" fill="none">${M(2 * O, O)}${Ln(W - O, O)}${Ln(W - O, H - 2 * O - WAVE)}${M(O, 2 * O)}${Ln(W - 2 * O, 2 * O)}${Ln(W - 2 * O, H - O - WAVE)}</a:path>`;
	} else if (s.type === 'timer') {
		const R = W / 2, r = R - 5, ring = rr => { const pts = []; for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI; pts.push([R + rr * Math.cos(a), R + rr * Math.sin(a)]); } return pts; };
		let ticks = '';
		for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, k = i % 3 ? 3.5 : 6; ticks += M(R + Math.cos(a) * (r - 1), R + Math.sin(a) * (r - 1)) + Ln(R + Math.cos(a) * (r - 1 - k), R + Math.sin(a) * (r - 1 - k)); }
		paths = `<a:path w="${w}" h="${h}">${poly(ring(R))}</a:path><a:path w="${w}" h="${h}" fill="none">${poly(ring(r))}${ticks}</a:path>`;
	} else if (s.type === 'person') {
		const top = bodyTop(0), r = shoulder(W, H), head = [];
		for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * Math.PI; head.push([W / 2 + HEAD * Math.cos(a), HEAD + HEAD * Math.sin(a)]); }
		const body = [[0, H], [0, top + r]];
		for (let i = 1; i < 8; i++) { const a = Math.PI + i / 8 * Math.PI / 2; body.push([r + r * Math.cos(a), top + r + r * Math.sin(a)]); }
		body.push([r, top], [W - r, top]);
		for (let i = 1; i < 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; body.push([W - r + r * Math.cos(a), top + r + r * Math.sin(a)]); }
		body.push([W, H]);
		paths = `<a:path w="${w}" h="${h}">${poly(head)}</a:path><a:path w="${w}" h="${h}">${poly(body)}</a:path>`;
	} else if (s.type === 'note') {
		paths = `<a:path w="${w}" h="${h}">${poly([[0, 0], [W - FOLD, 0], [W, FOLD], [W, H], [0, H]])}</a:path>`
			+ `<a:path w="${w}" h="${h}" fill="none">${M(W - FOLD, 0)}${Ln(W - FOLD, FOLD)}${Ln(W, FOLD)}</a:path>`;
	} else {
		paths = `<a:path w="${w}" h="${h}">${poly(outline(s, L).map(p => [p[0] - s.x, p[1] - s.y]))}</a:path>`;
	}
	return `<a:custGeom><a:avLst/><a:gdLst>${gd}</a:gdLst><a:ahLst/><a:cxnLst>${cxn}</a:cxnLst><a:rect l="l" t="t" r="r" b="b"/><a:pathLst>${paths}</a:pathLst></a:custGeom>`;
}

// ---------- export ----------
// One slide per diagram: the top level first, then each sub-diagram, parents before children.
// A shape with a sub-diagram jumps to its slide in a slide show; each sub-slide shows its path
// and a Back link to the slide above it.
function buildPPTX() {
	commitPanel();
	const keep = trail.slice();
	// Every diagram with its trail (ids from the top level down), in slide order.
	const list = [];
	const walk = (t, dg) => {
		list.push({t, dg});
		for (const sh of dg.shapes) if (sh.sub && book.subs[sh.sub]) walk([...t, sh.sub], book.subs[sh.sub]);
	};
	walk([], book);
	const slideOf = new Map(list.map((e, i) => [e.t.join('/'), i]));
	if (!book.shapes.length) return null;
	const TOP = 620000;   // room for the path and Back link on sub-slides
	const slides = [];
	try {
		list.forEach((e, i) => {
			trail = e.t;
			prepare();
			const links = [], jump = new Map();
			let n = 2;
			const linkTo = k => { const id = 'rId' + n++; links.push([id, `slide${k + 1}.xml`]); return id; };
			for (const sh of doc.shapes) if (sh.sub && book.subs[sh.sub]) jump.set(sh.id, linkTo(slideOf.get([...e.t, sh.sub].join('/'))));
			// An entry or exit point jumps back to the slide with its line.
			const upSlide = e.t.length ? slideOf.get(e.t.slice(0, -1).join('/')) : null;
			if (upSlide != null) for (const sh of doc.shapes) if (isGate(sh)) jump.set(sh.id, linkTo(upSlide));
			const top = e.t.length ? TOP : 0;
			let tree = '', next = 2;
			const b = drawingBounds();
			if (b) {
				const sc = Math.min(1, SLIDE_W / (b.w * EMU_PX), (SLIDE_H - top) / (b.h * EMU_PX));
				const ox = Math.round((SLIDE_W - b.w * EMU_PX * sc) / 2), oy = Math.round(top + (SLIDE_H - top - b.h * EMU_PX * sc) / 2);
				const r = slideXML(sc, ox, oy, b.x, b.y, jump);
				tree = r.tree; next = r.nextId;
			}
			if (e.t.length) {
				const path = ['Top', ...e.t.map(subName)].join('  ›  ');
				const back = linkTo(slideOf.get(e.t.slice(0, -1).join('/')));
				const up = e.t.length > 1 ? subName(e.t[e.t.length - 2]) : 'the top level';
				tree += titleBox(next++, 380000, 200000, SLIDE_W - 2900000, 360000, path + (b ? '' : '   (empty)'), 1600, PAPER.ink.slice(1).toUpperCase(), true, '')
					+ titleBox(next++, SLIDE_W - 2500000, 200000, 2120000, 360000, '↑ Back to ' + up, 1200, ink(THEME.lines[1]).slice(1).toUpperCase(), false, back, 'r');
			}
			slides.push({tree, links});
		});
	} finally {
		trail = keep;
		render();
	}
	return zipFiles(pptxParts(slides, book.title || 'Diagram'));
}

// A one-line text box for a slide's path or Back link (sizes in EMU, font size in 1/100 pt).
function titleBox(id, x, y, w, h, text, sz, col, bold, link, algn = 'l') {
	const hl = link ? `<a:hlinkClick r:id="${link}" action="ppaction://hlinksldjump"/>` : '';
	return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${link ? 'Back' : 'Path'} ${id}">${hl}</p:cNvPr><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>`
		+ `<p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>`
		+ `<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>`
		+ `<a:p><a:pPr algn="${algn}"/><a:r><a:rPr lang="en-US" sz="${sz}"${bold ? ' b="1"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${col}"/></a:solidFill><a:latin typeface="Segoe UI"/></a:rPr><a:t>${esc(text)}</a:t></a:r></a:p></p:txBody></p:sp>`;
}

function downloadPPTX() {
	const blob = buildPPTX();
	if (!blob) return toast('Nothing to export yet.', 'err');
	download(fileName('.pptx'), blob);
}


'use strict';
'require baseclass';

/* Minimal offline ISO/IEC 18004 QR Code encoder (Byte mode, ECC-L, versions 1-6, up to 134 bytes) */
var QREncoder = (function() {
	var EXP = new Array(512), LOG = new Array(256);
	for (var i = 0, x = 1; i < 255; i++) {
		EXP[i] = x; LOG[x] = i;
		x <<= 1; if (x & 256) x ^= 285;
	}
	for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];

	function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
	function rsGen(deg) {
		var p = [1];
		for (var i = 0; i < deg; i++) {
			var next = new Array(p.length + 1).fill(0);
			for (var j = 0; j < p.length; j++) {
				next[j] ^= p[j];
				next[j + 1] ^= gfMul(p[j], EXP[i]);
			}
			p = next;
		}
		return p;
	}
	function rsEncode(data, ecLen) {
		var gen = rsGen(ecLen);
		var buf = data.concat(new Array(ecLen).fill(0));
		for (var i = 0; i < data.length; i++) {
			var coef = buf[i];
			if (coef !== 0) {
				for (var j = 0; j < gen.length; j++) buf[i + j] ^= gfMul(gen[j], coef);
			}
		}
		return buf.slice(data.length);
	}

	var VERS = [
		null,
		[1, 19, 7, 1, []],
		[2, 34, 10, 1, [6, 18]],
		[3, 55, 15, 1, [6, 22]],
		[4, 80, 20, 1, [6, 26]],
		[5, 108, 26, 1, [6, 30]],
		[6, 136, 18, 2, [6, 34]]
	];
	var FMT = [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976];

	function utf8Bytes(str) {
		var out = [];
		for (var i = 0; i < str.length; i++) {
			var c = str.charCodeAt(i);
			if (c < 0x80) out.push(c);
			else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
			else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
		}
		return out;
	}

	function encode(text) {
		var bytes = utf8Bytes(text);
		var vinfo = null;
		for (var v = 1; v < VERS.length; v++) {
			if (bytes.length + 2 <= VERS[v][1]) { vinfo = VERS[v]; break; }
		}
		if (!vinfo) return null;
		var ver = vinfo[0], dcLen = vinfo[1], ecLen = vinfo[2], blocks = vinfo[3], align = vinfo[4];
		var bits = [];
		function pushBits(val, len) { for (var b = len - 1; b >= 0; b--) bits.push((val >> b) & 1); }
		pushBits(4, 4);
		pushBits(bytes.length, 8);
		for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
		for (var t = 0; t < 4 && bits.length < dcLen * 8; t++) bits.push(0);
		while (bits.length % 8 !== 0) bits.push(0);
		var data = [];
		for (var k = 0; k < bits.length; k += 8) {
			var b = 0;
			for (var m = 0; m < 8; m++) b = (b << 1) | bits[k + m];
			data.push(b);
		}
		var pad = [0xec, 0x11], pi = 0;
		while (data.length < dcLen) { data.push(pad[pi]); pi ^= 1; }

		var perBlk = Math.floor(dcLen / blocks);
		var dBlks = [], eBlks = [];
		for (var bi = 0; bi < blocks; bi++) {
			var blk = data.slice(bi * perBlk, (bi + 1) * perBlk);
			dBlks.push(blk);
			eBlks.push(rsEncode(blk, ecLen));
		}
		var cw = [];
		for (var r = 0; r < perBlk; r++) for (var c = 0; c < blocks; c++) cw.push(dBlks[c][r]);
		for (var r2 = 0; r2 < ecLen; r2++) for (var c2 = 0; c2 < blocks; c2++) cw.push(eBlks[c2][r2]);

		var size = ver * 4 + 17;
		var mat = [], isFn = [];
		for (var y = 0; y < size; y++) {
			mat.push(new Array(size).fill(0));
			isFn.push(new Array(size).fill(false));
		}
		function setFn(r, c, v) { if (r >= 0 && c >= 0 && r < size && c < size) { mat[r][c] = v ? 1 : 0; isFn[r][c] = true; } }
		function drawFinder(r0, c0) {
			for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {
				var on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
					(dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
				setFn(r0 + dr, c0 + dc, on);
			}
		}
		drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
		for (var i2 = 8; i2 < size - 8; i2++) { setFn(6, i2, i2 % 2 === 0); setFn(i2, 6, i2 % 2 === 0); }
		setFn(size - 8, 8, 1);
		for (var a1 = 0; a1 < align.length; a1++) for (var a2 = 0; a2 < align.length; a2++) {
			var ar = align[a1], ac = align[a2];
			if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
			for (var dr2 = -2; dr2 <= 2; dr2++) for (var dc2 = -2; dc2 <= 2; dc2++) {
				var dist = Math.max(Math.abs(dr2), Math.abs(dc2));
				setFn(ar + dr2, ac + dc2, dist !== 1);
			}
		}
		for (var f = 0; f <= 8; f++) {
			if (f !== 6) { isFn[8][f] = true; isFn[f][8] = true; }
		}
		for (var f2 = 0; f2 < 8; f2++) { isFn[8][size - 1 - f2] = true; isFn[size - 1 - f2][8] = true; }

		var bitIdx = 0, totalBits = cw.length * 8, up = true;
		for (var col = size - 1; col >= 1; col -= 2) {
			if (col === 6) col = 5;
			for (var step = 0; step < size; step++) {
				var row = up ? (size - 1 - step) : step;
				for (var dx = 0; dx < 2; dx++) {
					var cc = col - dx;
					if (isFn[row][cc]) continue;
					var bit = 0;
					if (bitIdx < totalBits) {
						bit = (cw[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
						bitIdx++;
					}
					if ((row + cc) % 2 === 0) bit ^= 1;
					mat[row][cc] = bit;
				}
			}
			up = !up;
		}

		var fmt = FMT[0];
		for (var fi = 0; fi < 15; fi++) {
			var fbit = (fmt >> fi) & 1;
			if (fi < 6) mat[fi][8] = fbit;
			else if (fi < 8) mat[fi + 1][8] = fbit;
			else mat[size - 15 + fi][8] = fbit;
			if (fi < 8) mat[8][size - 1 - fi] = fbit;
			else if (fi < 9) mat[8][15 - fi] = fbit;
			else mat[8][14 - fi] = fbit;
		}
		return mat;
	}

	function qrEscape(s) {
		return String(s || '').replace(/([\\;,:"])/g, '\\$1');
	}

	function toSvg(text, className) {
		var mat = encode(text);
		if (!mat) return null;
		var ns = 'http://www.w3.org/2000/svg';
		var n = mat.length, quiet = 4, dim = n + quiet * 2;
		var svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 ' + dim + ' ' + dim);
		svg.setAttribute('class', className || 'nilia-qr-svg');
		svg.setAttribute('role', 'img');
		svg.setAttribute('aria-label', _('Guest Wi-Fi QR Code'));
		var bg = document.createElementNS(ns, 'rect');
		bg.setAttribute('width', dim); bg.setAttribute('height', dim);
		bg.setAttribute('fill', '#ffffff');
		svg.appendChild(bg);
		var d = '';
		for (var r = 0; r < n; r++) {
			for (var c = 0; c < n; c++) {
				if (mat[r][c]) d += 'M' + (c + quiet) + ',' + (r + quiet) + 'h1v1h-1z';
			}
		}
		var path = document.createElementNS(ns, 'path');
		path.setAttribute('d', d);
		path.setAttribute('fill', '#111111');
		svg.appendChild(path);
		return svg;
	}

	function wifiSvg(ssid, pass, className) {
		var payload = 'WIFI:T:WPA;S:' + qrEscape(ssid) + ';P:' + qrEscape(pass) + ';;';
		return toSvg(payload, className);
	}

	return { toSvg: toSvg, wifiSvg: wifiSvg, qrEscape: qrEscape };
})();

return baseclass.extend({
	toSvg: QREncoder.toSvg,
	wifiSvg: QREncoder.wifiSvg,
	qrEscape: QREncoder.qrEscape
});

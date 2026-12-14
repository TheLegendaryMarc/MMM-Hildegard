/* Hildegard pixel sprites.
 * Every pose is built from small pixel "parts" on a palette-indexed grid,
 * then outlined and painted. Colors live in a palette, so the cat can be
 * recolored from the config without touching the art.
 * Works in the browser (window.HildegardSprites) and in Node (module.exports).
 */
(function (root) {
	"use strict";

	// Grid size and where the logical cat coordinates (feet on row 23) sit in it.
	const GW = 38, GH = 30, OX = 3, OY = 4;
	const FEET_ROW = 23 + OY; // grid row of the feet

	const DEFAULT_PALETTE = {
		K: "#050505", // black fur (real black)
		k: "#1c1c23", // soft sheen on the black fur
		W: "#f4f4f4", // white fur
		w: "#c4c4ce", // white fur in shadow (far legs)
		P: "#e9a3b3", // pink (inner ears)
		N: "#f2a2b2", // nose
		E: "#a8c95a", // iris (green, like Hildegard's)
		e: "#0b0b0e", // pupil
		h: "#ffffff", // eye glint
		l: "#6a6a78", // light line on black fur (closed eyes)
		m: "#7c2c3e", // inside of the mouth
		t: "#ff8fa6", // tongue
		O: "#8d8d9c"  // outline, light enough to show on a black mirror
	};

	function Grid() {
		this.p = new Array(GW * GH).fill(null);
	}
	Grid.prototype.set = function (lx, ly, c) {
		const x = Math.round(lx) + OX, y = Math.round(ly) + OY;
		if (x < 0 || y < 0 || x >= GW || y >= GH) return;
		this.p[y * GW + x] = c;
	};
	Grid.prototype.get = function (lx, ly) {
		const x = Math.round(lx) + OX, y = Math.round(ly) + OY;
		if (x < 0 || y < 0 || x >= GW || y >= GH) return null;
		return this.p[y * GW + x];
	};
	Grid.prototype.stamp = function (rows, lx, ly) {
		for (let r = 0; r < rows.length; r++) {
			const row = rows[r];
			for (let c = 0; c < row.length; c++) {
				const ch = row[c];
				if (ch !== ".") this.set(lx + c, ly + r, ch);
			}
		}
	};
	Grid.prototype.ellipse = function (cx, cy, rx, ry, fn) {
		for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
			for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
				const dx = (x - cx) / rx, dy = (y - cy) / ry;
				if (dx * dx + dy * dy <= 1.0) {
					const c = typeof fn === "function" ? fn(x, y) : fn;
					if (c) this.set(x, y, c);
				}
			}
		}
	};
	// A leg: 2 px wide column from (x, top) to the foot at (x+dx, bottom).
	Grid.prototype.leg = function (x, top, bottom, dx, c, toe) {
		const n = Math.max(1, bottom - top);
		for (let y = top; y <= bottom; y++) {
			const t = (y - top) / n;
			const xx = Math.round(x + dx * t * t);
			this.set(xx, y, c);
			this.set(xx + 1, y, c);
		}
		if (toe) this.set(Math.round(x + dx) + 2, bottom, c);
	};
	Grid.prototype.thickLine = function (pts, c, widthFn) {
		for (let i = 0; i < pts.length; i++) {
			const p = pts[i];
			const w = widthFn ? widthFn(i, pts.length) : 2;
			this.set(p[0], p[1], c);
			if (w >= 2) { this.set(p[0], p[1] + 1, c); this.set(p[0] + 1, p[1], c); }
		}
	};
	// Paint the outline: every empty pixel next to a filled one.
	Grid.prototype.outline = function () {
		const src = this.p.slice();
		for (let y = 0; y < GH; y++) {
			for (let x = 0; x < GW; x++) {
				if (src[y * GW + x]) continue;
				const n = (x > 0 && src[y * GW + x - 1]) || (x < GW - 1 && src[y * GW + x + 1]) ||
					(y > 0 && src[(y - 1) * GW + x]) || (y < GH - 1 && src[(y + 1) * GW + x]);
				if (n) this.p[y * GW + x] = "O";
			}
		}
	};

	// ---------------------------------------------------------------- parts

	// Front-facing head, 12 x 11. Tuxedo face: black with a white blaze that
	// widens over the nose, pink nose, white chin.
	function headFront(o) {
		const eyes = o.eyes || "open";
		const rows = [
			".K........K.",
			".KK......KK.",
			"KKPK....KPKK",
			"KKPPKkkKPPKK",
			"KKKKKWWKKKKK",
			"KEEEKWWKEEEK",
			"KEEEKWWKEEEK",
			"kKKKWWWWKKKk",
			"KKKWWNNWWKKK",
			".KWWWwwWWWK.",
			"..WWWWWWWW.."
		].map(function (r) { return r.split(""); });

		// Big green eyes, 3 x 2. Row/col of each eye's pixels.
		const L = [[5, 1], [5, 2], [5, 3], [6, 1], [6, 2], [6, 3]];
		const R = [[5, 8], [5, 9], [5, 10], [6, 8], [6, 9], [6, 10]];
		function eye(px, top, bottom) {
			for (let i = 0; i < 3; i++) { rows[px[i][0]][px[i][1]] = top[i]; rows[px[i + 3][0]][px[i + 3][1]] = bottom[i]; }
		}
		const look = o.look == null ? 1 : o.look; // 1 = toward facing direction, -1 back, 0 up, 2 = at you
		if (eyes === "open") {
			if (look === 0) { eye(L, "EeE", "EEE"); eye(R, "EeE", "EEE"); }
			else if (look === 2) { eye(L, "EeE", "EeE"); eye(R, "EeE", "EeE"); }
			else if (look > 0) { eye(L, "EEe", "EEe"); eye(R, "EEe", "EEe"); }
			else { eye(L, "eEE", "eEE"); eye(R, "eEE", "eEE"); }
		} else if (eyes === "wide") {
			eye(L, "hee", "eee"); eye(R, "hee", "eee");
		} else if (eyes === "half") {
			eye(L, "lll", "EeE"); eye(R, "lll", "EeE");
		} else if (eyes === "closed") {
			eye(L, "KKK", "lll"); eye(R, "KKK", "lll");
		} else if (eyes === "happy") { // ^ ^
			eye(L, "Kl.".replace(".", "K"), "lKl"); eye(R, "KlK", "lKl");
		} else if (eyes === "dizzy") { // x x
			eye(L, "lKl", "KlK"); eye(R, "lKl", "KlK");
		} else if (eyes === "squint") { // > <
			eye(L, "lKK", "Kll"); eye(R, "KKl", "llK");
		}

		const mouth = o.mouth || "closed";
		if (mouth === "yawn") {
			rows[8] = "KKWWWNNWWWKK".split("");
			rows[9] = ".KWWmmmmWWK.".split("");
			rows[10] = "..WWmttmWW..".split("");
			rows.push("...WWmmWW...".split(""));
			rows[9][4] = "W"; rows[9][7] = "W"; // fangs
		} else if (mouth === "tongue") {
			rows[10] = "..WWWttWWW..".split("");
			rows.push(".....tt.....".split(""));
		} else if (mouth === "carry") {
			// jaws closed around something: a dark grip line under the nose
			rows[9][5] = "m"; rows[9][6] = "m";
		} else if (mouth === "chew") {
			rows[10] = "..WWWmmWWW..".split("");
		} else if (mouth === "lickL" || mouth === "lickR") {
			// licking the lips: the tongue curls out at one corner of the mouth
			rows[9] = ".KWWWwwWWWK.".split("");
			rows[10] = "..WWWWWWWW..".split("");
			if (mouth === "lickL") { rows[9][3] = "t"; rows[10][3] = "t"; rows[10][4] = "m"; rows[10][2] = "t"; }
			else { rows[9][8] = "t"; rows[10][8] = "t"; rows[10][7] = "m"; rows[10][9] = "t"; }
		} else if (mouth === "lickUp") {
			// tongue sweeping up over the nose
			rows[8] = "KKKWWttWWKKK".split("");
			rows[9] = ".KWWWttWWWK.".split("");
			rows[10] = "..WWWmmWWW..".split("");
		} else if (mouth === "meow") {
			rows[9] = ".KWWWmmWWWK.".split("");
			rows[10] = "..WWWmmWWW..".split("");
		}

		const ears = o.ears || "up";
		if (ears === "twitchL") { rows[0][1] = "."; rows[1][0] = "K"; rows[0][0] = "K"; }
		if (ears === "twitchR") { rows[0][10] = "."; rows[1][11] = "K"; rows[0][11] = "K"; }
		if (ears === "flat") {
			rows[0] = "............".split("");
			rows[1] = "KK........KK".split("");
			rows[2] = "KKPK....KPKK".split("");
		}
		return rows;
	}

	// Three-quarter head, turned toward the right (the way she faces): the
	// blaze and nose move over, the far eye and far ear get narrower and the
	// near black cheek wider. Same 12 x 11 footprint as the front head.
	const HEAD_34 = [
		".K........K.",
		".KK......KK.",
		"KKPK....KPKK",
		"KKPPKkkKKPKK",
		"KKKKKKKWWKKK",
		"KEEEKKKWWEEK",
		"KEEEKKKWWEEK",
		"kKKKKKWWWWKK",
		"KKKKKWWWNNWK",
		".KKKWWWWwWWK",
		"..KKWWWWWW.."
	];
	// Profile, facing right: both ears up at the back, one almond eye, the
	// white blaze running down the bridge of the nose, pink nose at the tip,
	// white muzzle and chin, black cheek.
	const HEAD_SIDE = [
		"...K...K....",
		"..KPK.KK....",
		"..KPPKKPK...",
		".KKKKKKKKK..",
		"KKKKKKKKKWK.",
		"KKKKKEEEKWWK",
		"kKKKKEEEKWWW",
		"KKKKKKKKWWWN",
		".KKKKKKWWWWW",
		"..KKKKWWWwW.",
		"...KWWWWWW.."
	];

	function headTurned(o, side) {
		const eyes = o.eyes || "open";
		const rows = (side ? HEAD_SIDE : HEAD_34).map(function (r) { return r.split(""); });
		const set = function (r, c, ch) { if (rows[r]) rows[r][c] = ch; };
		// eyes: [row, first col, width]; the pupil sits toward the nose
		const EYES = side ? [[5, 5, 3]] : [[5, 1, 3], [5, 9, 2]];
		const look = o.look == null ? 1 : o.look; // 1/2 toward the nose, -1 back, 0 up
		EYES.forEach(function (ey) {
			const r = ey[0], c0 = ey[1], w = ey[2];
			const fwd = c0 + w - 1, back = c0, mid = c0 + (w > 2 ? 1 : w - 1);
			for (let i = 0; i < w; i++) { set(r, c0 + i, "E"); set(r + 1, c0 + i, "E"); }
			if (eyes === "open") {
				if (look === 0) set(r, mid, "e");
				else if (look < 0) { set(r, back, "e"); set(r + 1, back, "e"); }
				else { set(r, fwd, "e"); set(r + 1, fwd, "e"); }
			} else if (eyes === "wide") {
				// big round pupil with a glint, a rim of green still showing
				set(r, mid, "e"); set(r + 1, mid, "e"); set(r, fwd, "e");
				set(r, mid === back ? fwd : back, "h");
			} else if (eyes === "half") {
				for (let i = 0; i < w; i++) set(r, c0 + i, "l");
				set(r + 1, fwd, "e");
			} else if (eyes === "closed") {
				for (let i = 0; i < w; i++) { set(r, c0 + i, "K"); set(r + 1, c0 + i, "l"); }
			} else if (eyes === "happy") { // ^
				for (let i = 0; i < w; i++) { set(r, c0 + i, i === mid - c0 ? "l" : "K"); set(r + 1, c0 + i, i === mid - c0 ? "K" : "l"); }
			} else if (eyes === "dizzy" || eyes === "squint") { // x / >
				for (let i = 0; i < w; i++) { set(r, c0 + i, i === mid - c0 ? "K" : "l"); set(r + 1, c0 + i, i === mid - c0 ? "l" : (eyes === "dizzy" ? "l" : "K")); }
			}
		});

		const mouth = o.mouth || "closed";
		if (side) {
			if (mouth === "yawn") {
				// jaw drops open: pink inside, fang at the front
				rows[8] = ".KKKKKKWmmmW".split("");
				rows[9] = "..KKKKWWmtm.".split("");
				rows[10] = "...KWWWWWWm.".split("");
				rows.push("....WWWWWW..".split(""));
				set(8, 10, "W");
			} else if (mouth === "tongue") {
				set(9, 10, "t"); set(9, 11, "t"); set(10, 11, "t");
			} else if (mouth === "meow") {
				set(8, 10, "m"); set(8, 11, "m");
			} else if (mouth === "carry") {
				set(8, 9, "m"); set(8, 10, "m"); // jaws closed around something
			}
		} else {
			if (mouth === "yawn") {
				rows[8] = "KKKKWWWNNWWK".split("");
				rows[9] = ".KKWWmmmmWWK".split("");
				rows[10] = "..KWWmttmWW.".split("");
				rows.push("....WWmmWW..".split(""));
				set(9, 5, "W"); set(9, 8, "W");
			} else if (mouth === "tongue") {
				rows[10] = "..KKWWttWW..".split("");
				rows.push("......tt....".split(""));
			} else if (mouth === "meow") {
				rows[9] = ".KKKWWmmWWWK".split("");
				rows[10] = "..KKWWmmWW..".split("");
			} else if (mouth === "carry") {
				set(9, 7, "m"); set(9, 8, "m");
			}
		}

		const ears = o.ears || "up";
		if (side) {
			if (ears === "flat") {
				rows[0] = "............".split("");
				rows[1] = "KK..........".split("");
				rows[2] = ".KPPKKKK....".split("");
			} else if (ears === "twitchL" || ears === "twitchR") {
				rows[0] = "..K.....K...".split(""); // ears flick a pixel apart
			}
		} else {
			if (ears === "twitchL") { set(0, 1, "."); set(1, 0, "K"); set(0, 0, "K"); }
			if (ears === "twitchR") { set(0, 10, "."); set(1, 11, "K"); set(0, 11, "K"); }
			if (ears === "flat") {
				rows[0] = "............".split("");
				rows[1] = "KK........KK".split("");
			}
		}
		return rows;
	}

	// The head in any of five views. o.turn: 0 = facing you, 1 = three
	// quarters toward the way she faces, 2 = profile; -1 / -2 the same,
	// turned back over her shoulder (mirrored).
	function head(g, x, y, o) {
		o = o || {};
		const turn = o.turn | 0;
		let rows;
		if (!turn) rows = headFront(o);
		else {
			const a = Math.min(2, Math.abs(turn));
			const look = o.look == null ? 1 : o.look;
			rows = headTurned(Object.assign({}, o, { look: look === 2 ? 1 : look }), a === 2);
			if (turn < 0) rows = rows.map(function (r) { return r.slice().reverse(); });
		}
		g.stamp(rows.map(function (r) { return r.join(""); }), x, y);
		// where the mouth is, so she can carry things in it (moves as she turns)
		const mx = [6, 8, 10.5][Math.min(2, Math.abs(o.turn | 0))];
		g.mouth = [x + ((o.turn | 0) < 0 ? 12 - mx : mx), y + (Math.abs(o.turn | 0) === 2 ? 8.5 : 9.5)];
		// where the head is and which way it looks, for hats and glasses (events.js)
		g.head = [x, y, o.turn | 0];
	}

	// Side body, 20 x 8, drawn after the photo of Hildegard lying down: a
	// round black saddle over back and flank that reaches down to the belly in
	// the middle, the back rising a little toward the hips, white neck and
	// chest in front and a big round white patch on the hind thigh.
	// Row 0 is the rounded rump above the old body line, so the body is
	// placed one row higher than its anchor (BODY_DY).
	const BODY = [
		"....KKKKKKK.........",
		"..KKKKKKKKKKKK......",
		".KKKKkkkkkkkkKKKK...",
		"KKKKKKKKKKKKKKKKKWW.",
		"KKKKKKKKKKKKKKKKWWWW",
		"KKKWWWKKKKKKKKKWWWWW",
		"KKWWWWWKKKKKKKWWWWWW",
		".WWWWWWKKKKKKWWWWWW.",
		"..WWWWWWKKKKWWWWWW.."
	];
	const BODY_DY = -1;

	// --------------------------------------------------------------- tails

	// A procedural tail, so it can sway, twitch and curl smoothly.
	// base: [x, y] in logical coords. angle: radians (0 = right, PI = left,
	// -PI/2 = up). curl: added angle per segment. sway: extra bend at the tip.
	function tailPoints(t) {
		const len = t.len || 11;
		const pts = [];
		let x = t.base[0], y = t.base[1], a = t.angle;
		const seen = {};
		for (let i = 0; i < len; i++) {
			const f = i / len;
			a += (t.curl || 0) + (t.sway || 0) * f * 0.55;
			x += Math.cos(a);
			y += Math.sin(a);
			const key = Math.round(x) + "," + Math.round(y);
			if (!seen[key]) { seen[key] = 1; pts.push([x, y]); }
		}
		return pts;
	}
	function drawTail(g, t) {
		const pts = tailPoints(t);
		const n = pts.length;
		const mine = {};
		const put = function (x, y, c) { g.set(x, y, c); mine[Math.round(x) + "," + Math.round(y)] = 1; };
		const c = t.onTop ? "k" : "K";
		for (let i = 0; i < n; i++) {
			const p = pts[i];
			put(p[0], p[1], c);
			if (i < n - 3) { put(p[0], p[1] + 1, c); put(p[0] + 1, p[1], c); }
		}
		if (t.onTop) {
			// a light seam so the tail reads on top of the black body
			for (let i = 0; i < n; i++) {
				const x = Math.round(pts[i][0]), y = Math.round(pts[i][1]) - 1;
				if (!mine[x + "," + y] && g.get(x, y) === "K") g.set(x, y, "l");
			}
		}
	}

	// --------------------------------------------------------------- poses
	// Each pose fn draws into g and returns the tail anchor and default shape.

	function standLike(g, o) {
		const bob = o.bob || 0;
		const by = 10 + bob + (o.low || 0);
		const legTop = by + 7;
		const ph = o.legs; // [nearHind, farHind, farFront, nearFront]: {dx, lift}
		// far legs first (shaded)
		g.leg(9, legTop, 23 - ph[1].lift, ph[1].dx, "w", true);
		g.leg(22, legTop, 23 - ph[2].lift, ph[2].dx, "w", true);
		if (o.arch) {
			// arched back: the middle of the body rises
			for (let c = 0; c < 20; c++) {
				const dy = -Math.round(o.arch * Math.sin(Math.PI * c / 19));
				for (let r = 0; r < BODY.length; r++) { const ch = BODY[r][c]; if (ch !== ".") g.set(5 + c, by + r + BODY_DY + dy, ch); }
			}
		} else g.stamp(BODY, 5, by + BODY_DY);
		g.leg(6, legTop, 23 - ph[0].lift, ph[0].dx, "W", true);
		g.leg(19, legTop, 23 - ph[3].lift, ph[3].dx, "W", true);
		head(g, 20 + (o.headDx || 0), 1 + bob + (o.headDy || 0) + (o.low || 0), o.head);
		return { base: [6, by + 1] };
	}

	// Turning around while standing: the side body gets narrower (seen more
	// from the front), legs close together, the face turns toward you.
	// o.w: 1 = full side view ... 0.4 = almost facing you.
	function turnStand(g, o) {
		const w = o.w == null ? 0.5 : o.w, cx = 15;
		const m = function (x) { return Math.round(cx + (x - cx) * w); };
		const by = 10, legTop = by + 7;
		g.leg(m(9), legTop, 23, 0, "w", false);
		g.leg(m(22), legTop, 23, 0, "w", false);
		const x0 = m(5), x1 = m(24);
		for (let d = x0; d <= x1; d++) {
			const sc = Math.max(0, Math.min(19, Math.round((d - cx) / w + cx) - 5));
			for (let r = 0; r < BODY.length; r++) {
				let ch = BODY[r][sc];
				// more of the white chest shows as she turns toward you
				if (ch === "K" && r >= 4 && w < 0.7 && d >= m(19)) ch = "W";
				if (ch !== ".") g.set(d, by + r + BODY_DY, ch);
			}
		}
		g.leg(m(6), legTop, 23, 0, "W", false);
		g.leg(m(19), legTop, 23, 0, "W", false);
		// paws
		g.set(m(6) - 1, 23, "W"); g.set(m(19) + 2, 23, "W");
		const t = (w - 0.4) / 0.6;
		head(g, Math.round(lerp(10, 20, t)), 1 + Math.round(1 - t), o.head);
		return { base: [m(6), by + 1] };
	}

	// ---------------------------------------------------------------- gaits
	// The legs are driven by the distance she has walked, in art pixels, so
	// a paw on the floor never slides: while a foot is planted its offset
	// under the hip drops by exactly 1 px for every pixel the body moves.
	// L: art px per full stride cycle (= frames per cycle, one per pixel)
	// A: how far a paw reaches forward/back from under the hip
	// lift: how high a paw is raised in the swing
	// off: when each leg plants, as cycle fraction, in the order
	//      [nearHind, farHind, farFront, nearFront]
	// The planted share of the cycle follows as 2A / L: a long, slow walk
	// (4 beats, always 2-3 paws down), a springy diagonal trot, and a gallop
	// with a moment in the air.
	const GAITS = {
		walk: { L: 10, A: 3, lift: 2, off: [0, 0.5, 0.8, 0.3] },
		trot: { L: 14, A: 3, lift: 2.4, off: [0, 0.5, 0, 0.5] },
		run: { L: 20, A: 4, lift: 3, off: [0, 0.1, 0.6, 0.5] }
	};
	function gaitLeg(gt, u) {
		u = ((u % 1) + 1) % 1;
		const k = u * gt.L, stance = 2 * gt.A;
		if (k <= stance) return { dx: gt.A - Math.round(k), lift: 0, down: true };
		// swing: lift off, sweep forward (fast in the middle), reach and set down
		const s = (k - stance) / (gt.L - stance);
		const e = s * s * (3 - 2 * s);
		return { dx: Math.round(-gt.A + 2 * gt.A * e), lift: Math.round(gt.lift * Math.sin(Math.PI * s)), down: false };
	}
	function gaitLegs(name, u) {
		const gt = GAITS[name];
		return gt.off.map(function (o) { return gaitLeg(gt, u + o); });
	}
	// Body motion that goes with the legs (in whole pixels):
	// walk: steady back and head, like a cat on the prowl;
	// trot: the body rises a pixel while both diagonals swap;
	// run: up in the flight phase, back arched while the legs gather under her.
	function gaitPose(name, u, o) {
		const legs = gaitLegs(name, u);
		const down = legs.filter(function (l) { return l.down; }).length;
		const head = o.head || (name === "run" ? { eyes: "wide" } : undefined);
		if (name === "walk") {
			return { legs: legs, head: head, headDy: o.headDy, low: o.low };
		}
		if (name === "trot") return { legs: legs, head: head, bob: down < 2 ? -1 : 0, headDy: o.headDy, low: o.low };
		// gallop: hinds forward + fronts back = gathered (arched); stretched out otherwise
		const gather = (legs[0].dx + legs[1].dx - legs[2].dx - legs[3].dx) / 4;
		return { legs: legs, head: head, bob: down === 0 ? -1 : 0, arch: gather > 1.5 ? 1 : 0, headDx: 1, headDy: (gather < -1.5 ? 1 : 0) + (o.headDy || 0) };
	}

	const STILL = [{ dx: 0, lift: 0 }, { dx: 0, lift: 0 }, { dx: 0, lift: 0 }, { dx: 0, lift: 0 }];

	// Color of the sitting haunch: black rump and back, a big round white
	// patch on the thigh down to the paw.
	function thighPatch(x, y) {
		const dx = (x - 12.5) / 4.6, dy = (y - 21) / 3.4;
		return dx * dx + dy * dy <= 1 ? "W" : "K";
	}

	function sit(g, o) {
		o = o || {};
		// haunch: black, with the big round white thigh patch from the photo
		g.ellipse(11, 19, 6.5, 4.6, thighPatch);
		// chest / back
		g.ellipse(17, 14.5, 4.6, 6.6, function (x, y) { return x >= 18 || (x >= 17 && y > 15) ? "W" : "K"; });
		g.set(14, 11, "k"); g.set(13, 13, "k");
		// hind paw
		g.stamp(["WWWWW", "WWWWWW"], 13, 22);
		// far front leg, then near
		g.leg(20, 16, 23, 0, "w", true);
		if (o.paw) {
			// raised paw (swat / groom): bend toward the mouth or forward
			const p = o.paw;
			g.leg(18, 16, 17, 0, "W", false);
			const pts = [[19, 17], [20, 16], [21, 15], [22, 14]].concat(p === "high" ? [[23, 12], [24, 11]] : p === "lick" ? [[22, 12], [21, 11]] : [[23, 13]]);
			pts.forEach(function (q) { g.set(q[0], q[1], "W"); g.set(q[0] + 1, q[1], "W"); g.set(q[0], q[1] + 1, "W"); });
		} else {
			g.leg(18, 16, 23, 0, "W", true);
		}
		head(g, 12 + (o.headDx || 0), 0 + (o.headDy || 0), o.head);
		return { base: [6, 21] };
	}

	// Up on the hind legs, front paws on the scratching post (to her right).
	function scratch(g, o) {
		o = o || {};
		const f = o.frame || 0;
		g.ellipse(10.5, 19.5, 5, 4, function (x, y) { return y > 20 && x > 9 ? "W" : "K"; });
		g.ellipse(13.5, 12.5, 4.2, 7.5, function (x, y) { return x >= 15 ? "W" : (x === 11 && y < 12 ? "k" : "K"); });
		g.stamp(["WWWWW", "WWWWWW"], 9, 22);
		// front legs reaching up to the post, alternating
		const a = f ? 0 : 2, b = f ? 2 : 0;
		for (let i = 0; i < 7; i++) {
			g.set(16 + i, 11 - Math.round(i * 0.6) + a, "w"); g.set(16 + i, 12 - Math.round(i * 0.6) + a, "w");
		}
		for (let i = 0; i < 7; i++) {
			g.set(16 + i, 14 - Math.round(i * 0.6) + b, "W"); g.set(16 + i, 15 - Math.round(i * 0.6) + b, "W");
		}
		head(g, 9, -3, o.head || { eyes: "half" });
		return { base: [6, 21], tail: { angle: 3.0, curl: -0.03 } };
	}

	// Sitting, scratching behind the ear with a hind leg.
	function earScratch(g, o) {
		o = o || {};
		const f = o.frame || 0;
		g.ellipse(11, 19, 6.5, 4.6, thighPatch);
		g.ellipse(17, 14.5, 4.6, 6.6, function (x, y) { return x >= 18 || (x >= 17 && y > 15) ? "W" : "K"; });
		g.leg(20, 16, 23, 0, "w", true);
		g.leg(18, 16, 23, 0, "W", true);
		// the hind leg goes up to the ear, flickering
		const pts = [[12, 19], [12, 17], [13, 15], [13, 13], [14, 11], [14, 9], [15, 7 + f]];
		pts.forEach(function (q) { g.set(q[0] - 1, q[1], "w"); g.set(q[0] - 1, q[1] + 1, "w"); g.set(q[0], q[1], "W"); g.set(q[0] + 1, q[1], "W"); g.set(q[0], q[1] + 1, "W"); g.set(q[0] + 1, q[1] + 1, "W"); g.set(q[0] + 2, q[1], "w"); });
		head(g, 14, 2 + f, o.head || { eyes: "closed", ears: f ? "twitchL" : "up" });
		g.stamp(["WWW"], 14 + f, 5 + f);
		return { base: [6, 21] };
	}

	// Lying on the side, stretched out (deep sleep).
	function sprawl(g, o) {
		o = o || {};
		const b = o.breath || 0;
		g.stamp(BODY, 4, 15 - b + BODY_DY);
		for (let x = 5; x < 23; x++) g.set(x, 22, "W");
		// legs stretched out in front, paws a little apart
		g.stamp(["WWWWWW..", "WWWWWWWW", ".......W"], 21, 19);
		g.stamp(["WWWWW", "WWWWWW"], 19, 22);
		g.stamp(["WW", "WWW"], 2, 21);
		head(g, 21, 10 - b, o.head || { eyes: "closed" });
		return { base: [5, 19], tail: { angle: 3.0, curl: -0.02, len: 12 } };
	}

	// Sitting, seen from the front, like the photo: black flanks, white chest
	// down to the belly, white front legs and paws, tail out to the side.
	function sitFront(g, o) {
		o = o || {};
		const b = o.breath || 0;
		// haunches, only a little wider than the head
		g.ellipse(11.5, 19.6, 3.4, 4.0, function (x, y) { return y < 17 && x < 11 ? "k" : "K"; });
		g.ellipse(19.5, 19.6, 3.4, 4.0, function (x, y) { return y < 17 && x > 20 ? "k" : "K"; });
		// torso: black sides, white chest and belly
		g.ellipse(15.5, 15.5 - b * 0.5, 5.0, 7.6 + b * 0.5, function (x, y) {
			const half = y < 12 ? 2.6 : 3.2;
			if (Math.abs(x - 15.5) <= half) return "W";
			return Math.abs(x - 15.5) <= half + 1 && y > 13 ? "w" : "K";
		});
		// hind paws peeking out
		g.stamp(["WW"], 9, 23);
		g.stamp(["WW"], 21, 23);
		// front legs
		const paw = o.paw;
		const kL = paw === "kneadL" ? 2 : 0, kR = paw === "kneadR" ? 2 : 0;
		for (let y = 16; y <= 22; y++) {
			if (paw !== "lick" && paw !== "lift" && y <= 22 - kL) { g.set(13, y, "W"); g.set(14, y, "W"); g.set(15, y, "w"); }
			if (y <= 22 - kR) { g.set(16, y, "w"); g.set(17, y, "W"); g.set(18, y, "W"); }
		}
		if (paw !== "lick" && paw !== "lift") g.stamp(["WWWw"], 12, 23 - kL);
		g.stamp(["wWWW"], 16, 23 - kR);
		head(g, 10, 1 + (o.headDy || 0), Object.assign({ look: 2 }, o.head || {}));
		if (paw === "lift") {
			// in-between: paw on its way up to the mouth
			[[13, 17], [13, 16], [13, 15]].forEach(function (q) { g.set(q[0] - 1, q[1], "w"); g.set(q[0], q[1], "W"); g.set(q[0] + 1, q[1], "W"); g.set(q[0] + 2, q[1], "w"); });
			g.stamp(["wWWWw", ".www."], 12, 13);
		}
		if (paw === "lick") {
			// left paw lifted to the mouth
			const pts = [[13, 17], [13, 16], [13, 15], [13, 14], [13, 13], [13, 12]];
			pts.forEach(function (q) { g.set(q[0] - 1, q[1], "w"); g.set(q[0], q[1], "W"); g.set(q[0] + 1, q[1], "W"); g.set(q[0] + 2, q[1], "w"); });
			g.stamp(["wWWWw", ".www."], 12, 10 + (o.headDy || 0));
		}
		// tail lies close around the side
		return { base: [21, 22], tail: { angle: -0.1, curl: -0.09, len: 8 } };
	}

	function loaf(g, o) {
		o = o || {};
		g.stamp(BODY, 4, 15 + (o.breath || 0) + BODY_DY);
		// like the photo: white front legs stretched out in front, the far
		// one a shade darker, and the white hind paw under the thigh patch
		g.stamp(["wwwwwwwww"], 21, 21);
		g.stamp(["WWWWWWWWW", "WWWWWWWWWW"], 19, 22);
		g.stamp(["WWWWW"], 8, 23);
		head(g, 19, 8 + (o.headDy || 0), o.head);
		return { base: [5, 21] };
	}

	function curl(g, o) {
		o = o || {};
		const b = o.breath || 0;
		g.ellipse(14, 19.2 - b * 0.5, 11, 4.6 + b * 0.5, function (x, y) {
			return (x > 18 && y > 20) ? "W" : (y < 16 && x > 6 && x < 16 ? "k" : "K");
		});
		// head resting on the paws, eyes closed
		head(g, 17, 12.5, o.head || { eyes: "closed", ears: "up" });
		// front paws peeking out
		g.stamp(["WWWWWW"], 19, 23);
		// tail wrapped around the front, drawn over the body
		return { base: [3, 21], tail: { angle: Math.PI * 0.12, curl: -0.012, len: 17, onTop: true, fixed: true } };
	}

	function crouch(g, o) {
		o = o || {};
		const w = o.wiggle || 0; // butt wiggle -1..1
		const by = 14;
		g.leg(9 + w, by + 6, 23, 0, "w", true);
		g.leg(22, by + 6, 23, 1, "w", true);
		g.stamp(BODY, 5 + w, by - (w ? 1 : 0) + BODY_DY);
		g.stamp(["KKKKKK"], 17, by + 2); // keep shoulders low
		g.leg(6 + w, by + 6, 23, 0, "W", true);
		g.leg(19, by + 6, 23, 2, "W", true);
		head(g, 21, 8, o.head || { eyes: "wide", ears: "up" });
		return { base: [6 + w, by] };
	}

	// The side body, sheared column by column: dy(c) moves column c (0 =
	// rump, 19 = chest) up or down, so the back can slope and sag while the
	// tuxedo markings stay where they belong.
	function shearBody(g, x0, y0, dy) {
		for (let c = 0; c < 20; c++) {
			const d = Math.round(dy(c));
			for (let r = 0; r < BODY.length; r++) {
				const ch = BODY[r][c];
				if (ch !== ".") g.set(x0 + c, y0 + r + BODY_DY + d, ch);
			}
		}
	}
	// A limb as a 2 px thick line from (x0, y0) to (x1, y1), with a small
	// bend (elbow) in the middle. Steep limbs are 2 px wide, flat ones 2 px tall.
	function limb(g, x0, y0, x1, y1, c, bend) {
		const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
		const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
		for (let i = 0; i <= n; i++) {
			const t = i / n, k = (bend || 0) * Math.sin(Math.PI * t);
			const x = Math.round(x0 + (x1 - x0) * t + (steep ? k : 0));
			const y = Math.round(y0 + (y1 - y0) * t + (steep ? 0 : k));
			g.set(x, y, c);
			if (steep) g.set(x + 1, y, c); else g.set(x, y + 1, c);
		}
	}
	function smooth01(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

	// Front stretch ("Vorderstrecken"), like a real cat after a nap: the hind
	// paws stay where they are, the front paws slide far forward along the
	// floor, the chest sinks almost to the ground and the bottom stays high,
	// so the back runs steeply down to the shoulders. The head hangs low over
	// the outstretched front legs (yawning, ears back), the tail goes up.
	// amt 0 = standing ... 1 = full stretch. step lifts a hind paw (walking
	// forward out of the stretch), knead spreads one front paw's toes.
	// The whole stretch is drawn up to STRETCH_SHIFT px further back, so the
	// long front legs still fit; the engine moves her forward by as much, so
	// the hind paws stay planted (stretchShift).
	const STRETCH_SHIFT = 4;
	function stretchShift(amt) { return Math.round(STRETCH_SHIFT * smooth01(amt == null ? 1 : amt)); }
	function stretch(g0, o) {
		o = o || {};
		const a = o.amt == null ? 1 : Math.max(0, Math.min(1, o.amt));
		const e = smooth01(a);
		const sh = -stretchShift(a);
		const g = Object.create(g0);
		g.set = function (x, y, c) { g0.set(x + sh, y, c); };
		const x0 = 5 + Math.round(e); // the chest pushes forward a little
		const rump = 10 - Math.round(e); // bottom up
		const sink = 6.5 * e; // chest down
		const dy = function (c) { const u = c / 19; return sink * Math.pow(u, 1.5); };
		// hind legs: straight, feet stay put, a little behind the hips
		const step = o.step || 0;
		const hipY = rump + 7;
		limb(g, 9 + Math.round(e), hipY, 9 - (step === 2 ? -1 : 0), 23 - (step === 2 ? 1 : 0), "w");
		g.set(11 - (step === 2 ? -1 : 0), 23 - (step === 2 ? 1 : 0), "w");
		// front legs: from the shoulders down to paws that slide forward
		const sx = x0 + 15, sy = 17 + Math.round(sink * 0.55);
		const reach = 19.5 + 14.5 * a; // world position (see stretchShift): even, so they can stay planted
		const knead = o.knead || 0;
		limb(g, sx + 3, sy, Math.round(reach) + 2, 22 - (knead === 2 ? 1 : 0), "w", a > 0.4 ? -0.8 : 0);
		g.set(Math.round(reach) + 4, 23 - (knead === 2 ? 1 : 0), "w");
		shearBody(g, x0, rump, dy);
		limb(g, 6 + Math.round(e), hipY, 6 - (step === 1 ? -1 : 0), 23 - (step === 1 ? 1 : 0), "W");
		g.set(8 - (step === 1 ? -1 : 0), 23 - (step === 1 ? 1 : 0), "W");
		limb(g, sx, sy, Math.round(reach), 22 - (knead === 1 ? 1 : 0), "W", a > 0.4 ? -0.8 : 0);
		g.stamp(knead === 1 ? ["W.W"] : ["WWW"], Math.round(reach) + 1, 23 - (knead === 1 ? 1 : 0));
		// head: low over the front legs, chin just above the paws
		head(g, Math.round(lerp(20, x0 + 13, e)), Math.round(lerp(1, 9, e)) + (o.headDy || 0), o.head || { eyes: "closed", ears: "flat" });
		if (g.mouth) g0.mouth = [g.mouth[0] + sh, g.mouth[1]];
		return {
			base: [x0 + 1 + sh, rump + 1],
			tail: { angle: lerp(Math.PI * 1.15, -Math.PI * 0.56, e), curl: lerp(0.12, -0.05, e), len: 12 }
		};
	}

	// Hind stretch ("Hinterstrecken"): she has walked forward out of the
	// front stretch, now stands tall on straight front legs with her head
	// up and pushes one hind leg straight back, paw just off the floor. The
	// back slopes down toward the rump. leg: "near" or "far" (the leg she
	// stretches), shake: the stretched leg trembles a pixel.
	function stretchBack(g, o) {
		o = o || {};
		const a = o.amt == null ? 1 : Math.max(0, Math.min(1, o.amt));
		const e = smooth01(a);
		const far = o.leg === "far";
		const by = 10;
		const dy = function (c) { const u = c / 19; return e * (2.5 - 4.5 * u); }; // chest up, rump down
		const hipX = 6, hipY = by + 8 + Math.round(e * 1.5);
		const sh = o.shake ? 1 : 0;
		// stretched leg: from under the hip to far behind her, paw lifted
		const px = Math.round(lerp(hipX, -2, e)), py = Math.round(lerp(23, 21, e)) - sh;
		const stretched = function (c) {
			limb(g, hipX + (far ? 3 : 0), hipY - 1, px + (far ? 1 : 0), py, c, e > 0.3 ? -0.6 : 0);
			g.set(px + (far ? 1 : 0) - 1, py + 1, c); // toes pointing back
		};
		// standing hind leg, a little forward under the body, knee bent
		const standing = function (x, c) { g.leg(x, hipY - 1, 23, Math.round(e * 2), c, true); };
		if (far) stretched("w"); else standing(9, "w");
		g.leg(22, by + 7 - Math.round(e * 2), 23, 0, "w", true);
		shearBody(g, 5, by, dy);
		if (far) standing(6, "W"); else stretched("W");
		g.leg(19, by + 7 - Math.round(e * 2), 23, 0, "W", true);
		head(g, 20 + Math.round(e), 1 - Math.round(e * 2) + (o.headDy || 0), o.head || { eyes: "half" });
		return {
			base: [6, by + 1 + Math.round(e * 2)],
			tail: { angle: lerp(Math.PI * 1.15, -Math.PI * 0.72, e), curl: lerp(0.12, 0.07, e), len: 12 }
		};
	}

	function jump(g, o) {
		o = o || {};
		const up = o.phase === "up";
		const by = 9;
		// front legs reaching forward (horizontal, so drawn by hand)
		const reach = function (x0, y0, c) {
			for (let i = 0; i < 8; i++) { const yy = y0 - Math.floor(i / 3); g.set(x0 + i, yy, c); g.set(x0 + i, yy + 1, c); }
		};
		if (up) {
			g.leg(9, by + 6, 21, -6, "w", false);
			reach(22, by + 5, "w");
		} else {
			g.leg(9, by + 6, 20, -3, "w", false);
			g.leg(22, by + 5, 21, 3, "w", true);
		}
		g.stamp(BODY, 5, by + BODY_DY);
		if (up) {
			g.leg(6, by + 6, 22, -7, "W", false);
			reach(20, by + 6, "W");
		} else {
			g.leg(6, by + 6, 21, -4, "W", false);
			g.leg(19, by + 5, 22, 4, "W", true);
		}
		head(g, 21, up ? 0 : 2, o.head || { eyes: "wide" });
		return { base: [6, by + 1] };
	}

	// Climbing a wall, drawn as if the wall were the ground (row 23) and "up
	// the wall" were to the right; the engine rotates the sprite onto the wall.
	// A climbing cat moves in bounds: gather (hind legs pulled up under the
	// arched back), push (hind legs kick off, body stretches), reach (in the
	// air, front paws stretched up) and grip (front claws hooked in, hind legs
	// hanging and scrabbling).
	function climb(g, o) {
		o = o || {};
		const st = o.stage || "grip";
		// a front leg stretched up the wall, sloping toward it
		const reach = function (x0, y0, n, c) {
			for (let i = 0; i < n; i++) { const yy = y0 + Math.floor(i / 3); g.set(x0 + i, yy, c); g.set(x0 + i, yy + 1, c); }
			g.set(x0 + n, y0 + Math.floor((n - 1) / 3) + 1, c);
		};
		let by, headX, headY, base;
		if (st === "gather") {
			by = 11;
			g.leg(10, by + 6, 23, 4, "w", true);
			g.leg(21, by + 6, 23, 1, "w", true);
			g.stamp(BODY, 6, by + BODY_DY);
			g.stamp(["KKKKKKKK", ".kkkkkk."].reverse(), 10, by - 2); // arched back
			g.leg(8, by + 6, 23, 5, "W", true);
			g.leg(19, by + 6, 23, 2, "W", true);
			headX = 21; headY = 2; base = [7, by + 1];
		} else if (st === "push") {
			by = 10;
			g.leg(8, by + 6, 23, -5, "w", true);
			reach(23, by + 5, 7, "w");
			g.stamp(BODY, 5, by + BODY_DY); g.stamp(BODY, 7, by + BODY_DY);
			g.leg(6, by + 6, 23, -6, "W", false);
			reach(21, by + 6, 8, "W");
			headX = 23; headY = 1; base = [6, by + 1];
		} else if (st === "reach") {
			by = 10;
			g.leg(8, by + 6, 20, -6, "w", false);
			reach(23, by + 4, 8, "w");
			g.stamp(BODY, 5, by + BODY_DY); g.stamp(BODY, 7, by + BODY_DY);
			g.leg(6, by + 6, 21, -7, "W", false);
			reach(21, by + 5, 9, "W");
			headX = 23; headY = 0; base = [6, by + 1];
		} else { // grip
			by = 12;
			const kick = o.kick ? 1 : 0; // hind paws scrabbling for a hold
			g.leg(9, by + 6, 22 - kick, -3 + kick, "w", false);
			g.leg(22, by + 6, 23, 3, "w", true);
			g.stamp(BODY, 5, by + BODY_DY);
			g.leg(6, by + 6, 23 - (1 - kick), -2 - kick, "W", true);
			g.leg(19, by + 6, 23, 3, "W", true);
			headX = 20; headY = 3; base = [6, by + 1];
		}
		head(g, headX, headY, o.head || { eyes: "wide" });
		return { base: base };
	}

	// Eating from a bowl: crouched, shoulders low, head down at the bowl.
	// dip: 0 = muzzle at the rim, 1-2 = deeper in the bowl, -3 = head up chewing.
	function eat(g, o) {
		o = o || {};
		const dip = o.dip || 0;
		const by = 14;
		g.leg(9, by + 6, 23, 0, "w", true);
		g.leg(22, by + 5, 23, 1, "w", true);
		for (let c = 0; c < 20; c++) {
			const dy = Math.max(0, Math.round((c - 11) * 0.3));
			for (let r = 0; r < BODY.length; r++) {
				const ch = BODY[r][c];
				if (ch !== ".") g.set(5 + c, by + r + BODY_DY + dy, ch);
			}
		}
		g.leg(6, by + 6, 23, 0, "W", true);
		g.leg(19, by + 6, 23, 2, "W", true);
		head(g, 22, 12 + dip, o.head || { eyes: "closed" });
		return { base: [6, by + 1] };
	}

	// Sitting up on her haunches like a meerkat, seen from the front, both
	// front paws off the ground. paws: "hold" (in front of the chest, holding
	// something), "up" (both raised high, e.g. lifting a dumbbell or cheering),
	// "left" / "right" (one paw raised to the side, pointing or waving),
	// "strum" (one paw at the chest, one low: air guitar), frame wiggles them.
	function sitUp(g, o) {
		o = o || {};
		const f = o.frame || 0;
		g.ellipse(11.5, 19.8, 3.4, 3.8, function (x, y) { return y < 17 && x < 11 ? "k" : "K"; });
		g.ellipse(19.5, 19.8, 3.4, 3.8, function (x, y) { return y < 17 && x > 20 ? "k" : "K"; });
		g.ellipse(15.5, 14.2, 4.8, 8.4, function (x, y) {
			const half = y < 10 ? 2.4 : 3.1;
			if (Math.abs(x - 15.5) <= half) return "W";
			return Math.abs(x - 15.5) <= half + 1 && y > 12 ? "w" : "K";
		});
		// hind paws stick out in front
		g.stamp(["WWW"], 9, 23);
		g.stamp(["WWW"], 20, 23);
		const p = o.paws || "hold";
		const arm = function (x0, y0, x1, y1, c) { limb(g, x0, y0, x1, y1, c, 0); g.set(x1, y1, "W"); g.set(x1 + 1, y1, "W"); };
		head(g, 10, -1 + (o.headDy || 0), Object.assign({ look: 2 }, o.head || {}));
		if (p === "up") {
			arm(12, 11, 7 - f, 3 + f, "W"); arm(19, 11, 23 + f, 3 + f, "W");
		} else if (p === "left") {
			arm(12, 11, 6, 7 - f, "W"); arm(18, 12, 17, 15, "W");
		} else if (p === "right") {
			arm(19, 11, 25, 7 - f, "W"); arm(13, 12, 14, 15, "W");
		} else if (p === "strum") {
			arm(12, 11, 11, 15, "W"); arm(19, 12, 17, 17 + f, "W");
		} else if (p === "mid") { // halfway between hold and up (lifting)
			arm(12, 11, 9, 8, "W"); arm(19, 11, 21, 8, "W");
		} else { // hold
			arm(12, 11, 13, 14 - f, "W"); arm(19, 11, 18, 14 - f, "W");
		}
		return { base: [21, 22], tail: { angle: -0.1, curl: -0.09, len: 8 } };
	}

	// "Brotlaib-Modus": the perfect loaf, a rectangle with a head on top.
	function brick(g, o) {
		o = o || {};
		for (let y = 13; y <= 23; y++) {
			for (let x = 3; x <= 22; x++) {
				let c = "K";
				if (y === 14 && x > 4 && x < 20) c = "k";
				if (x >= 19 && y >= 15) c = "W"; // white chest in front
				if (y === 23 && x >= 15) c = "W"; // tucked white paws
				g.set(x, y, c);
			}
		}
		head(g, 11, 3 + (o.headDy || 0), o.head);
		return { base: [5, 20], tail: { angle: 0, curl: 0, len: 2, fixed: true } };
	}

	// Rolling over, like a cat in a sunny spot: o.p 0 = lying on her side
	// (belly toward you, legs out in front), 1 = on her back (white belly up,
	// black back on the floor, paws in the air, head upside down), 2 = rolled
	// on over to the other side (back toward you, legs behind her).
	// Everything in between is drawn from the same parts, so the roll can be
	// played in small steps: the belly turns up, the legs swing up and over,
	// the head tips back in quarter turns (pixel exact, no blurry rotation).
	// o.wig -1/0/1 twists her (front and back half wiggling against each
	// other), o.kick 0/1/2 paddles the paws, o.bat raises one front paw.
	function rotRows(rows, k) {
		// k quarter turns clockwise; 2 = upside down (flipped, nose stays in front)
		if (k === 2) return rows.slice().reverse();
		if (k !== 1) return rows;
		const h = rows.length, w = rows[0].length, out = [];
		for (let c = 0; c < w; c++) { let r = ""; for (let y = h - 1; y >= 0; y--) r += rows[y][c] || "."; out.push(r); }
		return out;
	}
	function rollHead(g, x, y, o, k) {
		const scratch = new Grid();
		head(scratch, 0, 0, k ? Object.assign({}, o, { turn: 0 }) : o); // tipped back: face toward you
		const rows = [];
		for (let yy = -1; yy < 13; yy++) { let r = ""; for (let xx = 0; xx < 12; xx++) r += scratch.get(xx, yy) || "."; rows.push(r); }
		while (rows.length && !/[^.]/.test(rows[0])) rows.shift();
		while (rows.length && !/[^.]/.test(rows[rows.length - 1])) rows.pop();
		const rr = rotRows(rows, k);
		g.stamp(rr, x, y - rr.length + 1); // y = bottom row
		g.head = [x, y - rr.length + 1, k === 2 ? 9 : (o.turn | 0)];
		g.mouth = null;
	}
	function roll(g, o) {
		o = o || {};
		const p = Math.max(0, Math.min(2, o.p == null ? 1 : o.p));
		const wig = o.wig || 0, kick = o.kick || 0;
		const up = Math.sin(p * Math.PI / 2); // how far the legs point up
		const behind = p > 1.02; // legs swing over to the far side
		const flip = p >= 0.5 && p < 1.5; // silhouette: round back on the floor
		const x0 = 4, y0 = 15;
		// shoulder / hip: where the legs start
		const sh = [19, 17 - (wig > 0 ? 1 : 0)], hip = [8, 17 - (wig < 0 ? 1 : 0)];
		const k1 = kick === 1 ? 1 : kick === 2 ? -1 : 0;
		// each leg: start, then joint and paw as offsets lying on the side
		// (legs out in front) and on the back (legs up), blended by "up".
		// Front legs: upper arm up, the paw bent over at the wrist. Hind legs:
		// knee up and forward, the foot back up in the air.
		const LEGS = [
			{ s: [sh[0] + 2, sh[1] - 1], j0: [3, 3], p0: [8, 4], j1: [1, -6], p1: [3 + k1, -7 - k1], c: "w" },
			{ s: [hip[0] + 3, hip[1] - 1], j0: [2, 3], p0: [6, 5], j1: [2, -5], p1: [0 - k1, -8 + k1], c: "w" },
			{ s: [sh[0], sh[1]], j0: [3, 4], p0: [9, 5], j1: o.bat ? [2, -8] : [0, -7], p1: o.bat ? [5, -10] : [2 - k1, -8 + k1], c: "W" },
			{ s: [hip[0], hip[1]], j0: [2, 4], p0: [7, 5], j1: [1, -6], p1: [-2 + k1, -9 - k1], c: "W" }
		];
		const legs = function (shade) {
			LEGS.forEach(function (l) {
				const c = shade ? "w" : l.c, yk = behind ? up : 1;
				const at = function (a, b) { const dy = lerp(a[1], b[1], up); return [Math.round(l.s[0] + lerp(a[0], b[0], up)), Math.round(l.s[1] + (dy < 0 ? dy * yk : dy))]; };
				const j = at(l.j0, l.j1), q = at(l.p0, l.p1);
				const lg = new Grid();
				limb(lg, l.s[0], l.s[1], j[0], j[1], c, 0);
				limb(lg, j[0], j[1], q[0], q[1], c, 0);
				lg.set(q[0] + 1, q[1] + 1, c); // round paw
				// a thin line where the leg crosses the white belly, so it reads
				for (let i = 0; i < lg.p.length; i++) {
					if (lg.p[i]) continue;
					const x = i % GW, y = (i / GW) | 0;
					const n = (x > 0 && lg.p[i - 1]) || (x < GW - 1 && lg.p[i + 1]) || (y > 0 && lg.p[i - GW]) || (y < GH - 1 && lg.p[i + GW]);
					if (n && !shade && up > 0.4 && (g.p[i] === "W" || g.p[i] === "w")) g.p[i] = "O";
				}
				for (let i = 0; i < lg.p.length; i++) if (lg.p[i]) g.p[i] = lg.p[i];
			});
		};
		if (behind) legs(true); // behind her body now
		// body: the side body silhouette, belly side up while she is on her back
		for (let c = 0; c < 20; c++) {
			const d = c >= 10 ? (wig > 0 ? -1 : 0) : (wig < 0 ? -1 : 0);
			let top = -1, bot = -1;
			for (let r = 0; r < BODY.length; r++) if (BODY[flip ? BODY.length - 1 - r : r][c] !== ".") { if (top < 0) top = r; bot = r; }
			if (top < 0) continue;
			const h = bot - top + 1;
			for (let r = top; r <= bot; r++) {
				const u = (r - top + 0.5) / h; // 0 top .. 1 bottom
				let ch;
				if (p <= 1) {
					// black back slides from the top to the floor as she turns
					const rimTop = 0.5 * (1 - p), rimBot = 0.55 * p;
					ch = u < rimTop || u > 1 - rimBot ? "K" : "W";
					if (p < 0.5 && c < 3 && u > 0.6) ch = "K"; // rump
				} else {
					const white = 0.45 * (2 - p);
					ch = u < white ? "W" : "K";
					if (ch === "K" && r === top + 1 && c > 2 && c < 16) ch = "k"; // sheen along the back
				}
				// the white chest always shows a little at the front
				if (c >= 17 && u < 0.7 && p <= 1.4) ch = "W";
				g.set(x0 + c, y0 + r - (flip ? 0 : 0) + d + (flip ? -BODY_DY * 0 : 0), ch);
			}
		}
		if (!behind) legs(false);
		// head: upright, tipped back a quarter, upside down
		const k = p < 0.3 ? 0 : p < 0.75 ? 1 : p <= 1.3 ? 2 : p < 1.7 ? 1 : 0;
		const hx = k === 1 ? 21 : 21, hy = 23 - (k === 0 && p > 1 ? 1 : 0);
		rollHead(g, hx + (wig > 0 ? 1 : 0), hy - (k === 0 ? 1 : 0) - (wig > 0 && k === 2 ? 1 : 0), o.head || { eyes: "half" }, k);
		// tail lies out on the floor behind her
		return { base: [5, 21], tail: { angle: Math.PI * 0.98, curl: wig ? 0.04 * wig : 0.02, len: 11, fixed: true } };
	}
	// On her back, belly up, paws in the air (used by some events too).
	// frame 1 kicks the paws.
	function onBack(g, o) {
		o = o || {};
		return roll(g, Object.assign({}, o, { p: 1, kick: o.kick != null ? o.kick : (o.frame ? 1 : 0) }));
	}

	function lerp(a, b, t) { return a + (b - a) * t; }

	const POSES = {
		sitUp: sitUp,
		brick: brick,
		onBack: onBack,
		roll: roll,
		walk: function (g, o) { return standLike(g, gaitPose("walk", o.phase || 0, o)); },
		trot: function (g, o) { return standLike(g, gaitPose("trot", o.phase || 0, o)); },
		run: function (g, o) { return standLike(g, gaitPose("run", o.phase || 0, o)); },
		stand: function (g, o) { return standLike(g, { legs: STILL, head: o.head, low: o.low, headDx: o.headDx, headDy: o.headDy }); },
		// in-between: hind legs folding under, on the way into (or out of) a sit
		squat: function (g, o) { return standLike(g, { legs: [{ dx: 2, lift: 0 }, { dx: 2, lift: 0 }, { dx: 0, lift: 0 }, { dx: 0, lift: 0 }], low: o.low == null ? 2 : o.low, head: o.head, headDy: -1 }); },
		turnStand: turnStand,
		sit: sit,
		sitFront: sitFront,
		scratch: scratch,
		earScratch: earScratch,
		sprawl: sprawl,
		arch: function (g, o) { return standLike(g, { legs: [{ dx: 1, lift: 0 }, { dx: 1, lift: 0 }, { dx: -1, lift: 0 }, { dx: -1, lift: 0 }], arch: o.arch == null ? 4 : o.arch, bob: o.arch == null ? -2 : -Math.round(o.arch / 2), head: o.head || { eyes: "wide", ears: "flat" } }); },
		loaf: loaf,
		curl: curl,
		crouch: crouch,
		stretch: stretch,
		stretchBack: stretchBack,
		jump: jump,
		climb: climb,
		land: function (g, o) { return standLike(g, { legs: [{ dx: -1, lift: 0 }, { dx: -1, lift: 0 }, { dx: 1, lift: 0 }, { dx: 1, lift: 0 }], low: 2, head: o.head }); },
		eat: eat
	};

	// ---------------------------------------------------------- transitions
	// In-between frames played when she changes from one pose to another, so
	// she sits down, lies down or stretches instead of snapping. Keys are pose
	// "families" (walk/trot/run/land count as stand). Each step: [pose, opts, sec].
	// A step's opts are merged over the target pose's head.

	const SQUAT = ["squat", {}, 0.09];
	const SIT_DOWN = ["sit", { headDy: 1 }, 0.08];
	const SIT_TURN = ["sit", { head: { look: 2 } }, 0.1];
	const LOW2 = ["stand", { low: 2 }, 0.06];
	const LOW4 = ["stand", { low: 4, headDy: 1 }, 0.07];
	const LOAF_HI = ["loaf", { headDy: -4 }, 0.08];
	const LOAF_MID = ["loaf", { headDy: -2 }, 0.08];
	const LIE = ["loaf", { headDy: 2, head: { eyes: "half" } }, 0.1];
	const ROLL = function (p, d) { return ["roll", { p: p, head: { eyes: "half" } }, d || 0.08]; };

	const TRANSITIONS = {
		"stand>sit": [SQUAT, SIT_DOWN],
		"sit>stand": [SIT_DOWN, SQUAT],
		"stand>sitFront": [SQUAT, SIT_DOWN, SIT_TURN],
		"sitFront>stand": [SIT_TURN, SIT_DOWN, SQUAT],
		"stand>loaf": [LOW2, LOW4],
		"loaf>stand": [LOW4, LOW2],
		"sit>loaf": [LOAF_HI, LOAF_MID],
		"loaf>sit": [LOAF_MID, LOAF_HI],
		"sitFront>loaf": [SIT_TURN, LOAF_HI, LOAF_MID],
		"loaf>sitFront": [LOAF_MID, LOAF_HI, SIT_TURN],
		"loaf>curl": [["loaf", { headDy: 1, head: { eyes: "closed" } }, 0.12], ["loaf", { headDy: 3, head: { eyes: "closed" } }, 0.12]],
		"curl>loaf": [["loaf", { headDy: 3, head: { eyes: "closed" } }, 0.14], ["loaf", { headDy: 1, head: { eyes: "half" } }, 0.12]],
		"curl>sitFront": [["loaf", { headDy: 2, head: { eyes: "half" } }, 0.14], LOAF_MID, LOAF_HI, SIT_TURN],
		"curl>stand": [["loaf", { headDy: 2, head: { eyes: "half" } }, 0.14], LOW4, LOW2],
		"stand>stretch": [["stretch", { amt: 0.25 }, 0.1], ["stretch", { amt: 0.5 }, 0.1], ["stretch", { amt: 0.75 }, 0.1]],
		"stretch>stand": [["stretch", { amt: 0.75 }, 0.1], ["stretch", { amt: 0.5 }, 0.1], ["stretch", { amt: 0.25 }, 0.1]],
		"stand>stretchBack": [["stretchBack", { amt: 0.33 }, 0.1], ["stretchBack", { amt: 0.66 }, 0.1]],
		"stretchBack>stand": [["stretchBack", { amt: 0.66 }, 0.08], ["stretchBack", { amt: 0.33 }, 0.08]],
		"stretch>stretchBack": [["stretch", { amt: 0.5 }, 0.1], ["stretch", { amt: 0 }, 0.1], ["stretchBack", { amt: 0.5 }, 0.1]],
		"stand>crouch": [LOW2],
		"crouch>stand": [LOW2],
		"sit>crouch": [SQUAT],
		"sitFront>crouch": [SIT_TURN, SQUAT],
		"stand>eat": [["stand", { headDx: 1, headDy: 4 }, 0.1]],
		"eat>stand": [["stand", { headDx: 1, headDy: 4 }, 0.1]],
		"eat>sit": [["stand", { headDx: 1, headDy: 4 }, 0.08], SQUAT, SIT_DOWN],
		"sitFront>sitFront.lick": [["sitFront", { paw: "lift" }, 0.08]],
		"sitFront.lick>sitFront": [["sitFront", { paw: "lift" }, 0.08]],
		"land>sit": [SIT_DOWN],
		"sitFront>sitUp": [["sitFront", { headDy: -1 }, 0.09]],
		"sitUp>sitFront": [["sitFront", { headDy: -1 }, 0.09]],
		"stand>sitUp": [SQUAT, SIT_DOWN, SIT_TURN, ["sitFront", { headDy: -1 }, 0.08]],
		"sitUp>stand": [["sitFront", { headDy: -1 }, 0.08], SIT_TURN, SIT_DOWN, SQUAT],
		"sit>sitUp": [SIT_TURN, ["sitFront", { headDy: -1 }, 0.08]],
		"loaf>brick": [["loaf", { headDy: -1 }, 0.12], ["loaf", { headDy: -2 }, 0.12]],
		"brick>loaf": [["loaf", { headDy: -2 }, 0.12], ["loaf", { headDy: -1 }, 0.12]],
		// lying down on her side, then rolling onto her back (and back up)
		"stand>onBack": [LOW2, LOW4, LIE, ROLL(0, 0.12), ROLL(0.33), ROLL(0.66)],
		"onBack>stand": [ROLL(0.66), ROLL(0.33), ROLL(0, 0.1), LIE, LOW4, LOW2],
		"loaf>onBack": [LIE, ROLL(0, 0.12), ROLL(0.33), ROLL(0.66)],
		"onBack>loaf": [ROLL(0.66), ROLL(0.33), ROLL(0, 0.1), LIE],
		"crouch>onBack": [LOW4, LIE, ROLL(0.33, 0.07), ROLL(0.66, 0.07)],
		"sitFront>onBack": [SIT_TURN, LOAF_HI, LIE, ROLL(0, 0.1), ROLL(0.5)],
		"onBack>sitFront": [ROLL(0.66), ROLL(0.33), ROLL(0, 0.1), LIE, LOAF_MID, LOAF_HI, SIT_TURN],
		"onBack>sit": [ROLL(0.66), ROLL(0.33), ROLL(0, 0.1), LIE, LOAF_MID, LOAF_HI],
		// "roll": on her side (belly toward you) ... on her back; "rollOver":
		// rolled on over to the other side (see family())
		"loaf>roll": [LIE],
		"roll>loaf": [ROLL(0, 0.1), LIE],
		"stand>roll": [LOW2, LOW4, LIE],
		"roll>stand": [ROLL(0, 0.1), LIE, LOW4, LOW2],
		"roll>sitFront": [ROLL(0, 0.1), LIE, LOAF_MID, LOAF_HI, SIT_TURN],
		"rollOver>loaf": [ROLL(2, 0.12), LIE],
		"rollOver>stand": [LIE, LOW4, LOW2],
		"rollOver>sitFront": [LIE, LOAF_MID, LOAF_HI, SIT_TURN],
		"loaf>sprawl": [LIE],
		"sprawl>loaf": [LIE],
		"land>sitFront": [SIT_DOWN, SIT_TURN]
	};

	// Turning around: frames before the flip (old direction) and after it.
	// Head turn is fixed per frame (0 = facing you, 1 = three quarters).
	function turnFrames(fam, fast) {
		const d = fast ? 0.045 : 0.07;
		if (fam === "stand" || fam === "squat" || fam === "land") {
			return {
				pre: [{ name: "turnStand", opts: { w: 0.8, head: { turnFix: 1 } }, d: d }, { name: "turnStand", opts: { w: 0.55, head: { turnFix: 0 } }, d: d }],
				post: [{ name: "turnStand", opts: { w: 0.55, head: { turnFix: 0 } }, d: d }, { name: "turnStand", opts: { w: 0.8, head: { turnFix: 1 } }, d: d }]
			};
		}
		if (fam === "sit") {
			return {
				pre: [{ name: "sit", opts: { head: { turnFix: 1 } }, d: 0.08 }, { name: "sitFront", opts: { head: { turnFix: 0 } }, d: 0.09 }],
				post: [{ name: "sitFront", opts: { head: { turnFix: 0 } }, d: 0.09 }, { name: "sit", opts: { head: { turnFix: 1 } }, d: 0.08 }]
			};
		}
		if (fam === "sitFront") {
			return { pre: [{ name: "sitFront", opts: { head: { turnFix: 0 } }, d: 0.06 }], post: [{ name: "sitFront", opts: { head: { turnFix: 0 } }, d: 0.06 }] };
		}
		return null;
	}

	// Which family a pose belongs to, for looking up transitions.
	function family(name, opts) {
		if (name === "walk" || name === "trot" || name === "run") return "stand";
		if (name === "sitFront" && opts && (opts.paw === "lick" || opts.paw === "lift")) return "sitFront.lick";
		if (name === "roll" && opts) {
			// rolled on over / up on her back / still on her side
			if (opts.p > 1.2) return "rollOver";
			if (opts.p == null || opts.p >= 0.6) return "onBack";
		}
		return name;
	}
	function transition(from, to) {
		const t = TRANSITIONS[from + ">" + to];
		if (t) return t;
		// land counts as stand when nothing more specific is listed
		if (from === "land") return TRANSITIONS["stand>" + to] || null;
		// interrupted while rolling about: get up first
		if (from === "roll" || from === "rollOver" || from === "onBack") return TRANSITIONS[from + ">stand"] || null;
		return null;
	}

	// --------------------------------------------------------------- render

	function hexToRgb(h) {
		h = h.replace("#", "");
		if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
		const n = parseInt(h, 16);
		return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	}

	function Painter(palette) {
		this.setPalette(palette);
		this.cache = new Map();
	}
	Painter.prototype.setPalette = function (palette) {
		const p = Object.assign({}, DEFAULT_PALETTE, palette || {});
		this.rgb = {};
		for (const k in p) this.rgb[k] = hexToRgb(p[k]);
		if (this.cache) this.cache.clear();
	};
	// Build the pixel grid for a pose; tail is procedural.
	Painter.prototype.grid = function (pose, opts, tail) {
		const g = new Grid();
		const fn = POSES[pose] || POSES.stand;
		// draw once in a scratch grid to learn the tail anchor, then tail first, body over it
		const scratch = new Grid();
		const info = fn(scratch, opts || {}) || { base: [6, 12] };
		let t = null;
		if (tail !== false) {
			t = Object.assign({ base: info.base, angle: Math.PI * 1.15, curl: 0.12, len: 11 }, info.tail && info.tail.fixed ? {} : tail || {}, info.tail || {});
			if (info.tail && info.tail.fixed && tail) t.sway = (tail.sway || 0) * 0.3;
		}
		if (t && !t.onTop) drawTail(g, t);
		for (let i = 0; i < scratch.p.length; i++) if (scratch.p[i]) g.p[i] = scratch.p[i];
		if (t && t.onTop) drawTail(g, t);
		g.outline();
		g.mouth = scratch.mouth || null;
		g.head = scratch.head || null;
		return g;
	};
	// Cache key for a pose + head options + tail shape (tail quantized so
	// tiny changes that rasterize the same don't cause redraws).
	Painter.prototype.key = function (pose, opts, tail) {
		let k = pose + "|" + JSON.stringify(opts || {});
		if (tail) k += "|" + Math.round(tail.angle / 0.07) + "," + Math.round((tail.curl || 0) / 0.012) + "," + Math.round((tail.sway || 0) / 0.09) + "," + (tail.len || 11);
		return k;
	};
	Painter.prototype.get = function (pose, opts, tail, makeCanvas) {
		const key = this.key(pose, opts, tail);
		const fr = this.frame(key, pose, opts, tail, makeCanvas);
		return { key: key, frame: fr, px: fr.px, img: fr.img, get canvas() { return fr.canvas; }, mouth: fr.mouth, head: fr.head };
	};
	// Returns a cached frame (1 px per art pixel): its pixels (px), the
	// ImageData to put straight onto a canvas (img), mouth and head anchors.
	// Only pixels are cached, no canvas per frame: a cache miss stays cheap
	// and hundreds of cached frames don't each hold a canvas. A canvas is
	// made only when someone asks for frame.canvas (and then kept).
	Painter.prototype.frame = function (key, pose, opts, tail, makeCanvas) {
		let c = this.cache.get(key);
		if (c) return c;
		const g = this.grid(pose, opts, tail);
		const img = typeof ImageData !== "undefined" ? new ImageData(GW, GH) : { width: GW, height: GH, data: new Uint8ClampedArray(GW * GH * 4) };
		const d = img.data, rgbs = this.rgb;
		for (let i = 0; i < g.p.length; i++) {
			const ch = g.p[i];
			if (!ch) continue;
			const rgb = rgbs[ch] || [255, 0, 255];
			d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = 255;
		}
		c = new Frame(img, g.mouth, g.head, makeCanvas);
		if (this.cache.size > 900) this.cache.delete(this.cache.keys().next().value);
		this.cache.set(key, c);
		return c;
	};
	function Frame(img, mouth, head, makeCanvas) {
		this.img = img;
		this.px = img.data;
		this.mouth = mouth || null;
		this.head = head || null;
		this.make = makeCanvas;
		this.cv = null;
	}
	Object.defineProperty(Frame.prototype, "canvas", {
		get: function () {
			if (!this.cv) {
				const c = this.cv = this.make(GW, GH);
				c.getContext("2d").putImageData(this.img, 0, 0);
				c.px = this.px; c.mouth = this.mouth; c.head = this.head;
			}
			return this.cv;
		}
	});

	const api = {
		GW: GW, GH: GH, OX: OX, OY: OY, FEET_ROW: FEET_ROW,
		DEFAULT_PALETTE: DEFAULT_PALETTE,
		Grid: Grid, Painter: Painter, POSES: POSES, GAITS: GAITS,
		TRANSITIONS: TRANSITIONS, stretchShift: stretchShift, family: family, transition: transition, turnFrames: turnFrames,
		head: head
	};
	if (typeof module !== "undefined" && module.exports) module.exports = api;
	else root.HildegardSprites = api;
})(typeof window !== "undefined" ? window : this);

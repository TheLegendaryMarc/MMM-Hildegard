/* Meow Prime: every thing that turns up in one of Hildegard's events is
 * delivered by "Meow Prime", the cat parcel service, and every time a bit
 * differently: by parachute, drone, scooter courier, pneumatic tube,
 * catapult, stork, a delivery hamster, a ninja on a rope, a UFO or the big
 * Meow Prime van. The styles take turns (a shuffled bag, so the same one
 * does not come twice in a row).
 *
 * Use: create the prop(s) as usual with this.prop(...) right where they
 * should end up, then
 *   yield* this.deliver(prop or [props], opts)   // in an event: waits until it is set down
 *   const d = this.deliverNow(prop or [props], opts) // no waiting: d.landed, opts.onDone
 *   yield* this.deliverWear(this.wear(...), opts) // a hat or held thing flown onto her
 * opts: style (force one), styles (allowed ones), onDone / onLand (called when
 * set down), onGone (carrier has left), noLook (she does not watch it),
 * pose/opts/tail (pose to hold while she waits), dust: false.
 * The props stay invisible until the carrier brings them into the picture;
 * nothing grows out of thin air. Carriers are a few small elements moved
 * with CSS transforms (cheap on a Raspberry Pi 4); they always leave the
 * screen again, even when the event is cut short.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE || !HE.eventArt) return;
	const E = HE.prototype;
	const PAL = HE.EVENT_PAL;
	PAL.Q = PAL.Q || "#1f3266"; // Meow Prime navy
	PAL.J = PAL.J || "#ff9900"; // Meow Prime orange
	const art = HE.eventArt;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
	const easeOut = function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
	const easeIn = function (t) { t = clamp(t, 0, 1); return t * t * t; };
	const easeOut2 = function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };

	const MP = HE.meowPrime = { styles: {} };
	const ALL = MP.ALL = ["chute", "drone", "scooter", "tube", "catapult", "stork", "hamster", "ninja", "ufo", "van"];
	const FLOOR = MP.FLOOR = { scooter: 1, hamster: 1, van: 1 };
	MP.AIR = ALL.filter(function (s) { return !FLOOR[s]; });
	MP.NAME = "Meow Prime";

	// ------------------------------------------------------------- pieces

	// The "Meow Prime" lettering (white on navy with the orange smile
	// underneath). o: x, y (art px inside the sprite), size (font in art px),
	// color, bg (false = no plate), w (art px, centered in it).
	MP.tag = function (S, o) {
		o = o || {};
		const el = document.createElement("div");
		const fs = Math.max(6, Math.round((o.size || 2) * S));
		const bg = o.bg === false ? "transparent" : (o.bg || PAL.Q);
		el.textContent = o.text || MP.NAME;
		el.style.cssText = "position:absolute;left:" + Math.round((o.x || 0) * S) + "px;top:" + Math.round((o.y || 0) * S) + "px;" +
			(o.w ? "width:" + Math.round(o.w * S) + "px;text-align:center;" : "padding:0 " + Math.round(S * 0.6) + "px;") +
			"font:bold " + fs + "px/1.05 Arial,Helvetica,sans-serif;color:" + (o.color || "#fff") + ";background:" + bg + ";" +
			"white-space:nowrap;letter-spacing:-0.02em;border-radius:" + Math.round(S * 0.6) + "px;" +
			(o.smile === false ? "" : "border-bottom:" + Math.max(1, Math.round(S * 0.5)) + "px solid " + PAL.J + ";");
		return el;
	};

	// A carrier sprite: frames (art rows or ready canvases / elements), with
	// an optional tag. Carriers are not tied to the event (keep: true), so
	// they finish their way out even when the event ends early.
	MP.sprite = function (self, frames, o) {
		o = o || {};
		const p = self.prop(frames, Object.assign({ keep: true, layer: "top" }, o));
		if (o.tag) { p.tagEl = MP.tag(self.S, o.tag); p.el.appendChild(p.tagEl); p.tagFlip = 1; }
		p.mp = true;
		return p;
	};

	// A thin string / rope: a 1 px tall bar, hanging from its top; set .sy to its length in px.
	MP.string = function (self, color, layer, width) {
		const S = self.S, w = Math.max(1, Math.round(S * (width || 0.5)));
		const el = document.createElement("div");
		el.style.cssText = "width:" + w + "px;height:1px;background:" + (color || "#d8d8e0");
		const p = MP.sprite(self, el, { w: w, h: 1, ax: w / 2, ay: 0, layer: layer || "top" });
		p.sy = 0.001;
		return p;
	};

	// Pixel lines on a canvas (w, h and lines in art px).
	function lineCanvas(S, w, h, lines, color) {
		const c = document.createElement("canvas");
		c.width = Math.max(1, Math.round(w * S)); c.height = Math.max(1, Math.round(h * S));
		const x = c.getContext("2d");
		x.fillStyle = color || "#d8d8e0";
		const t = Math.max(1, Math.round(S / 2));
		lines.forEach(function (l) {
			const n = Math.max(1, Math.ceil(Math.max(Math.abs(l[2] - l[0]), Math.abs(l[3] - l[1])) * 2));
			for (let i = 0; i <= n; i++) {
				const u = i / n;
				x.fillRect(Math.round(lerp(l[0], l[2], u) * S - t / 2), Math.round(lerp(l[1], l[3], u) * S - t / 2), t, t);
			}
		});
		return c;
	}

	// a little dust cloud where something is set down
	const DUST = [".xx.", "xXXx", "xXXx", ".xx."];
	MP.dust = function (self, x, y, n, dir, size) {
		const S = self.S;
		n = n || 3; size = size || 1;
		for (let i = 0; i < n; i++) {
			const d = dir || (i % 2 ? 1 : -1);
			const p = self.prop(DUST, { x: x + d * rand(0, 3) * S, y: y, scale: Math.max(1, Math.round(S / 2)), op: 0.6, layer: "front", keep: true });
			const vx = d * rand(8, 20) * S * size, vy = -rand(2, 7) * S, life = rand(0.45, 0.75), s0 = rand(0.6, 1);
			p.sx = p.sy = s0;
			p.update = function (q, dt) {
				const t = q.t / life;
				q.x += vx * dt * (1 - t); q.y += vy * dt * (1 - t);
				q.sx = q.sy = s0 + t * 1.1 * size;
				q.op = 0.6 * (1 - t);
				if (t >= 1) this.killProp(q);
			};
		}
	};

	// --------------------------------------------------------------- art
	// All carriers face right; flip = -1 turns them around.

	function canopyRows() {
		const w = 26, rows = [];
		for (let y = 0; y < 8; y++) {
			let r = "";
			const half = [5, 9, 11, 12, 13, 13, 13, 13][y];
			for (let x = 0; x < w; x++) {
				const d = Math.abs(x - 12.5);
				if (d > half) { r += "."; continue; }
				if (y === 7) { r += (x % 5 === 2) ? "." : "Q"; continue; }
				if (y === 6) { r += x >= 6 && x <= 19 ? (x === 6 || x === 19 ? "Q" : "J") : "Q"; continue; }
				if (y === 5 && (x === 5 || x === 19 || x === 20)) { r += "J"; continue; }
				r += (y === 1 && d < 7) ? "B" : "Q";
			}
			rows.push(r);
		}
		return rows;
	}
	const CANOPY = canopyRows();

	const DRONE = [
		["SSSSSSS.........SSSSSSS", "....s.............s....", "....ssQQQQQQQQQQQQss....", ".....QQQQQQQQQQQQQQ.....", ".....QQQQQQQQQQQQQQ.....", "......QQQQQQQQQQQQ......", "......s....Rs....s......"],
		["..SSS.............SSS..", "....s.............s....", "....ssQQQQQQQQQQQQss....", ".....QQQQQQQQQQQQQQ.....", ".....QQQQQQQQQQQQQQ.....", "......QQQQQQQQQQQQ......", "......s....Ds....s......"]
	];

	// scooter courier: an orange cat in a navy cap and jacket
	const SC_TOP = [
		"............QQQQ......",
		"...........QQQQQQJJ...",
		"...........OOOOOO.....",
		"...........OkOOkO.....",
		"...........OOONOO.....",
		"............OOOO...s..",
		"...........QQQQQQ..s..",
		"...........QQQQQQOOs..",
		"...........QQQQQQ..s..",
		"..sssssss..QQQQQQ..s.."
	];
	const SCOOTER = [
		SC_TOP.concat(["..sssssssssRRRRRRRRRR..", ".RRRRRRRRRRRRRRRRRRRR...", "..KK.............KK....", "..KK.............KK...."]),
		SC_TOP.concat(["..sssssssssRRRRRRRRRR..", ".RRRRRRRRRRRRRRRRRRRR...", "..KK.............KK....", "...KK.............KK..."]),
		// waving: paw at the cap
		["............QQQQ.OO...", "...........QQQQQQJJ...", "...........OOOOOO.O....", "...........OkOOkOO.....", "...........OOONOO......", "............OOOO...s..", "...........QQQQQQ..s..", "...........QQQQQQ..s..", "...........QQQQQQ..s..", "..sssssss..QQQQQQ..s..",
			"..sssssssssRRRRRRRRRR..", ".RRRRRRRRRRRRRRRRRRRR...", "..KK.............KK....", "..KK.............KK...."]
	];

	// pneumatic tube: the brass mouth at the bottom end
	const TUBE_RING = ["SsssssssssssssssssssS"];

	// catapult (throws to the right); pivot at art (11, 1) of the base
	const CAT_BASE = [
		"..........dUd...",
		".........dU.Ud..",
		"........dU...Ud.",
		"ddddddddddddddddd",
		"dUUUUUUUUUUUUUUUd",
		".KK...........KK.",
		".KK...........KK."
	];
	const CAT_ARM = ["U...U...........", "UUUUUdddddddddddd", ".UUU............."];

	// stork with a navy cap; beak tip at art (21, 6)
	const STORK = [
		[".......kk.............", "......kWWk............", ".....kWWWWk.......QQ...", "....kWWWWWWk.....QQQQ..", "...WWWWWWWWWW....WWkW..", ".WWWWWWWWWWWWWWWWWWWaa.", "kkWWWWWWWWWWWW.....aaaa", "k...WWWWWWWW...........", "......a..a.............", ".....a..a.............."],
		["......................", "......................", ".................QQ...", "................QQQQ..", "....WWWWWWWWW....WWkW..", ".WWWWWWWWWWWWWWWWWWWaa.", "kkWWWWWWWWWWWWW....aaaa", "k...kWWWWWWWk..........", ".....kWWWWWk..a........", "......kWWk...a........."]
	];

	// delivery hamster with a navy cap
	const HAMSTER = [
		["...QQQ...", "..QQQQQJ.", ".oOOOOOo.", "oOOOOkOON", "oOOOOOOO.", ".OOOOOO..", ".P....P.."],
		["...QQQ...", "..QQQQQJ.", ".oOOOOOo.", "oOOOOkOON", "oOOOOOOO.", ".OOOOOO..", "..P..P..."]
	];
	const SWEAT = [".A.", "AAA", ".A."];

	// ninja courier: black cat with a red headband, holding the rope
	const NINJA = [
		["....k....", "..k.k.k..", "..kkkkk..", "RRRRRRRR.", "..kWkWk.R", "..kkkkk..", "...kkk...", "..kkkkk..", "..kkkkk..", "..k...k.."],
		[".........", "..k...k..", "..kkkkk..", "RRRRRRRR.", "..kkkkk.R", "..kkkkk..", "...kkk...", ".kkkkkkk.", "..kkkkk..", "..k...k.."]
	];

	// UFO with a little green pilot
	const UFO = [
		["........AAAA........", "......AAfAAfAA......", ".....AAAffffAAA.....", "..SSSSSSSSSSSSSSSS..", "SSSSSSSSSSSSSSSSSSSS", "sYsssYsssYsssYsssYss", "..ssssssssssssssss..", "......ssssssss......"],
		["........AAAA........", "......AAfAAfAA......", ".....AAAffffAAA.....", "..SSSSSSSSSSSSSSSS..", "SSSSSSSSSSSSSSSSSSSS", "sssYsssYsssYsssYsssY", "..ssssssssssssssss..", "......ssssssss......"]
	];

	// the Meow Prime van (36 x 20), cab on the right
	function vanRows(w) {
		const rows = [];
		rows.push("..QQQQQQQQQQQQQQQQQQQQQQQQ..........");
		rows.push(".QQQQQQQQQQQQQQQQQQQQQQQQQQ.........");
		for (let i = 0; i < 4; i++) rows.push("QQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAQ...".slice(0, 30) + (i < 3 ? "AAAAAQ" : "QQQQQQ"));
		rows[2] = "QQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAA...";
		rows[3] = "QQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAA..";
		rows[4] = "QQQQQQQQQQQQQQQQQQQQQQQQQQQQQAAAAAQ.";
		rows[5] = "QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ.";
		for (let i = 0; i < 8; i++) rows.push("QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ");
		rows[9] = "QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQY";
		rows.push("sQQQQKKKKQQQQQQQQQQQQQQQQQKKKKQQQQQs");
		rows.push("ssssKKKKKKsssssssssssssssKKKKKKsssss");
		rows.push("....KKSSKK...............KKSSKK.....");
		rows.push(".....KKKK.................KKKK......");
		return rows.map(function (r) { return (r + "....................................").slice(0, w); });
	}
	const VAN = [vanRows(36)];
	VAN.push(VAN[0].map(function (r, y) { return y === 16 ? "....KSKKSK...............KSKKSK....." : r; }));

	// the van courier, walking upright, carrying with both paws
	const COURIER = [
		["..QQQQ...", ".QQQQQQJ.", "..OOOOO..", "..OkOkO..", "..OONOO..", "...OOO...", "..QQQQQ..", ".QQQQQQOO", "..QQJQQ..", "..QQQQQ..", "..QQ.QQ..", "..QQ.QQ..", "..kk.kk.."],
		["..QQQQ...", ".QQQQQQJ.", "..OOOOO..", "..OkOkO..", "..OONOO..", "...OOO...", "..QQQQQ..", ".QQQQQQOO", "..QQJQQ..", "..QQQQQ..", "...QQQ...", "...QQ....", "...kk...."]
	];

	// ------------------------------------------------------------- core

	// where the group of things sits right now (screen box of their targets)
	function box(d) {
		let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
		d.items.forEach(function (it) {
			const p = it.p;
			const L = p.flip < 0 ? it.tx - (p.w - p.ax) : it.tx - p.ax;
			l = Math.min(l, L); r = Math.max(r, L + p.w);
			t = Math.min(t, it.ty - p.ay); b = Math.max(b, it.ty - p.ay + p.h);
		});
		d.B = { l: l, t: t, r: r, b: b, w: r - l, h: b - t, cx: (l + r) / 2 };
		return d.B;
	}

	// put the group so that its bottom middle is at (cx, by)
	function place(d, cx, by, rot, vis) {
		const B = d.B, dx = cx - B.cx, dy = by - B.b;
		const one = d.items.length === 1;
		d.items.forEach(function (it) {
			const p = it.p;
			if (p.dead) return;
			p.x = it.tx + dx; p.y = it.ty + dy;
			p.k = vis == null ? 1 : vis;
			if (one) p.rot = it.rot + (rot || 0);
		});
		d.lx = cx; d.ly = by - B.h / 2;
	}

	function land(d) {
		if (d.landed) return;
		const self = d.self, S = self.S;
		if (d.track) d.track(d);
		box(d);
		place(d, d.B.cx, d.B.b, 0, 1);
		d.landed = true;
		d.items.forEach(function (it) {
			const p = it.p;
			p.update = it.upd; p.fall = it.fall; p.rot = it.rot; p.k = 1;
		});
		if (d.o.dust !== false && !d.track) {
			const big = d.big || 1;
			MP.dust(self, d.B.l + 1 * S, d.B.b, 2, -1, big);
			MP.dust(self, d.B.r - 1 * S, d.B.b, 2, 1, big);
		}
		// a little squash as it settles (single things)
		if (d.items.length === 1 && !d.track && d.o.wobble !== false) {
			const p = d.items[0].p, sx = d.items[0].sx, sy = d.items[0].sy;
			d.wob = { p: p, t: 0, sx: sx, sy: sy };
		}
		if (d.o.onLand) d.o.onLand.call(self, d);
		if (d.o.onDone) d.o.onDone.call(self, d);
	}

	// pick the next style: a shuffled bag, so every style comes around
	function pickStyle(self, d, o) {
		if (o.style && MP.styles[o.style]) return o.style;
		const S = self.S;
		const onFloor = !d.track && Math.abs(d.B.b - self.floorY) < 3 * S;
		let list = (o.styles || ALL).filter(function (s) { return MP.styles[s] && (onFloor || !FLOOR[s]); });
		// the big van is for things on the floor with some room
		if (!list.length) list = ["drone"];
		for (let pass = 0; pass < 2; pass++) {
			const bag = self._mpBag || [];
			for (let i = 0; i < bag.length; i++) {
				if (list.indexOf(bag[i]) >= 0) { const s = bag.splice(i, 1)[0]; self._mpLast = s; return s; }
			}
			const nb = ALL.slice();
			for (let i = nb.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = nb[i]; nb[i] = nb[j]; nb[j] = tmp; }
			if (nb[0] === self._mpLast) nb.push(nb.shift());
			self._mpBag = nb;
		}
		return list[Math.floor(Math.random() * list.length)];
	}

	// Start a delivery without waiting. Returns d with d.landed / d.gone.
	E.deliverNow = function (items, o) {
		o = o || {};
		if (!Array.isArray(items)) items = [items];
		items = items.filter(function (p) { return p && !p.dead; });
		const self = this;
		const d = { self: this, o: o, items: [], t: 0, landed: false, gone: false, track: o.track || null };
		if (!items.length || !this.props) {
			d.landed = d.gone = true;
			if (o.onLand) o.onLand.call(this, d);
			if (o.onDone) o.onDone.call(this, d);
			return d;
		}
		items.forEach(function (p) {
			d.items.push({ p: p, upd: p.update, fall: p.fall, rot: p.rot || 0, sx: p.sx, sy: p.sy, tx: p.x, ty: p.y });
			p.update = null; p.fall = false; p.fadeIn = 0; p.k = 0; p.vx = p.vy = 0;
		});
		if (d.track) d.track(d);
		box(d);
		d.style = pickStyle(this, d, o);
		d.big = clamp(d.B.w / (14 * this.S), 0.8, 1.8);
		const step = MP.styles[d.style](this, d);
		const drv = this.prop(document.createElement("div"), { w: 1, h: 1, keep: true });
		drv.update = function (q, dt) {
			d.t += dt;
			if (d.track && !d.landed) { d.track(d); box(d); }
			let gone = false;
			try { gone = step.call(self, dt, d.t); } catch (e) { gone = true; if (root.console) console.error("Meow Prime", e); }
			// lettering on a turned-around carrier is turned back, so it stays readable
			(d.carriers || []).forEach(function (c) {
				if (!c.tagEl) return;
				const f = c.flip < 0 ? -1 : 1;
				if (f !== c.tagFlip) { c.tagFlip = f; c.tagEl.style.transform = f < 0 ? "scaleX(-1)" : ""; }
			});
			if (d.wob) {
				const w = d.wob;
				w.t += dt;
				const u = Math.min(1, w.t / 0.45), a = Math.sin(u * Math.PI * 2.5) * (1 - u) * 0.16;
				if (!w.p.dead) { w.p.sy = w.sy * (1 - a); w.p.sx = w.sx * (1 + a * 0.7); }
				if (u >= 1) { if (!w.p.dead) { w.p.sx = w.sx; w.p.sy = w.sy; } d.wob = null; }
			}
			// safety net: never hang around forever
			if (d.t > 30) gone = true;
			if (gone) {
				if (!d.landed) land(d);
				(d.carriers || []).forEach(function (c) { if (!c.dead && !c.dying) self.killProp(c, 0.4); });
				d.gone = true;
				this.killProp(q);
				if (o.onGone) o.onGone.call(self, d);
			}
		};
		return d;
	};

	// In an event: deliver and wait until it is set down. She watches it come.
	E.deliver = function* (items, o) {
		o = o || {};
		if (o.pose) this.setPose(o.pose, o.opts || {}, o.tail || "up");
		const d = this.deliverNow(items, o);
		const look = { x: d.lx || this.cat.x, y: d.ly || this.cat.y, dead: false, kind: "look" };
		const prev = this.huntTarget;
		if (!o.noLook) this.huntTarget = look;
		let w = 0;
		while (!d.landed && w < 25) {
			look.x = d.lx != null ? d.lx : look.x;
			look.y = d.ly != null ? d.ly : look.y;
			w += (yield) || 0.016;
		}
		if (this.huntTarget === look) this.huntTarget = prev && !prev.dead ? prev : null;
		return d;
	};

	// Where a worn / held thing (this.wear) sits on the screen right now.
	function wearSpot(self, p) {
		const S = self.S, c = self.cat;
		const xf = self.catXf || { fx: c.facing, rot: 0 };
		const es = self.edgeShift || [0, 0];
		let lx, ly, cv;
		if (p.views) {
			const h = self.headLocal;
			if (!h) return null;
			const v = p.views[clamp(h[2] | 0, -2, 2)];
			cv = v.canvas; lx = h[0] + v.dx; ly = h[1] + v.dy;
		} else {
			cv = p.frames[p.frame] || p.frames[0];
			lx = p.at[0]; ly = p.at[1];
		}
		const a = xf.rot / 57.2958, cs = Math.cos(a), sn = Math.sin(a);
		const fx = p.noFlip ? Math.abs(xf.fx) : xf.fx;
		let ox = (lx - 16) * S * xf.fx, oy = (ly - 24) * S * c.sy;
		if (!p.views) { ox -= p.ax * fx; oy -= p.ay * c.sy; }
		return { cv: cv, x: c.x + es[0] + ox * cs - oy * sn, y: c.y + es[1] + ox * sn + oy * cs, fx: fx };
	}

	// Fly a hat / glasses / held thing (or a list of them) in and put it on her.
	E.deliverWear = function* (wps, o) {
		o = o || {};
		const self = this;
		wps = (Array.isArray(wps) ? wps : [wps]).filter(function (p) { return p && !p.dead; });
		if (!wps.length) return null;
		wps.forEach(function (wp) { wp.fadeIn = 0; wp.k = 0; });
		let w = 0;
		while (wps.some(function (wp) { return !wearSpot(self, wp); }) && w < 0.5) w += yield;
		const proxies = [];
		wps.forEach(function (wp) {
			const s = wearSpot(self, wp);
			if (!s) { wp.fadeIn = 0.3; return; }
			const cv = document.createElement("canvas");
			cv.width = s.cv.width; cv.height = s.cv.height;
			cv.getContext("2d").drawImage(s.cv, 0, 0);
			const proxy = self.prop(cv, { x: s.x, y: s.y, ax: 0, ay: 0, layer: "front", keep: true });
			proxy.flip = s.fx;
			proxy.wp = wp;
			proxies.push(proxy);
		});
		if (!proxies.length) return null;
		const opts = Object.assign({ styles: MP.AIR }, o, {
			dust: false,
			track: function (d) {
				d.items.forEach(function (it) {
					const q = wearSpot(self, it.p.wp);
					if (!q) return;
					it.tx = q.x; it.ty = q.y;
					it.p.flip = q.fx;
				});
			},
			onLand: function (d) {
				proxies.forEach(function (px) { px.wp.k = 1; self.killProp(px); });
				if (o.onLand) o.onLand.call(self, d);
			}
		});
		return yield* this.deliver(proxies, opts);
	};

	// A toy (makeToy / spawnToy) delivered to (o.x, o.y), default: where it is,
	// on the floor. It is out of play until it is set down.
	E.deliverToyNow = function (toy, o) {
		o = o || {};
		const self = this;
		if (!toy || toy.dead || !toy.frames) return this.deliverNow([], o);
		const tx = o.x != null ? o.x : clamp(toy.x, 20 * this.S, this.W - 20 * this.S);
		const ty = o.y != null ? o.y : this.floorY;
		const src = toy.frames[0];
		const cv = document.createElement("canvas");
		cv.width = src.width; cv.height = src.height;
		cv.getContext("2d").drawImage(src, 0, 0);
		const proxy = this.prop(cv, { x: tx, y: ty, keep: true });
		const i = this.toys.indexOf(toy);
		if (i >= 0) this.toys.splice(i, 1);
		if (toy.el) toy.el.style.visibility = "hidden";
		toy.x = tx; toy.y = ty; toy.vx = toy.vy = 0;
		return this.deliverNow(proxy, Object.assign({}, o, {
			onLand: function (d) {
				self.killProp(proxy);
				if (!toy.dead) {
					toy.x = tx; toy.y = ty; toy.vx = toy.vy = 0; toy.surf = null;
					if (toy.el) toy.el.style.visibility = "";
					if (self.toys.indexOf(toy) < 0) self.toys.push(toy);
				}
				if (o.onLand) o.onLand.call(self, d);
			},
			onDone: null
		}));
	};
	E.deliverToy = function* (toy, o) {
		if (o && o.pose) this.setPose(o.pose, o.opts || {}, o.tail || "up");
		const d = this.deliverToyNow(toy, o);
		const look = { x: toy.x, y: toy.y, dead: false, kind: "look" };
		const prev = this.huntTarget;
		if (!(o && o.noLook)) this.huntTarget = look;
		let w = 0;
		while (!d.landed && w < 25) { if (d.lx != null) { look.x = d.lx; look.y = d.ly; } w += (yield) || 0.016; }
		if (this.huntTarget === look) this.huntTarget = prev && !prev.dead ? prev : null;
		return d;
	};

	// --------------------------------------------------------------- styles
	// Each style: function (self, d) -> step(dt, t), called every frame;
	// it moves the carriers and the things (place), calls land(d) when they
	// are set down and returns true once every carrier has left.

	function track(d, list) { d.carriers = (d.carriers || []).concat(list); }
	function gone(self, list) { list.forEach(function (c) { self.killProp(c); }); return true; }
	function sideIn(self, d, nearer) {
		if (nearer) return d.B.cx < self.W / 2 ? -1 : 1;
		return Math.random() < 0.5 ? -1 : 1;
	}

	// 1. Parachute: drifts down from the sky, swinging, the chute folds away.
	MP.styles.chute = function (self, d) {
		const S = self.S, B = d.B;
		const L = 9;
		const iw = Math.max(4, Math.round(B.w / S)), cw = Math.max(26, iw + 2);
		const il = (cw - iw) / 2, cl = (cw - 26) / 2;
		const strings = MP.sprite(self, lineCanvas(S, cw, L, [
			[cl + 2, 0, il + 0.5, L], [cl + 8, 0, il + iw * 0.35, L], [cl + 18, 0, il + iw * 0.65, L], [cl + 24, 0, il + iw - 0.5, L]
		], "#e0e0e8"), { ax: cw * S / 2, ay: L * S });
		const can = MP.sprite(self, CANOPY, { ax: 13 * S, ay: 8 * S, tag: { x: 6, y: 2, w: 14, size: 2.2, bg: false, smile: false } });
		track(d, [strings, can]);
		const T = clamp((B.b + 30 * S) / (60 * S), 1.8, 3.4);
		const drift = rand(-35, 35) * S, ph = rand(0, 6);
		let after = 0;
		return function (dt, t) {
			let cx, by, rot;
			if (!d.landed) {
				const u = Math.min(1, t / T);
				const k = 1 - Math.pow(1 - u, 1.7);
				cx = B.cx + drift * (1 - ease(u)) + Math.sin(t * 1.8 + ph) * 5 * S * (1 - u);
				by = lerp(-2 * S, B.b, k);
				rot = Math.sin(t * 2.6 + ph) * 9 * (1 - u);
				place(d, cx, by, 0, 1);
				if (u >= 1) land(d);
			} else {
				after += dt;
				cx = B.cx; by = B.b; rot = 0;
			}
			const topY = by - B.h, a = rot / 57.2958;
			strings.x = cx; strings.y = topY; strings.rot = rot;
			can.x = cx + Math.sin(a) * L * S; can.y = topY - Math.cos(a) * L * S; can.rot = rot;
			if (d.landed) {
				const u = Math.min(1, after / 0.9);
				can.x += easeOut(u) * 8 * S; can.y += easeIn(u) * (L + 4) * S;
				can.sy = 1 - 0.7 * ease(u); can.rot = 25 * ease(u);
				can.op = strings.op = 1 - ease(u);
				if (u >= 1) return gone(self, [strings, can]);
			}
			return false;
		};
	};

	// 2. Drone: buzzes in, lowers it on a string, buzzes off.
	MP.styles.drone = function (self, d) {
		const S = self.S, B = d.B, W = self.W;
		const side = sideIn(self, d), dir = -side;
		const dr = MP.sprite(self, DRONE, { tag: { x: 6.5, y: 2.6, w: 11, size: 1.6, bg: false, smile: false } });
		const str = MP.string(self, "#d8d8e0");
		track(d, [dr, str]);
		const cruise = Math.min(clamp(B.t - 30 * S, 10 * S, self.H), B.t - 3 * S);
		const x0 = side < 0 ? -16 * S - B.w / 2 : W + 16 * S + B.w / 2;
		const x2 = side < 0 ? W + 20 * S + B.w / 2 : -20 * S - B.w / 2;
		const Tin = clamp(Math.abs(B.cx - x0) / (110 * S), 1.3, 2.4), Tl = 0.9;
		let ph = "in", pt = 0, Ls = 3 * S, dx = x0, dy = cruise;
		const Lend = B.t - cruise;
		return function (dt, t) {
			pt += dt;
			dr.frame = Math.floor(t * 22) % 2;
			let swing = 0;
			if (ph === "in") {
				const u = Math.min(1, pt / Tin);
				dx = lerp(x0, B.cx, ease(u));
				dy = cruise + Math.sin(t * 5) * 0.8 * S;
				dr.rot = dir * Math.sin(Math.PI * u) * 12;
				swing = -dir * Math.sin(Math.PI * u) * 3 * S;
				if (u >= 1) { ph = "lower"; pt = 0; }
			} else if (ph === "lower") {
				const u = Math.min(1, pt / Tl);
				Ls = lerp(3 * S, Lend, ease(u));
				dy = cruise + Math.sin(t * 5) * 0.5 * S * (1 - u);
				dr.rot *= 0.9;
				if (u >= 1) { land(d); ph = "wait"; pt = 0; }
			} else if (ph === "wait") {
				if (pt > 0.3) { ph = "up"; pt = 0; }
			} else if (ph === "up") {
				const u = Math.min(1, pt / 0.4);
				Ls = lerp(Lend, 0, ease(u));
				if (u >= 1) { ph = "out"; pt = 0; }
			} else {
				const u = Math.min(1, pt / 1.3);
				dx = lerp(B.cx, x2, easeIn(u));
				dy = lerp(cruise, -12 * S, easeIn(u));
				dr.rot = dir * easeIn(u) * 14;
				if (u >= 1) return gone(self, [dr, str]);
			}
			dr.x = dx; dr.y = dy;
			str.x = dx; str.y = dy; str.sy = Math.max(0.001, Ls);
			if (!d.landed) place(d, dx + swing, dy + Ls + B.h, 0, 1);
			return false;
		};
	};

	// 3. Scooter courier: rides in with it on the rack, tosses it into place,
	// tips the cap and rides off.
	MP.styles.scooter = function (self, d) {
		const S = self.S, B = d.B, W = self.W, fy = self.floorY;
		const side = sideIn(self, d, true), dir = -side;
		const sc = MP.sprite(self, SCOOTER, { layer: "back", tag: { x: 3, y: 7.2, size: 1.5, smile: false } });
		sc.flip = dir;
		track(d, [sc]);
		const x0 = side < 0 ? -14 * S - B.w : W + 14 * S + B.w;
		const xs = B.cx + dir * (B.w / 2 + 13 * S);
		const T = clamp(Math.abs(xs - x0) / (75 * S), 1.2, 3);
		const rack = function () { return { x: sc.x - dir * (5.5 * S + Math.max(0, B.w / 2 - 3.5 * S)), y: sc.y - 5 * S }; };
		let ph = "in", pt = 0, dist = 0, last = x0, hop = null;
		sc.x = x0; sc.y = fy;
		return function (dt, t) {
			pt += dt;
			if (ph === "in") {
				const u = Math.min(1, pt / T);
				sc.x = lerp(x0, xs, easeOut2(u));
				sc.rot = u > 0.8 ? dir * Math.sin((u - 0.8) / 0.2 * Math.PI) * 5 : 0;
				if (u >= 1) { ph = "toss"; pt = 0; const r = rack(); hop = { x: r.x, y: r.y }; }
			} else if (ph === "toss") {
				const u = Math.min(1, pt / 0.6);
				const h = 14 * S;
				place(d, lerp(hop.x, B.cx, u), lerp(hop.y, B.b, u) - h * 4 * u * (1 - u), dir * -360 * ease(u) * (B.w < 20 * S ? 1 : 0), 1);
				if (u >= 1) { land(d); ph = "wave"; pt = 0; sc.frame = 2; }
			} else if (ph === "wave") {
				if (pt > 0.7) { sc.frame = 0; ph = "turn"; pt = 0; }
			} else if (ph === "turn") {
				const u = Math.min(1, pt / 0.3);
				sc.flip = dir * Math.cos(u * Math.PI) || 0.001;
				if (u >= 1) { sc.flip = -dir; ph = "out"; pt = 0; }
			} else {
				const u = Math.min(1, pt / 1.4);
				sc.x = lerp(xs, x0, easeIn(u));
				if (u >= 1) return gone(self, [sc]);
			}
			dist += Math.abs(sc.x - last); last = sc.x;
			if (ph === "in" || ph === "out") sc.frame = Math.floor(dist / (2 * S)) % 2;
			if (ph === "in") { const r = rack(); place(d, r.x, r.y - (sc.frame ? 0.5 * S : 0), 0, 1); }
			return false;
		};
	};

	// 4. Pneumatic tube: a glass tube comes down, whoosh, plop, back up.
	MP.styles.tube = function (self, d) {
		const S = self.S, B = d.B;
		const tw = Math.round(B.w + 6 * S);
		const tubeEl = document.createElement("div");
		const bw = Math.max(1, Math.round(S * 0.75));
		tubeEl.style.cssText = "width:" + tw + "px;height:1px;box-sizing:border-box;border-left:" + bw + "px solid rgba(190,238,255,.9);border-right:" + bw + "px solid rgba(190,238,255,.9);" +
			"background:linear-gradient(90deg,rgba(160,230,255,.10),rgba(160,230,255,.28) 30%,rgba(255,255,255,.22) 40%,rgba(160,230,255,.14))";
		const tube = MP.sprite(self, tubeEl, { w: tw, h: 1, ax: tw / 2, ay: 0 });
		const ringRows = [new Array(Math.round(tw / S) + 3).join("s")];
		ringRows[0] = "S" + ringRows[0].slice(2) + "S";
		const ring = MP.sprite(self, [ringRows], { ax: (ringRows[0].length * S) / 2, ay: 0 });
		const plate = MP.sprite(self, [["."]], { w: 1, h: 1, ax: 0, ay: 0, tag: { x: 0, y: 0, size: 2.2 } });
		track(d, [tube, ring, plate]);
		const tagEl = plate.el.lastChild;
		const pw = tagEl.offsetWidth || 60 * S / 4 * 2, ph0 = tagEl.offsetHeight || 3 * S;
		const end = Math.max(B.t - 4 * S, 8 * S);
		let ph = "plate", pt = 0, len = 0, py = -ph0 - 2 * S;
		const Tshot = 0.3 + (B.b / self.H) * 0.3;
		place(d, B.cx, -2 * S, 0, 1);
		return function (dt) {
			pt += dt;
			if (ph === "plate") {
				const u = Math.min(1, pt / 0.35); py = lerp(-ph0 - 2 * S, 0, easeOut(u));
				if (u >= 1) { ph = "grow"; pt = 0; }
			} else if (ph === "grow") {
				const u = Math.min(1, pt / 0.6); len = end * easeOut(u);
				if (u >= 1) { ph = "rumble"; pt = 0; }
			} else if (ph === "rumble") {
				ring.rot = Math.sin(pt * 60) * 2;
				if (pt > 0.3) { ring.rot = 0; ph = "shot"; pt = 0; }
			} else if (ph === "shot") {
				const u = Math.min(1, pt / Tshot);
				place(d, B.cx, lerp(-2 * S, B.b, easeIn(u)), 0, 1);
				if (u >= 1) { land(d); ph = "wait"; pt = 0; }
			} else if (ph === "wait") {
				if (pt > 0.35) { ph = "shrink"; pt = 0; }
			} else if (ph === "shrink") {
				const u = Math.min(1, pt / 0.5); len = end * (1 - easeIn(u));
				if (u >= 1) { ph = "plateUp"; pt = 0; }
			} else {
				const u = Math.min(1, pt / 0.3); py = lerp(0, -ph0 - 2 * S, easeIn(u));
				if (u >= 1) return gone(self, [tube, ring, plate]);
			}
			tube.x = B.cx; tube.y = py + ph0; tube.sy = Math.max(0.001, len);
			tube.op = len > S ? 1 : len / S;
			ring.x = B.cx; ring.y = py + ph0 + len; ring.op = tube.op;
			plate.x = B.cx - pw / 2; plate.y = py;
			return false;
		};
	};

	// 5. Catapult: rolls in at the screen edge, creak, FLING, it sails in.
	MP.styles.catapult = function (self, d) {
		const S = self.S, B = d.B, W = self.W, fy = self.floorY;
		let side = sideIn(self, d, true);
		const edgeX = function (s) { return s < 0 ? 16 * S : W - 24 * S; };
		if (Math.abs(edgeX(side) - B.cx) < 60 * S) side = -side;
		const dir = -side;
		const base = MP.sprite(self, [CAT_BASE], { layer: "back", tag: { x: 0.5, y: 3.6, size: 1.3, smile: false } });
		const arm = MP.sprite(self, [CAT_ARM], { layer: "back", ax: 16 * S, ay: 1.5 * S });
		base.flip = arm.flip = dir;
		track(d, [base, arm]);
		const xin = edgeX(side), xout = side < 0 ? -16 * S : W + 16 * S;
		let bx = xout, th = -25, ph = "in", pt = 0, fl = null;
		const R = 15.5 * S;
		const pivot = function () { return { x: bx + dir * (11 - 8.5) * S, y: fy - 5.5 * S }; };
		const cup = function () {
			const pv = pivot(), a = th / 57.2958;
			return { x: pv.x - Math.cos(a) * dir * R, y: pv.y - Math.sin(a) * R };
		};
		return function (dt) {
			pt += dt;
			if (ph === "in") {
				const u = Math.min(1, pt / 0.7); bx = lerp(xout, xin, easeOut(u));
				if (u >= 1) { ph = "wind"; pt = 0; }
			} else if (ph === "wind") {
				const u = Math.min(1, pt / 0.45); th = -25 - 12 * ease(u) + Math.sin(pt * 40) * 1.2 * (1 - u);
				if (u >= 1) { ph = "fire"; pt = 0; }
			} else if (ph === "fire") {
				const u = Math.min(1, pt / 0.2); th = lerp(-37, 100, easeIn(u));
				if (th >= 70 && !fl) {
					const c = cup(), dist = Math.abs(B.cx - c.x);
					let h = clamp(dist * 0.35, 30 * S, 90 * S);
					h = Math.min(h, Math.min(c.y, B.b) - B.h - 4 * S);
					fl = { x: c.x, y: c.y, h: Math.max(8 * S, h), T: 0.8 + Math.min(0.8, dist / W), t: 0, spin: d.items.length === 1 && B.w < 24 * S ? dir * 360 * (dist > 120 * S ? 2 : 1) : 0 };
				}
				if (u >= 1) { ph = "settle"; pt = 0; }
			} else if (ph === "settle") {
				const u = Math.min(1, pt / 0.5); th = 100 - 12 * Math.sin(u * Math.PI) * (1 - u) - 10 * ease(u);
				if (u >= 1 && d.landed) { ph = "wait"; pt = 0; }
			} else if (ph === "wait") {
				if (pt > 0.4) { ph = "out"; pt = 0; }
			} else {
				const u = Math.min(1, pt / 0.7); bx = lerp(xin, xout, easeIn(u));
				if (u >= 1) return gone(self, [base, arm]);
			}
			base.x = bx; base.y = fy;
			const pv = pivot(); arm.x = pv.x; arm.y = pv.y; arm.rot = dir * th;
			if (fl && !d.landed) {
				fl.t += dt;
				const u = Math.min(1, fl.t / fl.T);
				place(d, lerp(fl.x, B.cx, u), lerp(fl.y, B.b, u) - fl.h * 4 * u * (1 - u), fl.spin * easeOut2(u), 1);
				if (u >= 1) { d.big = Math.max(d.big, 1.4); land(d); }
			} else if (!fl) {
				const c = cup(); place(d, c.x, c.y, 0, 1);
			}
			return false;
		};
	};

	// 6. Stork: flies in with the bundle in its beak and lets go above the spot.
	MP.styles.stork = function (self, d) {
		const S = self.S, B = d.B, W = self.W;
		const side = sideIn(self, d), dir = -side;
		const st = MP.sprite(self, STORK, { tag: { x: 3.5, y: 6.2, size: 1.4, bg: false, color: PAL.Q, smile: false } });
		st.flip = dir;
		const str = MP.string(self, "#e8e0c8");
		track(d, [st, str]);
		const fly = clamp(B.t - 38 * S, 10 * S, self.H);
		const beak = function () { return { x: st.x + dir * 10.5 * S, y: st.y - 4 * S }; };
		const x0 = side < 0 ? -16 * S - B.w : W + 16 * S + B.w;
		const xs = B.cx - dir * 10.5 * S;
		const Tin = clamp(Math.abs(xs - x0) / (100 * S), 1.4, 2.6);
		let ph = "in", pt = 0, vy = 0, fy = 0;
		return function (dt, t) {
			pt += dt;
			st.frame = Math.floor(t * (ph === "in" ? 5 : 7)) % 2;
			if (ph === "in") {
				const u = Math.min(1, pt / Tin);
				st.x = lerp(x0, xs, ease(u)); st.y = fly + Math.sin(t * 4) * 2 * S * (1 - u);
				const b = beak();
				str.x = b.x; str.y = b.y; str.sy = 3 * S;
				place(d, b.x, b.y + 3 * S + B.h, Math.sin(t * 5) * 7, 1);
				if (u >= 1) { ph = "drop"; pt = 0; fy = b.y + 3 * S + B.h; vy = 0; }
			} else {
				if (!d.landed) {
					vy += 450 * S * dt; fy += vy * dt;
					if (fy >= B.b) { d.big = 1.3; land(d); } else place(d, B.cx, fy, 0, 1);
				}
				const u = Math.min(1, pt / 1.6);
				st.x = xs + dir * easeIn(u) * (Math.abs(x0 - xs) + 40 * S);
				st.y = fly - easeIn(u) * (fly + 30 * S);
				const b = beak();
				str.x = b.x; str.y = b.y; str.sy = Math.max(0.001, 3 * S * (1 - u * 3));
				if (u >= 1 && d.landed) return gone(self, [st, str]);
			}
			return false;
		};
	};

	// 7. Delivery hamster: pushes it all the way in (it is much too big),
	// pants, wipes the sweat, scurries off.
	MP.styles.hamster = function (self, d) {
		const S = self.S, B = d.B, W = self.W, fy = self.floorY;
		const side = sideIn(self, d, true), dir = -side;
		const ham = MP.sprite(self, HAMSTER, { layer: "front" });
		ham.flip = dir;
		const pole = MP.sprite(self, [["s", "s", "s", "s", "s", "s", "s", "s"]], { layer: "front", tag: { x: 0.5, y: -0.4, size: 1.3, smile: false } });
		pole.flip = dir;
		track(d, [ham, pole]);
		const cx0 = side < 0 ? -B.w / 2 - 14 * S : W + B.w / 2 + 14 * S;
		const v = Math.max(28 * S, Math.abs(B.cx - cx0) / 3.2);
		let ph = "push", pt = 0, cx = cx0, sweats = 0, dist = 0;
		const hx = function () { return cx - dir * (B.w / 2 + 4.5 * S); };
		return function (dt, t) {
			pt += dt;
			if (ph === "push") {
				cx += dir * v * (0.6 + 0.4 * Math.sin(t * 9)) * dt;
				dist += v * dt;
				ham.frame = Math.floor(dist / (1.5 * S)) % 2;
				const done = dir > 0 ? cx >= B.cx : cx <= B.cx;
				if (done) { cx = B.cx; land(d); ph = "pant"; pt = 0; }
				else place(d, cx, fy, Math.sin(t * 18) * 1.2, 1);
				ham.x = hx(); ham.y = fy;
			} else if (ph === "pant") {
				ham.sy = 1 + Math.sin(pt * 18) * 0.06;
				if (pt > sweats * 0.35 && sweats < 3) {
					sweats++;
					const sw = self.prop(SWEAT, { x: ham.x + dir * 2 * S, y: ham.y - 7 * S, scale: Math.max(1, Math.round(S / 2)), keep: true, layer: "top" });
					const vx = dir * rand(4, 10) * S;
					sw.update = function (q, dt2) { q.x += vx * dt2; q.y -= 6 * S * dt2 - q.t * 20 * S * dt2; q.op = 1 - q.t / 0.8; if (q.t > 0.8) this.killProp(q); };
				}
				if (pt > 1.1) { ham.sy = 1; ph = "turn"; pt = 0; }
			} else if (ph === "turn") {
				const u = Math.min(1, pt / 0.25);
				ham.flip = pole.flip = dir * Math.cos(u * Math.PI) || 0.001;
				if (u >= 1) { ham.flip = pole.flip = -dir; ph = "out"; pt = 0; }
			} else {
				ham.x -= dir * 95 * S * dt;
				dist += 95 * S * dt;
				ham.frame = Math.floor(dist / (1.5 * S)) % 2;
				if (ham.x < -12 * S || ham.x > W + 12 * S) return gone(self, [ham, pole]);
			}
			pole.x = ham.x - ham.flip * 2.5 * S; pole.y = ham.y - 6 * S;
			return false;
		};
	};

	// 8. Ninja courier: abseils down from the top on a rope, sets it down,
	// bows and is gone up the rope.
	MP.styles.ninja = function (self, d) {
		const S = self.S, B = d.B;
		const nj = MP.sprite(self, NINJA, { layer: "top" });
		const rope = MP.string(self, "#8a6a4a", "top", 0.6);
		const plate = MP.sprite(self, [["."]], { w: 1, h: 1, ax: 0, ay: 0, tag: { x: 0, y: 0, size: 2 } });
		track(d, [nj, rope, plate]);
		const tagEl = plate.el.lastChild;
		const pw = tagEl.offsetWidth || 50 * S / 4 * 2, ph0 = tagEl.offsetHeight || 3 * S;
		const Td = 1.3 + (B.b / self.H) * 0.7;
		let ph = "plate", pt = 0, py = -ph0 - 2 * S, ny = -12 * S;
		const nyEnd = B.t - 1 * S;
		return function (dt, t) {
			pt += dt;
			if (ph === "plate") {
				const u = Math.min(1, pt / 0.35); py = lerp(-ph0 - 2 * S, 0, easeOut(u));
				if (u >= 1) { ph = "down"; pt = 0; }
			} else if (ph === "down") {
				const u = Math.min(1, pt / Td);
				ny = lerp(-1 * S - B.h, nyEnd, ease(u));
				nj.rot = Math.sin(t * 4) * 6 * (1 - u);
				if (u >= 1) { land(d); ph = "bow"; pt = 0; nj.frame = 1; nj.rot = 0; }
			} else if (ph === "bow") {
				if (pt > 0.6) { nj.frame = 0; ph = "up"; pt = 0; }
			} else if (ph === "up") {
				const u = Math.min(1, pt / 0.8);
				ny = lerp(nyEnd, -2 * S, easeIn(u));
				if (u >= 1) { ph = "plateUp"; pt = 0; }
			} else {
				const u = Math.min(1, pt / 0.3); py = lerp(0, -ph0 - 2 * S, easeIn(u));
				ny = -2 * S - u * 10 * S;
				if (u >= 1) return gone(self, [nj, rope, plate]);
			}
			nj.x = B.cx; nj.y = ny;
			rope.x = B.cx; rope.y = py + ph0; rope.sy = Math.max(0.001, ny - 9 * S - (py + ph0));
			plate.x = B.cx - pw / 2; plate.y = py;
			if (!d.landed) place(d, B.cx, ny + 1 * S + B.h, nj.rot, 1);
			return false;
		};
	};

	// 9. UFO: hovers in, beams it down, zips off.
	MP.styles.ufo = function (self, d) {
		const S = self.S, B = d.B, W = self.W;
		const side = sideIn(self, d), dir = -side;
		const ufo = MP.sprite(self, UFO, { tag: { x: 3, y: 3.9, w: 14, size: 1.5, bg: false, color: PAL.Q, smile: false } });
		const hy = clamp(B.t - 36 * S, 9 * S, self.H);
		const bh = Math.max(4, Math.round((B.b - hy) / S)), bw2 = Math.max(10, Math.round(B.w / S) + 8);
		const bc = document.createElement("canvas");
		bc.width = bw2 * S; bc.height = bh * S;
		const bx = bc.getContext("2d");
		bx.fillStyle = "rgba(255,240,150,0.32)";
		for (let y = 0; y < bh; y++) {
			const w = Math.round(lerp(8, bw2, y / Math.max(1, bh - 1)));
			bx.fillRect(Math.round((bw2 - w) / 2) * S, y * S, w * S, S);
		}
		const beam = MP.sprite(self, bc, { ax: bc.width / 2, ay: 0, layer: "front" });
		beam.op = 0;
		track(d, [ufo, beam]);
		const x0 = side < 0 ? -14 * S : W + 14 * S, x2 = side < 0 ? W + 20 * S : -20 * S;
		const Tin = clamp(Math.abs(B.cx - x0) / (130 * S), 1.2, 2.2);
		let ph = "in", pt = 0, ux = x0, uy = hy;
		return function (dt, t) {
			pt += dt;
			ufo.frame = Math.floor(t * 8) % 2;
			if (ph === "in") {
				const u = Math.min(1, pt / Tin);
				ux = lerp(x0, B.cx, ease(u)); uy = hy + Math.sin(t * 3) * 2 * S * (1 - u);
				ufo.rot = dir * Math.sin(Math.PI * u) * 10;
				if (u >= 1) { ph = "beam"; pt = 0; ufo.rot = 0; }
			} else if (ph === "beam") {
				const u = Math.min(1, pt / 0.3); beam.op = u;
				if (u >= 1) { ph = "down"; pt = 0; }
			} else if (ph === "down") {
				const u = Math.min(1, pt / 1.4);
				place(d, B.cx, lerp(hy + B.h, B.b, ease(u)), Math.sin(t * 3) * 8 * (1 - u), clamp(u / 0.4, 0, 1));
				ufo.rot = Math.sin(t * 2) * 2;
				if (u >= 1) { land(d); ph = "off"; pt = 0; }
			} else if (ph === "off") {
				const u = Math.min(1, pt / 0.3); beam.op = 1 - u;
				if (u >= 1) { ph = "out"; pt = 0; }
			} else {
				const u = Math.min(1, pt / 0.7);
				ux = lerp(B.cx, x2, easeIn(u)); uy = lerp(hy, -14 * S, easeIn(u));
				ufo.rot = dir * 15 * u;
				if (u >= 1) return gone(self, [ufo, beam]);
			}
			ufo.x = ux; ufo.y = uy;
			beam.x = B.cx; beam.y = hy - 1 * S;
			if (ph === "in" || ph === "beam") place(d, B.cx, hy + B.h, 0, 0);
			return false;
		};
	};

	// 10. The Meow Prime van: drives in, the courier carries it over and sets
	// it down, gets back in, the van backs out (beep, beep).
	MP.styles.van = function (self, d) {
		const S = self.S, B = d.B, W = self.W, fy = self.floorY;
		const side = sideIn(self, d, true), dir = -side;
		const van = MP.sprite(self, VAN, { layer: "back", tag: { x: 3, y: 7.5, size: 2.8 } });
		van.flip = dir;
		const man = MP.sprite(self, COURIER, { layer: "back" });
		man.flip = dir; man.op = 0;
		track(d, [van, man]);
		const front = B.cx - dir * (B.w / 2 + 12 * S);
		const vxs = front - dir * 18 * S;
		const x0 = side < 0 ? -20 * S : W + 20 * S;
		const T = clamp(Math.abs(vxs - x0) / (85 * S), 1.2, 3);
		const door = function () { return vxs + dir * 9 * S; };
		const hand = function () { return man.x + dir * (B.w / 2 + 3 * S); };
		const mEnd = B.cx - dir * (B.w / 2 + 3 * S);
		let ph = "in", pt = 0, dist = 0, last = x0, mx = 0;
		van.x = x0; van.y = fy;
		return function (dt) {
			pt += dt;
			if (ph === "in") {
				const u = Math.min(1, pt / T);
				van.x = lerp(x0, vxs, easeOut2(u));
				if (u >= 1) { ph = "out1"; pt = 0; mx = door(); }
			} else if (ph === "out1") {
				const u = Math.min(1, pt / 0.35);
				man.op = u; man.x = mx; man.y = fy;
				place(d, hand(), fy - 6 * S, 0, u);
				if (u >= 1) { ph = "walk"; pt = 0; }
			} else if (ph === "walk") {
				const Tw = Math.max(0.4, Math.abs(mEnd - mx) / (26 * S));
				const u = Math.min(1, pt / Tw);
				man.x = lerp(mx, mEnd, ease(u));
				man.frame = Math.floor(pt * 6) % 2;
				man.y = fy - (man.frame ? 0.5 * S : 0);
				place(d, hand(), fy - 6 * S - (man.frame ? 0.5 * S : 0), 0, 1);
				if (u >= 1) { ph = "down"; pt = 0; man.frame = 0; man.y = fy; }
			} else if (ph === "down") {
				const u = Math.min(1, pt / 0.35);
				place(d, hand(), fy - 6 * S * (1 - ease(u)), 0, 1);
				man.sy = 1 - 0.12 * Math.sin(u * Math.PI);
				if (u >= 1) { land(d); man.sy = 1; ph = "flip"; pt = 0; }
			} else if (ph === "flip") {
				const u = Math.min(1, pt / 0.25);
				man.flip = dir * Math.cos(u * Math.PI) || 0.001;
				if (u >= 1) { man.flip = -dir; ph = "back"; pt = 0; }
			} else if (ph === "back") {
				const Tw = Math.max(0.4, Math.abs(mEnd - mx) / (30 * S));
				const u = Math.min(1, pt / Tw);
				man.x = lerp(mEnd, mx, ease(u));
				man.frame = Math.floor(pt * 6) % 2;
				man.op = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
				if (u >= 1) { man.op = 0; ph = "wait"; pt = 0; }
			} else if (ph === "wait") {
				if (pt > 0.3) { ph = "rev"; pt = 0; }
			} else {
				const u = Math.min(1, pt / 1.6);
				van.x = lerp(vxs, x0, easeIn(u));
				// beep, beep: the rear light blinks while reversing
				van.rot = Math.sin(pt * 14) * 0.6;
				if (u >= 1) return gone(self, [van, man]);
			}
			dist += Math.abs(van.x - last); last = van.x;
			van.frame = Math.floor(dist / (2 * S)) % 2;
			if (ph === "in") place(d, van.x, fy - 4 * S, 0, 0);
			return false;
		};
	};
})(window);

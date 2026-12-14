/* Hildegard's random events 61-80 (see events.js for the machinery).
 * Every prop fades or slides in and out: nothing pops up. */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE || !HE.addEvent) return;
	const EM = HE.EMOTE;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
	const onFloor = HE.onFloor;

	EM.note = ["..kk", "..k.", "..k.", "kkk.", "kk.."];
	EM.note2 = [".kkkk", ".k..k", ".k..k", "kk.kk", "kk.kk"];
	EM.q = [".YYY.", "Y...Y", "...Y.", "..Y..", ".....", "..Y.."];
	EM.zap = ["..Y", ".Y.", "YYY", ".Y.", "Y.."];

	// Leave the ground for a moment (her y is free while mode is "air").
	function* airborne(self, sec, fn) {
		const c = self.cat;
		const surf = c.surf;
		c.mode = "air";
		self.ev.undo.push(function () { if (c.mode === "air") { c.mode = "ground"; c.rot = 0; const s = self.surfaces[c.surf]; if (s) c.y = s.y; } });
		let e = 0;
		while (e < sec) {
			const dt = yield;
			e += dt * self.cfg.timeScale;
			fn.call(self, Math.min(e, sec), dt);
		}
		c.mode = "ground";
		c.rot = 0;
		const s = self.surfaces[c.surf] || self.surfaces[surf];
		if (s) c.y = s.y;
		self.checkFooting();
	}

	// A styled DOM label (sign, board, card) as a prop element; returns el, w, h.
	function label(self, html, css) {
		const el = document.createElement("div");
		el.innerHTML = html;
		el.style.cssText = "display:inline-block;position:absolute;white-space:nowrap;" + css;
		self.root.appendChild(el);
		const w = el.offsetWidth, h = el.offsetHeight;
		self.root.removeChild(el);
		return { el: el, w: w, h: h };
	}
	HE.label = label;

	// Something flies along a smooth path: from (x0,y0) to (x1,y1) in sec, eased.
	function glide(p, x0, y0, x1, y1, sec, arc, done) {
		p.x = x0; p.y = y0;
		const t0 = p.t;
		p.update = function (q) {
			const t = ease((q.t - t0) / sec);
			q.x = lerp(x0, x1, t);
			q.y = lerp(y0, y1, t) - Math.sin(Math.PI * t) * (arc || 0);
			if (t >= 1) { q.update = null; if (done) done.call(this, q); }
		};
	}

	// A little wobbly note that flies off her head (singing, whistling).
	function flyNote(self, crooked) {
		const S = self.S;
		const h = self.headLocal || [20, 1];
		const m = self.catPoint(h[0] + 8, h[1] + 2);
		const p = self.prop(chance(0.5) ? EM.note : EM.note2, { x: m.x, y: m.y, layer: "top", fadeIn: 0.2, scale: Math.max(2, S - 1) });
		const vx = self.cat.facing * rand(10, 22) * S, vy = -rand(10, 16) * S, wob = crooked ? rand(25, 45) : 8;
		p.update = function (q, dt) {
			q.x += vx * dt; q.y += vy * dt;
			q.rot = Math.sin(q.t * 5) * wob;
			if (crooked) q.x += Math.sin(q.t * 7) * 14 * S * dt;
			q.op = Math.max(0, 1 - q.t / 1.8);
			if (q.t > 1.8) this.killProp(q);
		};
		return p;
	}
	HE.flyNote = flyNote;

	const BIRD = [
		["n.n....", ".nnn...", "..nnnnY", "..nnn..", "...k..."],
		[".......", "..nnn..", "nnnnnnY", "..nnn..", "...k..."]
	];

	// --------------------------------------------------------- 61. Kaffeeklatsch
	// Tea from a tiny cup, little paw spread out, very posh.
	const CUP = [
		["..x.x..", ".x.x...", ".......", "lllll..", "ljpjpll", "lpjpj.l", "lllll..", ".lll...", "sssss.."],
		[".x.x...", "..x.x..", ".......", "lllll..", "ljpjpll", "lpjpj.l", "lllll..", ".lll...", "sssss.."]
	];
	HE.addEvent({
		id: "kaffeeklatsch", n: 61, title: "Kaffeeklatsch",
		weight: function (ctx) { return ctx.hour >= 14 && ctx.hour < 18 ? 1.6 : 0.8; },
		run: function* () {
			const S = this.S;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			const cup = this.wear("tasse", { rows: CUP, at: [16, 15], fadeIn: 0.6 });
			cup.update = function (p) { p.frame = Math.floor(p.t / 0.4) % 2; };
			yield* this.hold(0.8, "sitUp", { paws: "hold", head: { look: 2, eyes: "open" } }, "up");
			this.say("Ein Tässchen?", 1.6);
			yield* this.hold(1.6, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy" } }, "up");
			for (let i = 0; i < 3; i++) {
				// lift the cup with the little paw spread out
				for (let k = 0; k <= 4; k++) { cup.at = [16, lerp(15, 12, k / 4)]; yield* this.hold(0.06, "sitUp", { paws: "right", head: { eyes: "closed" } }, "up"); }
				yield* this.hold(0.7, "sitUp", { paws: "right", head: { eyes: "closed", mouth: "tongue" } }, "up");
				for (let k = 0; k <= 4; k++) { cup.at = [16, lerp(12, 15, k / 4)]; yield* this.hold(0.06, "sitUp", { paws: "hold", head: { eyes: "happy" } }, "up"); }
				if (i === 1) this.say("Köstlich.", 1.4);
				yield* this.hold(1.2, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy" } }, "up");
			}
			this.killProp(cup, 0.6);
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			yield* this.lickLips();
		}
	});

	// ---------------------------------------------------------- 62. Ufo-Entführung
	const UFO = [
		["......SSS......", "....SAAAAAS....", "...SAAAAAAAS...", ".sSSSSSSSSSSSs.", "sSYSSYSSYSSYSSs", ".sssssssssssss.", "....s.....s...."],
		["......SSS......", "....SAAAAAS....", "...SAAAAAAAS...", ".sSSSSSSSSSSSs.", "sSSYSSYSSYSSYSs", ".sssssssssssss.", "....s.....s...."]
	];
	HE.addEvent({
		id: "ufo", n: 62, title: "Ufo-Entführung",
		weight: function (ctx) { return ctx.night ? 1.6 : 0.8; },
		run: function* () {
			const S = this.S, c = this.cat, W = this.W;
			const fromLeft = chance(0.5);
			const hoverY = Math.max(10 * S, c.y - 52 * S);
			const ufo = this.prop(UFO, { x: fromLeft ? -20 * S : W + 20 * S, y: hoverY, layer: "top", fadeIn: 0.4 });
			ufo.update = function (p) { p.frame = Math.floor(p.t / 0.25) % 2; };
			let arrived = false;
			const bob = function (p) { p.frame = Math.floor(p.t / 0.25) % 2; p.y = hoverY + Math.sin(p.t * 2) * 1.5 * S; };
			glide(ufo, ufo.x, hoverY, c.x, hoverY, 2.2, -6 * S, function (p) { arrived = true; p.update = bob; });
			const fly = ufo.update;
			ufo.update = function (p, dt) { fly.call(this, p, dt); if (p.update === ufo.update) p.frame = Math.floor(p.t / 0.25) % 2; };
			this.lookAt(ufo);
			yield* this.hold(0.6, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (!arrived && w < 4) w += yield;
			// the beam: a pale cone that grows down to her
			const bh = Math.max(4, Math.round((c.y - hoverY) / S));
			const rows = [];
			for (let y = 0; y < bh; y++) { const half = 2 + Math.round(y / bh * 6); rows.push(".".repeat(8 - half) + "y".repeat(half * 2) + ".".repeat(8 - half)); }
			const beam = this.prop(rows, { x: c.x, y: hoverY + 4 * S, ay: 0, layer: "back", op: 0.45, fadeIn: 0.6 });
			beam.sy = 0.05;
			beam.update = function (p) { p.sy = Math.min(1, p.sy + 0.04); p.op = 0.35 + Math.sin(p.t * 8) * 0.08; };
			yield* this.hold(0.8, "sit", { head: { eyes: "wide" } }, "puff");
			// up she goes, legs dangling
			const y0 = c.y;
			yield* airborne(this, 2.6, function (e) {
				c.y = y0 - ease(e / 2.6) * 18 * S;
				c.rot = Math.sin(e * 2.2) * 8;
				this.setPose("jump", { phase: "down", head: { eyes: "wide" } }, "puff");
			});
			c.mode = "air";
			this.say("Bliep? ... Nur eine Katze.", 1.8);
			yield* this.hold(1.8, "jump", { phase: "down", head: { eyes: "half" } }, "low");
			// dropped, disappointed
			this.killProp(beam, 0.3);
			let vy = 0;
			yield* airborne(this, 0.5, function (e, dt) {
				vy += 1400 * S / 4 * dt;
				c.y = Math.min(y0, c.y + vy * dt);
				this.setPose("jump", { phase: "down", head: { eyes: "wide" } }, "puff");
			});
			c.sx = 1.12; c.sy = 0.86;
			yield* this.hold(0.25, "land", {}, "up");
			glide(ufo, ufo.x, ufo.y, fromLeft ? W + 30 * S : -30 * S, hoverY - 30 * S, 2, 0, function (p) { this.killProp(p); });
			yield* this.hold(0.6, "sit", { head: { eyes: "half", ears: "flat" } }, "sit");
			this.emoteArt(EM.anger, 1.4);
			yield* this.hold(1.4, "sit", { head: { eyes: "half", ears: "flat" } }, "low");
			this.lookNo();
			yield* this.washFace(1);
		}
	});

	// ---------------------------------------------------------- 63. Vogelscheuche
	// She stands perfectly still until a bird lands on her head.
	HE.addEvent({
		id: "vogelscheuche", n: 63, title: "Vogelscheuche",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			yield* this.hold(0.6, "stand", { head: { eyes: "open" } }, "sit");
			this.say("Ich bin ein Baum.", 1.6);
			yield* this.hold(2.4, "stand", { head: { eyes: "half", look: 2 } }, { angle: 3.05, curl: 0, amp: 0, freq: 0.1 });
			const fromLeft = c.x > this.W / 2;
			const bird = this.prop(BIRD, { x: fromLeft ? -10 * S : this.W + 10 * S, y: c.y - 60 * S, layer: "top", fadeIn: 0.3 });
			bird.flip = fromLeft ? 1 : -1;
			let landed = false;
			const headTop = function () { const h = self.headLocal || [20, 1]; return self.catPoint(h[0] + 6, h[1]); };
			const x0 = bird.x, y0 = bird.y;
			bird.update = function (p) {
				const t = ease(p.t / 3.5), ht = headTop();
				p.x = lerp(x0, ht.x, t); p.y = lerp(y0, ht.y, t) - Math.sin(Math.PI * t) * 12 * S;
				p.frame = t < 0.9 ? Math.floor(p.t * 8) % 2 : 1;
				if (t >= 1) { landed = true; p.update = function (q) { const h2 = headTop(); q.x = h2.x; q.y = h2.y; q.frame = 1; }; }
			};
			while (!landed) yield* this.hold(0.1, "stand", { head: { eyes: "half", look: 2 } });
			yield* this.hold(1.2, "stand", { head: { eyes: "half", look: 2 } });
			this.gazeUp = true;
			yield* this.hold(1.4, "stand", { head: { eyes: "wide" } });
			this.say("...!", 1.2);
			yield* this.hold(1.6, "stand", { head: { eyes: "wide", look: 2 } });
			// a twitch, off it goes
			this.gazeUp = false;
			this.ev.undo.push(function () { self.gazeUp = false; });
			const p0 = { x: bird.x, y: bird.y };
			bird.update = null;
			bird.flip = -bird.flip;
			glide(bird, p0.x, p0.y, fromLeft ? -20 * S : this.W + 20 * S, p0.y - 50 * S, 2.2, 0, function (p) { this.killProp(p); });
			const fl = bird.update;
			bird.update = function (p, dt) { fl.call(this, p, dt); p.frame = Math.floor(p.t * 8) % 2; };
			this.lookAt(bird);
			this.say(pick(["ek ek ek!", "kekeke!"]), 1.4);
			yield* this.hold(1.4, "sit", { head: { eyes: "wide", mouth: "meow" } }, "low", function (t) {
				this.setPose("sit", { head: { eyes: "wide", mouth: Math.floor(t / 0.07) % 2 ? "meow" : "chew" } }, "low");
			});
			this.lookNo();
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------- 64. Zeitlupe
	HE.addEvent({
		id: "zeitlupe", n: 64, title: "Zeitlupe",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 50))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			c.facing = dir;
			yield* this.hold(0.6, "crouch", { wiggle: 0, head: { eyes: "wide" } }, "low", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide" } }, "low");
			});
			this.dim(0.3, 0.8);
			this.say("Z e e e i i i t l u u u p e", 3.6);
			const head = { eyes: "wide", mouth: "meow", ears: null };
			yield* this.jumpArc("floor", c.x + dir * 44 * S, { T: 4, apex: 26 * S, noCrouch: true, head: head, landT: 0.5,
				onFlight: function (t) { head.ears = Math.floor(t * 18) % 2 ? "flat" : null; } });
			this.dim(0, 0.8);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ---------------------------------------------------------- 65. Rückwärtsgang
	const REW = ["k..k..", "kk.kk.", "kkkkkk", "kk.kk.", "k..k.."];
	HE.addEvent({
		id: "rueckwaerts", n: 65, title: "Rückwärtsgang",
		run: function* () {
			const S = this.S, c = this.cat;
			const r = this.surfRange(this.surf());
			if (r[1] - r[0] < 50 * S) { if (!(yield* onFloor(this, 40))) return; }
			const rr = this.surfRange(this.surf());
			const dir = c.x < (rr[0] + rr[1]) / 2 ? 1 : -1;
			const x0 = c.x, x1 = clamp(c.x + dir * 40 * S, rr[0], rr[1]);
			yield* this.walkTo(x1, 12 * S);
			yield* this.hold(0.3, "stand", {}, "up");
			// rewind: the same steps, backwards, a little jerky
			this.emoteArt(REW, 1.6, 0);
			c.facing = dir;
			const sp = 18 * S;
			let e = 0;
			while (Math.abs(c.x - x0) > 1) {
				const dt = yield;
				e += dt;
				const step = Math.min(Math.abs(c.x - x0), sp * dt * (Math.floor(e / 0.18) % 3 === 0 ? 0.4 : 1.2));
				c.x -= dir * step;
				c.dist = ((c.dist || 0) - step / S + 840) % 840;
				this.setPose("walk", { head: { eyes: "wide" } }, "low");
			}
			c.facing = dir;
			yield* this.hold(0.4, "stand", { head: { eyes: "wide" } }, "low");
			for (let i = 0; i < 4; i++) yield* this.hold(0.1, "stand", { head: { turn: i % 2 ? 1 : -1, eyes: "squint" } }, "low");
			this.say("Was war das?", 1.4);
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
		}
	});

	// ------------------------------------------------------- 66. Fitness-Tracker
	HE.addEvent({
		id: "fitness", n: 66, title: "Fitness-Tracker",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const r = this.surfRange(this.surfaces.floor);
			const a = clamp(c.x - 35 * S, r[0], r[1]), b = clamp(c.x + 35 * S, r[0], r[1]);
			let steps = 9900, last = c.dist || 0, shown = -1;
			const self = this;
			const count = function () {
				const d = Math.abs((c.dist || 0) - last);
				last = c.dist || 0;
				steps = Math.min(9999, steps + d * 0.8);
				const n = Math.floor(steps);
				if (n !== shown) { shown = n; self.say(n.toLocaleString("de-DE") + " Schritte", 30); }
			};
			let i = 0;
			while (steps < 9999 && i < 8) {
				i++;
				const to = i % 2 ? b : a;
				yield* this.walkTo(to, 13 * S, function () { count(); return steps >= 9999; });
			}
			// 9.999: not one step more
			yield* this.hold(0.4, "stand", { head: { look: 2, eyes: "wide" } }, "up");
			this.say("9.999", 2);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.say("Morgen.", 1.6);
			yield* this.hold(1.6, "loaf", { head: { look: 2, eyes: "half" } }, "sit");
			this.hush();
		}
	});

	// ------------------------------------------------------------- 67. Malerin
	// She paints with her tail; it turns out to be a fish.
	function paperRows(stage) {
		const w = 18, h = 13, rows = [];
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				let ch = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? "d" : "W";
				const fx = x - 9, fy = y - 6;
				const body = (fx * fx) / 16 + (fy * fy) / 6 <= 1 && fx > -5;
				const tail = fx <= -4 && fx >= -7 && Math.abs(fy) <= (-4 - fx) + 0.5;
				const order = (x * 7 + y * 3) % 5; // paint goes on in strokes
				if ((body || tail) && order < stage) ch = body ? (fx === 2 && fy === -1 ? "k" : (fy > 0 ? "a" : "O")) : "a";
				if (stage >= 5 && fy === 4 && x > 2 && x < 15 && x % 3 === 0) ch = "B"; // water
				r += ch;
			}
			rows.push(r);
		}
		return rows;
	}
	const EASEL_LEGS = ["d.......d", ".d.....d.", "..d...d..", "..d...d..", ".d.....d.", "d.......d"];
	HE.addEvent({
		id: "malerin", n: 67, title: "Malerin",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const ex = c.x + dir * 4 * S;
			const legs = this.prop(EASEL_LEGS, { x: ex, y: this.floorY, layer: "back", fadeIn: 0.6 });
			const paper = this.prop([0, 1, 2, 3, 4, 5].map(paperRows), { x: ex, y: this.floorY - 5 * S, layer: "back", fadeIn: 0.6 });
			// she sits with her back to it; her tail does the painting
			c.facing = -dir;
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit");
			this.say("Kunst!", 1.2);
			for (let s = 1; s <= 5; s++) {
				yield* this.hold(1.1, "sit", { head: { eyes: "closed" } }, { angle: -2.6, curl: 0.1, amp: 0.7, freq: 2.2 });
				paper.frame = s;
			}
			yield* this.hold(0.4, "sit", { head: { eyes: "open" } }, "sit");
			c.facing = dir;
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "up");
			yield* this.hold(1, "sit", { head: { eyes: "wide" } }, "up");
			this.say("Ein Fisch!", 1.4);
			this.emote("heart");
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			this.killProp(paper, 1);
			this.killProp(legs, 1);
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// --------------------------------------------------------- 68. Eingeschnappt
	HE.addEvent({
		id: "eingeschnappt", n: 68, title: "Eingeschnappt",
		run: function* () {
			const S = this.S, c = this.cat;
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.say("Hmpf.", 1.2);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "half", ears: "flat" } }, "sit");
			// turn away from the room
			c.facing = c.x < this.W / 2 ? -1 : 1;
			const away = { turn: -2, eyes: "half", ears: "flat" };
			const dur = rand(30, 45);
			let e = 0;
			while (e < dur) {
				const t = rand(4, 8);
				yield* this.hold(t, "sit", { head: away }, "low");
				e += t;
				// a quick look over the shoulder ... and away again
				yield* this.hold(0.25, "sit", { head: { turn: -1, eyes: "half", ears: "flat" } }, "low");
				yield* this.hold(rand(0.6, 1.1), "sit", { head: { turn: 0, look: 2, eyes: "half", ears: "flat" } }, "low");
				yield* this.hold(0.2, "sit", { head: { turn: -1, eyes: "closed", ears: "flat" } }, "low");
				if (chance(0.4)) this.say("Hmpf!", 1);
				e += 1.4;
			}
			yield* this.hold(0.4, "sit", { head: { turn: -1, eyes: "half" } }, "sit");
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			this.emote("heart");
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// --------------------------------------------------------- 69. Schluckauf
	HE.addEvent({
		id: "schluckauf", n: 69, title: "Schluckauf",
		run: function* () {
			const S = this.S, c = this.cat;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			const n = 5 + Math.floor(rand(0, 4));
			for (let i = 0; i < n; i++) {
				yield* this.hold(rand(0.8, 2), "sitFront", { head: { look: 2, eyes: i > 2 ? "half" : "open" } }, "sit");
				this.say("Hicks!", 0.7);
				const y0 = c.y;
				yield* airborne(this, 0.34, function (e) {
					const t = e / 0.34;
					c.y = y0 - Math.sin(Math.PI * t) * 4 * S;
					c.sy = 1 + Math.sin(Math.PI * t) * 0.08;
					this.setPose("sitFront", { head: { look: 2, eyes: "wide", mouth: "meow" } }, "puff");
				});
				c.sx = 1.06; c.sy = 0.94;
			}
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit");
			this.say("... weg!", 1.2);
			this.emote("heart");
			yield* this.lickLips();
		}
	});

	// ------------------------------------------------------------- 70. Karaoke
	const MIC = ["..ss..", ".ssss.", ".ssss.", "..ss..", "..k...", "..k...", "..k...", "..k...", "..k...", "..k...", "..k...", "..k...", "..k...", ".kkk..", "kkkkk."];
	HE.addEvent({
		id: "karaoke", n: 70, title: "Karaoke",
		weight: function (ctx) { return ctx.hour >= 18 ? 1.5 : 0.8; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 24))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const mic = this.prop(MIC, { x: c.x + dir * 10 * S, y: this.floorY, fadeIn: 0.6 });
			c.facing = dir;
			this.dim(0.3, 1);
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "up");
			yield* this.hold(0.6, "sitUp", { paws: "hold", head: { look: 2, eyes: "open" } }, "up");
			this.say("Miaaau~", 1.4);
			let e = 0, nt = 0;
			yield* this.hold(6, "sitUp", { paws: "up", head: { look: 2 } }, "up", function (t, dt) {
				const k = Math.floor(t / 0.35);
				this.setPose("sitUp", { paws: k % 4 === 3 ? "hold" : "up", frame: k % 2, head: { look: 2, eyes: k % 3 ? "closed" : "happy", mouth: k % 2 ? "meow" : "yawn" } }, "up");
				nt -= dt;
				if (nt <= 0) { nt = rand(0.35, 0.6); flyNote(this, true); }
				if (t > 3 && e === 0) { e = 1; this.say("~ Fiiiisch ~", 1.6); }
			});
			this.dim(0, 1);
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			this.emote("heart");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.killProp(mic, 0.8);
		}
	});

	// ------------------------------------------------------------ 71. Bücherturm
	const BOOKS = [
		["RRRRRRRRRRRRRR", "RWWWWWWWWWWWWR", "RRRRRRRRRRRRRR"],
		["..nnnnnnnnnnn.", "..nWWWWWWWWWn.", "..nnnnnnnnnnn."],
		[".EEEEEEEEEEEE.", ".EWWWWWWWWWWE.", ".EEEEEEEEEEEE."]
	];
	HE.addEvent({
		id: "buecherturm", n: 71, title: "Bücherturm",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const bx = c.x + dir * 20 * S;
			const fy = this.floorY;
			const books = [];
			c.facing = dir;
			yield* this.hold(0.5, "sit", { head: { eyes: "open" } }, "up");
			for (let i = 0; i < 3; i++) {
				// each book drops gently onto the stack
				const b = this.prop(BOOKS[i], { x: bx + rand(-1, 1) * S, y: fy - 40 * S, fadeIn: 0.3, layer: "back" });
				const ty = fy - i * 3 * S;
				glide(b, b.x, b.y, b.x, ty, 0.5, 0);
				books.push(b);
				yield* this.hold(0.3, "sit", { paw: "high", head: { eyes: "wide" } }, "up");
				yield* this.hold(0.5, "sit", { head: { eyes: "open" } }, "up");
			}
			const topY = function () { return fy - 9 * S; };
			const tilt = { a: 0 };
			this.addSurface("ev:buecher", function () {
				return { x1: bx - 4 * S, x2: bx + 4 * S, y: topY(), left: bx - 7 * S, right: bx + 7 * S, top: topY(), bottom: fy };
			});
			yield* this.jumpArc("ev:buecher", bx, { apex: 8 * S });
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			this.say("Thron.", 1.2);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			// the tower leans ... slowly
			const pivot = { x: bx + dir * 7 * S, y: fy };
			const place = function () {
				const a = tilt.a * dir / 57.3;
				books.forEach(function (b, i) {
					const ox = 0, oy = -i * 3 * S;
					const rx = bx - pivot.x + ox, ry = oy;
					b.x = pivot.x + rx * Math.cos(a) - ry * Math.sin(a);
					b.y = pivot.y + rx * Math.sin(a) + ry * Math.cos(a);
					b.rot = tilt.a * dir;
				});
			};
			yield* this.hold(2.4, "sitFront", { head: { look: 2, eyes: "open" } }, "up", function (e) {
				tilt.a = ease(e / 2.4) * 14;
				place();
				c.rot = tilt.a * dir * 0.8;
				if (e > 1.2) this.setPose("sit", { head: { eyes: "wide" } }, "puff");
			});
			// hop off, the books topple down
			c.rot = 0;
			const land = clamp(bx - dir * 22 * S, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]);
			books.forEach(function (b, i) { b.fall = true; b.floorOnly = true; b.vx = dir * rand(20, 60) * S / 4 * (i + 1); b.vy = -rand(20, 60) * S / 4; b.spin = dir * rand(90, 200); b.bounce = 0.2; b.y -= 1; });
			yield* this.jumpArc("floor", land, { noCrouch: true, apex: 6 * S });
			this.dropSurface("ev:buecher");
			this.emote("bang");
			yield* this.hold(1, "sit", { head: { eyes: "wide" } }, "puff");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			books.forEach(function (b) { b.update = null; }, this);
			const self = this;
			books.forEach(function (b) { self.killProp(b, 1); });
			yield* this.washFace(1);
		}
	});

	// ------------------------------------------------------------ 72. Kurier-Taube
	const DOVE = [
		["w.w......", ".wWw.....", "..wWWWWwk", ".wWWWWw.a", "..www....", "...a.a..."],
		[".........", "...ww....", "wwWWWWWwk", ".wWWWWw.a", "..www....", "...a.a..."]
	];
	const LETTER = ["CCCCCCCCC", "CcyyyyycC", "CycyyycyC", "CyycRcyyC", "CyyyRyyyC", "CCCCCCCCC"];
	HE.addEvent({
		id: "taube", n: 72, title: "Kurier-Taube",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 24))) return;
			const fromLeft = c.x > this.W / 2;
			const dir = fromLeft ? -1 : 1;
			const lx = c.x - dir * 16 * S;
			const dove = this.prop(DOVE, { x: fromLeft ? -20 * S : this.W + 20 * S, y: this.H * 0.2, layer: "top", fadeIn: 0.3 });
			dove.flip = fromLeft ? 1 : -1;
			const letter = this.prop(LETTER, { x: dove.x, y: dove.y + 4 * S, layer: "top" });
			let arrived = false;
			glide(dove, dove.x, dove.y, lx, this.floorY - 14 * S, 3, 10 * S, function () { arrived = true; });
			const fl = dove.update;
			dove.update = function (p, dt) { if (fl) fl.call(this, p, dt); p.frame = Math.floor(p.t * 7) % 2; if (!letter.fall) { letter.x = p.x; letter.y = p.y + 6 * S; } };
			this.lookAt(dove);
			c.facing = -dir;
			yield* this.hold(0.6, "sit", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (!arrived && w < 5) w += yield;
			// drops the letter, off again
			letter.fall = true; letter.floorOnly = true; letter.bounce = 0.2;
			glide(dove, dove.x, dove.y, fromLeft ? -30 * S : this.W + 30 * S, this.H * 0.1, 2.5, 0, function (p) { this.killProp(p); });
			const fl2 = dove.update;
			dove.update = function (p, dt) { fl2.call(this, p, dt); p.frame = Math.floor(p.t * 7) % 2; };
			dove.flip = -dove.flip;
			this.lookAt(letter);
			yield* this.hold(1, "sit", { head: { eyes: "wide" } }, "up");
			yield* this.goTo("floor", letter.x + dir * 10 * S, 10 * S);
			c.facing = -dir;
			yield* this.hold(0.6, "eat", { dip: 1, head: { eyes: "open" } }, "up");
			this.killProp(letter, 0.2);
			const held = this.wear("brief", { rows: LETTER, at: [16, 12], fadeIn: 0.2 });
			// reading: eyes go left, right, left ...
			yield* this.hold(4, "sitUp", { paws: "hold", head: { look: 2 } }, "sit", function (e) {
				this.setPose("sitUp", { paws: "hold", head: { turn: Math.floor(e / 0.5) % 2 ? 1 : -1, eyes: "open" } }, "sit");
				if (e > 1 && e < 1.05) this.say("Liebe Hildegard ...", 1.8);
			});
			yield* this.hold(0.8, "sitUp", { paws: "hold", head: { look: 2, eyes: "half" } }, "sit");
			// ... and eats it
			for (let i = 0; i < 6; i++) {
				held.at = [16, 11];
				held.sy = held.sx = 1 - i * 0.14;
				yield* this.hold(0.2, "sitUp", { paws: "hold", head: { look: 2, eyes: "closed", mouth: "chew" } }, "up");
				yield* this.hold(0.2, "sitUp", { paws: "hold", head: { look: 2, eyes: "closed" } }, "up");
			}
			this.killProp(held, 0.3);
			yield* this.lickLips();
			this.lookNo();
		}
	});

	// --------------------------------------------------------- 73. Doppelgängerin
	// A cardboard cutout of herself. Suspicious. Sniff. Push. It is flat.
	HE.addEvent({
		id: "doppelgaengerin", n: 73, title: "Doppelgängerin",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 34))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const cx = c.x + dir * 34 * S;
			const cut = this.otherCat(this.cfg.colors || {}, { x: cx, y: this.floorY, layer: "back", fadeIn: 1 });
			cut.cat.pose = "sitFront";
			cut.cat.opts = { head: { look: 2, eyes: "happy" } };
			cut.cat.tail = { angle: 3.05, curl: -0.035, len: 11, sway: 0 };
			const stand = this.prop(["CCC", ".C.", ".C.", "CCC"], { x: cx, y: this.floorY, layer: "back", fadeIn: 1 });
			stand.update = function (p) { p.x = cut.x + dir * 3 * S; p.op = cut.rot ? 0 : 1; };
			c.facing = dir;
			this.lookAt(cut);
			yield* this.hold(1, "stand", { head: { eyes: "wide" } }, "puff");
			this.emote("bang");
			yield* this.hold(0.8, "arch", {}, "puff");
			// creeping closer
			this.walkOpts = { low: 3 };
			yield* this.goTo("floor", cx - dir * 16 * S, 5 * S);
			this.walkOpts = null;
			c.facing = dir;
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.5, "eat", { dip: 0, head: { eyes: "open" } }, "low");
				yield* this.hold(0.4, "stand", { head: { eyes: "wide" } }, "low");
			}
			this.say("?", 1);
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "low");
			yield* this.hold(0.2, "sit", { paw: "high", head: { eyes: "wide" } }, "up");
			// it tips over backwards: flat as a pancake
			const pv = this.floorY;
			let tipped = false;
			cut.update = function (p) {
				const t = ease(p.t2 = (p.t2 || 0) + this.frameDt * 1.4);
				p.rot = dir * 90 * t;
				p.sx = 1 - 0.6 * t;
				p.y = pv;
				if (t >= 1 && !tipped) { tipped = true; this.emote("bang"); }
			};
			yield* this.hold(1.2, "sit", { head: { eyes: "wide" } }, "puff");
			yield* this.hold(1, "sit", { head: { eyes: "half" } }, "sit");
			this.say("Pappe.", 1.2);
			this.killProp(cut, 1.2);
			this.killProp(stand, 1.2);
			this.lookNo();
			yield* this.washFace(1);
		}
	});

	// ------------------------------------------------------------ 74. Fallschirm
	const CHUTE = [
		".....RRRWWW.....",
		"...RRRRWWWWRR...",
		".RRRRWWWWWRRRRR.",
		"RRRWWWWWRRRRRWWW",
		"k.....k..k.....k",
		".k....k..k....k.",
		"..k...k..k...k..",
		"...k..k..k..k...",
		"....k.k..k.k....",
		".....kk..kk....."
	];
	HE.addEvent({
		id: "fallschirm", n: 74, title: "Fallschirm",
		run: function* () {
			const S = this.S, c = this.cat;
			// the nearest good edge (a few tries)
			let e0 = null;
			for (let i = 0; i < 8; i++) {
				const e = this.edgeSpot();
				if (e && (!e0 || Math.abs(e.x - c.x) + Math.abs(this.surfaces[e.surf].y - c.y) < Math.abs(e0.x - c.x) + Math.abs(this.surfaces[e0.surf].y - c.y))) e0 = e;
			}
			if (!e0) return;
			if (!(yield* this.goTo(e0.surf, e0.x, 13 * S))) return;
			c.facing = e0.dir;
			yield* this.hold(0.8, "stand", { head: { eyes: "open" } }, "up");
			this.say("Geronimo!", 1.2);
			yield* this.hold(0.6, "crouch", { head: { eyes: "wide" } }, "back");
			const below = this.surfaceBelow(e0.edge + e0.dir * 14 * S, c.y + 2 * S, 0);
			const br = this.surfRange(below);
			const tx = clamp(e0.edge + e0.dir * 22 * S, br[0], br[1]);
			// a little hop off the edge, then the chute opens
			const x0 = c.x, y0 = c.y;
			let chute = null;
			const ty = below.y;
			const T = clamp((ty - y0) / (16 * S), 2.5, 7);
			yield* airborne(this, T + 0.4, function (e) {
				if (e < 0.4) {
					const t = e / 0.4;
					c.x = x0 + e0.dir * 8 * S * t; c.y = y0 - Math.sin(Math.PI * t) * 5 * S + t * t * 4 * S;
					this.setPose("jump", { phase: "up", head: { eyes: "wide" } }, "puff");
					return;
				}
				if (!chute) {
					chute = this.wear("schirm", { rows: CHUTE, at: [16, -6], ay: 0, fadeIn: 0.15 });
					chute.sx = 0.3;
				}
				chute.sx = Math.min(1, chute.sx + 0.08);
				const t = (e - 0.4) / T;
				c.x = lerp(x0 + e0.dir * 8 * S, tx, ease(t));
				c.y = lerp(y0 + 4 * S, ty, t);
				c.rot = Math.sin(e * 2.4) * 10;
				this.setPose("jump", { phase: "down", head: { eyes: e < 1.5 ? "wide" : "happy", look: 2 } }, "relaxed");
			});
			c.surf = below.id;
			c.y = below.y;
			c.sx = 1.08; c.sy = 0.9;
			yield* this.hold(0.3, "land", {}, "up");
			if (chute) this.killProp(chute, 0.8);
			this.emote("heart");
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
		}
	});

	// -------------------------------------------------------------- 75. Ballett
	const TUTU = [".pPpPpPpPp.", "pPpPpPpPpPp", ".p.p.p.p.p."];
	HE.addEvent({
		id: "ballett", n: 75, title: "Ballett",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 20))) return;
			const tutu = this.wear("tutu", { rows: TUTU, at: [16, 19], fadeIn: 0.6 });
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			yield* this.hold(0.6, "sitUp", { paws: "up", head: { look: 2, eyes: "closed" } }, "up");
			this.holdScale = true;
			// pirouette: two turns on the hind legs
			yield* this.hold(2.4, "sitUp", { paws: "up", head: { look: 2, eyes: "closed" } }, "up", function (e) {
				const a = ease(e / 2.4) * Math.PI * 4;
				const k = Math.cos(a);
				c.sx = Math.max(0.12, Math.abs(k));
				c.facing = k >= 0 ? 1 : -1;
				this.setPose("sitUp", { paws: "up", head: Math.abs(k) > 0.5 ? { look: 2, eyes: "closed" } : { turn: 2, eyes: "closed" } }, "up");
			});
			c.sx = 1;
			this.holdScale = false;
			yield* this.hold(0.5, "sitUp", { paws: "up", head: { look: 2, eyes: "happy" } }, "up");
			// the bow
			yield* this.hold(1.2, "sitFront", { headDy: 2, head: { look: 2, eyes: "closed" } }, "up");
			this.confetti(14, 2);
			this.emote("heart");
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			this.killProp(tutu, 0.8);
		}
	});

	// --------------------------------------------------------- 76. Löwenmähne
	HE.WEAR.mane = {
		0: { dx: -3, dy: -3, rows: [
			"....aaOaaOaa....", "..aaOaaOaaOaaa..", ".aOa........aOa.", "aOa..........aOa", "Oa............aO",
			"a..............a", "aO............Oa", "Oa............aO", "aO............Oa", "aOa..........aOa",
			".aOa........aOa.", "..aOaaOaaOaaOa..", "....aOaaOaaa...."
		] },
		2: { dx: -5, dy: -3, rows: [
			"..aaOaaOa.......", ".aOaaOaa........", "aOaOa...........", "OaOa............", "aOa.............",
			"OaO.............", "aOa.............", "OaOa............", "aOaO............", ".aOaOa..........",
			"..aOaOa.........", "...aOaaOa.......", ".....aaa........"
		] }
	};
	HE.addEvent({
		id: "loewe", n: 76, title: "Löwenmähne",
		run: function* () {
			const S = this.S;
			const mane = this.wear("mane", { fadeIn: 0.8 });
			yield* this.hold(1, "stand", { head: { eyes: "half" } }, "up");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "half" } }, "up");
			this.say("Ich bin die Königin.", 1.6);
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "half" } }, "up");
			// the mighty roar ...
			yield* this.hold(0.8, "crouch", { head: { eyes: "wide" } }, "back");
			yield* this.hold(1, "stand", { head: { look: 2, eyes: "closed", mouth: "yawn" } }, "puff");
			this.say("miep.", 1.2);
			yield* this.hold(1.2, "stand", { head: { look: 2, eyes: "closed", mouth: "meow" } }, "puff");
			this.emoteArt(EM.blush || EM.dots, 1.4, 0);
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "half", ears: "flat" } }, "sit");
			this.killProp(mane, 0.8);
			yield* this.washFace(1);
		}
	});

	// ------------------------------------------------------------- 77. Gewitter
	const CLOUD = [
		"....xxxx.........",
		"..xxXXXXxx.xxx...",
		".xXXXXXXXXxXXXxx.",
		"xXXXXXXXXXXXXXXXx",
		"xxxxxxxxxxxxxxxxx"
	];
	const BOLT = ["..YY", ".YY.", "YYYY", "..Y.", ".Y..", "Y..."];
	HE.addEvent({
		id: "gewitter", n: 77, title: "Gewitter",
		run: function* () {
			const S = this.S, c = this.cat, W = this.W, H = this.H;
			const cloud = this.prop(CLOUD, { x: c.x + 30 * S, y: Math.max(14 * S, c.y - 50 * S), layer: "top", fadeIn: 1.2, scale: S + 1 });
			const cy = cloud.y;
			cloud.update = function (p) { p.x = lerp(p.x, c.x, 0.01); p.y = cy + Math.sin(p.t) * S; };
			this.dim(0.35, 1.5);
			this.lookAt(cloud);
			yield* this.hold(1.6, "sit", { head: { eyes: "open" } }, "low");
			// flash + bolt + rumble
			const f = document.createElement("div");
			f.style.cssText = "width:" + W + "px;height:" + H + "px;background:#fff";
			const fl = this.prop(f, { x: 0, y: 0, w: W, h: H, ax: 0, ay: 0, layer: "top", op: 0.4 });
			fl.update = function (p) { p.op = Math.max(0, 0.4 - p.t * 1.6); if (p.t > 0.3) this.killProp(p); };
			const bolt = this.prop(BOLT, { x: cloud.x, y: cloud.y + 3 * S, ay: 0, layer: "top", scale: S + 1 });
			bolt.update = function (p) { p.op = Math.floor(p.t / 0.06) % 2 ? 0.3 : 1; if (p.t > 0.5) this.killProp(p, 0.2); };
			this.say("GRUMMEL", 1.2);
			// fur stands on end, crackling
			this.holdScale = true;
			yield* this.hold(2.2, "arch", { head: { eyes: "wide", ears: "flat" } }, "puff", function (e) {
				const k = 1 + 0.12 * Math.min(1, e * 4);
				c.sx = k + Math.sin(e * 40) * 0.015; c.sy = k;
				if (Math.floor(e / 0.45) !== Math.floor((e - 0.02) / 0.45)) this.emoteArt(EM.zap, 0.8);
			});
			// it settles down again, smoothly
			yield* this.hold(0.8, "stand", { head: { eyes: "half" } }, "low", function (e) {
				const k = 1 + 0.12 * (1 - ease(e / 0.8));
				c.sx = c.sy = k;
			});
			c.sx = c.sy = 1;
			this.holdScale = false;
			this.killProp(cloud, 1.5);
			this.dim(0, 1.5);
			this.lookNo();
			yield* this.washFace(2);
		}
	});

	// ------------------------------------------------------------ 78. Postkarte
	// A postcard flutters down: greetings from holiday, with her in a deck chair.
	function cardRows() {
		const w = 30, h = 20, rows = [];
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				let ch = "b";
				if (y >= 11) ch = "B";
				if (y >= 15) ch = "o";
				if ((x - 23) * (x - 23) + (y - 5) * (y - 5) <= 8) ch = "Y";
				// deck chair
				if (y >= 12 && y <= 17 && x >= 6 && x <= 14 && (x - 6) === Math.round((y - 12) * 1.6)) ch = "R";
				if (y >= 12 && y <= 17 && x >= 6 && x <= 14 && (x - 6) === Math.round((y - 12) * 1.6) + 1) ch = "W";
				if (y === 17 && (x === 6 || x === 14)) ch = "d";
				// a little black-and-white cat on it
				if (y >= 11 && y <= 13 && x >= 8 && x <= 13) ch = y === 13 && x > 10 ? "W" : "K";
				if (y >= 9 && y <= 11 && x >= 12 && x <= 14) ch = x === 13 && y === 11 ? "W" : "K";
				if (y === 8 && (x === 12 || x === 14)) ch = "K";
				if (y === 10 && x === 13) ch = "e";
				if (x === 0 || y === 0 || x === w - 1 || y === h - 1) ch = "W";
				r += ch;
			}
			rows.push(r);
		}
		return rows;
	}
	HE.addEvent({
		id: "postkarte", n: 78, title: "Postkarte",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const tx = c.x + dir * 22 * S;
			const card = this.prop(cardRows(), { x: tx, y: -30 * S, layer: "back", fadeIn: 0.5 });
			const fy = this.floorY - 1;
			let down = false;
			const y0 = card.y;
			card.update = function (p) {
				const t = Math.min(1, p.t / 4.5);
				p.y = lerp(y0, fy, t);
				p.x = tx + Math.sin(p.t * 2.2) * 10 * S * (1 - t);
				p.rot = Math.sin(p.t * 2.2 + 1) * 18 * (1 - t);
				if (t >= 1) { down = true; p.update = null; p.rot = 0; }
			};
			this.lookAt(card);
			yield* this.hold(0.8, "sit", { head: { eyes: "wide" } }, "up");
			while (!down) yield* this.hold(0.1, "sit", { head: { eyes: "wide" } }, "up");
			const lbl = label(this, "Viele Grüße aus dem Urlaub!",
				"font:italic 700 " + Math.round(2.4 * S) + "px/1.2 Georgia,serif;color:#fff;text-shadow:0 0 " + S + "px #000");
			const txt = this.prop(lbl.el, { x: tx, y: fy - 22 * S, w: lbl.w, h: lbl.h, ax: lbl.w / 2, ay: lbl.h, layer: "top", fadeIn: 0.8 });
			c.facing = dir;
			yield* this.hold(2, "sit", { head: { eyes: "open" } }, "up");
			this.emoteArt(EM.dots, 1.4);
			this.say("Urlaub ...", 1.6);
			yield* this.hold(1.8, "sit", { head: { eyes: "half" } }, "sit");
			this.killProp(txt, 1);
			// she dreams herself there
			yield* this.hold(3.5, "sprawl", { head: { eyes: "closed" } }, "relaxed");
			yield* this.hold(0.8, "loaf", { head: { eyes: "half" } }, "sit");
			this.killProp(card, 1.2);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// -------------------------------------------------------- 79. Gehirnjogging
	HE.addEvent({
		id: "gehirnjogging", n: 79, title: "Gehirnjogging",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 34))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const bx = c.x + dir * 26 * S;
			const fs = Math.round(3 * S);
			const css = "background:#1f3a2a;color:#f4f4f4;font:700 " + fs + "px/1.2 'Comic Sans MS','Courier New',monospace;padding:" + S + "px " + 2 * S + "px;border:" + Math.max(2, S) + "px solid #7a5230;min-width:" + 26 * S + "px;text-align:left";
			const lbl = label(this, "1 + 1 = ?", css);
			const board = this.prop(lbl.el, { x: bx, y: this.floorY - 8 * S, w: lbl.w, h: lbl.h, ax: lbl.w / 2, ay: lbl.h, layer: "back", fadeIn: 0.8 });
			const legs = this.prop(["d.....d", ".d...d.", ".d...d.", "d.....d", "d.....d", "d.....d", "d.....d", "d.....d"], { x: bx, y: this.floorY, layer: "back", fadeIn: 0.8, scale: S + 1 });
			c.facing = dir;
			yield* this.hold(1, "sit", { head: { eyes: "open" } }, "sit");
			// thinking hard
			this.emoteArt(EM.q, 1.6);
			yield* this.hold(1.6, "sit", { head: { eyes: "half" } }, "low");
			this.gazeUp = true;
			const self = this;
			this.ev.undo.push(function () { self.gazeUp = false; });
			yield* this.hold(1.4, "sitFront", { head: { eyes: "open" } }, "sit");
			this.gazeUp = false;
			this.emote("bang");
			yield* this.goTo("floor", bx - dir * 12 * S, 10 * S);
			c.facing = dir;
			const steps = ["1 + 1 = F", "1 + 1 = Fi", "1 + 1 = Fis", "1 + 1 = Fisch"];
			for (let i = 0; i < steps.length; i++) {
				yield* this.hold(0.2, "sit", { paw: "high", head: { eyes: "open" } }, "up");
				lbl.el.textContent = steps[i];
				yield* this.hold(0.35, "sit", { head: { eyes: "open" } }, "up");
			}
			yield* this.hold(0.6, "sit", { head: { eyes: "happy" } }, "up");
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			this.say("Logisch.", 1.4);
			this.emote("heart");
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.killProp(board, 1);
			this.killProp(legs, 1);
		}
	});

	// ---------------------------------------------------------- 80. Kuchendiebin
	const CAKE = [
		["....Y.Y....", "....R.R....", ".WWWWWWWWW.", "WWHWWHWWHWW", "ooooooooooo", "HHHHHHHHHHH", "ooooooooooo", "SSSSSSSSSSS"],
		["....Y.Y....", "....R.R....", ".WWWWW.....", "WWHWWHW....", "ooooooo....", "HHHHHHH....", "ooooooo....", "SSSSSSSSSSS"]
	];
	HE.WEAR.cream = {
		0: { dx: 4, dy: 6, rows: [".yy.", "yoyy", ".y.."] },
		1: { dx: 6, dy: 6, rows: [".yy.", "yyoy", "..y."] },
		2: { dx: 9, dy: 5, rows: [".yy.", "yoyy", ".y.."] }
	};
	HE.addEvent({
		id: "kuchendiebin", n: 80, title: "Kuchendiebin",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const kx = c.x + dir * 20 * S;
			const cake = this.prop(CAKE, { x: kx, y: this.floorY, fadeIn: 0.8, layer: "back" });
			c.facing = dir;
			this.lookAt(cake);
			yield* this.hold(1.2, "sit", { head: { eyes: "wide" } }, "up");
			this.lookNo();
			// a careful look around
			yield* this.hold(0.6, "sit", { head: { turn: -2, eyes: "open" } }, "low");
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "half" } }, "low");
			yield* this.hold(0.6, "sit", { head: { turn: 2, eyes: "open" } }, "low");
			// a little cloud of dust ... and a piece is gone
			HE.puff(this, (c.x + kx) / 2, this.floorY - 6 * S, 9);
			yield* this.hold(0.25, "crouch", { head: { eyes: "wide" } }, "low");
			cake.frame = 1;
			HE.puff(this, (c.x + kx) / 2, this.floorY - 6 * S, 6);
			yield* this.hold(0.35, "crouch", { head: { eyes: "wide" } }, "low");
			const cream = this.wear("cream", { fadeIn: 0.1 });
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.say("Welcher Kuchen?", 1.8);
			yield* this.hold(2.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "open", mouth: "tongue" } }, "sit");
			this.killProp(cream, 0.4);
			yield* this.lickLips();
			this.killProp(cake, 1);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});
})(window);

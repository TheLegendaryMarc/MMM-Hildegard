/* Hildegard's random events 13-28 (see events.js for the machinery). */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE || !HE.addEvent) return;
	const SP = root.HildegardSprites;
	const EM = HE.EMOTE;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

	EM.blush = ["j.j.j", ".j.j."];
	EM.buzz = ["k.k", ".k.", "k.k"];

	// go down to the floor first (if she is up somewhere)
	function* onFloor(self, room) {
		const S = self.S, c = self.cat;
		const r = self.surfRange(self.surfaces.floor);
		const lo = r[0] + (room || 0) * S, hi = r[1] - (room || 0) * S;
		if (c.surf === "floor" && c.x >= lo && c.x <= hi) return true;
		return yield* self.goTo("floor", clamp(c.x, lo, Math.max(lo, hi)), 16 * S);
	}
	HE.onFloor = onFloor;

	// ------------------------------------------------- 13. Spiegel-Rivalin
	// A mirror appears. She puffs up at the rival in it, arched back and
	// all, then notices ... and washes her face, embarrassed.
	function mirrorFrame() {
		const w = 16, h = 26, rows = [];
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				const dx = (x - 7.5) / 8, dy = (y - 11.5) / 12.2;
				const d = dx * dx + dy * dy;
				if (y >= 24) r += x === 3 || x === 12 || (y === 25 && x > 1 && x < 14) ? "d" : ".";
				else if (d <= 1 && d > 0.74) r += "Y";
				else r += ".";
			}
			rows.push(r);
		}
		return rows;
	}
	function mirrorGlass() {
		const w = 16, h = 24, rows = [];
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				const dx = (x - 7.5) / 8, dy = (y - 11.5) / 12.2;
				r += dx * dx + dy * dy <= 0.78 ? "A" : ".";
			}
			rows.push(r);
		}
		return rows;
	}
	HE.addEvent({
		id: "spiegel", n: 13, title: "Spiegel-Rivalin",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 34))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const mx = c.x + dir * 34 * S;
			const fy = this.floorY;
			const glass = this.prop(mirrorGlass(), { x: mx, y: fy - 2 * S, layer: "back", op: 0.22, fadeIn: 0.6 });
			const rs = Math.max(2, S - 1);
			const refl = this.otherCat(this.cfg.colors || {}, { scale: rs, x: mx, y: fy - 4 * S, layer: "back", fadeIn: 0.6, op: 0.85 });
			const frame = this.prop(mirrorFrame(), { x: mx, y: fy, layer: "back", fadeIn: 0.6 });
			const self = this;
			// the reflection does what she does
			refl.update = function (p) {
				const f = self.shownPose ? self.shownPose() : self.pose;
				p.cat.pose = f.name;
				p.cat.opts = Object.assign({}, f.opts, { head: Object.assign({}, f.opts.head || {}, { turn: undefined }) });
				p.cat.tail = { angle: self.tail.angle, curl: self.tail.curl, len: self.tail.len, sway: self.tail.sway };
				p.flip = -c.facing;
				p.sx = c.sx; p.sy = c.sy;
				p.x = mx + (mx - c.x) * 0.05;
			};
			yield* this.hold(1, "stand", { head: { eyes: "open" } }, "up");
			c.facing = dir;
			yield* this.walkTo(mx - dir * 22 * S, 10 * S);
			c.facing = dir;
			yield* this.hold(0.8, "stand", { head: { eyes: "wide" } }, "up");
			this.emote("bang");
			// puffed up: arched back, fur standing, sideways
			this.holdScale = true;
			yield* this.hold(rand(3, 4.5), "arch", { head: { eyes: "wide", ears: "flat" } }, "puff", function (e) {
				const k = ease(e / 0.6);
				c.sx = 1 + 0.08 * k; c.sy = 1 + 0.1 * k;
				this.setPose("arch", { head: { eyes: "wide", ears: "flat", mouth: Math.floor(e / 0.9) % 3 === 1 ? "meow" : "closed" } }, "puff");
				if (Math.floor(e / 0.9) % 3 === 1 && !this._hissed) { this._hissed = true; this.emoteArt(EM.hiss, 1); }
				if (Math.floor(e / 0.9) % 3 !== 1) this._hissed = false;
			});
			this.holdScale = false;
			// ... hang on.
			yield* this.hold(1, "stand", { head: { eyes: "open" } }, "up");
			yield* this.hold(0.8, "stand", { head: { eyes: "open", look: 0 } }, "up");
			this.emoteArt(EM.blush, 1.6, 0);
			yield* this.washFace(2);
			yield* this.hold(0.6, "sitFront", { head: { turn: -dir, eyes: "half" } }, "sit");
			this.killProp(frame, 0.8); this.killProp(glass, 0.8); this.killProp(refl, 0.8);
			yield* this.hold(1.2, "sitFront", { head: { look: 2 } }, "sit");
		}
	});

	// --------------------------------------------------- 14. Staubsauger-Panik
	// A little robot vacuum rolls in. She flees to the highest place she
	// can find, tail like a bottle brush, and watches it from up there.
	const VAC = [
		["....ssss....", "..sSSSSSSs..", ".sSSjSSSSSs.", "ssssssssssss", ".kk......kk."],
		["....ssss....", "..sSSSSSSs..", ".sSSnSSSSSs.", "ssssssssssss", ".kk......kk."]
	];
	HE.addEvent({
		id: "staubsauger", n: 14, title: "Staubsauger-Panik",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 0))) return;
			const fromLeft = c.x > this.W / 2;
			const vac = this.prop(VAC, { x: fromLeft ? -12 * S : this.W + 12 * S, y: this.floorY });
			const W = this.W;
			let dir = fromLeft ? 1 : -1, bumps = 0;
			vac.update = function (p, dt) {
				p.x += dir * 24 * this.S * dt;
				p.frame = Math.floor(p.t * 3) % 2;
				p.y = this.floorY + (Math.floor(p.t * 20) % 2 ? 0 : -0.5);
				// it bumps into the far wall once and drives back out
				if (!bumps && (dir > 0 ? p.x > W - 10 * this.S : p.x < 10 * this.S)) { bumps = 1; dir = -dir; }
				if (bumps && (p.x < -20 * this.S || p.x > W + 20 * this.S)) this.killProp(p);
			};
			this.lookAt(vac);
			yield* this.hold(1.2, "stand", { head: { eyes: "open" } }, "up");
			let w = 0;
			while (Math.abs(vac.x - c.x) > 70 * S && w < 10) w += yield;
			this.emote("bang");
			this.say("!!!", 0.8);
			yield* this.hold(0.25, "arch", { head: { eyes: "wide", ears: "flat" } }, "puff");
			const top = this.highestSpot();
			if (top) {
				const t = this.surfaces[top];
				yield* this.goTo(top, (t.x1 + t.x2) / 2, 78 * S);
			} else {
				const r = this.surfRange(this.surfaces.floor);
				yield* this.walkTo(vac.x < c.x ? r[1] : r[0], 78 * S);
			}
			// watch it from safety until it's gone
			w = 0;
			while (!vac.dead && w < 30) {
				this.setPose("crouch", { head: { eyes: "wide", ears: "flat" } }, "puff");
				w += yield;
			}
			this.lookNo();
			yield* this.hold(1.5, "sit", { head: { eyes: "wide" } }, "puff");
			yield* this.hold(1, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			yield* this.bGroom();
		}
	});

	// -------------------------------------------------- 15. Kalender-Kritik
	// She sits on the calendar, right on top of the next appointment.
	function firstRow(el) {
		const mr = el.getBoundingClientRect();
		const head = el.querySelector("header, .module-header");
		const hb = head ? head.getBoundingClientRect().bottom : mr.top;
		const cands = el.querySelectorAll("tr, li, .event, .calendar-event, .module-content div, div");
		for (let i = 0; i < cands.length; i++) {
			const r = cands[i].getBoundingClientRect();
			if (r.height < 8 || r.height > 70 || r.top < hb - 1) continue;
			if (!(cands[i].textContent || "").trim()) continue;
			return cands[i];
		}
		return null;
	}
	function* sitOnRow(self, el, row, id, pose, dur) {
		const S = self.S;
		const ledge = self.ledgeOn(id, el, function () {
			const r = row.getBoundingClientRect();
			return r.bottom + 1 * S;
		});
		if (!ledge || !self.reachable(id)) return false;
		const rr = row.getBoundingClientRect();
		const x = clamp(rr.left + Math.min(rr.width, 260) * 0.45, ledge.x1 + 10 * S, ledge.x2 - 10 * S);
		if (!(yield* self.goTo(id, x, 18 * S))) return false;
		return true;
	}
	HE.sitOnRow = sitOnRow;
	HE.addEvent({
		id: "kalender", n: 15, title: "Kalender-Kritik",
		weight: function () { return this.findModule(/calendar|kalender/i) ? 1 : 0; },
		run: function* () {
			const S = this.S;
			const el = this.findModule(/calendar|kalender/i);
			const row = el && firstRow(el);
			if (!row) return;
			if (!(yield* sitOnRow(this, el, row, "ev:kalender"))) {
				yield* this.hold(2, "sit", { head: { look: 0 } }, "sit");
				return;
			}
			yield* this.hold(0.8, "stand", { head: { eyes: "open", look: 1 } }, "up");
			yield* this.hold(0.6, "eat", { dip: 1, head: { eyes: "open" } }, "up"); // reads it ... no.
			const dur = rand(18, 28);
			yield* this.hold(dur, "loaf", { head: { look: 2 } }, "sit", function (e) {
				const k = Math.floor(e / 2.2) % 5;
				this.setPose("loaf", { head: k === 2 ? { eyes: "half", look: 2 } : k === 4 ? { eyes: "happy", look: 2 } : { eyes: "open", look: 2 } }, "sit");
			});
			yield* this.hold(1, "sitFront", { head: { look: 2, mouth: "tongue" } }, "sit");
			yield* this.goTo("floor", HE.floorSpot(this, 10), 16 * S);
		}
	});

	// ------------------------------------------------- 16. Wetter-Beschwerde
	// When the weather module reports rain, she glares at it, ears flat.
	HE.addEvent({
		id: "wetter", n: 16, title: "Wetter-Beschwerde",
		weight: function (ctx) { return ctx.rain && this.findModule(/weather|wetter/i) ? 4 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const el = this.findModule(/weather|wetter/i);
			if (!el) return;
			const r = el.getBoundingClientRect();
			const cx = (r.left + r.right) / 2;
			// on top of it if she can, otherwise below it on the floor
			let surf = null;
			for (const id in this.surfaces) if (this.surfaces[id].el === el.id && this.reachable(id)) { surf = id; break; }
			if (surf) {
				const s = this.surfaces[surf], sr = this.surfRange(s);
				yield* this.goTo(surf, clamp(cx + (chance(0.5) ? 1 : -1) * 20 * S, sr[0], sr[1]), 16 * S);
			} else {
				const fr = this.surfRange(this.surfaces.floor);
				yield* this.goTo("floor", clamp(cx, fr[0], fr[1]), 16 * S);
			}
			const ly = surf ? r.top + r.height * 0.6 : r.bottom - 10 * S;
			this.lookAt(cx, ly);
			c.facing = cx >= c.x ? 1 : -1;
			yield* this.hold(0.6, "stand", { head: { eyes: "open" } }, "up");
			this.emoteArt(EM.anger, 1.4);
			this.say(pick(["Regen?!", "Schon wieder Regen.", "Pfff."]), 2);
			yield* this.hold(rand(10, 15), "sit", { head: { eyes: "half", ears: "flat" } }, "low", function (e) {
				const growl = Math.floor(e / 1.6) % 4 === 2;
				this.setPose(Math.floor(e / 4) % 2 ? "crouch" : "sit", { head: { eyes: "half", ears: "flat", mouth: growl ? "meow" : "closed" } }, "low");
			});
			// turns her back on it, with one last glare over the shoulder
			this.lookNo();
			yield* this.turn(-c.facing);
			yield* this.hold(rand(3, 5), "sit", { head: { eyes: "half", ears: "flat" } }, "sit");
			yield* this.hold(1.2, "sit", { head: { eyes: "half", ears: "flat", turn: -2 } }, "low");
			yield* this.hold(1.5, "sit", { head: { eyes: "half" } }, "sit");
		}
	});

	// --------------------------------------------------------- 17. Yoga-Kurs
	// The front stretch, but it gets longer ... and longer ... until it
	// snaps back like a rubber band.
	const MAT = ["jjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjj", "pjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjp"];
	HE.addEvent({
		id: "yoga", n: 17, title: "Yoga-Kurs",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 34))) return;
			const mat = this.prop(MAT, { x: c.x, y: this.floorY + 1, layer: "back", fadeIn: 0.5 });
			yield* this.hold(0.6, "stand", { head: { eyes: "open" } }, "up");
			this.say("Ommm ...", 2);
			yield* this.hold(1.8, "sitFront", { head: { eyes: "closed", look: 2 } }, "sit");
			yield* this.hold(0.4, "stand", { head: { eyes: "half" } }, "up");
			this.manualPose = true;
			const x0 = c.x, f = c.facing;
			const place = function (self, a) { c.x = x0 + f * SP.stretchShift(a) * S; };
			const self = this;
			yield* this.stretchAmt("stretch", 0, 1, 1.1, { head: { eyes: "half", ears: "flat" } }, function (a) { place(self, a); });
			// longer and longer
			this.holdScale = true;
			const T = rand(7, 10);
			yield* this.hold(T, "stretch", { amt: 1, head: { eyes: "closed", ears: "flat" } }, "up", function (e) {
				const k = e / T;
				c.sx = 1 + 0.75 * k * k; c.sy = 1 - 0.12 * k;
				c.x = x0 + f * (SP.stretchShift(1) * S + 6 * S * k * k);
				this.setPose("stretch", { amt: 1, head: { eyes: k > 0.7 ? "squint" : "closed", ears: "flat", mouth: k > 0.85 ? "yawn" : "closed" } }, "up");
			});
			// snap!
			const sx0 = c.sx, xs = c.x;
			this.emote("bang");
			yield* this.hold(0.6, "stretch", { amt: 1, head: { eyes: "wide" } }, "puff", function (e) {
				const t = e / 0.6, wob = Math.sin(t * Math.PI * 4) * (1 - t) * 0.18;
				c.sx = lerp(sx0, 1, ease(Math.min(1, t * 3))) - wob;
				c.sy = 1 + wob * 0.5;
				c.x = lerp(xs, x0 + f * SP.stretchShift(1) * S, ease(Math.min(1, t * 3)));
			});
			this.holdScale = false;
			c.sx = c.sy = 1;
			yield* this.stretchAmt("stretch", 1, 0, 0.4, { head: { eyes: "wide" } }, function (a) { place(self, a); });
			this.manualPose = false;
			yield* this.hold(1.2, "sitFront", { head: { eyes: "wide", look: 2 } }, "puff");
			this.emote("what");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			this.killProp(mat, 0.6);
		}
	});

	// ---------------------------------------------------- 18. Brotlaib-Modus
	// She turns into a perfect rectangle and stays like that.
	HE.addEvent({
		id: "brotlaib", n: 18, title: "Brotlaib-Modus",
		run: function* () {
			const S = this.S;
			if (chance(0.5)) { const sp = this.raisedSpot(); if (sp) yield* this.goTo(sp.surf, sp.x, 14 * S); }
			yield* this.hold(0.8, "sitFront", { head: { eyes: "half" } }, "sit");
			yield* this.hold(1.2, "loaf", { head: { eyes: "half" } }, "sit");
			const dur = rand(20, 32);
			yield* this.hold(dur, "brick", { head: { look: 2 } }, "sit", function (e) {
				const k = Math.floor(e / 3) % 5;
				this.setPose("brick", { head: k === 1 ? { eyes: "half", look: 2 } : k === 3 ? { eyes: "closed", look: 2 } : { eyes: "open", look: 2 } }, "sit");
			});
			yield* this.hold(1.2, "loaf", { head: { eyes: "open" } }, "sit");
		}
	});

	// ----------------------------------------------------- 19. Blick ins Nichts
	// She freezes mid-step, stares into nothing for ten seconds, and walks on.
	HE.addEvent({
		id: "leere", n: 19, title: "Der Blick ins Nichts",
		run: function* () {
			const S = this.S, c = this.cat;
			const r = this.surfRange(this.surf());
			let tx = c.x + (chance(0.5) ? 1 : -1) * rand(50, 90) * S;
			if (tx < r[0] || tx > r[1]) tx = c.x - (tx - c.x);
			tx = clamp(tx, r[0], r[1]);
			const x0 = c.x, half = Math.abs(tx - x0) * rand(0.4, 0.6);
			if (half < 6 * S) { yield* this.hold(10, "stand", { head: { turn: 0, look: 2, eyes: "open" } }, "up"); return; }
			yield* this.walkTo(tx, 12 * S, function () { return Math.abs(c.x - x0) > half; });
			// frozen, one paw in the air
			c.v = 0;
			const pose = this.pose.name === "walk" ? "walk" : "stand";
			yield* this.hold(rand(9, 11), pose, { head: { turn: 0, eyes: "open", look: 2 } }, "up", function (e) {
				this.blinkT = 1; // not even a blink
				this.setPose(pose, { head: { turn: 0, eyes: e > 4 && e < 4.4 ? "wide" : "open", look: 2 } }, "up");
			});
			yield* this.walkTo(tx, 12 * S);
		}
	});

	// ----------------------------------------------------------- 20. Fliegenjagd
	// A fly buzzes around her. She snaps and swats and misses every time ...
	// until she yawns and the fly flies right in.
	const FLY = [["A.A", ".k.", "..."], ["...", "AkA", "..."]];
	HE.addEvent({
		id: "fliege", n: 20, title: "Fliegenjagd",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			yield* this.hold(0.4, "sitFront", { head: { look: 2 } }, "sit");
			const fromLeft = chance(0.5);
			const fly = this.prop(FLY, { x: fromLeft ? -5 * S : this.W + 5 * S, y: c.y - 40 * S, scale: Math.max(2, S - 1), layer: "top" });
			fly.mode = "buzz";
			fly.update = function (p, dt) {
				p.frame = Math.floor(p.t * 25) % 2;
				let tx, ty, sp = 70 * S;
				if (p.mode === "mouth") { const m = self.mouthPoint(); tx = m.x; ty = m.y; sp = 30 * S; }
				else if (p.mode === "dodge") { tx = p.dx; ty = p.dy; sp = 160 * S; if (Math.hypot(tx - p.x, ty - p.y) < 2 * S) p.mode = "buzz"; }
				else { tx = c.x + Math.sin(p.t * 1.7) * 16 * S + Math.sin(p.t * 5.3) * 4 * S; ty = c.y - 24 * S + Math.sin(p.t * 2.3) * 8 * S; }
				const d = Math.hypot(tx - p.x, ty - p.y) || 1;
				p.x += (tx - p.x) / d * Math.min(d, sp * dt) + Math.sin(p.t * 31) * 0.4;
				p.y += (ty - p.y) / d * Math.min(d, sp * dt) + Math.cos(p.t * 27) * 0.4;
			};
			this.lookAt(fly);
			yield* this.hold(2, "sitFront", { head: { eyes: "wide" } }, "low");
			this.emoteArt(EM.buzz, 1, 0);
			const n = Math.floor(rand(4, 7));
			for (let i = 0; i < n; i++) {
				yield* this.hold(rand(0.8, 1.8), i % 2 ? "sit" : "sitFront", { head: { eyes: "wide" } }, "low");
				c.facing = fly.x > c.x ? 1 : -1;
				// swat or snap ... miss!
				if (i % 2) yield* this.hold(0.14, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
				else yield* this.hold(0.14, "sitFront", { head: { eyes: "wide", mouth: "meow" } }, "low");
				fly.mode = "dodge"; fly.dx = clamp(fly.x + rand(-1, 1) * 30 * S, 10 * S, this.W - 10 * S); fly.dy = c.y - rand(28, 44) * S;
				yield* this.hold(0.2, "sitFront", { head: { eyes: "wide" } }, "low");
				if (i === 2) this.emoteArt(EM.anger, 1);
			}
			// she gives up ... and yawns
			this.lookNo();
			yield* this.hold(0.8, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
			yield* this.hold(0.2, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
			fly.mode = "mouth";
			let gulp = false;
			yield* this.hold(1.6, "sitFront", { headDy: -1, head: { eyes: "closed", mouth: "yawn", look: 2 } }, "sit", function () {
				if (!gulp && Math.hypot(fly.x - this.mouthPoint().x, fly.y - this.mouthPoint().y) < 2 * S) { gulp = true; this.killProp(fly); }
			});
			this.killProp(fly);
			yield* this.hold(0.3, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			this.emote("bang");
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.18, "sitFront", { head: { eyes: "wide", mouth: "chew", look: 2 } }, "sit");
				yield* this.hold(0.16, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			}
			this.emote("what");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
		}
	});

	// ------------------------------------------------------ 21. Kopfstoß-Attacke
	// She rubs her head against the edge of a module until it slides a bit.
	HE.addEvent({
		id: "kopfstoss", n: 21, title: "Kopfstoß-Attacke",
		weight: function () { return this.edgeSpot() ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.edgeSpot();
			if (!sp) return;
			const el = this.surfEl(sp.surf);
			if (!(yield* this.goTo(sp.surf, sp.x, 15 * S))) return;
			yield* this.turn(-sp.dir);
			yield* this.turn(sp.dir);
			// rubbing her cheek on the corner, the module creeps sideways
			let moved = 0;
			const max = rand(8, 14);
			const old = el ? { translate: el.style.translate, transition: el.style.transition } : null;
			if (el) this.ev.undo.push(function () {
				setTimeout(function () {
					el.style.transition = (old.transition ? old.transition + ", " : "") + "translate 1.2s ease";
					el.style.translate = old.translate || "";
					setTimeout(function () { el.style.transition = old.transition; }, 1400);
				}, 15000);
			});
			const n = Math.floor(rand(6, 10));
			for (let i = 0; i < n; i++) {
				yield* this.hold(0.28, "eat", { dip: -1, head: { eyes: "happy", ears: i % 2 ? "twitchL" : "up" } }, "up");
				yield* this.hold(0.28, "eat", { dip: 1, head: { eyes: "happy" } }, "up");
				if (el && i > 1 && moved < max) {
					const step = Math.min(max - moved, rand(1, 2.5));
					moved += step;
					el.style.translate = (sp.dir * moved).toFixed(1) + "px 0";
					c.x += sp.dir * step;
					if (i % 3 === 0) this.emote("heart");
				}
			}
			this.refreshSurfaces();
			yield* this.hold(1.2, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			this.emoteArt(EM.purr, 1.6);
			yield* this.hold(1.5, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
		}
	});

	// ----------------------------------------------------- 22. Geheimes Treffen
	// Another cat peeks in from the edge of the screen. They stare at each
	// other ... then it is gone.
	const TABBY = { K: "#c8661e", k: "#e08a3a", W: "#f6e2c8", w: "#d8bea0", E: "#d8c040", l: "#8a4a14" };
	HE.addEvent({
		id: "treffen", n: 22, title: "Geheimes Treffen",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 0))) return;
			const left = c.x > this.W / 2;
			const ex = left ? -4 * S : this.W + 4 * S;
			const other = this.otherCat(TABBY, { x: left ? -28 * S : this.W + 28 * S, y: this.floorY, layer: "back" });
			other.flip = left ? 1 : -1;
			other.cat.pose = "stand"; other.cat.opts = { head: { turn: 2, eyes: "open" } };
			let phase = "in";
			other.update = function (p, dt) {
				const tx = phase === "in" ? ex : left ? -30 * S : this.W + 30 * S;
				p.x += clamp(tx - p.x, -40 * S * dt, 40 * S * dt);
				if (phase === "out" && Math.abs(p.x - tx) < 1) this.killProp(p);
			};
			this.lookAt(other);
			yield* this.hold(2, "stand", { head: { eyes: "open" } }, "up");
			c.facing = left ? -1 : 1;
			yield* this.hold(0.6, "stand", { head: { eyes: "wide" } }, "up");
			// the stare
			const T = rand(6, 9);
			yield* this.hold(T, "stand", { head: { eyes: "wide" } }, "up", function (e) {
				this.blinkT = 1;
				const blink = e > T * 0.6 && e < T * 0.6 + 0.9;
				this.setPose("stand", { head: { eyes: blink ? "closed" : "wide" } }, "up");
				other.cat.opts = { head: { turn: 2, eyes: e > T * 0.62 && e < T * 0.62 + 0.9 ? "closed" : "open" } };
			});
			phase = "out";
			other.cat.opts = { head: { turn: 1, eyes: "open" } };
			yield* this.hold(1.6, "stand", { head: { eyes: "open" } }, "up");
			this.lookNo();
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2 } }, "sit");
		}
	});

	// --------------------------------------------------------- 23. Fernbedienung
	// She steps on a module and it flashes. It wasn't her.
	HE.addEvent({
		id: "fernbedienung", n: 23, title: "Fernbedienung",
		weight: function () { return this.raisedSpot({ module: true }) ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.raisedSpot({ module: true, minW: 20 * S });
			if (!sp) return;
			const el = this.surfEl(sp.surf);
			if (!(yield* this.goTo(sp.surf, sp.r[0] + (sp.r[1] - sp.r[0]) * 0.2, 15 * S))) return;
			const x1 = sp.r[0] + (sp.r[1] - sp.r[0]) * 0.8;
			const half = (x1 - c.x) * 0.5, x0 = c.x;
			yield* this.walkTo(x1, 12 * S, function () { return Math.abs(c.x - x0) > Math.abs(half); });
			c.v = 0;
			const old = el ? el.style.filter : "";
			if (el) this.ev.undo.push(function () { el.style.filter = old; });
			const pose = this.pose.name === "walk" ? "walk" : "stand";
			for (let i = 0; i < 6 && el; i++) {
				el.style.filter = i % 2 ? old : (i === 2 ? "invert(1)" : "brightness(2.2)");
				yield* this.hold(0.1, pose, { head: { eyes: "wide" } }, "puff");
			}
			if (el) el.style.filter = old;
			yield* this.hold(0.6, pose, { head: { eyes: "wide", look: 1 } }, "puff");
			// not me.
			yield* this.hold(0.5, "sitFront", { head: { turn: c.facing > 0 ? -1 : 1, eyes: "half" } }, "sit");
			this.emote("note");
			this.say("Ich war's nicht.", 2);
			yield* this.hold(2.2, "sitFront", { head: { turn: c.facing > 0 ? -2 : 2, eyes: "half" } }, "sit");
			yield* this.walkTo(x1, 14 * S);
		}
	});

	// ---------------------------------------------------------- 24. Schwanz-Feind
	// She discovers her own tail, chases it in circles and falls over.
	HE.addEvent({
		id: "schwanz", n: 24, title: "Schwanz-Feind",
		run: function* () {
			const S = this.S, c = this.cat;
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit");
			// what is THAT?
			this.twitch = 1;
			yield* this.hold(1.2, "sit", { head: { eyes: "wide", turn: -2 } }, "low");
			this.twitch = 1;
			yield* this.hold(0.9, "crouch", { head: { eyes: "wide", turn: -2 } }, "low", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide", turn: -2 } }, "low");
			});
			// round and round, faster and faster
			const n = Math.floor(rand(6, 10));
			this.turnFast = true;
			for (let i = 0; i < n; i++) {
				c.facing = -c.facing;
				this.setPose("stand", { head: { eyes: "wide", turn: -1 } }, "back");
				let e = 0;
				do { e += yield; } while (this.trans && this.trans.turning && e < 0.3);
				yield* this.hold(Math.max(0.03, 0.18 - i * 0.02), "crouch", { head: { eyes: "wide", turn: -2 } }, "back");
			}
			this.turnFast = false;
			// ... and over she goes
			this.emoteArt(EM.star, 2, -4 * S);
			this.emoteArt(EM.star, 2, 4 * S);
			yield* this.hold(rand(2.2, 3), "onBack", { head: { turn: 2, eyes: "dizzy", mouth: "tongue" } }, "relaxed", function (e) {
				this.setPose("onBack", { frame: Math.floor(e / 0.5) % 2, head: { turn: 2, eyes: "dizzy", mouth: "tongue" } }, "relaxed");
			});
			yield* this.hold(0.6, "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.hold(0.6, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			this.emoteArt(EM.blush, 1.4, 0);
			yield* this.washFace(1);
		}
	});

	// ------------------------------------------------------- 25. Pizza-Lieferung
	// A tiny delivery man brings her a fish, bows and leaves.
	const COURIER = [
		["..RRRR...", ".RRRRRR..", "..pppp...", "..pkpp...", "..pppp...", "..nnnn...", ".nnnnnaa.", ".nnnnnaa.", ".pnnnnaa.", "..nnnn...", "..DDDD...", "..D..D...", "..D..D...", ".kk..kk.."],
		["..RRRR...", ".RRRRRR..", "..pppp...", "..pkpp...", "..pppp...", "..nnnn...", ".nnnnnaa.", ".nnnnnaa.", ".pnnnnaa.", "..nnnn...", "..DDDD...", "...DD....", "...DD....", "..kkk...."],
		[".........", ".........", ".........", "...RRRR..", "..RRRRRR.", "...pppp..", "..nnnnn..", ".nnnnnn..", ".nnnnn...", "..nnnn...", "..DDDD...", "..D..D...", "..D..D...", ".kk..kk.."]
	];
	HE.addEvent({
		id: "lieferung", n: 25, title: "Pizza-Lieferung",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 30))) return;
			const left = c.x > this.W / 2;
			const dir = left ? 1 : -1;
			const stop = c.x - dir * 26 * S;
			const man = this.prop(COURIER, { x: left ? -10 * S : this.W + 10 * S, y: this.floorY, layer: "back" });
			man.flip = dir;
			let phase = "in";
			man.update = function (p, dt) {
				if (phase === "in") {
					p.x += dir * 22 * S * dt;
					p.frame = Math.floor(p.t * 6) % 2;
					if (dir * (p.x - stop) >= 0) { p.x = stop; phase = "wait"; p.frame = 0; }
				} else if (phase === "bow") p.frame = 2;
				else if (phase === "out") {
					p.flip = -dir;
					p.x -= dir * 26 * S * dt;
					p.frame = Math.floor(p.t * 7) % 2;
					if (p.x < -20 * S || p.x > this.W + 20 * S) this.killProp(p);
				} else p.frame = 0;
			};
			this.lookAt(man);
			c.facing = -dir;
			yield* this.hold(1, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (phase === "in" && w < 15) { this.setPose("sit", { head: { eyes: "wide" } }, "up"); w += yield; }
			// here you go: a fish
			const fish = this.spawnToy("treat");
			if (fish) { fish.x = man.x + dir * 7 * S; fish.y = this.floorY - 7 * S; fish.vy = 0; fish.eating = true; fish.life = 60; }
			phase = "bow";
			yield* this.hold(1.1, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			phase = "out";
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "up");
			this.lookNo();
			if (fish && !fish.dead) {
				const side = c.x < fish.x ? -1 : 1;
				yield* this.walkTo(fish.x + side * 11 * S, 14 * S);
				c.facing = -side;
				yield* this.bEat(fish);
			}
		}
	});

	// ------------------------------------------------------------ 26. Kochshow
	// Chef's hat on, she stirs a tiny pot. What comes out is a mouse.
	const POT = [
		["....SS....SS", "...S..S..S..", "sssssssssssss", "SsSSSSSSSSSsS", ".SSSSSSSSSSS.", ".SSSSSSSSSSS.", "..SSSSSSSSS.."],
		["...SS....SS.", "..S..S..S...", "sssssssssssss", "SsSSSSSSSSSsS", ".SSSSSSSSSSS.", ".SSSSSSSSSSS.", "..SSSSSSSSS.."]
	];
	const STEAM = ["..X.", ".X..", "..X.", ".X.."];
	function steam(self, x, y) {
		const S = self.S;
		const p = self.prop(STEAM, { x: x + rand(-3, 3) * S, y: y, op: 0.7, scale: Math.max(2, S - 1) });
		p.update = function (q, dt) { q.y -= 10 * S * dt; q.op = Math.max(0, 0.7 - q.t * 0.4); if (q.t > 1.8) this.killProp(q); };
	}
	HE.steam = steam;
	HE.addEvent({
		id: "kochshow", n: 26, title: "Kochshow",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 28))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const pot = this.prop(POT, { x: c.x + dir * 14 * S, y: this.floorY, fadeIn: 0.4 });
			this.wear("chef");
			c.facing = dir;
			yield* this.hold(1, "sitFront", { head: { look: 2 } }, "sit");
			this.say("Heute: Überraschung!", 2);
			yield* this.hold(2.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			const T = rand(7, 10);
			let st = 0;
			yield* this.hold(T, "sitFront", {}, "up", function (e, dt) {
				const k = Math.floor(e / 0.25) % 2;
				pot.frame = k;
				this.setPose("sitFront", { paw: k ? "kneadL" : "kneadR", head: { eyes: "half", turn: dir > 0 ? 1 : -1 } }, "up");
				st += dt;
				if (st > 0.5) { st = 0; steam(this, pot.x, pot.y - 6 * S); }
			});
			this.emoteArt(EM.spark, 1.2, 0);
			this.say("Ding!", 1);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			// a mouse jumps out of the pot
			const mouse = this.spawnToy("mouse");
			if (!mouse) return;
			mouse.x = pot.x; mouse.y = pot.y - 7 * S; mouse.surf = null; mouse.vy = -380 * S / 4; mouse.vx = dir * 160 * S / 4; mouse.dir = dir;
			yield* this.hold(0.4, "sitFront", { head: { eyes: "wide" } }, "up");
			this.killProp(pot, 1);
			yield* this.bPlay(mouse);
		}
	});

	// ------------------------------------------------------------- 27. Bürojob
	// She sits at a tiny laptop and types like mad, coffee next to her.
	const LAPTOP = [
		["SSSSSSSSSSSSSS", "SssssssssssssS", "SsssssssssssSS", "SsssssaassssSS", "SssssaaaasssSS", "SsssssaassssSS", "SssssssssssssS", "SssssssssssssS", "SSSSSSSSSSSSSS", "llllllllllllll"],
		["..............", "..............", "..............", "..............", "..............", "..............", "..............", "..............", "SSSSSSSSSSSSSS", "llllllllllllll"]
	];
	const MUG = ["iiiii.", "iqqqiii", "iqqqi.i", "iqqqiii", "iiiii.."];
	HE.addEvent({
		id: "buero", n: 27, title: "Bürojob",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 20))) return;
			const lap = this.prop(LAPTOP, { x: c.x + 0.5 * S, y: this.floorY, fadeIn: 0.4 });
			const dir = c.x < this.W / 2 ? 1 : -1;
			const mug = this.prop(MUG, { x: c.x + dir * 13 * S, y: this.floorY, fadeIn: 0.4 });
			yield* this.hold(1, "sitFront", { head: { look: 2 } }, "sit");
			let st = 0;
			for (let round = 0; round < 2; round++) {
				const T = rand(5, 8);
				yield* this.hold(T, "sitFront", {}, "up", function (e, dt) {
					const k = Math.floor(e / 0.09) % 4;
					this.setPose("sitFront", { paw: k === 1 ? "kneadL" : k === 3 ? "kneadR" : undefined, head: { eyes: "open", look: 0 } }, "up");
					st += dt;
					if (st > 0.8) { st = 0; HE.steam(this, mug.x, mug.y - 5 * S); }
				});
				if (round === 0) {
					// a sip of coffee
					this.say(pick(["*tipp tipp tipp*", "Miau-Mails ..."]), 1.5);
					yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
					yield* this.hold(0.9, "sitFront", { head: { turn: dir > 0 ? 2 : -2, eyes: "half", mouth: "tongue" } }, "sit");
					yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
				}
			}
			// Feierabend
			lap.frame = 1;
			this.say("Feierabend!", 1.5);
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.killProp(lap, 0.6); this.killProp(mug, 0.6);
			yield* this.stretch();
		}
	});

	// ---------------------------------------------------------- 28. Katzengedicht
	HE.addEvent({
		id: "gedicht", n: 28, title: "Katzengedicht",
		run: function* () {
			const S = this.S;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			this.say("Ein Gedicht.", 1.6);
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit");
			const lines = ["Miau.", "Miau.\nMiau.", "Miau.\nMiau.\nMiau."];
			for (let i = 0; i < lines.length; i++) {
				this.say(lines[i], 2.2);
				yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "closed", mouth: "meow" } }, "sit");
				yield* this.hold(1.7, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit");
			}
			yield* this.hold(0.5, "sitFront", { head: { look: 2 } }, "sit");
			// a deep bow
			yield* this.hold(0.9, "stand", { low: 4, headDy: 1, head: { eyes: "closed", turn: 0 } }, "up");
			this.emote("heart");
			yield* this.hold(0.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.emote("heart");
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});
})(window);

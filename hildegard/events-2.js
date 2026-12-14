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
			const A = HE.anim20;
			const glass = this.prop(mirrorGlass(), { x: mx, y: fy - 2 * S, layer: "back", op: 0.22, fadeIn: 0.6 });
			const rs = Math.max(2, S - 1);
			const refl = this.otherCat(this.cfg.colors || {}, { scale: rs, x: mx, y: fy - 4 * S, layer: "back", fadeIn: 1.2, op: 0.85 });
			const frame = this.prop(mirrorFrame(), { x: mx, y: fy, layer: "back", fadeIn: 0.6 });
			const self = this;
			// Meow Prime delivers the mirror, glass and frame together; the
			// reflection only shows up once it stands
			refl.fadeIn = 0; refl.k = 0;
			yield* this.deliver([frame, glass], { pose: "stand", opts: { head: { eyes: "open" } } });
			refl.fadeIn = 1.2;
			if (A) A.glint(self, mx - 4 * S, fy - 20 * S, 0.8);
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
			// the reflection fades first, then the mirror sinks away
			this.killProp(refl, 0.5);
			if (A) {
				A.popOut(this, frame, 0.6);
				A.run(this, 0.6, function () { glass.sx = frame.sx; glass.sy = frame.sy; });
				this.killProp(glass, 0.6);
			} else { this.killProp(frame, 0.8); this.killProp(glass, 0.8); }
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
			let dir = fromLeft ? 1 : -1, bumps = 0, dustT = 0;
			const A = HE.anim20;
			vac.update = function (p, dt) {
				p.x += dir * 24 * this.S * dt;
				// a little trail of dust behind it (it's not very good at its job)
				if (A && (dustT -= dt) <= 0) { dustT = 0.45; A.dust(this, p.x - dir * 6 * this.S, p.y, 1, -dir, 0.5); }
				// bump: it squashes and turns
				if (p.bumpT > 0) { p.bumpT -= dt; const w = Math.sin((0.4 - p.bumpT) / 0.4 * Math.PI * 3) * (p.bumpT / 0.4) * 0.15; p.sx = 1 - w; p.sy = 1 + w; }
				p.frame = Math.floor(p.t * 3) % 2;
				p.y = this.floorY + (Math.floor(p.t * 20) % 2 ? 0 : -0.5);
				// it bumps into the far wall once and drives back out
				if (!bumps && (dir > 0 ? p.x > W - 10 * this.S : p.x < 10 * this.S)) { bumps = 1; dir = -dir; p.bumpT = 0.4; p.flip = -p.flip; }
				if (bumps && (p.x < -20 * this.S || p.x > W + 20 * this.S)) this.killProp(p);
			};
			this.lookAt(vac);
			yield* this.hold(1.2, "stand", { head: { eyes: "open" } }, "up");
			let w = 0;
			while (Math.abs(vac.x - c.x) > 70 * S && w < 10) w += yield;
			this.emote("bang");
			this.say("!!!", 0.8);
			this.holdScale = true;
			yield* this.hold(0.3, "arch", { head: { eyes: "wide", ears: "flat" } }, "puff", function (e) {
				const k = Math.sin(Math.min(1, e / 0.3) * Math.PI);
				c.sy = 1 + 0.12 * k; c.sx = 1 - 0.05 * k;
			});
			this.holdScale = false;
			if (A) A.dust(this, c.x, c.y, 4, 0, 1.2);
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
			this.holdScale = true;
			while (!vac.dead && w < 30) {
				this.setPose("crouch", { head: { eyes: "wide", ears: "flat" } }, "puff");
				// trembling, pressed flat
				c.sy = 0.96 + Math.sin(w * 47) * 0.01; c.sx = 1.03;
				w += yield;
			}
			this.holdScale = false;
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
			// knead the appointment flat first, then settle on it
			yield* this.hold(0.4, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
			yield* this.knead(rand(1.6, 2.4));
			yield* this.turn(-this.cat.facing);
			yield* this.hold(0.3, "sit", { head: { eyes: "half" } }, "sit");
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
			this.say(pick(this.weatherGripe ? this.weatherGripe() : ["Regen?!", "Schon wieder Regen.", "Pfff."]), 2);
			// her own little rain cloud gathers over her head
			const cloud = this.prop(CLOUD, { x: c.x, y: c.y - 30 * S, layer: "top", op: 0.95, fadeIn: 1.2 });
			let dropT = 0;
			cloud.update = function (p, dt) {
				const S2 = this.S, hp = this.catPoint(this.headLocal ? this.headLocal[0] + 6 : 22, this.headLocal ? this.headLocal[1] : 2);
				p.x = lerp(p.x, hp.x, Math.min(1, dt * 2)) + Math.sin(p.t * 1.3) * 0.3;
				p.y = hp.y - 10 * S2 + Math.sin(p.t * 1.7) * 1 * S2;
				p.sx = p.sy = Math.min(1, 0.5 + p.t);
				if (p.t > 1.5 && !p.dying && (dropT -= dt) <= 0) {
					dropT = rand(0.12, 0.3);
					const x0 = p.x + rand(-6, 6) * S2, yEnd = hp.y + rand(0, 3) * S2;
					const d = this.prop(["A", "A"], { x: x0, y: p.y, scale: Math.max(1, Math.round(S2 / 2)), layer: "top" });
					d.update = function (q, dt2) { q.y += 70 * S2 * dt2; if (q.y > yEnd) this.killProp(q); };
				}
			};
			yield* this.hold(rand(10, 15), "sit", { head: { eyes: "half", ears: "flat" } }, "low", function (e) {
				const growl = Math.floor(e / 1.6) % 4 === 2;
				this.setPose(Math.floor(e / 4) % 2 ? "crouch" : "sit", { head: { eyes: "half", ears: "flat", mouth: growl ? "meow" : "closed" } }, "low");
			});
			// turns her back on it, with one last glare over the shoulder
			this.lookNo();
			yield* this.turn(-c.facing);
			yield* this.hold(rand(3, 5), "sit", { head: { eyes: "half", ears: "flat" } }, "sit");
			// the cloud drifts off and fades
			cloud.update = function (p, dt) { p.y -= 8 * this.S * dt; p.sx = p.sy = Math.max(0.4, p.sx - dt * 0.4); };
			this.killProp(cloud, 1.5);
			yield* this.hold(1.2, "sit", { head: { eyes: "half", ears: "flat", turn: -2 } }, "low");
			yield* this.hold(1.5, "sit", { head: { eyes: "half" } }, "sit");
		}
	});

	const CLOUD = [
		"....llll......",
		"..llxxxxll.ll.",
		".lxxxxxxxxlxxl",
		"lxxxxxxxxxxxxl",
		"llxxxxxxxxxxll",
		".llllllllllll."
	];

	// --------------------------------------------------------- 17. Yoga-Kurs
	// The front stretch, but it gets longer ... and longer ... until it
	// snaps back like a rubber band.
	const MAT = ["jjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjj", "pjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjp"];
	HE.addEvent({
		id: "yoga", n: 17, title: "Yoga-Kurs",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 34))) return;
			const A = HE.anim20;
			// the mat rolls out from one end
			const mw = MAT[0].length * S;
			const mat = this.prop(MAT, { x: c.x - mw / 2, y: this.floorY + 1, ax: 0, layer: "back" });
			mat.k = 0;
			// Meow Prime brings it rolled up; then it rolls out
			const roll = this.prop([".jj.", "jppj", "jjjj", ".jj."], { x: c.x - mw / 2 + 2 * S, y: this.floorY + 1, layer: "back" });
			yield* this.deliver(roll, { pose: "stand", opts: { head: { eyes: "open" } } });
			mat.sx = 0.05; mat.k = 1;
			roll.update = function (p) { p.x = mat.x + mw * mat.sx - 1 * S; p.rot = mat.sx * 720; p.op = 1 - mat.sx; if (mat.sx >= 1) this.killProp(p); };
			if (A) A.run(this, 0.7, function (t) { mat.sx = 0.05 + 0.95 * A.easeOut(t); });
			else mat.sx = 1;
			yield* this.hold(0.8, "stand", { head: { eyes: "open" } }, "up");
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
			// rolled up again
			if (A) A.run(this, 0.5, function (t) { mat.sx = Math.max(0.05, 1 - A.easeIn(t)); });
			this.killProp(mat, 0.6);
			yield* this.hold(0.6, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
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
			const dur = rand(20, 32), A = HE.anim20;
			let dinged = false;
			yield* this.hold(dur, "brick", { head: { look: 2 } }, "sit", function (e) {
				// a perfect rectangle: *ding*
				if (!dinged && e > 0.5 && A) {
					dinged = true;
					const p1 = this.catPoint(4, 14), p2 = this.catPoint(27, 12);
					A.glint(this, p1.x, p1.y, 0.7); A.glint(this, p2.x, p2.y, 0.9);
					this.emoteArt(EM.spark, 1.2, 0);
				}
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
			// ... and she snaps out of it: a quick shake of the head, and on she goes
			yield* this.hold(0.12, pose, { head: { turn: 1, eyes: "closed", ears: "twitchL" } }, "up");
			yield* this.hold(0.12, pose, { head: { turn: -1, eyes: "closed", ears: "twitchR" } }, "up");
			yield* this.hold(0.12, pose, { head: { turn: 1, eyes: "half" } }, "up");
			yield* this.hold(0.35, "stand", { head: { eyes: "open" } }, "up");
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
				else if (p.mode === "dodge") {
					tx = p.dx; ty = p.dy; sp = 160 * S;
					if (Math.hypot(tx - p.x, ty - p.y) < 2 * S) p.mode = "buzz";
					// a little whoosh trail
					if (Math.floor(p.t * 30) % 2) { const tr = this.prop(["A"], { x: p.x, y: p.y, scale: Math.max(1, Math.round(S / 2)), layer: "top", op: 0.5 }); this.killProp(tr, 0.25); }
				}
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
				// wind up ... swat or snap ... miss!
				this.holdScale = true;
				if (i % 2) {
					yield* this.hold(0.18, "sit", { paw: "lift", head: { eyes: "wide" } }, "low", function (e) { c.sy = 1 - 0.06 * ease(e / 0.18); c.sx = 1 + 0.03 * ease(e / 0.18); });
					c.sy = 1.08; c.sx = 0.95;
					yield* this.hold(0.14, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
				} else {
					yield* this.hold(0.16, "sitFront", { head: { eyes: "wide" } }, "low", function (e) { c.sy = 1 - 0.05 * ease(e / 0.16); });
					c.sy = 1.06;
					yield* this.hold(0.14, "sitFront", { head: { eyes: "wide", mouth: "meow" } }, "low");
				}
				this.holdScale = false;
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
			// snap shut: a gulp that goes right through her
			this.holdScale = true;
			yield* this.hold(0.3, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit", function (e) {
				const t = e / 0.3;
				c.sx = 1 + Math.sin(t * Math.PI) * 0.06; c.sy = 1 - Math.sin(t * Math.PI) * 0.04;
			});
			this.holdScale = false;
			this.emote("bang");
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.18, "sitFront", { head: { eyes: "wide", mouth: "chew", look: 2 } }, "sit");
				yield* this.hold(0.16, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			}
			// ... and a satisfied lick
			yield* this.hold(0.5, "sitFront", { head: { eyes: "happy", mouth: "tongue", look: 2 } }, "sit");
			this.emote("what");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
		}
	});

	// ======================================================================
	// Animation helpers for events 21-40: props grow out of the floor and
	// shrink away instead of popping in and out, toys fade in, little
	// figures turn around with a squeeze, her picture dissolves when her
	// colors change. All of it is a few numbers per frame (cheap on a Pi).
	const easeOut = function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
	const backOut = function (t) { t = clamp(t, 0, 1); const s = 1.7; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
	const ANIMS = [];
	const FX = HE.fx2140 = {
		ease: ease, easeOut: easeOut, backOut: backOut,
		// fn(t, dt) is called every frame until it returns true
		run: function (fn) { ANIMS.push({ fn: fn, t: 0 }); },
		tick: function (dt) {
			for (let i = ANIMS.length - 1; i >= 0; i--) {
				const a = ANIMS[i];
				a.t += dt;
				let done = true;
				try { done = a.fn(a.t, dt); } catch (e) { done = true; }
				if (done) ANIMS.splice(i, 1);
			}
		},
		// a prop springs up out of the floor (anchor: bottom middle)
		popIn: function (p, d, delay) {
			d = d || 0.45; delay = delay || 0;
			p.fadeIn = 0; p.k = 0; p.sx = 0.6; p.sy = 0.15;
			FX.run(function (t) {
				if (p.dead || p.dying) return true;
				const u = (t - delay) / d;
				if (u < 0) return false;
				p.k = clamp(u * 2.5, 0, 1);
				p.sy = Math.max(0.05, lerp(0.15, 1, backOut(u)));
				p.sx = lerp(0.6, 1, easeOut(u * 1.3));
				if (u >= 1) { p.sx = p.sy = 1; p.k = 1; return true; }
				return false;
			});
			return p;
		},
		// ... and sinks away again: a little hop, then squashed flat and gone
		popOut: function (self, p, d) {
			if (!p || p.dead || p.leaving) return;
			p.leaving = true;
			d = d || 0.4;
			const op0 = p.op;
			FX.run(function (t) {
				if (p.dead) return true;
				const u = t / d;
				if (u < 0.25) { p.sy = 1 + 0.12 * Math.sin(u / 0.25 * Math.PI); p.sx = 1 - 0.06 * Math.sin(u / 0.25 * Math.PI); }
				else { const v = ease((u - 0.25) / 0.75); p.sy = lerp(1, 0.08, v); p.sx = lerp(1, 1.25, v); p.op = op0 * (1 - ease((u - 0.45) / 0.55)); }
				if (u >= 1) { self.killProp(p); return true; }
				return false;
			});
		},
		// a toy (engine toy, no own fade) fades in
		toyIn: function (toy, d) {
			if (!toy || !toy.frames) return toy;
			toy.frames.forEach(function (f) { f.style.transition = "none"; f.style.opacity = 0; });
			void toy.el.offsetWidth;
			toy.frames.forEach(function (f) { f.style.transition = "opacity " + (d || 0.5) + "s ease-out"; f.style.opacity = 1; });
			return toy;
		},
		// a prop turns around: narrower, flip, wider again
		flipProp: function (p, flip, d) {
			d = d || 0.3;
			let flipped = false;
			FX.run(function (t) {
				if (p.dead) return true;
				const u = t / d;
				if (u >= 0.5 && !flipped) { flipped = true; p.flip = flip; }
				p.sx = u < 0.5 ? lerp(1, 0.3, ease(u * 2)) : lerp(0.3, 1, ease(u * 2 - 1));
				if (u >= 1) { p.sx = 1; return true; }
				return false;
			});
		},
		// a prop glides to x, y (eased)
		glide: function (p, x, y, d, fn) {
			const x0 = p.x, y0 = p.y;
			FX.run(function (t) {
				if (p.dead) return true;
				const u = ease(t / d);
				p.x = lerp(x0, x, u); p.y = lerp(y0, y, u);
				if (t >= d) { if (fn) fn(); return true; }
				return false;
			});
		},
		// her picture dissolves (dithered) from what is on screen now into
		// whatever is drawn next: for color changes
		dissolve: function (self, d) {
			if (self.shownPx) self.dis = { from: self.shownPx.slice(), e: 0, d: d || 0.3 };
		}
	};

	// ------------------------------------------------------ 21. Kopfstoß-Attacke
	// She rubs her cheek on the corner of a module, again and again, purring,
	// until the module creeps sideways (smoothly, it slides back later).
	HE.addEvent({
		id: "kopfstoss", n: 21, title: "Kopfstoß-Attacke",
		weight: function () { return this.edgeSpot() ? 1 : 0; },
		tick: function (dt) { FX.tick(dt); },
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.edgeSpot();
			if (!sp) return;
			const el = this.surfEl(sp.surf);
			if (!(yield* this.goTo(sp.surf, sp.x, 15 * S))) return;
			yield* this.turn(-sp.dir);
			yield* this.hold(0.5, "stand", { head: { eyes: "open" } }, "up");
			yield* this.turn(sp.dir);
			yield* this.hold(0.4, "stand", { low: 1, head: { eyes: "half" } }, "up");
			let moved = 0;
			const max = rand(8, 14);
			const old = el ? { translate: el.style.translate, transition: el.style.transition } : null;
			if (el) {
				el.style.transition = (old.transition ? old.transition + ", " : "") + "translate 0.7s cubic-bezier(.25,.8,.35,1)";
				this.ev.undo.push(function () {
					setTimeout(function () {
						el.style.transition = (old.transition ? old.transition + ", " : "") + "translate 1.6s cubic-bezier(.45,0,.3,1)";
						el.style.translate = old.translate || "";
						setTimeout(function () { el.style.transition = old.transition; }, 1800);
					}, 15000);
				});
			}
			// rub, rub, rub: the head dips and slides along the corner, the
			// body leans into it, the module gives a little each time
			const per = 0.62, x0 = c.x, T = per * Math.floor(rand(7, 10));
			let lastK = -1;
			this.holdScale = true;
			yield* this.hold(T, "stand", {}, "up", function (e, dt) {
				const ph = (e % per) / per, s = Math.sin(ph * Math.PI * 2);
				const k = Math.floor(e / per);
				this.setPose("stand", { low: 1, headDx: 1, headDy: Math.round(2 + 1.6 * s), head: { eyes: "happy", ears: s > 0.4 ? "twitchL" : "up", turn: s > 0 ? 1 : 2 } }, "up");
				c.sx = 1 + 0.035 * s;
				if (k !== lastK) {
					lastK = k;
					if (el && k >= 2 && moved < max) {
						moved += Math.min(max - moved, rand(1.2, 2.4));
						el.style.translate = (sp.dir * moved).toFixed(1) + "px 0";
					}
					if (k % 3 === 2) this.emote("heart");
				}
				c.x = lerp(c.x, x0 + sp.dir * moved, Math.min(1, dt * 3));
			});
			this.holdScale = false;
			c.x = x0 + sp.dir * moved;
			this.refreshSurfaces();
			yield* this.hold(0.5, "stand", { low: 1, head: { eyes: "half" } }, "up");
			yield* this.hold(1.2, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			this.emoteArt(EM.purr, 1.6);
			yield* this.hold(1.5, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
		}
	});

	// ----------------------------------------------------- 22. Geheimes Treffen
	// Another cat strolls in at the edge of the screen and stops. They stare
	// at each other, trade a slow cat blink ... and it strolls off again.
	const TABBY = { K: "#c8661e", k: "#e08a3a", W: "#f6e2c8", w: "#d8bea0", E: "#d8c040", l: "#8a4a14" };
	HE.addEvent({
		id: "treffen", n: 22, title: "Geheimes Treffen",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 0))) return;
			const left = c.x > this.W / 2;
			const ex = left ? -4 * S : this.W + 4 * S;
			const out = left ? -34 * S : this.W + 34 * S;
			const other = this.otherCat(TABBY, { x: out, y: this.floorY, layer: "back" });
			other.flip = left ? 1 : -1;
			const L = SP.GAITS.walk.L;
			const mood = { turn: 2, eyes: "open" };
			let target = ex, v = 0, dist = 0;
			other.update = function (p, dt) {
				const d = target - p.x;
				v = lerp(v, clamp(d * 2.2, -24 * S, 24 * S), Math.min(1, dt * 4));
				p.x += v * dt;
				dist += Math.abs(v * dt) / S;
				const moving = Math.abs(v) > 1.5 * S;
				p.cat.pose = moving ? "walk" : "stand";
				p.cat.opts = moving ? { phase: (Math.floor(dist) % L) / L, head: mood } : { head: mood };
				if (target === out && Math.abs(d) < 3 * S) this.killProp(p);
			};
			this.lookAt(other);
			yield* this.hold(1.6, "stand", { head: { eyes: "open" } }, "up");
			c.facing = left ? -1 : 1;
			this.twitch = 1;
			// creep a little closer, low on the ground
			const fr = this.surfRange(this.surfaces.floor);
			const near = clamp(left ? 70 * S : this.W - 70 * S, fr[0], fr[1]);
			if ((left && c.x > near + 20 * S) || (!left && c.x < near - 20 * S)) {
				this.walkOpts = { low: 2 };
				yield* this.walkTo(clamp(c.x + clamp(near - c.x, -45 * S, 45 * S), fr[0], fr[1]), 11 * S);
				this.walkOpts = null;
			}
			yield* this.hold(0.8, "stand", { head: { eyes: "wide", ears: "twitchR" } }, "puff");
			// the stare, then a slow blink back and forth (cats saying hello)
			const T = rand(6, 8);
			yield* this.hold(T, "stand", { head: { eyes: "wide" } }, "up", function (e) {
				const u = e / T;
				const her = u < 0.5 ? "wide" : u < 0.56 ? "half" : u < 0.66 ? "closed" : u < 0.72 ? "half" : "open";
				this.setPose(u < 0.45 ? "stand" : "sit", { head: { eyes: her } }, u < 0.45 ? "up" : "sit");
				mood.eyes = u < 0.62 ? "open" : u < 0.68 ? "half" : u < 0.78 ? "closed" : u < 0.84 ? "half" : "open";
			});
			this.emote("heart");
			yield* this.hold(0.8, "sit", { head: { eyes: "happy" } }, "sit");
			// off it goes: turns around and strolls away
			mood.turn = 1;
			FX.flipProp(other, -other.flip, 0.35);
			yield* this.hold(0.4, "sit", { head: { eyes: "open" } }, "sit");
			target = out;
			yield* this.hold(1.8, "sit", { head: { eyes: "open" } }, "sit");
			this.lookNo();
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2 } }, "sit");
		}
	});

	// --------------------------------------------------------- 23. Fernbedienung
	// She steps on a module and it goes haywire (a soft flicker, not a strobe).
	// She freezes with one paw up. It wasn't her.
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
			const old = el ? { f: el.style.filter, t: el.style.transition } : null;
			if (el) {
				el.style.transition = (old.t ? old.t + ", " : "") + "filter 0.16s ease-out";
				this.ev.undo.push(function () { el.style.filter = old.f; setTimeout(function () { el.style.transition = old.t; }, 900); });
			}
			// the module flickers through colors; she freezes mid-step
			const seq = ["brightness(1.9)", "", "hue-rotate(150deg) saturate(1.8)", "brightness(1.5) hue-rotate(-80deg)", "", "contrast(1.6) brightness(1.4)", "hue-rotate(60deg)", ""];
			const pose = this.pose.name === "walk" ? "walk" : "stand";
			this.holdScale = true;
			for (let i = 0; i < seq.length; i++) {
				if (el) el.style.filter = seq[i] || old.f;
				yield* this.hold(0.17, pose, { head: { eyes: "wide", ears: i > 2 ? "flat" : "up" } }, "puff", function (e) { c.sy = 1 - 0.04 * Math.min(1, i / 3); });
			}
			if (el) { el.style.transition = (old.t ? old.t + ", " : "") + "filter 0.6s ease"; el.style.filter = old.f; }
			this.holdScale = false;
			yield* this.hold(0.7, "stand", { low: 2, head: { eyes: "wide", look: 1, ears: "flat" } }, "puff");
			yield* this.hold(0.4, "stand", { head: { eyes: "open", look: 1 } }, "low");
			// not me.
			yield* this.hold(0.6, "sitFront", { head: { turn: c.facing > 0 ? -1 : 1, eyes: "half" } }, "sit");
			this.emote("note");
			this.say("Ich war's nicht.", 2);
			yield* this.hold(2.2, "sitFront", { head: { turn: c.facing > 0 ? -2 : 2, eyes: "half" } }, "sit");
			yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			yield* this.walkTo(x1, 14 * S);
		}
	});

	// ---------------------------------------------------------- 24. Schwanz-Feind
	// She discovers her own tail, chases it in circles, staggers and falls over.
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
			// dizzy: she sways on the spot ...
			this.holdScale = true;
			yield* this.hold(1, "stand", { head: { eyes: "dizzy" } }, "relaxed", function (e) {
				c.sx = 1 + Math.sin(e * 11) * 0.06;
				c.sy = 1 - Math.abs(Math.sin(e * 11)) * 0.035;
			});
			this.holdScale = false;
			// ... and over she goes
			this.emoteArt(EM.star, 2, -4 * S);
			this.emoteArt(EM.star, 2, 4 * S);
			yield* this.hold(rand(2.2, 3), "onBack", { head: { turn: 2, eyes: "dizzy", mouth: "tongue" } }, "relaxed", function (e) {
				this.setPose("onBack", { frame: Math.floor(e / 0.5) % 2, head: { turn: 2, eyes: "dizzy", mouth: "tongue" } }, "relaxed");
			});
			yield* this.hold(0.8, "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.hold(0.6, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			this.emoteArt(EM.blush, 1.4, 0);
			yield* this.washFace(1);
		}
	});

	// ------------------------------------------------------- 25. Paket-Lieferung
	// A tiny Meow Prime courier walks in with a parcel, sets it down, bows and
	// walks off. She sniffs it, taps it, the flaps pop open: a fish!
	const COURIER = [
		["..nnnn...", ".nnnnnnD.", "..pppp...", "..pkpp...", "..pppp...", "..nnnn...", ".nnnnnpp.", ".nnnnn...", ".nnnnn...", "..nnnn...", "..DDDD...", "..D..D...", "..D..D...", ".kk..kk.."],
		["..nnnn...", ".nnnnnnD.", "..pppp...", "..pkpp...", "..pppp...", "..nnnn...", ".nnnnnpp.", ".nnnnn...", ".nnnnn...", "..nnnn...", "..DDDD...", "...DD....", "...DD....", "..kkk...."],
		[".........", ".........", ".........", "...nnnn..", "..nnnnnnD", "...pppp..", "..nnnnn..", ".nnnnnn..", ".nnnnnpp.", "..nnnn...", "..DDDD...", "..D..D...", "..D..D...", ".kk..kk.."]
	];
	const PARCEL = [
		["..............", "..............", "..............", "CCCCCCnnCCCCCC", "CccccCnnCccccC", "CccccCnnCccccC", "CccWWWWWWWWccC", "CccWWWWWWWWccC", "CccWWWWWWWWccC", "CccccccccccccC", "CccccccccccccC", "CccccccccccccC", "CCCCCCCCCCCCCC"],
		["Cc..........cC", ".Cc........cC.", "..Cc......cC..", "CCUUUUUUUUUUCC", "CccccccccccccC", "CccccccccccccC", "CccWWWWWWWWccC", "CccWWWWWWWWccC", "CccWWWWWWWWccC", "CccccccccccccC", "CccccccccccccC", "CccccccccccccC", "CCCCCCCCCCCCCC"]
	];
	// a parcel prop with the "Meow Prime" label on it; .open() pops the flaps
	function parcel(self, x, y) {
		const S = self.S;
		const box = document.createElement("div");
		box.style.position = "relative";
		const cv = PARCEL.map(function (r) { return HE.eventArt(r, S); });
		cv[1].style.display = "none";
		box.appendChild(cv[0]); box.appendChild(cv[1]);
		const lab = document.createElement("div");
		lab.textContent = "Meow Prime";
		lab.style.cssText = "position:absolute;left:" + 3 * S + "px;top:" + 6 * S + "px;width:" + 8 * S + "px;height:" + 3 * S + "px;line-height:" + 1.5 * S + "px;" +
			"text-align:center;font:bold " + Math.round(1.45 * S) + "px Arial,sans-serif;color:#1f3266;letter-spacing:-0.03em;overflow:hidden;white-space:normal;word-spacing:9em";
		box.appendChild(lab);
		const p = self.prop(box, { x: x, y: y, w: 14 * S, h: 13 * S });
		p.open = function () { cv[0].style.display = "none"; cv[1].style.display = ""; };
		return p;
	}
	HE.miazonParcel = parcel;
	HE.addEvent({
		id: "lieferung", n: 25, title: "Paket-Lieferung",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 30))) return;
			const left = c.x > this.W / 2;
			const dir = left ? 1 : -1;
			const stop = c.x - dir * 30 * S;
			const man = this.prop(COURIER, { x: left ? -10 * S : this.W + 10 * S, y: this.floorY, layer: "back" });
			man.flip = dir;
			const box = parcel(this, man.x, this.floorY - 5 * S);
			let phase = "in", v = 0, dist = 0, carry = true;
			man.update = function (p, dt) {
				if (phase === "in" || phase === "out") {
					const tx = phase === "in" ? stop : (dir > 0 ? -20 * S : this.W + 20 * S);
					const d = tx - p.x;
					v = lerp(v, clamp(d * 2.5, -24 * S, 24 * S), Math.min(1, dt * 5));
					p.x += v * dt;
					dist += Math.abs(v * dt);
					p.frame = Math.abs(v) > 3 * S ? Math.floor(dist / (3 * S)) % 2 : 0;
					if (phase === "in" && Math.abs(d) < 0.5 * S) { p.x = tx; phase = "wait"; p.frame = 0; }
					if (phase === "out" && Math.abs(d) < 2 * S) this.killProp(p);
				}
				if (carry) { box.x = p.x + dir * 6 * S; box.y = this.floorY - 5 * S - (p.frame === 1 ? S : 0); }
			};
			this.lookAt(man);
			c.facing = -dir;
			yield* this.hold(1, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (phase === "in" && w < 15) { this.setPose("sit", { head: { eyes: "wide", ears: w > 1 ? "twitchR" : "up" } }, "up"); w += yield; }
			// he bends down and puts the parcel on the floor
			man.frame = 2; phase = "put"; carry = false;
			FX.glide(box, man.x + dir * 8 * S, this.floorY, 0.45);
			yield* this.hold(0.6, "sit", { head: { eyes: "wide" } }, "up");
			man.frame = 0;
			this.lookAt(box);
			yield* this.hold(0.5, "sit", { head: { eyes: "open" } }, "up");
			// a bow, and off he goes
			this.lookAt(man);
			man.frame = 2; phase = "bow";
			yield* this.hold(0.9, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			man.frame = 0;
			FX.flipProp(man, -dir, 0.3);
			yield* this.hold(0.3, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			phase = "out"; v = 0;
			yield* this.hold(1, "sit", { head: { eyes: "open" } }, "up");
			this.lookAt(box);
			// sniff ... tap ... open!
			const side = c.x < box.x ? -1 : 1;
			yield* this.walkTo(box.x + side * 15 * S, 10 * S);
			c.facing = -side;
			yield* this.hold(0.5, "stand", { low: 1, head: { eyes: "open" } }, "up");
			yield* this.hold(0.9, "stand", { headDx: 1, headDy: 3, head: { eyes: "half" } }, "up");
			yield* this.hold(0.4, "sit", { head: { eyes: "open" } }, "up");
			for (let i = 0; i < 2; i++) {
				yield* this.hold(0.16, "sit", { paw: "high", head: { eyes: "wide" } }, "up");
				box.sy = 0.9; FX.run(function (t) { box.sy = lerp(0.9, 1, easeOut(t / 0.2)); return t > 0.2; });
				yield* this.hold(0.35, "sit", { head: { eyes: "wide" } }, "up");
			}
			box.open();
			box.sy = 1.12; FX.run(function (t) { box.sy = lerp(1.12, 1, easeOut(t / 0.3)); return t > 0.3; });
			this.emote("bang");
			const fish = this.spawnToy("treat");
			if (fish) {
				fish.x = box.x; fish.y = this.floorY - 11 * S; fish.vy = -300 * S / 4; fish.vx = side * 28 * S / 4; fish.surf = null; fish.eating = true; fish.life = 60;
				FX.toyIn(fish, 0.15);
				this.lookAt(fish);
			}
			yield* this.hold(1, "sit", { head: { eyes: "wide" } }, "up");
			this.emote("heart");
			yield* this.hold(0.6, "sitFront", { head: { eyes: "happy", look: 2 } }, "up");
			FX.popOut(this, box, 0.6);
			this.lookNo();
			if (fish && !fish.dead) {
				const fs = c.x < fish.x ? -1 : 1;
				yield* this.walkTo(fish.x + fs * 11 * S, 12 * S);
				c.facing = -fs;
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
	function steam(self, x, y, up) {
		const S = self.S;
		const p = self.prop(STEAM, { x: x + rand(-3, 3) * S, y: y, op: 0.7, scale: Math.max(2, S - 1) });
		const sp = (up || 10) * S, wob = rand(0, 6);
		p.k = 0;
		p.update = function (q, dt) {
			q.y -= sp * dt;
			q.x += Math.sin(q.t * 3 + wob) * 3 * S * dt;
			q.k = Math.min(1, q.t / 0.3);
			q.op = Math.max(0, 0.7 - q.t * 0.4);
			q.sx = 1 + q.t * 0.25;
			if (q.t > 1.8) this.killProp(q);
		};
		return p;
	}
	HE.steam = steam;
	HE.addEvent({
		id: "kochshow", n: 26, title: "Kochshow",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 28))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const pot = this.prop(POT, { x: c.x + dir * 14 * S, y: this.floorY });
			yield* this.deliver(pot, { pose: "sitFront", opts: { head: { look: 2, eyes: "wide" } }, tail: "sit" });
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			const hat = this.wear("chef");
			yield* this.deliverWear(hat, { pose: "sitFront", opts: { head: { look: 2 } }, tail: "sit" });
			c.facing = dir;
			yield* this.hold(0.8, "sitFront", { head: { look: 2 } }, "sit");
			this.say("Heute: Überraschung!", 2);
			yield* this.hold(2.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			const T = rand(7, 10);
			let st = 0;
			yield* this.hold(T, "sitFront", {}, "up", function (e, dt) {
				const k = Math.floor(e / 0.25) % 2;
				pot.frame = k;
				this.setPose("sitFront", { paw: k ? "kneadL" : "kneadR", headDy: Math.floor(e / 0.5) % 2, head: { eyes: "half", turn: dir > 0 ? 1 : -1 } }, "up");
				st += dt;
				if (st > 0.5) { st = 0; steam(this, pot.x, pot.y - 6 * S); }
			});
			this.emoteArt(EM.spark, 1.2, 0);
			this.say("Ding!", 1);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "up");
			// the lid rattles ... and a mouse jumps out of the pot
			for (let i = 0; i < 5; i++) { pot.frame = i % 2; pot.sy = i % 2 ? 1.06 : 0.96; yield* this.hold(0.09, "sitFront", { head: { eyes: "wide", look: 2 } }, "up"); }
			pot.sy = 1;
			for (let i = 0; i < 3; i++) steam(this, pot.x, pot.y - 6 * S, 20);
			const mouse = this.spawnToy("mouse");
			if (!mouse) return;
			mouse.x = pot.x; mouse.y = pot.y - 7 * S; mouse.surf = null; mouse.vy = -380 * S / 4; mouse.vx = dir * 160 * S / 4; mouse.dir = dir;
			FX.toyIn(mouse, 0.12);
			yield* this.hold(0.4, "sitFront", { head: { eyes: "wide" } }, "up");
			FX.popOut(this, pot, 0.5);
			this.killProp(hat, 0.4);
			yield* this.bPlay(mouse);
		}
	});

	// ------------------------------------------------------------- 27. Bürojob
	// She opens a tiny laptop and types like mad, coffee next to her.
	const LAPTOP = [
		["SSSSSSSSSSSSSS", "SssssssssssssS", "SsssssssssssSS", "SsssssaassssSS", "SssssaaaasssSS", "SsssssaassssSS", "SssssssssssssS", "SssssssssssssS", "SSSSSSSSSSSSSS", "llllllllllllll"],
		["..............", "..............", "..............", "..............", "..............", "..............", "..............", "..............", "SSSSSSSSSSSSSS", "llllllllllllll"],
		["..............", "..............", "..............", "..............", "SSSSSSSSSSSSSS", "SssssssssssssS", "SssssssssssssS", "SSSSSSSSSSSSSS", "SSSSSSSSSSSSSS", "llllllllllllll"],
		["SSSSSSSSSSSSSS", "SsWWWWsssssssS", "SssssssssssssS", "SsWWWWWWWsssSS", "SsWWWsssssssSS", "SssssssssssssS", "SsWWWWWWsssssS", "SssssssssssssS", "SSSSSSSSSSSSSS", "llllllllllllll"],
		["SSSSSSSSSSSSSS", "SsWWWWsssssssS", "SssssssssssssS", "SsWWWWWWWsssSS", "SsWWWsssssssSS", "SssssssssssssS", "SsWWWWWWWWWssS", "SsWWWsssssssss", "SSSSSSSSSSSSSS", "llllllllllllll"]
	];
	const MUG = ["iiiii.", "iqqqiii", "iqqqi.i", "iqqqiii", "iiiii.."];
	HE.addEvent({
		id: "buero", n: 27, title: "Bürojob",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 20))) return;
			const lap = this.prop(LAPTOP, { x: c.x + 0.5 * S, y: this.floorY });
			lap.frame = 1;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const mug = this.prop(MUG, { x: c.x + dir * 13 * S, y: this.floorY });
			yield* this.deliver([lap, mug], { pose: "sitFront", opts: { head: { look: 2 } }, tail: "sit" });
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			// the lid goes up
			yield* this.hold(0.3, "sitFront", { paw: "kneadR", head: { look: 0, eyes: "open" } }, "sit");
			lap.frame = 2;
			yield* this.hold(0.12, "sitFront", { paw: "kneadR", head: { look: 0, eyes: "open" } }, "sit");
			lap.frame = 0;
			yield* this.hold(0.8, "sitFront", { head: { look: 0, eyes: "wide" } }, "up");
			let st = 0;
			for (let round = 0; round < 2; round++) {
				const T = rand(5, 8);
				yield* this.hold(T, "sitFront", {}, "up", function (e, dt) {
					const k = Math.floor(e / 0.09) % 4;
					lap.frame = Math.floor(e / 0.7) % 2 ? 4 : 3;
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
			// Feierabend: the lid comes down
			lap.frame = 2;
			yield* this.hold(0.12, "sitFront", { paw: "kneadL", head: { look: 0, eyes: "open" } }, "sit");
			lap.frame = 1;
			this.say("Feierabend!", 1.5);
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			FX.popOut(this, lap, 0.5);
			FX.popOut(this, mug, 0.45);
			yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			yield* this.stretch();
		}
	});

	// ---------------------------------------------------------- 28. Katzengedicht
	// Paw on her heart, eyes closed, she recites. A deep bow; two roses fly in.
	const ROSE = ["..RR..", ".RjRR.", "..RR..", "...E..", "..EE..", "...E..", "...E.."];
	HE.addEvent({
		id: "gedicht", n: 28, title: "Katzengedicht",
		run: function* () {
			const S = this.S, c = this.cat;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			this.say("Ein Gedicht.", 1.6);
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit");
			const lines = ["Miau.", "Miau.\nMiau.", "Miau.\nMiau.\nMiau."];
			for (let i = 0; i < lines.length; i++) {
				this.say(lines[i], 2.4);
				yield* this.hold(0.5, "sitUp", { paws: "hold", head: { look: 2, eyes: "closed", mouth: "meow" } }, "sit");
				yield* this.hold(1.5, "sitUp", { paws: "hold", head: { look: 2, eyes: "closed" } }, "sit");
				yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			}
			yield* this.hold(0.5, "sitFront", { head: { look: 2 } }, "sit");
			// a deep, slow bow
			yield* this.hold(0.3, "stand", { head: { eyes: "closed", turn: 0 } }, "up");
			yield* this.hold(1.1, "stand", { low: 4, headDy: 1, head: { eyes: "closed", turn: 0 } }, "up", function (e) {
				this.setPose("stand", { low: Math.round(4 * ease(e / 0.5)), headDy: e > 0.3 ? 1 : 0, head: { eyes: "closed", turn: 0 } }, "up");
			});
			// applause: two roses fly in from the top of the screen
			for (let i = 0; i < 2; i++) {
				const side = i ? 1 : -1;
				const r = this.prop(ROSE, { x: clamp(c.x + side * rand(10, 20) * S, 10 * S, this.W - 10 * S), y: -10 * S, fall: true, floorOnly: c.surf === "floor", bounce: 0.15 });
				r.vx = -side * rand(5, 15) * S / 4; r.spin = side * rand(200, 360); r.rot = rand(0, 90);
				r.onLand = function (p) { p.rot = side * 80; };
			}
			this.emote("heart");
			yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.emote("heart");
			yield* this.hold(2.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});
})(window);

/* Hildegard's random events 1-12 (see events.js for the machinery). */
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

	// Somewhere on the floor with room to the sides.
	function floorSpot(self, room) {
		const r = self.surfRange(self.surfaces.floor), S = self.S;
		room = room || 0;
		return rand(r[0] + room * S, Math.max(r[0] + room * S, r[1] - room * S));
	}
	HE.floorSpot = floorSpot;

	// ------------------------------------------------- 1. Der Tischkanten-Test
	// She pushes an invisible something over the edge of a module, paw by
	// paw, then looks down after it, very pleased.
	HE.addEvent({
		id: "tischkante", n: 1, title: "Der Tischkanten-Test",
		weight: function () { return this.edgeSpot() ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.edgeSpot();
			if (!sp) return;
			if (!(yield* this.goTo(sp.surf, sp.x - sp.dir * 7 * S, 15 * S))) return;
			yield* this.turn(sp.dir);
			// she sniffs at nothing
			yield* this.hold(0.7, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			yield* this.hold(0.9, "sit", { head: { look: 1 } }, "sit");
			const n = Math.floor(rand(4, 7));
			for (let i = 0; i < n; i++) {
				yield* this.hold(0.16, "sit", { paw: "lick", head: { eyes: "open" } }, "sit");
				yield* this.hold(0.14, "sit", { paw: "high", head: { eyes: "open" } }, "sit");
				// a step closer to the edge
				const x0 = c.x, x1 = c.x + sp.dir * 1.2 * S;
				yield* this.hold(0.25, "sit", {}, "sit", function (e) { c.x = lerp(x0, x1, ease(e / 0.25)); });
				// a look at you: are you watching?
				if (i % 2 === 1) yield* this.hold(rand(0.6, 1.2), "sit", { head: { turn: 0, eyes: "open", look: 2 } }, "sit");
				else yield* this.hold(rand(0.3, 0.7), "sit", { head: { look: 1 } }, "sit");
			}
			// the last push, then down it goes
			yield* this.hold(0.12, "sit", { paw: "high", head: { eyes: "wide" } }, "up");
			yield* this.hold(0.5, "eat", { dip: 1, head: { eyes: "wide" } }, "up");
			const fx = sp.edge + sp.dir * 6 * S;
			this.prop(EM.shards, { x: fx, y: sp.below.y, fadeIn: 0.1, keep: 2.5 });
			yield* this.hold(1.2, "eat", { dip: 2, head: { eyes: "open" } }, "up");
			this.emote("heart");
			yield* this.hold(rand(2, 3.5), "sitFront", { head: { eyes: "happy", look: 2 } }, "up");
		}
	});

	// ------------------------------------------------------ 2. 3-Uhr-Zoomies
	// All of a sudden she races across the screen three times, then sits
	// down as if nothing happened. Most likely around 3 am.
	HE.addEvent({
		id: "zoomies", n: 2, title: "3-Uhr-Zoomies",
		weight: function (ctx) { return ctx.hour >= 2 && ctx.hour < 4 ? 8 : 0.6; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (c.surf !== "floor") { if (!(yield* this.goTo("floor", c.x, 30 * S))) return; }
			this.emote("bang");
			yield* this.hold(0.5, "crouch", { wiggle: 1, head: { eyes: "wide", ears: "flat" } }, "zoom", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.08) % 2, head: { eyes: "wide", ears: "flat" } }, "zoom");
			});
			const r = this.surfRange(this.surfaces.floor);
			let dir = c.x < (r[0] + r[1]) / 2 ? 1 : -1;
			for (let i = 0; i < 3; i++) {
				this.turnFast = true;
				yield* this.walkTo(dir > 0 ? r[1] - rand(0, 4) * S : r[0] + rand(0, 4) * S, rand(72, 85) * S);
				this.turnFast = false;
				dir = -dir;
			}
			// ... and stop. Nothing happened.
			c.v = 0;
			yield* this.hold(0.25, "stand", { head: { eyes: "wide" } }, "puff");
			yield* this.hold(rand(1.5, 2.5), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			yield* this.hold(0.4, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
			yield* this.hold(0.8, "sitFront", { head: { eyes: "closed", look: 2 } }, "sit");
			yield* this.hold(rand(1.5, 3), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
		}
	});

	// ------------------------------------------------------ 3. Geisterjagd
	// She stares at an empty spot for a long time, hisses at it and stalks
	// off, offended. (Just for a moment, something was there.)
	const GHOST = [".XXXX.", "XXXXXX", "XDXXDX", "XXXXXX", "XXXXXX", "XXXXXX", "X.XX.X"];
	HE.addEvent({
		id: "geist", n: 3, title: "Geisterjagd",
		run: function* () {
			const S = this.S, c = this.cat;
			// an empty spot, not on a module
			let gx = 0, gy = 0;
			for (let k = 0; k < 12; k++) {
				gx = clamp(c.x + rand(-1, 1) * this.W * 0.35, 20 * S, this.W - 20 * S);
				gy = rand(0.2, 0.6) * this.H;
				const inside = (this.rects || []).some(function (r) { return gx > r.left - 10 && gx < r.right + 10 && gy > r.top - 10 && gy < r.bottom + 10; });
				if (!inside && gy < c.y - 30 * S) break;
			}
			this.lookAt(gx, gy);
			c.facing = gx > c.x ? 1 : -1;
			yield* this.hold(0.3, "stand", { head: { eyes: "wide" } }, "up");
			const stare = rand(14, 24);
			yield* this.hold(stare, "sit", { head: { eyes: "wide" } }, "low", function (e) {
				// ears flick toward it now and then, the pupils huge
				const ear = Math.floor(e * 1.3) % 5 === 2 ? "twitchL" : Math.floor(e * 1.1) % 7 === 4 ? "twitchR" : "up";
				this.setPose(e > stare * 0.6 ? "crouch" : "sit", { head: { eyes: "wide", ears: ear } }, "low");
			});
			// something is there!
			const ghost = this.prop(GHOST, { x: gx, y: gy + 4 * S, op: 0.16, fadeIn: 0.6, layer: "back" });
			ghost.update = function (p, dt) { p.y -= 6 * this.S * dt; p.x += Math.sin(p.t * 2) * 0.5; };
			c.sy = 1.08;
			this.emoteArt(EM.hiss, 1.2);
			this.say("Chhhh!", 1.3);
			yield* this.hold(1.4, "arch", { head: { eyes: "wide", ears: "flat", mouth: "meow" } }, "puff");
			this.killProp(ghost, 1.2);
			yield* this.hold(0.8, "arch", { head: { eyes: "open", ears: "flat" } }, "puff");
			this.lookNo();
			// offended, she stalks off with her nose in the air
			const r = this.surfRange(this.surf());
			const away = clamp(c.x - c.facing * rand(30, 70) * S, r[0], r[1]);
			this.emoteArt(EM.anger, 1.2);
			this.walkOpts = { head: { eyes: "half", look: 0 } };
			yield* this.walkTo(away, 11 * S);
			this.walkOpts = null;
			yield* this.hold(0.6, "stand", { head: { look: -1 } }, "up");
			yield* this.hold(rand(1.5, 3), "sitFront", { head: { eyes: "half", turn: c.facing > 0 ? 1 : -1 } }, "sit");
		}
	});

	// --------------------------------------------------- 4. Karton-Lieferung
	// A parcel drops in. A toy bounces out of it; she ignores the toy and
	// sits in the box, of course.
	const BOX_BACK = [
		"cc....................cc",
		".cc..................cc.",
		"..cCCCCCCCCCCCCCCCCCCc..",
		"..CUUUUUUUUUUUUUUUUUUC..",
		"..CUUUUUUUUUUUUUUUUUUC.."
	];
	const BOX_FRONT = [
		"..cccccccccccccccccccc..",
		"..CCCCCCCCCyyCCCCCCCCC..",
		"..CCCCCCCCCyyCCCCCCCCC..",
		"..CCCUCCCCCyyCCCCCCCCC..",
		"..CCUUUCCCCyyCCCCCCCCC..",
		"..CCCUCCCCCCCCCCCCCCCC..",
		"..CCCUCCCCCCCCCCCCCCCC..",
		"..CCCCCCCCCCCCCCCCCCCC..",
		"..cccccccccccccccccccc.."
	];
	HE.boxArt = { back: BOX_BACK, front: BOX_FRONT };
	// A cardboard box on the floor at x (front wall in front of her).
	HE.makeBox = function (self, x, keep) {
		const S = self.S;
		const front = self.prop(BOX_FRONT, { x: x, y: -40 * S, fall: true, floorOnly: true, bounce: 0.15, keep: keep });
		const back = self.prop(BOX_BACK, { x: x, y: -40 * S, layer: "back", keep: keep });
		back.update = function (p) { p.x = front.x; p.y = front.y - 8 * S; if (front.dead) this.killProp(p); else if (front.dying && !p.dying) this.killProp(p, front.dyT); };
		front.back = back;
		return front;
	};
	HE.addEvent({
		id: "karton", n: 4, title: "Karton-Lieferung",
		run: function* () {
			const S = this.S, c = this.cat;
			if (c.surf !== "floor") { if (!(yield* this.goTo("floor", c.x, 18 * S))) return; }
			const r = this.surfRange(this.surfaces.floor);
			let bx = c.x + (chance(0.5) ? 1 : -1) * rand(35, 70) * S;
			if (bx < r[0] + 14 * S || bx > r[1] - 14 * S) bx = c.x - (bx - c.x);
			bx = clamp(bx, r[0] + 14 * S, r[1] - 14 * S);
			const box = HE.makeBox(this, bx, 60);
			let landed = false, toy = null;
			const self = this;
			box.onLand = function () {
				landed = true;
				// a toy bounces out of the box
				toy = self.spawnToy("ball");
				if (toy) { toy.x = box.x; toy.y = box.y - 8 * S; toy.vx = (chance(0.5) ? 1 : -1) * rand(120, 220) * S / 4; toy.vy = -rand(300, 420) * S / 4; toy.boring = 90; }
			};
			this.lookAt(box);
			yield* this.hold(0.4, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (!landed && w < 4) w += yield;
			this.emote("bang");
			yield* this.hold(1.2, "crouch", { head: { eyes: "wide" } }, "low");
			// the toy? who cares. A BOX!
			if (toy) { this.lookAt(toy); yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit"); }
			this.lookAt(box);
			const side = c.x < box.x ? -1 : 1;
			if (!(yield* this.goTo("floor", box.x + side * 18 * S, 16 * S))) return;
			c.facing = -side;
			yield* this.hold(0.8, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			yield* this.hold(0.5, "crouch", { wiggle: 1, head: { eyes: "wide" } }, "back", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide" } }, "back");
			});
			this.lookNo();
			yield* this.jumpArc("floor", box.x, { noCrouch: true, apex: 12 * S, T: 0.42 });
			c.x = box.x;
			this.emote("heart");
			yield* this.hold(rand(5, 9), "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			yield* this.hold(rand(10, 18), "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.hold(rand(3, 6), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			const out = clamp(box.x + (chance(0.5) ? 1 : -1) * 24 * S, r[0], r[1]);
			yield* this.jumpArc("floor", out, { apex: 12 * S });
			box.keep = 15;
		}
	});

	// ------------------------------------------------- 5. Uhrzeit-Protest
	// She sits right in front of the clock, so nobody can read it, and gives
	// you a cheeky look (tongue out).
	HE.addEvent({
		id: "uhr", n: 5, title: "Uhrzeit-Protest",
		weight: function () { return this.findModule(/clock/i) ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const el = this.findModule(/clock/i);
			if (!el) return;
			const time = el.querySelector(".time, .digital, .clock-hour-digital, .time-wrapper, .clock-grid") || el;
			const id = "ev:uhr";
			const ledge = this.ledgeOn(id, el, function (r) {
				const t = time.getBoundingClientRect();
				return Math.min(r.bottom, (t.height ? t.bottom : r.bottom) + 1 * S);
			});
			const tr = time.getBoundingClientRect();
			if (!ledge || !this.reachable(id)) {
				// can't get up there: she sits under it and complains
				const x = clamp((tr.left + tr.right) / 2, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]);
				if (!(yield* this.goTo("floor", x, 15 * S))) return;
				this.lookAt(x, tr.top);
				for (let i = 0; i < 3; i++) {
					yield* this.hold(0.5, "sit", { head: { eyes: "open", mouth: "meow" } }, "low");
					yield* this.hold(1.2, "sit", { head: { eyes: "open" } }, "low");
				}
				return;
			}
			const tx = (tr.left + tr.right) / 2;
			if (!(yield* this.goTo(id, tx, 18 * S))) return;
			const dur = rand(16, 26);
			yield* this.hold(dur, "sitFront", { head: { look: 2 } }, "up", function (e) {
				const k = Math.floor(e / 1.7) % 6;
				const head = k === 1 || k === 4 ? { look: 2, mouth: "tongue", eyes: "open" } : k === 3 ? { look: 2, eyes: "happy" } : { look: 2, eyes: "open" };
				this.setPose("sitFront", { head: head }, "up");
			});
			this.emote("note");
			yield* this.hold(0.6, "sitFront", { head: { look: 2, mouth: "tongue", eyes: "happy" } }, "up");
			yield* this.goTo("floor", floorSpot(this, 10), 16 * S);
		}
	});

	// ------------------------------------------------------ 6. Mini-Sitzung
	// Wearing a tiny tie, she gives a presentation on a flip chart. The
	// talk is just "Miau", but the charts are very convincing.
	function chartRows(slide) {
		const W = 16;
		const board = [];
		const content = [
			["................", "..............R.", "..........R...R.", "..........R...R.", "......R...R...R.", "......R...R...R.", "..R...R...R...R.", "..R...R...R...R.", "kkkkkkkkkkkkkkkk"],
			["................", "....aaaa....a...", "..aaYYaaaaaaa...", ".akaYYYaaaaa....", "..aaYYaaaaaaa...", "....aaaa....a...", "................", "..k.k.k.k.k.k...", "................"],
			["................", "...jj..jj.......", "..jjjjjjjj......", "..jjjjjjjj..k.k.", "...jjjjjj...k.k.", "....jjjj.....k..", ".....jj.........", "............k.k.", "................"]
		][slide];
		board.push("s" + "s".repeat(W) + "s");
		for (let i = 0; i < content.length; i++) board.push("s" + content[i].replace(/\./g, "W") + "s");
		board.push("s" + "s".repeat(W) + "s");
		const legs = ["..d..............d..", "..d.......d......d..", ".d........d.......d.", ".d........d.......d.", "d.........d........d"];
		return board.map(function (r) { return "." + r + "."; }).concat(legs);
	}
	HE.addEvent({
		id: "sitzung", n: 6, title: "Mini-Sitzung",
		run: function* () {
			const S = this.S, c = this.cat;
			const x = floorSpot(this, 26);
			if (!(yield* this.goTo("floor", x, 16 * S))) return;
			const dir = c.x > this.W / 2 ? -1 : 1;
			const chart = this.prop([chartRows(0), chartRows(1), chartRows(2)], { x: c.x + dir * 22 * S, y: this.floorY, layer: "back", fadeIn: 0.4 });
			this.wear("tie");
			c.facing = dir;
			yield* this.hold(0.8, "sitFront", { head: { look: 2 } }, "sit");
			this.say("*räusper*", 1.2);
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit");
			const lines = [["Miau.", "Miau miau!", "Miau?"], ["Miau.", "MIAU.", "Miau, miau."], ["Miau!", "Miau miau miau.", "Miau <3"]];
			for (let s = 0; s < 3; s++) {
				chart.frame = s;
				for (let i = 0; i < 2; i++) {
					this.say(pick(lines[s]), 1.6);
					yield* this.hold(1.6, "sitUp", { paws: "right", head: { look: 2, mouth: "meow" } }, "up", function (e) {
						this.setPose("sitUp", { paws: "right", frame: Math.floor(e / 0.3) % 2, head: { look: 2, mouth: Math.floor(e / 0.25) % 2 ? "meow" : "closed" } }, "up");
					});
					yield* this.hold(rand(0.6, 1.1), "sitFront", { head: { look: 2 } }, "sit");
				}
			}
			// thank you for your attention
			yield* this.hold(0.7, "stand", { low: 4, head: { eyes: "closed", turn: 0 } }, "up");
			this.emote("heart");
			yield* this.hold(1.5, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			this.killProp(chart, 0.6);
		}
	});

	// --------------------------------------------------- 7. Vogel-Fernsehen
	// A pixel bird flutters past. She chatters at it and wiggles her bottom,
	// but never jumps.
	const BIRD = [
		["n.n....", ".nnn...", "..nnnnY", "..nnn..", "...k..."],
		[".......", "..nnn..", "nnnnnnY", "..nnn..", "...k..."]
	];
	HE.addEvent({
		id: "vogel", n: 7, title: "Vogel-Fernsehen",
		run: function* () {
			const S = this.S, c = this.cat;
			const fromLeft = chance(0.5);
			const y0 = rand(0.12, 0.35) * this.H;
			const W = this.W;
			const bird = this.prop(BIRD, { x: fromLeft ? -10 * S : W + 10 * S, y: y0, layer: "top" });
			bird.flip = fromLeft ? 1 : -1;
			const sp = rand(28, 40) * S;
			let rest = 0, restAt = rand(0.35, 0.6);
			bird.update = function (p, dt) {
				const u = fromLeft ? p.x / W : 1 - p.x / W;
				if (rest > 0) { rest -= dt; p.frame = 1; p.y = y0 + 4 * S; return; }
				if (restAt && u > restAt) { restAt = 0; rest = rand(4, 7); return; }
				p.x += (fromLeft ? 1 : -1) * sp * dt;
				p.y = y0 + Math.sin(p.t * 3) * 6 * S;
				p.frame = Math.floor(p.t * 8) % 2;
				if (p.x < -30 * S || p.x > W + 30 * S) this.killProp(p);
			};
			this.lookAt(bird);
			yield* this.hold(0.5, "stand", { head: { eyes: "wide" } }, "up");
			let e = 0;
			while (!bird.dead && e < 40) {
				// chatter: "ek ek ek", jaw trembling
				this.say(pick(["ek ek ek", "ekekek!", "kekeke"]), 1.2);
				yield* this.hold(1.2, "sit", { head: { eyes: "wide" } }, "low", function (t) {
					this.setPose("sit", { head: { eyes: "wide", mouth: Math.floor(t / 0.07) % 2 ? "meow" : "chew" } }, "low");
				});
				// bottom wiggle ... and no jump
				yield* this.hold(rand(1, 2), "crouch", { head: { eyes: "wide" } }, "low", function (t) {
					this.setPose("crouch", { wiggle: Math.floor(t / 0.09) % 2, head: { eyes: "wide" } }, "low");
				});
				yield* this.hold(rand(0.6, 1.4), "sit", { head: { eyes: "wide" } }, "low");
				e += 4;
			}
			this.lookNo();
			yield* this.hold(1, "sit", { head: { eyes: "half", mouth: "tongue" } }, "sit");
			yield* this.hold(1.5, "sitFront", { head: { look: 2 } }, "sit");
		}
	});

	// ----------------------------------------------------- 8. Physik-Fehler
	// Dozing off at the edge of a module (or the cat tree), she slowly goes
	// liquid and drips over the edge. She sleeps like that, perfectly still,
	// and when she wakes up she is solid again.
	const DRIP = ["lKKKl", "lKKKl", "lKKKl", ".lKKl", ".lKKl", ".lKl.", ".lKl.", ".lKl.", "..l.."];
	HE.addEvent({
		id: "fluessig", n: 8, title: "Physik-Fehler",
		weight: function (ctx) { return 0.6 + (ctx.hour >= 12 && ctx.hour < 16 ? 0.8 : 0); },
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.edgeSpot();
			let drip = null;
			if (sp) {
				if (!(yield* this.goTo(sp.surf, sp.x, 14 * S))) return;
				yield* this.turn(sp.dir);
			}
			yield* this.hold(0.6, "sitFront", { head: { eyes: "half" } }, "sit");
			yield* this.hold(1.2, "loaf", { head: { eyes: "half" } }, "sit");
			this.holdScale = true;
			if (sp) {
				drip = this.prop(DRIP, { x: sp.edge, y: this.surfaces[sp.surf].y - 1 * S, ax: 2.5 * S, ay: 0 });
				drip.sy = 0.01;
			}
			// melting while she dozes off (eyes still half open)
			const T = rand(6, 9);
			yield* this.hold(T, "loaf", { head: { eyes: "half" } }, "sit", function (e) {
				const k = ease(e / T);
				c.sy = 1 - 0.42 * k; c.sx = 1 + 0.38 * k;
				if (drip) drip.sy = Math.max(0.01, k * (1 + Math.sin(e * 2) * 0.04));
				this.setPose("loaf", { head: { eyes: e > T * 0.75 ? "closed" : "half" } }, "sit");
			});
			// asleep: completely still, only the Zzz
			this.sleeping = true;
			const nap = rand(14, 26);
			let zz = 0;
			yield* this.hold(nap, "loaf", { head: { eyes: "closed" } }, "sit", function (e, dt) {
				zz += dt;
				if (zz > 3.2) { zz = 0; this.emote("zzz"); }
			});
			this.sleeping = false;
			yield* this.hold(0.8, "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.hold(0.3, "loaf", { head: { eyes: "open" } }, "sit");
			// solid again: boing!
			const sy0 = c.sy, sx0 = c.sx;
			this.emote("bang");
			yield* this.hold(0.55, "loaf", { head: { eyes: "wide" } }, "puff", function (e) {
				const t = e / 0.55, wob = Math.sin(t * Math.PI * 3) * (1 - t) * 0.12;
				c.sy = lerp(sy0, 1, ease(t * 1.4)) + wob;
				c.sx = lerp(sx0, 1, ease(t * 1.4)) - wob;
				if (drip) drip.sy = Math.max(0.01, 1 - t * 2);
			});
			if (drip) this.killProp(drip);
			this.holdScale = false;
			c.sx = c.sy = 1;
			yield* this.hold(1.2, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			this.emote("what");
			yield* this.hold(1.2, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
		}
	});

	// -------------------------------------------------- 9. Diebstahl-Mission
	// Sunglasses on, she sneaks up on a sock, grabs it and runs off with it.
	const SOCK = ["nnn.....", "WWW.....", "nnn.....", "WWW.....", "nnnnnnn.", "nnnnnnnn", ".nnnnnn."];
	HE.sockArt = SOCK;
	HE.addEvent({
		id: "socke", n: 9, title: "Diebstahl-Mission",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (c.surf !== "floor") { if (!(yield* this.goTo("floor", c.x, 18 * S))) return; }
			const r = this.surfRange(this.surfaces.floor);
			let sx = c.x + (chance(0.5) ? 1 : -1) * rand(60, 110) * S;
			if (sx < r[0] || sx > r[1]) sx = c.x - (sx - c.x);
			sx = clamp(sx, r[0], r[1]);
			const sock = this.makeToy("sock", SOCK, { x: sx, y: -10 * S, life: 90 });
			yield* this.hold(1.2, "sit", { head: { eyes: "open" } }, "sit");
			this.lookAt(sock);
			yield* this.hold(0.8, "sit", { head: { eyes: "wide" } }, "sit");
			this.wear("shades");
			yield* this.hold(0.9, "sitFront", { head: { look: 2 } }, "sit");
			this.say("Psst.", 1.2);
			yield* this.hold(1.2, "sitFront", { head: { look: 2 } }, "sit");
			// sneak, low to the ground, stopping now and then
			this.walkOpts = { low: 3, head: { eyes: "open" } };
			const dir = sock.x > c.x ? 1 : -1;
			const stand = sock.x - dir * 12 * S;
			const mid = lerp(c.x, stand, 0.5);
			yield* this.walkTo(mid, 8 * S);
			this.walkOpts = null;
			yield* this.hold(0.9, "crouch", { head: { eyes: "open", turn: 0 } }, "low");
			yield* this.hold(0.6, "crouch", { head: { eyes: "open", turn: -1 } }, "low");
			this.walkOpts = { low: 3, head: { eyes: "open" } };
			yield* this.walkTo(stand, 8 * S);
			this.walkOpts = null;
			if (sock.dead) return;
			c.facing = dir;
			yield* this.hold(0.3, "eat", { dip: 1, head: { eyes: "open" } }, "up");
			this.grabToy(sock);
			yield* this.hold(0.2, "stand", { head: { eyes: "wide" } }, "up");
			// and away!
			const spot = chance(0.5) ? this.raisedSpot() : null;
			if (spot) yield* this.goTo(spot.surf, spot.x, 60 * S, function () { return self.carried !== sock; });
			else yield* this.walkTo(dir > 0 ? r[0] + rand(0, 10) * S : r[1] - rand(0, 10) * S, 62 * S);
			if (this.carried === sock) {
				yield* this.hold(0.25, "eat", { head: { eyes: "open" } }, "up");
				this.releaseCarried(false);
			}
			sock.life = 45; sock.boring = 1e5;
			this.emote("heart");
			yield* this.hold(rand(2.5, 4), "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
		}
	});

	// -------------------------------------------- 10. Selbstüberschätzung
	// She plans a huge leap to the very top, wiggles her bottom for ages ...
	// and then just walks up the normal way.
	HE.addEvent({
		id: "sprung", n: 10, title: "Selbstüberschätzung",
		weight: function () { return this.highestSpot() ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const top = this.highestSpot();
			if (!top) return;
			const t = this.surfaces[top];
			const fr = this.surfRange(this.surfaces.floor);
			const under = clamp(c.x < (t.x1 + t.x2) / 2 ? t.x1 - 20 * S : t.x2 + 20 * S, fr[0], fr[1]);
			if (!(yield* this.goTo("floor", under, 16 * S))) return;
			const tx = clamp(c.x, t.x1 + 8 * S, t.x2 - 8 * S);
			c.facing = tx >= c.x ? 1 : -1;
			this.lookAt(tx, t.y - 4 * S);
			yield* this.hold(1.5, "sit", { head: { eyes: "wide" } }, "up");
			for (let round = 0; round < 3; round++) {
				const w = rand(2.5, 4.5);
				yield* this.hold(w, "crouch", { head: { eyes: "wide" } }, "back", function (e) {
					this.setPose("crouch", { wiggle: Math.floor(e / (round === 2 ? 0.07 : 0.1)) % 2, head: { eyes: "wide" } }, "back");
				});
				// ... not yet
				yield* this.hold(rand(0.8, 1.4), "stand", { head: { eyes: "open" } }, "up");
				if (round === 1) this.emoteArt(EM.sweat, 1.4);
			}
			yield* this.hold(0.6, "sitFront", { head: { turn: 0, look: 2, eyes: "half" } }, "sit");
			this.lookNo();
			this.emoteArt(EM.dots, 1.4);
			yield* this.hold(1, "sitFront", { head: { look: 2 } }, "sit");
			// the stairs it is
			if (!(yield* this.goTo(top, tx, 11 * S))) return;
			yield* this.hold(rand(2, 3.5), "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.emote("heart");
		}
	});
	// The highest surface she can reach (not the one she is on).
	HE.prototype.highestSpot = function () {
		let best = null;
		for (const id in this.surfaces) {
			const s = this.surfaces[id];
			if (s.floor || s.ev) continue;
			if (s.y > this.floorY - 40 * this.S) continue;
			if (best && s.y >= this.surfaces[best].y) continue;
			if (!this.reachable(id)) continue;
			best = id;
		}
		return best;
	};

	// ------------------------------------------------- 11. Haarballen-Drama
	// Loud, long retching ... and out comes a tiny crown. She puts it on.
	const CROWN = ["Y.Y.Y", "YYYYY", "YRYnY", "YYYYY"];
	HE.addEvent({
		id: "haarballen", n: 11, title: "Haarballen-Drama",
		run: function* () {
			const S = this.S, c = this.cat;
			yield* this.hold(0.5, "stand", { head: { eyes: "half" } }, "low");
			const n = Math.floor(rand(5, 8));
			for (let i = 0; i < n; i++) {
				if (i === 1) this.say("hrk ... hrk ...", 2.2);
				if (i === 4) this.emoteArt(EM.sweat, 1.2);
				yield* this.hold(0.22, "stand", { low: 1, head: { eyes: "closed" } }, "low");
				c.sy = 0.88; c.sx = 1.06;
				yield* this.hold(0.3, "stand", { low: 3, headDy: 3, head: { eyes: "closed", mouth: "meow", ears: "flat" } }, "low");
				if (i % 3 === 2) yield* this.hold(rand(0.5, 1), "stand", { low: 2, headDy: 1, head: { eyes: "half" } }, "low");
			}
			// the big one
			c.sy = 0.8; c.sx = 1.1;
			yield* this.hold(0.45, "stand", { low: 4, headDy: 4, head: { eyes: "closed", mouth: "yawn", ears: "flat" } }, "puff");
			const m = this.mouthPoint();
			const crown = this.prop(CROWN, { x: m.x, y: m.y + 2 * S, fall: true, bounce: 0.35 });
			crown.vx = c.facing * rand(25, 45) * S; crown.vy = -rand(20, 40) * S; crown.spin = c.facing * 220;
			yield* this.hold(0.3, "stand", { low: 2, head: { eyes: "wide" } }, "up");
			this.lookAt(crown);
			let w = 0;
			while (!crown.surf && w < 3) w += yield;
			crown.rot = 0;
			this.emoteArt(EM.spark, 1.4, 0);
			yield* this.hold(1.4, "sit", { head: { eyes: "wide" } }, "sit");
			// sniff ... and put it on
			const side = crown.x > c.x ? 1 : -1;
			yield* this.walkTo(crown.x - side * 11 * S, 10 * S);
			c.facing = side;
			yield* this.hold(0.6, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			this.killProp(crown);
			this.lookNo();
			this.wear("crown", { keep: 40, fadeIn: 0.2 });
			this.emote("heart");
			yield* this.hold(rand(3, 5), "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ---------------------------------------------------- 12. Mondanbetung
	// On full-moon nights (the real moon) she sits down solemnly and gazes
	// up at the moon.
	const MOON = [
		"....MMMMMM....",
		"..MMMMMMMMmM..",
		".MMMmMMMMMMMM.",
		".MMmmMMMMMMmM.",
		"MMMMMMMMMMMmmM",
		"MMMMMMMmMMMMMM",
		"MMMMMMmmmMMMMM",
		"MMmMMMMmMMMMMM",
		"MmmMMMMMMMMMMM",
		"MMMMMMMMMMmMMM",
		".MMMMMMMMmmMM.",
		".MMMMMMMMMMMM.",
		"..MMMmMMMMMM..",
		"....MMMMMM...."
	];
	HE.moonArt = MOON;
	HE.addEvent({
		id: "mond", n: 12, title: "Mondanbetung", wakes: true, button: true,
		weight: function (ctx) { return ctx.fullMoon && ctx.night ? 5 : 0; },
		daily: function (ctx) { return ctx.fullMoon ? { from: 21.5, to: 23.8, chance: 0.9 } : null; },
		run: function* () {
			const S = this.S, c = this.cat;
			const mx = c.x < this.W / 2 ? rand(0.6, 0.85) * this.W : rand(0.15, 0.4) * this.W;
			const moon = this.prop(MOON, { x: mx, y: 22 * S, layer: "under", fadeIn: 3, op: 0.9 });
			moon.update = function (p) { p.y = 22 * this.S - Math.min(1, p.t / 4) * 4 * this.S; };
			yield* this.hold(rand(0.5, 1), "stand", { head: { eyes: "open" } }, "up");
			c.facing = mx > c.x ? 1 : -1;
			this.lookAt(mx, 14 * S);
			yield* this.hold(1, "sit", { head: { eyes: "open" } }, "sit");
			const dur = rand(25, 40);
			let sang = false;
			yield* this.hold(dur, "sit", { head: { eyes: "open" } }, "sit", function (e) {
				const k = Math.floor(e / 2.3) % 7;
				const eyes = k === 3 ? "half" : k === 4 ? "closed" : "open";
				this.setPose("sit", { head: { eyes: eyes, mouth: e > dur * 0.5 && e < dur * 0.5 + 1.6 ? "meow" : "closed" } }, "sit");
				if (!sang && e > dur * 0.5) { sang = true; this.say("Miauuuu ...", 2.2); this.emote("note"); }
			});
			this.lookNo();
			yield* this.hold(1.5, "sitFront", { head: { eyes: "closed", look: 2 } }, "sit");
			this.killProp(moon, 3);
			yield* this.hold(1.5, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
		}
	});
})(window);

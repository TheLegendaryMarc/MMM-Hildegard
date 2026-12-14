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

	// ------------------------------------------------------------ animation
	// Small helpers that make the events 1-20 smooth: tweens that run beside
	// whatever she is doing, props that grow in and shrink out instead of
	// popping, dust puffs, glass shards and sparkles. All of it is a handful
	// of tiny elements moved with CSS transforms (cheap on a Pi 4).
	const SP = root.HildegardSprites;
	const easeOut = function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
	const easeIn = function (t) { t = clamp(t, 0, 1); return t * t * t; };
	const easeBack = function (t) { t = clamp(t, 0, 1); const s = 1.7; t -= 1; return 1 + t * t * ((s + 1) * t + s); };
	// a springy settle: 0 -> 1 with a few shrinking wobbles
	const spring = function (t, n) { t = clamp(t, 0, 1); return 1 - Math.cos(t * Math.PI * (n || 3)) * Math.pow(1 - t, 2); };
	const A = HE.anim20 = { ease: ease, easeOut: easeOut, easeIn: easeIn, easeBack: easeBack, spring: spring };

	// run fn(t, e) every frame for sec seconds (t = 0..1), then done()
	A.run = function (self, sec, fn, done) {
		(self._a20 || (self._a20 = [])).push({ sec: sec, e: 0, fn: fn, done: done });
	};
	A.tick = function (self, dt) {
		const l = self._a20;
		if (!l || !l.length) return;
		for (let i = l.length - 1; i >= 0; i--) {
			const a = l[i];
			a.e += dt;
			const t = Math.min(1, a.e / a.sec);
			a.fn.call(self, t, a.e);
			if (t >= 1) { l.splice(i, 1); if (a.done) a.done.call(self); }
		}
	};
	// grow in from its anchor with a little overshoot
	A.popIn = function (self, p, sec, from) {
		sec = sec || 0.45; from = from == null ? 0.25 : from;
		p.k = 0; p.fadeIn = sec * 0.5;
		p.sx = p.sy = from;
		A.run(self, sec, function (t) { if (!p.dead) p.sx = p.sy = lerp(from, 1, easeBack(t)); });
		return p;
	};
	// shrink and fade away
	A.popOut = function (self, p, sec) {
		if (!p || p.dead || p.dying) return;
		sec = sec || 0.4;
		const sx = p.sx, sy = p.sy;
		self.killProp(p, sec);
		A.run(self, sec, function (t) { const k = 1 - 0.7 * easeIn(t); p.sx = sx * k; p.sy = sy * k; });
	};
	// a squash-and-wobble on a prop (something lands on it, something lands in it)
	A.wobble = function (self, p, amt, sec) {
		amt = amt || 0.2; sec = sec || 0.5;
		A.run(self, sec, function (t) {
			const w = Math.sin(t * Math.PI * 3) * (1 - t) * amt;
			p.sy = 1 - w; p.sx = 1 + w * 0.8;
		}, function () { p.sx = p.sy = 1; });
	};
	// tween her own squash/stretch (holds it until released with relax)
	A.squash = function* (self, sx, sy, sec, fn) {
		const c = self.cat, sx0 = c.sx, sy0 = c.sy;
		self.holdScale = true;
		yield* self.hold(sec, null, null, null, function (e) {
			const k = (fn || ease)(e / sec);
			c.sx = lerp(sx0, sx, k); c.sy = lerp(sy0, sy, k);
		});
	};
	A.relax = function* (self, sec, wob) {
		const c = self.cat, sx0 = c.sx, sy0 = c.sy;
		yield* self.hold(sec || 0.35, null, null, null, function (e) {
			const t = e / (sec || 0.35), w = wob ? Math.sin(t * Math.PI * 3) * (1 - t) * wob : 0;
			c.sx = lerp(sx0, 1, ease(t)) - w; c.sy = lerp(sy0, 1, ease(t)) + w;
		});
		c.sx = c.sy = 1;
		self.holdScale = false;
	};

	const DUST = [".xx.", "xXXx", "xXXx", ".xx."];
	// a little cloud of dust at x, y (dir: which way it blows, 0 = both)
	A.dust = function (self, x, y, n, dir, size) {
		const S = self.S;
		n = n || 4; size = size || 1;
		for (let i = 0; i < n; i++) {
			const d = dir || (i % 2 ? 1 : -1);
			const p = self.prop(DUST, { x: x + d * rand(0, 3) * S, y: y, scale: Math.max(1, Math.round(S / 2)), op: rand(0.45, 0.7), layer: "front" });
			const vx = d * rand(8, 22) * S * size, vy = -rand(2, 8) * S, life = rand(0.45, 0.8), s0 = rand(0.6, 1);
			p.sx = p.sy = s0;
			p.update = function (q, dt) {
				const t = q.t / life;
				q.x += vx * dt * (1 - t); q.y += vy * dt * (1 - t);
				q.sx = q.sy = s0 + t * 1.2 * size;
				q.op = 0.65 * (1 - t);
				if (t >= 1) this.killProp(q);
			};
		}
	};
	// glass shards that burst and tinkle down (y: the floor they land on)
	const SHARD = [["A"], ["AA"], ["A", "A"], ["i"]];
	A.shards = function (self, x, y, n) {
		const S = self.S;
		for (let i = 0; i < (n || 8); i++) {
			const p = self.prop(pick(SHARD), { x: x, y: y - 1 * S, scale: Math.max(2, S - 1), layer: "front" });
			const vx = rand(-1, 1) * 40 * S, life = rand(1.4, 2.2);
			let vy = -rand(25, 55) * S, gy = y + rand(-1, 2) * S;
			p.update = function (q, dt) {
				if (vy !== null) {
					vy += 260 * S * dt;
					q.x += vx * dt; q.y += vy * dt; q.rot += vx * dt * 6;
					if (q.y >= gy && vy > 0) { q.y = gy; vy = null; }
				}
				q.op = q.t > life - 0.5 ? Math.max(0, (life - q.t) / 0.5) : 1;
				if (q.t > life) this.killProp(q);
			};
		}
	};
	// a twinkling star (a glint on glasses, a crown, a perfect rectangle)
	const GLINT = ["..i..", "..i..", "iiiii", "..i..", "..i.."];
	A.glint = function (self, x, y, sec) {
		sec = sec || 0.7;
		const p = self.prop(GLINT, { x: x, y: y, ay: 2.5 * Math.max(1, Math.round(self.S / 2)), scale: Math.max(1, Math.round(self.S / 2)), layer: "top" });
		p.update = function (q) {
			const t = q.t / sec;
			q.sx = q.sy = Math.sin(clamp(t, 0, 1) * Math.PI) * 1.2;
			q.rot = t * 90;
			if (t >= 1) this.killProp(q);
		};
		return p;
	};
	// a drop of (cat) goo falls from y0 down to the floor at y1 and splats
	A.drop = function (self, x, y0, y1) {
		const S = self.S;
		const d = self.prop([["lKl", "KKK", ".K."], ["lKKKl"]], { x: x, y: y0 });
		let vy = 0;
		d.sy = 0.4;
		d.update = function (p, dt) {
			if (p.frame === 0) {
				p.sy = Math.min(1.3, p.sy + dt * 3);
				vy += 300 * S * dt; p.y += vy * dt;
				if (p.y >= y1) { p.y = y1; p.frame = 1; p.t = 0; p.sy = 1; }
			} else {
				p.sx = 1 + easeOut(p.t / 0.3) * 0.8; p.sy = 1 - easeOut(p.t / 0.3) * 0.5;
				if (p.t > 0.4 && !p.dying) this.killProp(p, 1.5);
			}
		};
	};
	// tween a prop along an arc from where it is to (x, y)
	A.arcTo = function (self, p, x, y, sec, h, done) {
		const x0 = p.x, y0 = p.y;
		p.fall = false;
		A.run(self, sec, function (t) {
			const k = ease(t);
			p.x = lerp(x0, x, k); p.y = lerp(y0, y, k) - Math.sin(t * Math.PI) * (h || 0);
		}, done);
	};

	// In-between frames for pose changes the events use a lot (sitting
	// turned toward you, the arched back, sniffing from a sit). Only added
	// where sprites.js has none yet.
	(function () {
		const T = SP && SP.TRANSITIONS;
		if (!T) return;
		const SQUAT = ["squat", {}, 0.09];
		const SIT_DOWN = ["sit", { headDy: 1 }, 0.08];
		const SIT_TURN = ["sit", { head: { look: 2 } }, 0.1];
		const LOW2 = ["stand", { low: 2 }, 0.06];
		const SNIFF = ["stand", { headDx: 1, headDy: 4 }, 0.1];
		const ARCH1 = ["arch", { arch: 1, head: { ears: "flat" } }, 0.07];
		const ARCH2 = ["arch", { arch: 2.5, head: { ears: "flat" } }, 0.07];
		const add = {
			"sit>sitFront": [SIT_TURN],
			"sitFront>sit": [["sit", { head: { look: 2 } }, 0.09]],
			"stand>arch": [ARCH1, ARCH2],
			"arch>stand": [ARCH2, ARCH1],
			"sit>arch": [SQUAT, ARCH1, ARCH2],
			"arch>sit": [ARCH2, SQUAT, SIT_DOWN],
			"sitFront>arch": [SIT_TURN, SQUAT, ARCH1, ARCH2],
			"arch>sitFront": [ARCH2, SQUAT, SIT_DOWN, SIT_TURN],
			"crouch>arch": [LOW2, ARCH1, ARCH2],
			"arch>crouch": [ARCH2, ARCH1, LOW2],
			"crouch>sit": [LOW2, SQUAT, SIT_DOWN],
			"crouch>sitFront": [LOW2, SQUAT, SIT_DOWN, SIT_TURN],
			"sit>eat": [SIT_DOWN, SQUAT, SNIFF],
			"eat>sitFront": [SNIFF, SQUAT, SIT_DOWN, SIT_TURN],
			"sitFront>eat": [SIT_TURN, SIT_DOWN, SQUAT, SNIFF],
			"eat>crouch": [SNIFF, LOW2],
			"stretch>sitFront": [SQUAT, SIT_DOWN, SIT_TURN],
			"stretch>sit": [SQUAT, SIT_DOWN],
			"loaf>eat": [["loaf", { headDy: -2 }, 0.1], ["stand", { low: 4, headDy: 3 }, 0.08], SNIFF],
			"brick>sitFront": [["loaf", { headDy: -2 }, 0.12], ["loaf", { headDy: -4 }, 0.1], SIT_TURN]
		};
		for (const k in add) if (!T[k]) T[k] = add[k];
	})();

	// ------------------------------------------------- 1. Der Tischkanten-Test
	// She pushes an invisible something over the edge of a module, paw by
	// paw, then looks down after it, very pleased.
	HE.addEvent({
		id: "tischkante", n: 1, title: "Der Tischkanten-Test",
		weight: function () { return this.edgeSpot() ? 1 : 0; },
		tick: function (dt) { A.tick(this, dt); }, // runs the tweens of events 1-20
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.edgeSpot();
			if (!sp) return;
			if (!(yield* this.goTo(sp.surf, sp.x - sp.dir * 7 * S, 15 * S))) return;
			yield* this.turn(sp.dir);
			// she sniffs at nothing, eyes on the spot in front of her paws
			const thing = { x: c.x + sp.dir * 9 * S, y: c.y - 2 * S, dead: false, kind: "look" };
			this.lookAt(thing);
			yield* this.hold(0.9, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			yield* this.hold(0.9, "sit", { head: { look: 1 } }, "sit");
			const n = Math.floor(rand(4, 7));
			for (let i = 0; i < n; i++) {
				// paw up ... tap, tap
				yield* this.hold(0.2, "sit", { paw: "lift", head: { eyes: "open" } }, "sit");
				yield* this.hold(0.12, "sit", { paw: "high", head: { eyes: "open" } }, "sit");
				yield* this.hold(0.1, "sit", { paw: "lick", head: { eyes: "open" } }, "sit");
				// the invisible thing slides a bit, she shuffles after it
				const x0 = c.x, x1 = c.x + sp.dir * 1.2 * S, t0 = thing.x;
				yield* this.hold(0.35, "sit", {}, "sit", function (e) {
					const k = ease(e / 0.35);
					c.x = lerp(x0, x1, k); thing.x = t0 + sp.dir * 1.2 * S * easeOut(e / 0.2);
				});
				// a look at you: are you watching?
				if (i % 2 === 1) {
					this.lookNo();
					yield* this.hold(rand(0.7, 1.2), "sit", { head: { turn: 0, eyes: "open", look: 2 } }, "sit");
					yield* this.hold(0.25, "sit", { head: { turn: 0, eyes: "happy", look: 2 } }, "sit");
					this.lookAt(thing);
				} else yield* this.hold(rand(0.3, 0.7), "sit", { head: { look: 1 } }, "sit");
			}
			// the last push, then down it goes
			yield* this.hold(0.25, "sit", { paw: "lift", head: { eyes: "wide" } }, "up");
			yield* this.hold(0.12, "sit", { paw: "high", head: { eyes: "wide" } }, "up");
			thing.x = sp.edge + sp.dir * 3 * S;
			yield* this.hold(0.5, "eat", { dip: 1, head: { eyes: "wide" } }, "up");
			// she follows it down with her eyes ... *klirr*
			const fx = sp.edge + sp.dir * 6 * S, fy = sp.below.y;
			const ty0 = thing.y, fallT = Math.sqrt(Math.max(1, fy - ty0) / (130 * S)) * 1.1;
			yield* this.hold(fallT, "eat", { dip: 2, head: { eyes: "wide" } }, "up", function (e) {
				const k = e / fallT;
				thing.x = lerp(sp.edge + sp.dir * 3 * S, fx, k); thing.y = lerp(ty0, fy, k * k);
			});
			A.shards(this, fx, fy, 9);
			A.dust(this, fx, fy, 3, 0, 0.6);
			A.popIn(this, this.prop(EM.shards, { x: fx, y: fy, keep: 2.2 }), 0.3);
			this.lookNo();
			yield* this.hold(1.1, "eat", { dip: 2, head: { eyes: "open" } }, "up");
			// very pleased with herself
			yield* this.hold(0.5, "sitFront", { head: { eyes: "open", look: 2 } }, "up");
			this.emote("heart");
			yield* this.hold(rand(2, 3.5), "sitFront", { head: { eyes: "happy", look: 2 } }, "up", function (e) {
				this.setPose("sitFront", { head: { eyes: Math.floor(e / 1.1) % 3 === 1 ? "closed" : "happy", look: 2 } }, "up");
			});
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
				// kick off: a puff of dust behind her
				A.dust(this, c.x - dir * 6 * S, c.y, 4, -dir, 0.9);
				yield* this.walkTo(dir > 0 ? r[1] - rand(0, 4) * S : r[0] + rand(0, 4) * S, rand(72, 85) * S);
				this.turnFast = false;
				// skid at the end: she leans back, dust flies ahead
				A.dust(this, c.x + dir * 8 * S, c.y, 5, dir, 1.1);
				if (i < 2) yield* this.hold(0.16, "crouch", { head: { eyes: "wide", ears: "flat" } }, "zoom");
				dir = -dir;
			}
			// ... and stop. Nothing happened.
			c.v = 0;
			yield* this.hold(0.3, "stand", { head: { eyes: "wide" } }, "puff", function (e) {
				// she rocks to a stop
				this.holdScale = true;
				const w = Math.sin(e / 0.3 * Math.PI * 2) * (1 - e / 0.3) * 0.1;
				c.sx = 1 + w; c.sy = 1 - w;
			});
			this.holdScale = false;
			yield* this.hold(rand(1.5, 2.5), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			// a quick, casual lick of the paw: nothing to see here
			yield* this.washFace(1);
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
			// the ears go first, then the head, then she sits to watch
			yield* this.hold(0.5, "stand", { head: { eyes: "open", ears: "twitchL" } }, "up");
			const stare = rand(14, 24);
			yield* this.hold(stare, "sit", { head: { eyes: "wide" } }, "low", function (e) {
				// ears flick toward it now and then, the pupils huge
				const ear = Math.floor(e * 1.3) % 5 === 2 ? "twitchL" : Math.floor(e * 1.1) % 7 === 4 ? "twitchR" : "up";
				this.setPose(e > stare * 0.6 ? "crouch" : "sit", { head: { eyes: "wide", ears: ear } }, "low");
			});
			// something is there! A faint shape wavers up out of nothing ...
			const ghost = this.prop(GHOST, { x: gx, y: gy + 4 * S, op: 0.2, fadeIn: 0.9, layer: "back" });
			ghost.sx = 0.6; ghost.sy = 1.3;
			ghost.update = function (p, dt) {
				p.y -= 5 * this.S * dt;
				p.x = gx + Math.sin(p.t * 2.2) * 2 * this.S;
				const k = easeOut(p.t / 0.9);
				p.sx = lerp(0.6, 1, k) + Math.sin(p.t * 5) * 0.06;
				p.sy = lerp(1.3, 1, k) - Math.sin(p.t * 5) * 0.05;
				p.op = 0.2 + Math.sin(p.t * 7) * 0.05;
			};
			// ... and she explodes into a bottle brush
			this.emoteArt(EM.hiss, 1.2);
			this.say("Chhhh!", 1.3);
			this.setPose("arch", { head: { eyes: "wide", ears: "flat", mouth: "meow" } }, "puff");
			yield* A.squash(this, 1.06, 1.1, 0.25, easeBack);
			yield* this.hold(1.15, "arch", { head: { eyes: "wide", ears: "flat", mouth: "meow" } }, "puff", function (e) {
				c.sy = 1.1 + Math.sin(e * 40) * 0.012; // trembling with rage
			});
			// it dissolves upward
			ghost.update = function (p, dt) {
				p.y -= 14 * this.S * dt;
				p.x = gx + Math.sin(p.t * 2.2) * 2 * this.S;
				p.sx = Math.max(0.2, p.sx - dt * 0.5); p.sy = p.sy + dt * 0.4;
			};
			this.killProp(ghost, 1.2);
			yield* this.hold(0.8, "arch", { head: { eyes: "open", ears: "flat" } }, "puff");
			yield* A.relax(this, 0.5, 0.05);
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
	// Every parcel comes from Meow Prime (Marc's wish): the label and the
	// smile arrow are printed on the front.
	// Marc wanted the cartons bigger, with the Meow Prime logo (shop.js).
	const BOX_W = 40, BOX_H = 10;
	const boxRow = function (edge, fill, l, r) { return ".".repeat(l) + edge + fill.repeat(BOX_W - l - r - 2) + edge + ".".repeat(r); };
	const BOX_BACK = [
		"cc" + ".".repeat(BOX_W - 4) + "cc",
		".cc" + ".".repeat(BOX_W - 6) + "cc.",
		boxRow("c", "C", 2, 2),
		boxRow("C", "U", 2, 2),
		boxRow("C", "U", 2, 2)
	];
	const BOX_FRONT = [boxRow("c", "c", 2, 2)];
	for (let i = 0; i < BOX_H - 2; i++) BOX_FRONT.push(boxRow("C", "C", 2, 2));
	BOX_FRONT.push(boxRow("c", "c", 2, 2));
	// back wall: drawn this far above the floor (it overlaps the front's top row)
	HE.boxArt = { back: BOX_BACK, front: BOX_FRONT, w: BOX_W, h: BOX_H, backDy: BOX_H - 1 };
	// the front wall with the Meow Prime logo printed on it (an element for
	// self.prop: give it w: HE.boxArt.w * S, h: HE.boxArt.h * S)
	HE.boxFront = function (self) {
		const S = self.S;
		const el = document.createElement("div");
		el.style.position = "relative";
		el.appendChild(HE.eventArt(BOX_FRONT, S));
		HE.printLogo(el, S, 4.5, 1.2, BOX_W - 9, false);
		return el;
	};
	// Prints the Meow Prime logo (shop.js) onto a carton element: at x, y
	// (art px), w art px wide. Falls back to the plain lettering.
	HE.printLogo = function (el, S, x, y, w, stacked) {
		if (HE.meowPrimeLogo) {
			const logo = HE.meowPrimeLogo(2, { print: true, stacked: stacked });
			const cw = Math.round(w * S), ch = Math.round(cw * logo.height / logo.width);
			logo.style.cssText = "position:absolute;left:" + Math.round(x * S) + "px;top:" + Math.round(y * S) + "px;width:" + cw + "px;height:" + ch + "px;image-rendering:auto;opacity:0.92";
			el.appendChild(logo);
		} else if (HE.meowPrime) el.appendChild(HE.meowPrime.tag(S, { x: x, y: y, w: w, size: 2.7, bg: false, color: "#1f3266", smile: false }));
	};
	// A cardboard box on the floor at x (front wall in front of her).
	// Meow Prime delivers it (parachute, drone, van ... see delivery.js);
	// box.onLand is called once it is set down. It wobbles when she jumps
	// in or out (HE.anim20.wobble(self, box)).
	HE.makeBox = function (self, x, keep) {
		const S = self.S, dy = HE.boxArt.backDy * S;
		const front = self.prop(HE.boxFront(self), { w: BOX_W * S, h: BOX_H * S, x: x, y: self.floorY, fall: true, floorOnly: true, keep: keep });
		const back = self.prop(BOX_BACK, { x: x, y: self.floorY - dy, layer: "back", keep: keep });
		back.update = function (p) {
			p.x = front.x; p.y = front.y - dy;
			p.sx = front.sx; p.sy = front.sy; p.rot = front.rot; p.k = front.k;
			if (front.dead) this.killProp(p); else if (front.dying && !p.dying) this.killProp(p, front.dyT);
		};
		front.back = back;
		if (self.deliverNow) self.deliverNow(front);
		else { front.y = -40 * S; front.bounce = 0.15; }
		return front;
	};
	HE.addEvent({
		id: "karton", n: 4, title: "Karton-Lieferung",
		run: function* () {
			const S = this.S, c = this.cat;
			if (c.surf !== "floor") { if (!(yield* this.goTo("floor", c.x, 18 * S))) return; }
			const r = this.surfRange(this.surfaces.floor);
			let bx = c.x + (chance(0.5) ? 1 : -1) * rand(35, 70) * S;
			if (bx < r[0] + 18 * S || bx > r[1] - 18 * S) bx = c.x - (bx - c.x);
			bx = clamp(bx, r[0] + 18 * S, r[1] - 18 * S);
			const box = HE.makeBox(this, bx, 60);
			let landed = false, toy = null;
			const self = this;
			box.onLand = function () {
				landed = true;
				// a toy bounces out of the box
				toy = self.spawnToy("ball");
				if (toy) { toy.x = box.x; toy.y = box.y - 11 * S; toy.vx = (chance(0.5) ? 1 : -1) * rand(120, 220) * S / 4; toy.vy = -rand(300, 420) * S / 4; toy.boring = 90; }
			};
			this.lookAt(box);
			yield* this.hold(0.4, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (!landed && w < 14) w += yield;
			this.emote("bang");
			yield* this.hold(1.2, "crouch", { head: { eyes: "wide" } }, "low");
			// the toy? who cares. A BOX!
			if (toy) { this.lookAt(toy); yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit"); }
			this.lookAt(box);
			const side = c.x < box.x ? -1 : 1;
			if (!(yield* this.goTo("floor", box.x + side * 22 * S, 16 * S))) return;
			c.facing = -side;
			yield* this.hold(0.8, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			yield* this.hold(0.5, "crouch", { wiggle: 1, head: { eyes: "wide" } }, "back", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide" } }, "back");
			});
			this.lookNo();
			yield* this.jumpArc("floor", box.x, { noCrouch: true, apex: 12 * S, T: 0.42 });
			c.x = box.x;
			A.wobble(this, box, 0.16, 0.5);
			yield* this.hold(0.5, "sit", { head: { eyes: "wide" } }, "sit");
			this.emote("heart");
			yield* this.hold(rand(5, 9), "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			yield* this.hold(rand(10, 18), "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.hold(rand(3, 6), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			const out = clamp(box.x + (chance(0.5) ? 1 : -1) * 28 * S, r[0], r[1]);
			A.wobble(this, box, 0.1, 0.3);
			yield* this.jumpArc("floor", out, { apex: 12 * S });
			A.wobble(this, box, 0.12, 0.45);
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
			// a little turn on the spot before she settles, like on a cushion
			yield* this.turn(-c.facing);
			yield* this.hold(0.25, "stand", { head: { eyes: "open" } }, "up");
			yield* this.turn(-c.facing);
			yield* this.hold(0.3, "sit", { head: { eyes: "half" } }, "sit");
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
			const chart = this.prop([chartRows(0), chartRows(1), chartRows(2)], { x: c.x + dir * 22 * S, y: this.floorY, layer: "back" });
			c.facing = dir;
			yield* this.deliver(chart, { pose: "sit", opts: { head: { eyes: "open" } }, tail: "sit" });
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
			// the tie: Meow Prime brings it, straightened with a proud little glint
			yield* this.deliverWear(this.wear("tie"), { pose: "sitFront", opts: { head: { look: 2 } }, tail: "sit" });
			yield* this.hold(0.4, "sitFront", { head: { look: 2 } }, "sit");
			const tp = this.catPoint(20, 14);
			A.glint(this, tp.x, tp.y, 0.6);
			yield* this.hold(0.8, "sitFront", { head: { look: 2 } }, "sit");
			this.say("*räusper*", 1.2);
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit");
			const lines = [["Miau.", "Miau miau!", "Miau?"], ["Miau.", "MIAU.", "Miau, miau."], ["Miau!", "Miau miau miau.", "Miau <3"]];
			for (let s = 0; s < 3; s++) {
				if (s) {
					// next slide: the sheet flips over
					yield* this.hold(0.18, "sitUp", { paws: "right", head: { look: 2 } }, "up", function (e) { chart.sx = 1 - easeIn(e / 0.18) * 0.9; });
					chart.frame = s;
					yield* this.hold(0.25, "sitUp", { paws: "right", head: { look: 2 } }, "up", function (e) { chart.sx = 0.1 + 0.9 * easeBack(e / 0.25); });
					chart.sx = 1;
				}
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
			A.popOut(this, chart, 0.5);
			yield* this.hold(0.6, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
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
			// it flies, glides down to rest in mid-air (on a wire we can't
			// see), hops and looks around, then takes off again
			let rest = 0, restAt = rand(0.35, 0.6), restT = 0, fly = 1, yFly = y0;
			bird.update = function (p, dt) {
				const u = fromLeft ? p.x / W : 1 - p.x / W;
				const d = fromLeft ? 1 : -1;
				if (rest > 0) {
					rest -= dt; restT += dt;
					fly = Math.max(0, fly - dt * 2.5);
					p.y = lerp(y0 + 4 * S, yFly, fly) - (Math.floor(restT / 0.9) % 3 === 1 ? Math.sin((restT % 0.9) / 0.9 * Math.PI) * 2 * S : 0);
					p.frame = 1;
					p.flip = Math.floor(restT / 1.6) % 3 === 2 ? -d : d; // looks back
					p.x += d * sp * dt * fly * 0.5;
					return;
				}
				if (restAt && u > restAt) { restAt = 0; rest = rand(4, 7); yFly = p.y; return; }
				fly = Math.min(1, fly + dt * 1.5);
				p.flip = d;
				p.x += d * sp * dt * (0.3 + 0.7 * fly);
				const yy = y0 + Math.sin(p.t * 3) * 6 * S;
				p.y = restAt ? yy : lerp(y0 + 4 * S, yy - 10 * S * (1 - fly), ease(fly));
				p.frame = Math.floor(p.t * (fly < 1 ? 14 : 8)) % 2;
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
			let dropped = false;
			yield* this.hold(T, "loaf", { head: { eyes: "half" } }, "sit", function (e) {
				const k = ease(e / T);
				c.sy = 1 - 0.42 * k; c.sx = 1 + 0.38 * k;
				if (drip) {
					drip.sy = Math.max(0.01, k * (1 + Math.sin(e * 2) * 0.04));
					drip.sx = 1 + Math.sin(e * 1.3) * 0.08 * k;
					// a single drop lets go
					if (!dropped && k > 0.8) { dropped = true; HE.anim20.drop(this, sp.edge, this.surfaces[sp.surf].y + 8 * S, sp.below.y); }
				}
				// she sags like warm wax: a slow wobble while melting
				c.sx += Math.sin(e * 1.7) * 0.01 * k;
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
				if (drip) { drip.sy = Math.max(0.01, 1 - easeOut(t * 1.6)); drip.sx = 1 - t * 0.4; }
			});
			if (drip) this.killProp(drip, 0.15);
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
			const sock = this.makeToy("sock", SOCK, { x: sx, y: this.floorY, life: 90 });
			yield* this.deliverToy(sock, { pose: "sit", opts: { head: { eyes: "open" } }, tail: "sit" });
			this.lookAt(sock);
			yield* this.hold(0.8, "sit", { head: { eyes: "wide" } }, "sit");
			// shades on (special delivery), with a cool glint
			yield* this.deliverWear(this.wear("shades"), { pose: "sitFront", opts: { head: { look: 2 } }, tail: "sit" });
			yield* this.hold(0.3, "sitFront", { paw: "lift", head: { look: 2 } }, "sit");
			yield* this.hold(0.35, "sitFront", { head: { look: 2 } }, "sit");
			const gp = this.catPoint(this.headLocal ? this.headLocal[0] + 3 : 22, this.headLocal ? this.headLocal[1] + 5 : 6);
			A.glint(this, gp.x, gp.y, 0.7);
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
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
			// and away! A puff of dust where she was
			A.dust(this, c.x + dir * 4 * S, c.y, 5, dir, 1.2);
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
				const w = rand(2.5, 4.5), deep = 0.05 + round * 0.04;
				this.holdScale = true;
				yield* this.hold(w, "crouch", { head: { eyes: "wide" } }, "back", function (e) {
					// lower and tenser each round, the wiggle getting faster
					const k = ease(e / 0.6);
					c.sy = 1 - deep * k + Math.sin(e * 30) * 0.006 * round; c.sx = 1 + deep * 0.6 * k;
					this.setPose("crouch", { wiggle: Math.floor(e / (round === 2 ? 0.07 : 0.1)) % 2, head: { eyes: "wide" } }, "back");
				});
				// ... not yet (she deflates)
				yield* A.relax(this, 0.45, 0.03);
				yield* this.hold(rand(0.5, 1), "stand", { head: { eyes: "open" } }, "up");
				if (round === 1) this.emoteArt(EM.sweat, 1.4);
			}
			yield* this.hold(0.6, "sitFront", { head: { turn: 0, look: 2, eyes: "half" } }, "sit");
			this.lookNo();
			this.emoteArt(EM.dots, 1.4);
			yield* this.hold(1, "sitFront", { head: { look: 2 } }, "sit");
			// the stairs it is
			if (!(yield* this.goTo(top, tx, 11 * S))) return;
			// up there she acts as if that had been the plan all along
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.emote("heart");
			yield* this.hold(rand(2, 3.5), "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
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
			this.holdScale = true;
			for (let i = 0; i < n; i++) {
				if (i === 1) this.say("hrk ... hrk ...", 2.2);
				if (i === 4) this.emoteArt(EM.sweat, 1.2);
				// one heave: the body pumps (squash), the head stretches out
				const big = 1 + i / n;
				yield* this.hold(0.26, "stand", { low: 1, head: { eyes: "closed" } }, "low", function (e) {
					const k = ease(e / 0.26);
					c.sy = 1 + 0.04 * k * big; c.sx = 1 - 0.02 * k * big;
				});
				yield* this.hold(0.32, "stand", { low: 3, headDy: 3, head: { eyes: "closed", mouth: "meow", ears: "flat" } }, "low", function (e) {
					const lo = 1 - 0.08 * big;
					c.sy = e < 0.12 ? lerp(1 + 0.04 * big, lo, easeOut(e / 0.12)) : lerp(lo, 1, ease((e - 0.12) / 0.2));
					c.sx = 1 + (1 - c.sy) * 0.6;
				});
				if (i % 3 === 2) {
					yield* A.relax(this, 0.3);
					this.holdScale = true;
					yield* this.hold(rand(0.4, 0.9), "stand", { low: 2, headDy: 1, head: { eyes: "half" } }, "low");
				}
			}
			// the big one
			yield* A.squash(this, 0.94, 1.08, 0.3);
			yield* A.squash(this, 1.12, 0.78, 0.08, easeOut);
			this.setPose("stand", { low: 4, headDy: 4, head: { eyes: "closed", mouth: "yawn", ears: "flat" } }, "puff");
			const m = this.mouthPoint();
			const crown = this.prop(CROWN, { x: m.x, y: m.y + 2 * S, fall: true, bounce: 0.35 });
			crown.vx = c.facing * rand(25, 45) * S; crown.vy = -rand(20, 40) * S; crown.spin = c.facing * 220;
			A.popIn(this, crown, 0.25, 0.3);
			yield* this.hold(0.35, "stand", { low: 4, headDy: 4, head: { eyes: "closed", mouth: "yawn", ears: "flat" } }, "puff");
			yield* A.relax(this, 0.35, 0.06);
			yield* this.hold(0.3, "stand", { low: 2, head: { eyes: "wide" } }, "up");
			this.lookAt(crown);
			let w = 0;
			while (!crown.surf && w < 3) w += yield;
			// it settles: a little rock, then a sparkle
			A.run(this, 0.5, function (t) { crown.rot = Math.sin(t * Math.PI * 3) * (1 - t) * 18; }, function () { crown.rot = 0; });
			A.glint(this, crown.x + 2 * S, crown.y - 4 * S, 0.8);
			this.emoteArt(EM.spark, 1.4, 0);
			yield* this.hold(1.4, "sit", { head: { eyes: "wide" } }, "sit");
			// sniff ... and put it on: she flips it up onto her head
			const side = crown.x > c.x ? 1 : -1;
			yield* this.walkTo(crown.x - side * 11 * S, 10 * S);
			c.facing = side;
			yield* this.hold(0.6, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			yield* this.hold(0.35, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			this.lookNo();
			const hp = this.catPoint(this.headLocal ? this.headLocal[0] + 6 : 22, this.headLocal ? this.headLocal[1] - 2 : 0);
			crown.surf = null; crown.fall = false; crown.spin = 0;
			let up = false;
			A.arcTo(this, crown, hp.x, hp.y, 0.45, 18 * S, function () { up = true; });
			A.run(this, 0.45, function (t) { crown.rot = c.facing * 360 * easeOut(t); });
			w = 0;
			while (!up && w < 1) w += yield;
			this.killProp(crown);
			this.wear("crown", { keep: 40, fadeIn: 0.05 });
			A.glint(this, hp.x + 2 * S, hp.y - 2 * S, 0.7);
			yield* A.squash(this, 1.06, 0.92, 0.08);
			yield* A.relax(this, 0.4, 0.05);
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
			moon.update = function (p) { p.y = 22 * this.S - easeOut(p.t / 5) * 5 * this.S; };
			// the room goes dim and a few stars come out, each twinkling on its own
			this.dim(0.3, 3);
			const stars = [];
			for (let i = 0; i < 9; i++) {
				let sx = rand(0.05, 0.95) * this.W;
				if (Math.abs(sx - mx) < 20 * S) sx += 40 * S * (sx < mx ? -1 : 1);
				const st = this.prop(i % 3 ? ["i"] : EM.star, { x: sx, y: rand(6, 60) * S, layer: "under", op: 0, scale: Math.max(1, Math.round(S / 2)) });
				const ph = rand(0, 6), sp = rand(1.5, 3), t0 = rand(0.5, 4);
				st.update = function (p) { p.op = clamp((p.t - t0) / 2, 0, 1) * (0.55 + 0.45 * Math.sin(p.t * sp + ph)) * 0.8; };
				stars.push(st);
			}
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
			for (let i = 0; i < stars.length; i++) this.killProp(stars[i], rand(1.5, 3));
			this.dim(0, 3);
			yield* this.hold(1.5, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
		}
	});
})(window);

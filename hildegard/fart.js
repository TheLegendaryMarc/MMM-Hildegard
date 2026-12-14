/* Event 102 "Bohnen-Rakete": Meow Prime brings a can of baked beans. She
 * eats the whole can, licks her lips ... then her tummy starts to rumble.
 * A first little "pft" makes her look back, wide-eyed, and then it really
 * goes off: with a big green cloud and a "PFFRRT!" she shoots across the
 * screen like a rocket, superhero paws out front, a trail of cartoon fart
 * clouds behind her, through a loop-the-loop and down again, bounces twice
 * and lands safely. A bit dizzy, a bit embarrassed (blush), and then rather
 * proud of herself.
 *
 * She never leaves the screen: the flight is planned between the edge
 * margins, stays well below the top, and the engine's edge shift keeps
 * every pixel inside. Only existing poses are used (sit, stand, eat, crouch,
 * jump, land, sitFront), so all in-between frames come from TRANSITIONS.
 * The clouds are a few cached canvases copied into small props moved with
 * CSS transforms, cheap on a Raspberry Pi 4.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE || !HE.addEvent || !HE.onFloor) return;
	const EM = HE.EMOTE;
	const art = HE.eventArt;
	const onFloor = HE.onFloor;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
	const easeOut = function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };

	// ------------------------------------------------------------- the can
	// 9 x 13: a tin of baked beans (red label, beans on it). Frames: closed,
	// open and full, half eaten, empty. The lid stands up at the back.
	const BODY = [
		"sRRRRRRRs",
		"sRyyyyyRs",
		"sRyOoOyRs",
		"sROOOoORs",
		"sRyOOOyRs",
		"sRRRRRRRs",
		"sSSSSSSSs",
		"sRRRRRRRs",
		".sSSSSSs."
	];
	const CAN = [
		[".........", ".........", ".sSSSSSs.", "sSiSSSSSs"].concat(BODY),
		["......sSs", "....sSSs.", ".sOoOOOs.", "sOOoOOoOs"].concat(BODY),
		["......sSs", "....sSSs.", ".sDDDDDs.", "sDOoOODOs"].concat(BODY),
		["......sSs", "....sSSs.", ".sDDDDDs.", "sDDDDDDDs"].concat(BODY)
	];

	// ------------------------------------------------------ fart clouds
	// Three puffy clouds in greens, drawn once per size and copied.
	const CLOUDS = [
		[
			"..fff...",
			".fzzff..",
			"fzzzffff",
			"fzfffzzf",
			".fffEff.",
			"..EEEE.."
		],
		[
			"...ff.fff.",
			"..fzzffzzf",
			".fzzzfffzf",
			"fzzffffffE",
			"ffffEfffE.",
			".EEfEEEE..",
			"...EE....."
		],
		[
			"....fff.ff...",
			"..ffzzzfzzf..",
			".fzzzzffzzff.",
			"fzzzfffffffff",
			"ffzfffEfffzfE",
			".ffffEEfffEE.",
			"..EEEE.EEEE..",
			"....E........"
		]
	];
	const cache = {};
	function cloudCanvas(i, sc) {
		const k = i + "@" + sc;
		if (!cache[k]) cache[k] = art(CLOUDS[i], sc);
		const src = cache[k];
		const c = document.createElement("canvas");
		c.width = src.width; c.height = src.height;
		c.getContext("2d").drawImage(src, 0, 0);
		return c;
	}

	// A green puff at (x, y): grows, drifts and fades. o: size 0-2, life,
	// vx, vy (px/s), grow (scale gained), op, layer.
	function puff(self, x, y, o) {
		o = o || {};
		const S = self.S, sc = Math.max(2, Math.round(S * (o.big || 0.75)));
		const i = o.size != null ? o.size : Math.floor(Math.random() * 3);
		const cv = cloudCanvas(i, sc);
		const p = self.prop(cv, { x: x, y: y, ay: cv.height / 2, layer: o.layer || "back", keep: true, op: 0 });
		const life = o.life || rand(0.9, 1.4), op = o.op || 0.85, s0 = o.s0 || rand(0.45, 0.7), grow = o.grow || rand(0.7, 1.2);
		const vx = o.vx || 0, vy = o.vy != null ? o.vy : -rand(4, 10) * S, spin = rand(-40, 40);
		p.sx = p.sy = s0;
		p.flip = Math.random() < 0.5 ? -1 : 1;
		p.update = function (q, dt) {
			const t = q.t / life;
			if (t >= 1) { this.killProp(q); return; }
			const k = 1 - t;
			q.x += vx * dt * k; q.y += vy * dt;
			q.rot += spin * dt * k;
			q.sx = q.sy = s0 + grow * easeOut(t);
			// quick in, slow out: nothing pops
			q.op = op * Math.min(1, t / 0.12) * (t > 0.45 ? (1 - t) / 0.55 : 1);
		};
		return p;
	}

	// A comic "PFFRRT!" that pops up near her and floats away.
	function sound(self, x, y, text, size, dir) {
		const S = self.S;
		const fs = Math.round((size || 5) * S);
		const el = document.createElement("div");
		el.textContent = text;
		el.style.cssText = "display:inline-block;white-space:nowrap;font:900 " + fs + "px/1 'Comic Sans MS','Chalkboard SE',Arial,sans-serif;" +
			"color:#9be35a;letter-spacing:0.02em;-webkit-text-stroke:" + Math.max(1, Math.round(S / 2)) + "px #22602e;text-shadow:0 " + Math.round(S / 2) + "px 0 #22602e";
		self.root.appendChild(el);
		const w = el.offsetWidth || fs * text.length * 0.6, h = el.offsetHeight || fs;
		self.root.removeChild(el);
		// stays fully on the screen
		x = clamp(x, w / 2 + 4, self.W - w / 2 - 4);
		y = clamp(y, h + 4, self.H - 4);
		const p = self.prop(el, { x: x, y: y, w: w, h: h, ax: w / 2, ay: h, layer: "top", keep: true, op: 0 });
		const rot0 = (dir || 1) * rand(-14, -6);
		p.update = function (q) {
			const t = q.t;
			// pop with a little overshoot, then float up and fade
			const a = Math.min(1, t / 0.22);
			q.sx = q.sy = a < 1 ? 0.4 + 0.75 * Math.sin(a * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1.15 - 0.15 * Math.min(1, (t - 0.22) / 0.2);
			q.rot = rot0 + Math.sin(t * 9) * 3 * Math.max(0, 1 - t);
			q.y = y - easeOut(t / 1.6) * 6 * S;
			q.op = Math.min(1, t / 0.1) * (t > 1.1 ? Math.max(0, 1 - (t - 1.1) / 0.5) : 1);
			if (t > 1.6) this.killProp(q);
		};
		return p;
	}

	// her rear end on the screen (works in every pose and rotation)
	function rear(self) {
		const n = self.pose ? self.pose.name : "";
		return self.catPoint(n === "jump" ? 4 : 6, n === "jump" ? 12 : 19);
	}

	// tummy rumble: a short wobble of her whole body
	function* rumble(self, sec, amp, pose, opts) {
		const c = self.cat;
		self.holdScale = true;
		yield* self.hold(sec, pose, opts, "puff", function (e) {
			const w = Math.sin(e * 55) * amp * Math.sin(Math.PI * Math.min(1, e / sec));
			c.sx = 1 + w; c.sy = 1 - w * 0.8;
		});
		c.sx = c.sy = 1;
		self.holdScale = false;
	}

	// ------------------------------------------------------- the flight
	// From where she is to x1 on the floor: up in a long curve, a loop
	// in the middle, down again. Returns where she touched down.
	function* rocket(self, x1, dir) {
		const S = self.S, c = self.cat;
		const x0 = c.x, y0 = c.y;
		const floorY = self.floorY;
		// height: high, but well below the top edge (her sprite is ~24 px tall)
		const top = 34 * S;
		const hMax = Math.max(20 * S, Math.min(y0 - top, self.H * 0.34));
		const R = clamp(hMax * 0.28, 10 * S, 26 * S); // loop radius
		const T = clamp(1.9 + Math.abs(x1 - x0) / (900 * S / 4), 2.2, 3.4);
		const L0 = 0.38, L1 = 0.62; // loop window (fraction of the flight)
		c.mode = "air";
		c.facing = dir;
		c.rot = 0;
		let e = 0, px = c.x, py = c.y, ang = 0, emit = 0, wob = rand(0, 6);
		while (e < T) {
			const dt = yield;
			e += dt;
			const t = Math.min(1, e / T);
			// forward: a strong kick-off, then cruising, slowing down at the end
			let x = lerp(x0, x1, lerp(1 - Math.pow(1 - t, 1.8), ease(t), 0.35));
			// up and down: a high arch that comes down steeper than it went up
			let y = lerp(y0, floorY, ease(t)) - hMax * Math.sin(Math.PI * Math.pow(t, 0.9));
			// a little wobble, like a rocket that is not quite under control
			y += Math.sin(e * 9 + wob) * 1.5 * S * Math.sin(Math.PI * t);
			// the loop-the-loop
			if (t > L0 && t < L1) {
				const u = (t - L0) / (L1 - L0), th = ease(u) * Math.PI * 2;
				x += dir * R * Math.sin(th) * 1.1;
				y -= R * (1 - Math.cos(th));
			}
			// keep her inside (top, sides): the engine edge-shifts the rest
			y = Math.max(y, top);
			const em = self.edgeMargin();
			x = clamp(x, em, self.W - em);
			c.x = x; c.y = y;
			// point her nose where she is going; unwrap so the loop turns smoothly
			const vx = (c.x - px) * dir, vy = c.y - py;
			if (Math.abs(vx) + Math.abs(vy) > 0.01) {
				let a = Math.atan2(vy, vx) * 57.3;
				while (a - ang > 180) a -= 360;
				while (a - ang < -180) a += 360;
				ang = lerp(ang, a, Math.min(1, dt * 14));
			}
			px = c.x; py = c.y;
			c.tilt = ang * dir;
			self.rotShown = c.rot + c.tilt;
			// screaming with joy (and a bit of terror), ears back
			const head = t < 0.25 ? { eyes: "wide", mouth: "meow", ears: "flat" } : t < 0.7 ? { eyes: "happy", mouth: "meow" } : { eyes: "wide" };
			self.setPose("jump", { phase: t < 0.8 ? "up" : "down", head: head }, "zoom");
			// the trail
			emit -= dt;
			if (emit <= 0) {
				emit = 0.055;
				const r = rear(self);
				const a = ang * dir / 57.3;
				puff(self, r.x - Math.cos(a) * dir * 2 * S, r.y - Math.sin(a) * 2 * S, {
					size: Math.random() < 0.6 ? 0 : 1, life: rand(0.8, 1.2), s0: 0.5, grow: rand(0.8, 1.3),
					vx: -dir * rand(6, 14) * S, vy: -rand(2, 6) * S, op: 0.8
				});
			}
		}
		// the angle back to plain numbers without a visible spin
		const turns = Math.round(c.tilt / 360) * 360;
		c.tilt -= turns;
		self.rotShown = c.rot + c.tilt;
		c.y = floorY;
		c.surf = "floor";
		return c.x;
	}

	// a bounce: a small hop forward along the floor
	function* hop(self, dx, h, T) {
		const S = self.S, c = self.cat;
		const x0 = c.x, em = self.edgeMargin();
		const x1 = clamp(c.x + dx, em, self.W - em);
		c.mode = "air";
		let e = 0;
		while (e < T) {
			const dt = yield;
			e += dt;
			const t = Math.min(1, e / T);
			c.x = lerp(x0, x1, t);
			c.y = self.floorY - h * 4 * t * (1 - t);
			c.tilt = lerp(-18, 22, t) * c.facing;
			self.setPose("jump", { phase: t < 0.5 ? "up" : "down", head: { eyes: "dizzy" } }, "puff");
		}
		c.y = self.floorY;
		c.tilt = 0;
		c.mode = "ground";
		c.sx = 1.18; c.sy = 0.8;
		if (HE.meowPrime && HE.meowPrime.dust) HE.meowPrime.dust(self, c.x, c.y, 3, 0, 0.8);
		self.setPose("land", { head: { eyes: "dizzy" } }, "puff");
		let w = 0; while (w < 0.1) w += yield;
	}

	// ------------------------------------------------- 102. Bohnen-Rakete
	HE.addEvent({
		id: "bohnen", n: 102, title: "Bohnen-Rakete", anytime: true,
		// not in the middle of the night
		weight: function (ctx) { return ctx.hour < 6 ? 0.2 : 1; },
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 30))) return;
			const em = this.edgeMargin();
			// she flies toward the side with more room
			const dir = c.x < this.W / 2 ? 1 : -1;
			c.facing = dir;
			const canX = clamp(c.x + dir * 17 * S, em, this.W - em);
			const can = this.prop(CAN, { x: canX, y: this.floorY });
			// Meow Prime brings it
			if (this.deliver) yield* this.deliver(can, { pose: "sit", opts: { head: { eyes: "wide" } }, tail: "up" });
			else { can.fadeIn = 0.4; can.k = 0; }
			this.lookAt(can);
			yield* this.hold(0.5, "stand", { head: { eyes: "open" } }, "up");
			this.emote("what");
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit");
			// sniff ... and the lid pops off
			yield* this.hold(0.5, "eat", { dip: -2, head: { eyes: "half" } }, "up");
			can.frame = 1;
			can.sx = 1.12; can.sy = 0.9;
			can.update = function (q, dt) { q.sx = lerp(q.sx, 1, Math.min(1, dt * 10)); q.sy = lerp(q.sy, 1, Math.min(1, dt * 10)); };
			this.emoteArt(EM.spark, 0.9, dir * 2 * S);
			yield* this.hold(0.35, "eat", { dip: -3, head: { eyes: "wide" } }, "up");
			this.emote("heart");
			this.lookNo();
			// gobble gobble
			const bites = 14;
			for (let i = 0; i < bites; i++) {
				if (i === Math.floor(bites / 2)) can.frame = 2;
				yield* this.hold(0.13, "eat", { dip: 1 + (i % 2), head: { eyes: "closed", mouth: "chew" } }, "up");
				yield* this.hold(0.12, "eat", { dip: 0, head: { eyes: "closed", mouth: "chew" } }, "up");
				if (i === 6) yield* this.hold(0.45, "eat", { dip: -3, head: { eyes: "happy", mouth: "chew" } }, "up");
			}
			can.frame = 3;
			// licks her lips, happy
			yield* this.hold(0.3, "sit", { head: { eyes: "happy" } }, "sit");
			for (let i = 0; i < 6; i++) yield* this.hold(0.12, "sit", { head: { eyes: "happy", mouth: i % 3 === 2 ? "lickUp" : i % 2 ? "lickL" : "lickR" } }, "sit");
			yield* this.hold(0.8, "sit", { head: { eyes: "half" } }, "sit");
			// the can is done: it fades away
			this.killProp(can, 0.9);
			// ... rumble
			yield* rumble(this, 0.5, 0.05, "sit", { head: { eyes: "wide" } });
			this.emote("what");
			yield* this.hold(0.7, "sit", { head: { eyes: "open", turnFix: 0 } }, "sit");
			yield* rumble(this, 0.7, 0.08, "sit", { head: { eyes: "wide", turnFix: 0 } });
			// a first little "pft": she looks back at her own bottom
			c.sy = 0.92; c.sx = 1.06;
			const r0 = rear(this);
			puff(this, r0.x - dir * 2 * S, r0.y, { size: 0, life: 1.4, s0: 0.4, grow: 0.7, vx: -dir * 6 * S, op: 0.75 });
			sound(this, r0.x - dir * 10 * S, r0.y - 8 * S, "pft", 3.2, dir);
			this.emote("bang");
			yield* this.hold(0.9, "sit", { head: { eyes: "wide", turnFix: -2 } }, "puff");
			yield* this.hold(0.6, "sit", { head: { eyes: "squint", turnFix: 0 } }, "puff");
			// it is coming: up on her paws, tail up, trembling
			yield* this.hold(0.25, "stand", { head: { eyes: "wide" } }, "up");
			yield* rumble(this, 0.7, 0.1, "crouch", { head: { eyes: "squint" } });
			// PFFRRRT!
			const r1 = rear(this);
			for (let i = 0; i < 5; i++) {
				puff(this, r1.x - dir * rand(0, 8) * S, r1.y + rand(-4, 3) * S, {
					size: 2, big: 1, life: rand(1.8, 2.6), s0: rand(0.5, 0.8), grow: rand(1.2, 1.9),
					vx: -dir * rand(8, 26) * S, vy: -rand(1, 8) * S, op: 0.85
				});
			}
			sound(this, r1.x - dir * 16 * S, r1.y - 14 * S, "PFFRRRT!", 6, dir);
			if (HE.meowPrime && HE.meowPrime.dust) HE.meowPrime.dust(this, c.x, c.y, 4, -dir, 1.4);
			c.sx = 0.82; c.sy = 1.2;
			// across the screen she goes
			const D = this.W - 2 * em;
			const goal = clamp(c.x + dir * Math.max(D * 0.62, Math.min(D * 0.8, rand(0.62, 0.8) * D)), em, this.W - em);
			const span = goal - c.x;
			const xa = c.x + span * 0.78;
			yield* rocket(this, xa, dir);
			// touch down ... and bounce
			c.mode = "ground";
			c.sx = 1.25; c.sy = 0.75;
			this.setPose("land", { head: { eyes: "dizzy" } }, "puff");
			if (HE.meowPrime && HE.meowPrime.dust) HE.meowPrime.dust(this, c.x, c.y, 4, 0, 1.2);
			let w = 0; while (w < 0.08) w += yield;
			yield* hop(this, span * 0.15, 16 * S, 0.5);
			yield* hop(this, span * 0.07, 6 * S, 0.3);
			c.tilt = 0;
			// dizzy
			yield* this.hold(1.3, "sit", { head: { eyes: "dizzy" } }, "puff");
			yield* this.hold(0.4, "sit", { head: { eyes: "half" } }, "sit");
			// one more tiny one, very quietly
			const r2 = rear(this);
			puff(this, r2.x - dir * 2 * S, r2.y, { size: 0, life: 1.3, s0: 0.35, grow: 0.5, vx: -dir * 4 * S, op: 0.6 });
			// embarrassed: looks at you, blushes, looks away
			yield* this.hold(0.6, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			this.emoteArt(EM.blush, 1.8, 0);
			yield* this.hold(1.4, "sitFront", { head: { eyes: "half", look: -1 } }, "low");
			yield* this.hold(0.6, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
			// ... and actually quite proud of it
			this.emoteArt(EM.spark, 1.4, 0);
			yield* this.hold(1.8, "sitFront", { head: { eyes: "happy", look: 2 } }, "up");
		}
	});
})(typeof window !== "undefined" ? window : this);

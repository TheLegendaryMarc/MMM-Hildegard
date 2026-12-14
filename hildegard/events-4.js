/* Hildegard's random events 41-60 (see events.js for the machinery). */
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
	const onFloor = HE.onFloor;

	HE.WEAR.band = {
		0: { dx: 0, dy: 3, rows: ["RRRRRRRRRRRR"] },
		2: { dx: 0, dy: 3, rows: ["RRRRRRRRRRRR", "R...........", ".R.........."] }
	};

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

	// A thing she holds in her paws, positioned from her head each frame.
	function nearHead(self, p, dx, dy) {
		const h = self.headLocal;
		if (h) p.at = [h[0] + ((h[2] | 0) < 0 ? 12 - dx : dx), h[1] + dy];
	}

	// ------------------------------------------------------- animation helpers
	// Shared by events 41-60: things grow in, wobble, shrink away and sparkle
	// instead of popping on and off.
	const easeOut = function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
	const easeBack = function (t) { t = clamp(t, 0, 1) - 1; return 1 + t * t * (2.7 * t + 1.7); };
	// Chain another per-frame function onto a prop (keeps its own update).
	function animate(p, fn) {
		const prev = p.update;
		p.update = prev ? function (q, dt) { prev.call(this, q, dt); fn.call(this, q, dt); } : fn;
		return p;
	}
	// Grow a prop out of its anchor point with a little overshoot.
	function popIn(p, sec, delay) {
		sec = sec || 0.35;
		let e = -(delay || 0);
		p.k = 0; p.fadeIn = 0; p.sx = p.sy = 0.01;
		return animate(p, function (q, dt) {
			if (e > sec) return;
			e += dt;
			const k = clamp(e / sec, 0, 1);
			q.k = Math.min(1, k * 2.5);
			q.sx = q.sy = Math.max(0.01, easeBack(k));
		});
	}
	// Fade a prop in after a delay (soft, no scaling).
	function fadeLater(p, delay, sec) {
		p.k = 0; p.fadeIn = 0;
		return animate(p, function (q) { if (!q.fadeIn && q.t >= delay) q.fadeIn = sec || 0.3; });
	}
	// Fade a prop away after a delay.
	function fadeOutLater(self, p, delay, sec) {
		if (!p || p.dead) return;
		let e = 0;
		animate(p, function (q, dt) { e += dt; if (e >= delay && !q.dying) this.killProp(q, sec || 0.6); });
	}
	// Shrink and fade a prop away.
	function vanish(self, p, sec) {
		if (!p || p.dead || p.dying) return;
		sec = sec || 0.3;
		const sx = p.sx, sy = p.sy;
		self.killProp(p, sec);
		animate(p, function (q) { const k = ease(1 - Math.max(0, q.dyT / sec)); q.sx = sx * (1 - 0.7 * k); q.sy = sy * (1 - 0.7 * k); });
	}
	// Little sparks flying out of a point and fading.
	const SPARK = [".Y.", "YiY", ".Y."];
	const DROP = ["b", "B"];
	function sparkle(self, x, y, n, rows, speed) {
		const S = self.S;
		n = n || 6;
		for (let i = 0; i < n; i++) {
			const a = i / n * Math.PI * 2 + rand(-0.3, 0.3), v = rand(10, 22) * S * (speed || 1), life = rand(0.45, 0.8);
			const vx = Math.cos(a) * v, vy = Math.sin(a) * v - 5 * S;
			self.prop(rows || SPARK, { x: x, y: y, layer: "top", scale: Math.max(2, S - 2), update: function (q, dt) {
				const k = q.t / life;
				q.x += vx * dt * (1 - k); q.y += vy * dt * (1 - k);
				q.op = clamp(1.2 - k * 1.2, 0, 1); q.sx = q.sy = 1 - 0.5 * clamp(k, 0, 1);
				if (k >= 1) this.killProp(q);
			} });
		}
	}
	// Soft smoke clouds rolling out sideways along the ground.
	function dust(self, x, y, n, col) {
		const S = self.S;
		for (let i = 0; i < (n || 4); i++) {
			const side = i % 2 ? 1 : -1, vx = side * rand(8, 20) * S, vy = -rand(1, 5) * S, life = rand(0.6, 1);
			self.prop(PUFF, { x: x + side * rand(0, 3) * S, y: y, layer: col || "front", op: 0.8, scale: Math.max(2, S - 1), update: function (q, dt) {
				const k = clamp(q.t / life, 0, 1);
				q.x += vx * dt * (1 - k); q.y += vy * dt;
				q.sx = q.sy = 0.5 + k * 1.1; q.op = 0.8 * (1 - k);
				if (k >= 1) this.killProp(q);
			} });
		}
	}

	// Bigger in-betweens for poses these events use a lot (only where nothing is set yet).
	const TR = SP && SP.TRANSITIONS;
	if (TR) {
		const add = function (k, v) { if (!TR[k]) TR[k] = v; };
		add("sitUp>sit", [["sitFront", { headDy: -1 }, 0.09], ["sit", { head: { look: 2 } }, 0.1]]);
		add("sitUp>loaf", [["sitFront", { headDy: -1 }, 0.09], ["loaf", { headDy: -4 }, 0.09], ["loaf", { headDy: -2 }, 0.09]]);
		add("loaf>sitUp", [["loaf", { headDy: -2 }, 0.09], ["loaf", { headDy: -4 }, 0.09], ["sitFront", { headDy: -1 }, 0.09]]);
		add("sit>eat", [["squat", {}, 0.09], ["stand", { headDx: 1, headDy: 4 }, 0.1]]);
		add("sitUp>crouch", [["sitFront", { headDy: -1 }, 0.09], ["squat", {}, 0.09]]);
		add("crouch>sitFront", [["squat", {}, 0.09], ["sit", { headDy: 1 }, 0.08], ["sit", { head: { look: 2 } }, 0.1]]);
		add("onBack>sitFront", [["sprawl", { head: { eyes: "half" } }, 0.12], ["loaf", { headDy: -2 }, 0.08], ["sit", { head: { look: 2 } }, 0.1]]);
		add("onBack>sit", [["sprawl", { head: { eyes: "half" } }, 0.12], ["loaf", { headDy: -2 }, 0.08], ["sit", { headDy: 1 }, 0.08]]);
	}

	// --------------------------------------------------------- 41. Astronautin
	// Countdown, lift-off in a cloud of smoke, a slow somersault in zero
	// gravity and a soft touchdown.
	const STARS = ["Y...", "...Y", ".Y.."];
	HE.addEvent({
		id: "astronautin", n: 41, title: "Astronautin",
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.raisedSpot({ module: true }) || this.raisedSpot();
			if (sp) yield* this.goTo(sp.surf, sp.x, 15 * S);
			yield* this.deliverWear(this.wear("helmet"), { pose: "sitFront", opts: { head: { look: 2, eyes: "wide" } }, tail: "up" });
			sparkle(this, c.x, c.y - 18 * S, 5);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "wide" } }, "up");
			this.say("3 ... 2 ... 1 ...", 2.2);
			// the countdown: crouched, trembling more and more, smoke at her paws
			const xs = c.x;
			let sm = 0;
			yield* this.hold(2.2, "crouch", { head: { eyes: "wide" } }, "back", function (e, dt) {
				const k = e / 2.2;
				c.x = xs + Math.sin(e * 55) * k * k * 0.5 * S;
				sm += dt;
				if (e > 1.1 && sm > 0.25) { sm = 0; dust(this, xs, c.y, 2); }
			});
			c.x = xs;
			const x0 = c.x, y0 = c.y;
			const r = this.surfRange(this.surf());
			const dx = (c.x < (r[0] + r[1]) / 2 ? 1 : -1) * Math.min(40 * S, (r[1] - r[0]) * 0.6);
			const spin = dx > 0 ? 1 : -1;
			dust(this, x0, y0, 8);
			c.sx = 0.85; c.sy = 1.15;
			const T = 10, lift = 22 * S;
			let st = 0, flipped = false, said = false;
			const self = this;
			yield* airborne(this, T, function (e, dt) {
				const t = e / T;
				// shoot up, drift weightlessly, sink back down slowly
				const up = t < 0.16 ? easeOut(t / 0.16) : t > 0.74 ? 1 - ease((t - 0.74) / 0.26) : 1;
				c.y = y0 - up * lift + Math.sin(e * 1.6) * 1.6 * S * up;
				c.x = x0 + dx * ease((t - 0.08) / 0.84);
				// one slow somersault in the middle, a gentle sway around it
				const sway = Math.sin(e * 1.2) * 14 * up;
				const turn = ease((t - 0.3) / 0.38);
				if (turn >= 1 && !flipped) { flipped = true; self.rotShown -= 360 * spin; }
				c.rot = (flipped ? 0 : turn * 360 * spin) + sway;
				// paws stretched out while floating, gathered in to land
				const pose = t > 0.12 && t < 0.8 ? "stretchBack" : "jump";
				this.setPose(pose, { amt: 0.6, phase: "up", head: { eyes: t > 0.4 && t < 0.6 ? "happy" : "wide", look: 2 } }, "zoom");
				st += dt;
				if (st > 1.4) { st = 0; this.emoteArt(STARS, 1.6); }
				if (e > 3 && !said) { said = true; this.say("Schwerelos!", 2); }
			});
			c.sx = 1.12; c.sy = 0.86;
			dust(this, c.x, c.y, 4);
			yield* this.hold(0.35, "land", {}, "up");
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ---------------------------------------------------------- 42. Börsencrash
	// The chart draws itself, climbing nicely ... and then it crashes.
	const CH_Y = [5, 5, 4, 4, 3, 3, 2, 1, 2, 4, 5, 6];
	const CH_UP = 8;
	function chartFrame(n) {
		const g = [];
		for (let y = 0; y < 7; y++) g.push("DDDDDDDDDDDD".split(""));
		for (let x = 0; x < Math.min(n, 12); x++) {
			const y = CH_Y[x], py = x ? CH_Y[x - 1] : y, col = x < CH_UP ? "f" : "R";
			for (let k = Math.min(y, py); k <= Math.max(y, py); k++) g[k][x] = col;
		}
		if (n < 12) g[CH_Y[Math.min(n, 11)]][Math.min(n, 11)] = n % 2 ? "D" : "s"; // blinking cursor
		return g.map(function (r) { return r.join(""); }).concat(["ssssssssssss", "....ss.ss..."]);
	}
	const CHART = [];
	for (let i = 0; i <= 12; i++) CHART.push(chartFrame(i));
	HE.addEvent({
		id: "boerse", n: 42, title: "Börsencrash",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 22))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			c.facing = dir;
			const ch = this.prop(CHART, { x: c.x + dir * 15 * S, y: this.floorY });
			yield* this.deliver(ch);
			yield* this.hold(0.8, "sit", { head: { eyes: "open", look: 1 } }, "sit");
			this.say("Fischaktie ...", 1.8);
			// up and up: she watches happily
			yield* this.hold(2.6, "sit", { head: { eyes: "open", look: 1 } }, "sit", function (e) {
				ch.frame = Math.min(CH_UP, Math.floor(e / 0.3));
				if (e > 1.6) this.setPose("sit", { head: { eyes: "happy", look: 1 } }, "up");
			});
			yield* this.hold(0.6, "sit", { head: { eyes: "happy", look: 1 } }, "up");
			// crash: the red line rushes down, the board shakes
			yield* this.hold(0.5, "sit", { head: { eyes: "wide", look: 1 } }, "sit", function (e) {
				ch.frame = Math.min(12, CH_UP + 1 + Math.floor(e / 0.12));
				ch.rot = Math.sin(e * 50) * 3;
			});
			ch.frame = 12; ch.rot = 0;
			this.emote("bang");
			this.say("NEIN!", 1.2);
			c.sx = 0.9; c.sy = 1.1;
			yield* this.hold(0.9, "stand", { head: { eyes: "wide", mouth: "meow" } }, "puff");
			// dramatic collapse, one paw twitching
			yield* this.hold(rand(3.5, 5), "onBack", { head: { turn: 2, eyes: "closed", mouth: "tongue" } }, "relaxed", function (e) {
				this.setPose("onBack", { frame: e > 1 && Math.floor(e / 0.6) % 3 === 0 ? 1 : 0, head: { turn: 2, eyes: "closed", mouth: "tongue" } }, "relaxed");
			});
			yield* this.hold(1, "loaf", { head: { eyes: "half" } }, "sit");
			vanish(this, ch, 0.6);
			yield* this.hold(0.9, "sitFront", { head: { look: 2 } }, "sit");
			yield* this.washFace(1);
		}
	});

	// ----------------------------------------------------------- 43. Detektivin
	// With hat and magnifying glass she follows paw prints ... back to herself.
	const GLASS = ["..AAA...", ".A...A..", "A.....A.", "A.....A.", ".A...A..", "..AAAs..", ".....ss.", "......ss"];
	const PRINT = ["w.w", ".ww"];
	HE.addEvent({
		id: "detektivin", n: 43, title: "Detektivin",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 0))) return;
			const fr = this.surfRange(this.surfaces.floor);
			const dir = c.x < this.W / 2 ? 1 : -1;
			const x0 = c.x, len = Math.min(55 * S, (dir > 0 ? fr[1] - x0 : x0 - fr[0]) - 4 * S);
			// the trail: out and back again, ending right under her; the
			// prints show up one after another as if someone just walked there
			const prints = [];
			const step = 5 * S;
			const n = Math.max(2, Math.floor(len / step));
			const ps = Math.max(2, S - 1);
			for (let i = 1; i <= n; i++) prints.push(fadeLater(this.prop(PRINT, { x: x0 + dir * i * step, y: this.floorY - (i % 2) * 1, scale: ps, layer: "back", op: 0.8 }), 0.5 + i * 0.12, 0.3));
			for (let i = n - 1; i >= 0; i--) prints.push(fadeLater(this.prop(PRINT, { x: x0 + dir * (i * step + 2 * S), y: this.floorY - 2 - (i % 2), scale: ps, layer: "back", op: 0.8 }), 0.5 + (2 * n - i) * 0.12, 0.3));
			const hat = this.wear("detective");
			const glass = this.wear("glass", { rows: GLASS, ax: 1 * S, ay: 1 * S, at: [26, 8] });
			yield* this.deliverWear([hat, glass]);
			let sniff = 0;
			glass.update = function (p) { nearHead(self, p, 12, 4 + Math.sin(p.t * 2.6) * 0.8 * sniff); };
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.say("Hmm. Spuren.", 1.6);
			yield* this.hold(1.4, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			sniff = 1;
			// follow them, nose down, slow and careful
			for (let leg = 0; leg < 2; leg++) {
				const tx = leg === 0 ? x0 + dir * n * step : x0;
				const stops = 3;
				for (let k = 1; k <= stops; k++) {
					yield* this.walkTo(lerp(c.x, tx, 1 / (stops - k + 1)), 7 * S);
					yield* this.hold(rand(0.7, 1.1), "eat", { dip: 0, head: { eyes: "open" } }, "up", function (e) {
						this.setPose("eat", { dip: Math.floor(e / 0.35) % 2 ? 1 : 0, head: { eyes: "open" } }, "up");
					});
				}
				if (leg === 0) {
					this.emote("what");
					yield* this.hold(0.5, "stand", { head: { look: -1 } }, "up");
					yield* this.hold(0.6, "stand", { head: { look: 1, eyes: "wide" } }, "up");
				}
			}
			sniff = 0;
			// they end ... at her own paws
			yield* this.hold(1, "eat", { dip: 1, head: { eyes: "wide" } }, "up");
			yield* this.hold(0.6, "sit", { paw: "lick", head: { eyes: "wide" } }, "sit");
			this.emote("bang");
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			this.say("Ach so.", 1.6);
			this.emoteArt(EM.blush, 1.4, 0);
			// the evidence fades away, the farthest prints first
			prints.forEach(function (p, i) { fadeOutLater(self, p, Math.abs(prints.length / 2 - i) * 0.05, 0.6); });
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});

	// ------------------------------------------------------------ 44. Bodybuilding
	// Lifting a tiny dumbbell with a mouse at each end as weights.
	const BELL = ["PP.................PP", "GGG...............GGG", "GGeSSSSSSSSSSSSSSSeGG", "GGG...............GGG", ".L.................L."];
	HE.addEvent({
		id: "hantel", n: 44, title: "Bodybuilding",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 18))) return;
			yield* this.hold(0.8, "sitFront", { head: { look: 2 } }, "sit");
			const bell = this.wear("hantel", { rows: BELL, at: [16, 13] });
			yield* this.deliverWear(bell);
			yield* this.hold(0.9, "sitUp", { paws: "hold", head: { look: 2, eyes: "open" } }, "up");
			const reps = Math.floor(rand(4, 7));
			// the bar travels smoothly; her paws go hold -> halfway -> up
			const lift = function* (up, sec, hard) {
				yield* this.hold(sec, null, null, null, function (e) {
					const k = ease(e / sec);
					const y = up ? lerp(13, 3, k) : lerp(3, 13, k);
					const paws = y > 10 ? "hold" : y > 6 ? "mid" : "up";
					const strain = hard && up && k > 0.3 ? Math.floor(e / 0.07) % 2 : 0;
					this.setPose("sitUp", { paws: paws, frame: strain, head: { look: 2, eyes: hard ? "squint" : up ? "closed" : "open", mouth: hard && up ? "meow" : "closed" } }, "up");
					bell.at = [16, y + strain * 0.5];
				});
			};
			for (let i = 0; i < reps; i++) {
				const hard = i >= reps - 2;
				yield* lift.call(this, true, hard ? 0.9 : 0.45, hard);
				yield* this.hold(hard ? 0.4 : 0.2, null, null, null, function (e) { bell.at = [16, 3 + (hard ? Math.sin(e * 40) * 0.4 : 0)]; });
				yield* lift.call(this, false, 0.4, hard);
				if (i === 2) this.say("Uff!", 1);
				if (hard) this.emoteArt(EM.sweat, 1);
				yield* this.hold(0.2, "sitUp", { paws: "hold", head: { look: 2, eyes: "open" } }, "up");
			}
			// drop it: thud, a little bounce, dust
			this.killProp(bell);
			const m = this.catPoint(16, 14);
			const p = this.prop(BELL, { x: m.x, y: m.y + 2.5 * S, fall: true, bounce: 0.25 });
			p.onLand = function (q) { dust(this, q.x, q.y, 4); };
			c.sy = 1.08;
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			this.emote("heart");
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			vanish(this, p, 0.8);
		}
	});

	// ---------------------------------------------------------------- 45. Zauberei
	// Tap with the wand: the ball vanishes ... and reappears under her.
	const WAND = ["W...", ".k..", "..k.", "...k"];
	const PUFF = [".XX.", "XXXX", "XxXX", ".XX."];
	function puff(self, x, y, n) {
		const S = self.S;
		for (let i = 0; i < (n || 5); i++) {
			const p = self.prop(PUFF, { x: x + rand(-4, 4) * S, y: y + rand(-3, 3) * S, layer: "top", op: 0.9 });
			const vx = rand(-12, 12) * S, vy = -rand(4, 14) * S;
			p.sx = p.sy = 0.5;
			p.update = function (q, dt) {
				const k = Math.min(1, q.t / 0.85);
				q.x += vx * dt * (1 - k * 0.7); q.y += vy * dt * (1 - k * 0.7);
				q.sx = q.sy = 0.5 + easeOut(k) * 1.6;
				q.op = 0.9 * (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9);
				if (k >= 1) this.killProp(q);
			};
		}
	}
	HE.puff = puff;
	HE.addEvent({
		id: "zauberei", n: 45, title: "Zauberei",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 24))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			c.facing = dir;
			const wand = this.wear("wand", { rows: WAND, ax: 3 * S, ay: 3 * S, at: [25, 10] });
			yield* this.deliverWear(wand);
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit");
			// first trick: a ball out of thin air
			const ball = this.spawnToy("ball");
			if (!ball) return;
			ball.x = c.x + dir * 15 * S; ball.y = this.floorY - 26 * S; ball.vx = 0; ball.vy = 0; ball.boring = 60;
			puff(this, ball.x, ball.y, 5);
			sparkle(this, ball.x, ball.y - 2 * S, 6);
			this.lookAt(ball);
			yield* this.hold(1.4, "sit", { head: { eyes: "happy" } }, "sit");
			this.say("Simsalabim!", 1.6);
			// the wand swings in smooth circles
			yield* this.hold(1.4, "sit", { paw: "high", head: { eyes: "closed" } }, "sit", function (e) {
				const a = e * 9;
				wand.at = [25 + Math.cos(a) * 1.2, 10.5 + Math.sin(a) * 1.5];
				this.setPose("sit", { paw: Math.sin(a) < 0 ? "high" : "lick", head: { eyes: "closed" } }, "sit");
			});
			wand.at = [26, 9];
			this.setPose("sit", { paw: "high", head: { eyes: "wide" } }, "sit");
			// a trail of sparks to the ball, then poof
			const w0 = this.catPoint(27, 7);
			for (let i = 1; i <= 5; i++) {
				const sx = lerp(w0.x, ball.x, i / 5), sy = lerp(w0.y, ball.y - 3 * S, i / 5) - Math.sin(Math.PI * i / 5) * 6 * S;
				const sk = popIn(this.prop(SPARK, { x: sx, y: sy, layer: "top", scale: Math.max(2, S - 2) }), 0.15, i * 0.05);
				fadeOutLater(this, sk, 0.3 + i * 0.05, 0.25);
			}
			yield* this.hold(0.3, "sit", { paw: "high", head: { eyes: "wide" } }, "sit");
			puff(this, ball.x, ball.y - 3 * S, 7);
			sparkle(this, ball.x, ball.y - 3 * S, 8);
			ball.life = 0.25; // fades away inside the cloud
			this.lookNo();
			yield* this.hold(1, "sit", { paw: "high", head: { eyes: "wide" } }, "sit");
			yield* this.hold(0.8, "sitFront", { head: { turn: -1, eyes: "open" } }, "sit");
			yield* this.hold(0.8, "sitFront", { head: { turn: 1, eyes: "open" } }, "sit");
			// ... where did it go? Under her! She rises up on it, wobbling
			const b2 = this.spawnToy("ball");
			if (!b2) return;
			b2.boring = 60; b2.surf = "floor"; b2.x = c.x; b2.y = this.floorY; b2.vx = 0; b2.vy = 0;
			puff(this, c.x, c.y - 4 * S, 5);
			const y0 = c.y;
			yield* airborne(this, 2.4, function (e) {
				b2.x = c.x; b2.y = this.floorY;
				c.y = y0 - easeBack(e / 0.3) * 8 * S;
				c.rot = Math.sin(e * 6) * 7 * (1 - e / 3);
				this.setPose("sitFront", { head: { look: 2, eyes: "wide" } }, "puff");
			});
			c.x += dir * 2 * S;
			yield* this.jumpArc("floor", c.x + dir * 14 * S, { apex: 6 * S });
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
		}
	});

	// ----------------------------------------------------------- 46. Gitarrensolo
	// Air guitar on her own little stage: a spotlight, swaying to the beat.
	function spotlight(self, x, y) {
		const S = self.S, w = 46 * S, h = Math.min(self.H, y + 4 * S);
		const el = document.createElement("div");
		el.style.cssText = "width:" + w + "px;height:" + h + "px;background:linear-gradient(to bottom,rgba(255,240,190,0) 0%,rgba(255,240,190,0.10) 55%,rgba(255,240,190,0.22) 100%);" +
			"clip-path:polygon(42% 0,58% 0,100% 100%,0 100%);-webkit-clip-path:polygon(42% 0,58% 0,100% 100%,0 100%)";
		return self.prop(el, { x: x, y: y + 2 * S, w: w, h: h, ax: w / 2, ay: h, layer: "back", fadeIn: 0.8 });
	}
	HE.addEvent({
		id: "gitarre", n: 46, title: "Gitarrensolo",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 10))) return;
			const spot = spotlight(this, c.x, c.y);
			this.dim(0.25, 1);
			yield* this.hold(0.9, "sitFront", { head: { look: 2 } }, "sit");
			this.say("Eins, zwei, drei, vier!", 1.4);
			yield* this.hold(1.4, "sitUp", { paws: "strum", head: { look: 2, eyes: "open" } }, { angle: -2.5, curl: -0.03, amp: 0.1, freq: 2 }, function (e) {
				// counting in, tapping along
				this.setPose("sitUp", { paws: "strum", headDy: Math.floor(e / 0.35) % 2, head: { look: 2, eyes: "open" } }, { angle: -2.5, curl: -0.03, amp: 0.1, freq: 2 });
			});
			let nt = 0;
			const T = rand(9, 13);
			yield* this.hold(T, "sitUp", {}, { angle: -2.5, curl: -0.03, amp: 0.15, freq: 4 }, function (e, dt) {
				const beat = Math.floor(e / 0.18);
				const bang = Math.floor(e / 2) % 3 === 2;
				// sway to the music, harder while headbanging
				c.rot = Math.sin(e * Math.PI / 0.72) * (bang ? 5 : 2.5) * Math.min(1, e);
				this.setPose("sitUp", { paws: "strum", frame: beat % 2, headDy: bang ? beat % 2 : 0, head: { look: 2, eyes: bang ? "closed" : "happy", mouth: Math.floor(e / 1.3) % 3 === 0 ? "meow" : "closed" } }, { angle: -2.5, curl: -0.03, amp: 0.15, freq: 4 });
				spot.op = 0.85 + Math.sin(e * 5) * 0.15;
				nt += dt;
				if (nt > 0.9) { nt = 0; this.emote("note"); }
			});
			c.rot = 0;
			// grand finale
			this.say("Danke, Spiegel!", 1.6);
			this.emote("note"); this.emote("heart");
			sparkle(this, c.x, c.y - 20 * S, 8);
			yield* this.hold(1, "sitUp", { paws: "up", head: { look: 2, eyes: "happy" } }, "up");
			this.dim(0, 1.2);
			this.killProp(spot, 1.2);
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------ 47. Leseratte
	// She reads a tiny book called "Fisch", turns the pages ... and falls asleep over it.
	const BOOK = [
		["nnnnnnnn", "nWWWWWWn", "nWaaWWWn", "naaaaWWn", "nWaaWWWn", "nWWWWWWn", "nnnnnnnn"],
		["WWWnnWWW", "WllnnllW", "WWWnnWWW", "WllnnllW", "WWWnnWWW", "WllnnllW", "nnnnnnnn"],
		["WWWnWW..", "WllnWWW.", "WWWnWlW.", "WllnWWW.", "WWWnWlW.", "WllnWW..", "nnnnnnnn"],
		["WWW.nWWW", "Wll.WllW", "WWW.nWWW", "Wll.WllW", "WWW.nWWW", "Wll.WllW", "nnnnnnnn"]
	];
	HE.addEvent({
		id: "lesen", n: 47, title: "Leseratte",
		weight: function (ctx) { return ctx.hour >= 19 || ctx.hour < 2 ? 1.6 : 0.8; },
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = chance(0.5) ? this.raisedSpot() : null;
			if (sp) yield* this.goTo(sp.surf, sp.x, 14 * S);
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			const book = this.wear("buch", { rows: BOOK, at: [15.5, 15] });
			yield* this.deliverWear(book);
			yield* this.hold(0.7, "sitUp", { paws: "hold", head: { look: 2 } }, "up");
			this.say("„Fisch“, Band 1", 1.8);
			book.frame = 1;
			const T = rand(10, 15);
			let page = 0;
			yield* this.hold(T, "sitUp", { paws: "hold" }, "sit", function (e, dt) {
				const k = e / T;
				const eyes = k < 0.5 ? "open" : k < 0.8 ? (Math.floor(e / 1.2) % 3 === 0 ? "closed" : "half") : "closed";
				// turning a page now and then (while still awake)
				page += dt;
				if (k < 0.6 && page > 2.8) page = 0;
				book.frame = k < 0.6 && page < 0.24 ? (page < 0.12 ? 2 : 3) : 1;
				// the head sinks lower and lower
				const nod = k > 0.85 ? 1 : k > 0.55 && Math.floor(e / 1.2) % 3 === 0 ? 1 : 0;
				this.setPose("sitUp", { paws: "hold", headDy: nod, head: { look: k < 0.5 ? 0 : 2, eyes: eyes } }, "sit");
				book.at = [15.5, 15 + nod * 0.6];
			});
			// asleep over the book: it slides down in front of her, she sinks into a loaf
			const m = this.catPoint(16, 23);
			const lying = this.prop(BOOK[1], { x: m.x + c.facing * 9 * S, y: this.surf().y, fadeIn: 0.6 });
			this.killProp(book, 0.5);
			yield* this.hold(0.6, null, null, null, function (e) { book.at = [15.5, 15 + ease(e / 0.6) * 6]; });
			yield* this.hold(0.9, "loaf", { head: { eyes: "closed" } }, "sit");
			this.sleeping = true;
			let zz = 0;
			yield* this.hold(rand(14, 24), "loaf", { head: { eyes: "closed" } }, "sit", function (e, dt) {
				zz += dt;
				if (zz > 3.3) { zz = 0; this.emote("zzz"); }
			});
			this.sleeping = false;
			yield* this.hold(1.2, "loaf", { head: { eyes: "half" } }, "sit");
			this.killProp(lying, 1.2);
			yield* this.stretch();
		}
	});

	// ---------------------------------------------------------------- 48. Pirat
	// Eye patch on, she sails a cardboard box along the bottom module on little waves.
	const SAIL = ["....d.......", "....dWWWW...", "....dWkWkW..", "....dWWWWWW.", "....dWWkWWW.", "....dWWWWWWW", "....d.......", "....d......."];
	const WAVE_ROWS = ["..bb.....", ".bBBb....", "BBBBBBbbB"];
	const WAVES = [0, 3, 6].map(function (o) {
		return WAVE_ROWS.map(function (r) { let s = ""; for (let i = 0; i < 30; i++) s += r[(i + o) % 9]; return s; });
	});
	HE.addEvent({
		id: "pirat", n: 48, title: "Pirat",
		run: function* () {
			const S = this.S, c = this.cat;
			// the lowest wide module she can reach, else the floor
			let best = "floor";
			for (const id in this.surfaces) {
				const s = this.surfaces[id];
				if (s.floor || s.ev || s.tree || s.xmas) continue;
				const r = this.surfRange(s);
				if (r[1] - r[0] < 60 * S || !this.reachable(id)) continue;
				if (best === "floor" || s.y > this.surfaces[best].y) best = id;
			}
			const s = this.surfaces[best], r = this.surfRange(s);
			const dir = chance(0.5) ? 1 : -1;
			const x0 = dir > 0 ? r[0] : r[1], x1 = dir > 0 ? r[1] : r[0];
			if (!(yield* this.goTo(best, x0 + dir * 4 * S, 15 * S))) return;
			// the ship rises out of the waves
			const waves = this.prop(WAVES, { x: x0, y: s.y + 1 * S, op: 0.85, fadeIn: 0.6 });
			const BA = HE.boxArt, bdy = (BA.backDy || 8) * S;
			const front = HE.boxFront ? this.prop(HE.boxFront(this), { w: (BA.w || 32) * S, h: (BA.h || 9) * S, x: x0, y: s.y }) : this.prop(BA.front, { x: x0, y: s.y });
			const back = this.prop(BA.back, { x: x0, y: s.y - bdy, layer: "back" });
			const sail = this.prop(SAIL, { x: x0 - dir * 6 * S, y: s.y - bdy - 1 * S, layer: "back" });
			sail.flip = dir;
			const ship = [front, back, sail];
			// Meow Prime delivers the ship (a box with a sail), then the eye patch
			yield* this.deliver(ship, { pose: "stand", opts: { head: { eyes: "open" } } });
			yield* this.deliverWear(this.wear("patch"));
			yield* this.hold(0.4, "stand", { head: { eyes: "open" } }, "up");
			c.facing = -dir;
			yield* this.jumpArc(best, x0, { noCrouch: true, apex: 8 * S, T: 0.35 });
			c.facing = dir;
			this.say("Arrr!", 1.4);
			// she lands in it: the box dips
			yield* this.hold(1.2, "sit", { head: { eyes: "open", look: 1 } }, "sit", function (e) {
				const d = Math.sin(Math.min(1, e / 0.8) * Math.PI) * (1 - e / 1.2) * 1.2 * S;
				front.y = s.y + d; back.y = s.y - bdy + d; sail.y = s.y - bdy - 1 * S + d; c.y = s.y + d;
			});
			const T = Math.abs(x1 - x0) / (14 * S);
			yield* this.hold(T, "sit", { head: { eyes: "open", look: 1 } }, "sit", function (e) {
				const t = Math.min(1, e / T);
				c.x = lerp(x0, x1, ease(t * 1.15 - 0.05) * 0.9 + t * 0.1);
				c.rot = Math.sin(e * 2.2) * 4;
				const by = s.y + Math.sin(e * 2.2 + 1) * 0.6 * S;
				c.y = by;
				front.x = back.x = c.x; front.y = by; back.y = by - bdy; front.rot = back.rot = c.rot * 0.7;
				sail.x = c.x - dir * 6 * S; sail.y = by - bdy - 1 * S; sail.rot = c.rot + Math.sin(e * 3.1) * 2;
				sail.sx = 1 + Math.sin(e * 1.7) * 0.06; // the sail fills with wind
				waves.x = c.x; waves.frame = Math.floor(e / 0.22) % 3; waves.y = s.y + 1 * S + Math.sin(e * 2.2) * 0.4 * S;
				if (Math.floor(e / 3) % 3 === 1) this.setPose("sit", { head: { eyes: "open", look: 1, mouth: "meow" } }, "sit");
				else this.setPose("sit", { head: { eyes: "open", look: 1 } }, "sit");
			});
			c.rot = 0; c.y = s.y;
			this.say("Land in Sicht!", 1.4);
			yield* this.hold(1.4, "sitFront", { head: { look: 2 } }, "sit");
			yield* this.jumpArc(best, clamp(c.x - dir * 18 * S, r[0], r[1]), { apex: 8 * S });
			// the ship sinks back into the waves
			const sy0 = [front.y, back.y, sail.y];
			ship.forEach(function (p) { p.rot = 0; });
			this.killProp(waves, 1.4);
			ship.forEach(function (p) { this.killProp(p, 1.2); }, this);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit", function (e) {
				const d = easeOut(e / 1.2) * 5 * S;
				front.y = sy0[0] + d; back.y = sy0[1] + d; sail.y = sy0[2] + d;
			});
			yield* this.hold(0.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------ 49. Katzenstreik
	// A little sign, "Mehr Leckerli!", held up high, marching up and down.
	HE.addEvent({
		id: "streik", n: 49, title: "Katzenstreik",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 30))) return;
			const el = document.createElement("div");
			el.style.cssText = "display:flex;flex-direction:column;align-items:center";
			const board = document.createElement("div");
			board.textContent = "Mehr Leckerli!";
			board.style.cssText = "background:#f4f4f4;color:#c0303a;font:700 " + Math.round(2.6 * S) + "px/1.1 'Courier New',monospace;padding:" + S + "px " + 2 * S + "px;border:" + Math.max(2, S / 2) + "px solid #7a5230;white-space:nowrap";
			const stick = document.createElement("div");
			stick.style.cssText = "width:" + Math.max(2, S / 2) + "px;height:" + 6 * S + "px;background:#7a5230";
			el.appendChild(board); el.appendChild(stick);
			this.root.appendChild(el);
			const w = el.offsetWidth, h = el.offsetHeight;
			this.root.removeChild(el);
			const sign = this.wear("schild", { rows: ["."], at: [16, 0], fadeIn: 0.5 });
			sign.frames = [el]; sign.ax = w / 2; sign.ay = h; sign.noFlip = true;
			// the sign rises into place, then bobs along with her steps
			let lift = 6, pump = 0;
			sign.update = function (p, dt) {
				const hd = self.headLocal;
				lift = Math.max(0, lift - dt * 14);
				const walking = /^(walk|trot)/.test(self.pose.name);
				const bob = walking ? Math.abs(Math.sin(p.t * 7)) * 0.8 : 0;
				if (hd) p.at = [hd[0] + 6, hd[1] + 2 + lift + bob - pump];
			};
			yield* this.hold(0.6, "stand", { head: { look: 2 } }, "up");
			const r = this.surfRange(this.surfaces.floor);
			const a = clamp(c.x - 40 * S, r[0], r[1]), b = clamp(c.x + 40 * S, r[0], r[1]);
			for (let i = 0; i < 4; i++) {
				this.say(i % 2 ? "Mehr Leckerli!" : "Wir wollen Fisch!", 1.6);
				yield* this.walkTo(i % 2 ? a : b, 11 * S);
				// pump the sign at each end of the march
				yield* this.hold(0.7, "stand", { head: { look: 2, mouth: "meow" } }, "up", function (e) { pump = Math.abs(Math.sin(e * Math.PI / 0.35)) * 2; });
				pump = 0;
			}
			yield* this.hold(1.4, "sitFront", { head: { look: 2 } }, "sit");
			this.killProp(sign, 0.6);
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "half" } }, "sit", function (e) { lift = ease(e / 0.6) * 6; });
		}
	});

	// ---------------------------------------------------------------- 50. Ninja
	// A smoke bomb: she fades into the cloud, it whooshes behind another
	// module leaving a trail of smoke, and she fades back in out of it.
	const CLOUD = [
		[".XXX..XX.", "XXXXXXXXX", "XxXXXXXxX", ".XXXXXXX."],
		["..XX.XXX.", "XXXXXXXXX", "XXxXXXxXX", ".XXXXXXX."]
	];
	HE.addEvent({
		id: "ninja", n: 50, title: "Ninja",
		run: function* () {
			const S = this.S, c = this.cat, el = this.catEl;
			yield* this.deliverWear(this.wear("band"));
			yield* this.hold(0.8, "crouch", { head: { eyes: "half" } }, "back");
			this.say("Hai!", 0.9);
			yield* this.hold(0.6, "crouch", { head: { eyes: "half", ears: "flat" } }, "back");
			let to = this.raisedSpot();
			if (to && to.surf === c.surf) to = null;
			if (!to) {
				const r = this.surfRange(this.surfaces.floor);
				to = { surf: "floor", x: c.x < this.W / 2 ? r[1] - rand(0, 30) * S : r[0] + rand(0, 30) * S };
			}
			const t = this.surfaces[to.surf];
			// the smoke bomb: the cloud swells while she fades into it
			HE.puff(this, c.x, c.y - 6 * S, 7);
			const cloud = this.prop(CLOUD, { x: c.x, y: c.y - 2 * S, layer: "top", op: 0.95 });
			cloud.sx = cloud.sy = 0.3;
			yield* this.hold(0.35, null, null, null, function (e) {
				const k = e / 0.35;
				cloud.sx = cloud.sy = 0.3 + easeBack(k) * 0.9;
				el.style.opacity = (1 - ease(k)).toFixed(2);
			});
			el.style.opacity = 0;
			const x0 = c.x, y0 = c.y, x1 = to.x, y1 = t.y;
			const T = clamp(Math.hypot(x1 - x0, y1 - y0) / (200 * S), 0.7, 1.5);
			let trail = 0;
			yield* airborne(this, T, function (e, dt) {
				const k = ease(e / T);
				c.x = lerp(x0, x1, k);
				c.y = lerp(y0, y1, k) - Math.sin(Math.PI * k) * 20 * S;
				cloud.x = c.x; cloud.y = c.y - 2 * S;
				cloud.frame = Math.floor(e / 0.1) % 2;
				cloud.sx = 1.2 + Math.sin(e * 20) * 0.1; cloud.sy = 1.2 - Math.sin(e * 20) * 0.06;
				cloud.rot = (x1 > x0 ? 1 : -1) * Math.sin(Math.PI * k) * 12;
				trail += dt;
				if (trail > 0.05) {
					trail = 0;
					this.prop(PUFF, { x: c.x, y: c.y - 2 * S, layer: "top", op: 0.6, update: function (q) { q.op = Math.max(0, 0.6 - q.t * 1.2); q.sx = q.sy = 1 - q.t * 0.8; if (q.t > 0.5) this.killProp(q); } });
				}
			});
			c.surf = to.surf; c.y = t.y;
			cloud.rot = 0;
			HE.puff(this, c.x, c.y - 6 * S, 6);
			// she fades in out of the thinning cloud, still crouched
			this.setPose("crouch", { head: { eyes: "half", ears: "flat" } }, "back");
			vanish(this, cloud, 0.5);
			yield* this.hold(0.5, "crouch", { head: { eyes: "half", ears: "flat" } }, "back", function (e) {
				el.style.opacity = ease(e / 0.4).toFixed(2);
			});
			el.style.opacity = "";
			yield* this.hold(0.5, "crouch", { head: { eyes: "half", ears: "flat" } }, "back");
			yield* this.hold(1, "stand", { head: { eyes: "half", look: 2, turn: 0 } }, "up");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
		}
	});

	// ------------------------------------------------------------ 51. Blumenduft
	// A flower grows in front of her; one big sniff ... HATSCHI, petals everywhere.
	const FLOWER = [
		["......", "......", "......", "......", "......", "..E...", "..EE..", "..E..."],
		["......", "......", "......", "..f...", "..E...", "..EE..", ".EE...", "..E..."],
		["......", ".j.j..", "..Y...", ".j.j..", "..E...", "..EE..", ".EE...", "..E..."],
		[".jjj..", "jjYjj.", ".jjj..", "..E...", "..E...", "..EEE.", ".EE...", "..E..."],
		["......", "......", "..Y...", "..E...", "..E...", "..EEE.", ".EE...", "..E..."]
	];
	const PETAL = ["jj", "j."];
	HE.addEvent({
		id: "blume", n: 51, title: "Blumenduft",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 20))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			c.facing = dir;
			const fl = this.prop(FLOWER, { x: c.x + dir * 13 * S, y: this.floorY });
			yield* this.deliver(fl);
			// each growth step springs up a little
			let g = 1;
			animate(fl, function (q, dt) { if (g < 0.5) { g += dt; q.sy = 0.8 + 0.2 * easeBack(g / 0.5); q.sx = 1.1 - 0.1 * easeBack(g / 0.5); } });
			this.lookAt(fl.x, fl.y - 4 * S);
			yield* this.hold(0.7, "sit", { head: { eyes: "open" } }, "sit");
			for (let i = 1; i < 4; i++) {
				fl.frame = i; g = 0;
				yield* this.hold(0.8, "sit", { head: { eyes: i === 3 ? "happy" : "wide" } }, "sit");
			}
			sparkle(this, fl.x, fl.y - 7 * S, 5);
			this.emote("heart");
			this.lookNo();
			yield* this.hold(1, "stand", { head: { eyes: "open" } }, "up");
			yield* this.hold(1.6, "eat", { dip: -1, head: { eyes: "closed" } }, "up");
			// ha ... ha ...
			yield* this.hold(0.5, "stand", { headDy: -1, head: { eyes: "squint", mouth: "meow" } }, "up");
			yield* this.hold(0.6, "stand", { headDy: -2, head: { eyes: "squint", mouth: "yawn" } }, "up");
			this.say("HATSCHI!", 1.2);
			c.sx = 0.86; c.sy = 1.12;
			const xb = c.x;
			fl.frame = 4;
			for (let i = 0; i < 7; i++) {
				const p = this.prop(PETAL, { x: fl.x, y: fl.y - 7 * S, fall: true, scale: Math.max(2, S - 1) });
				p.vx = dir * rand(40, 140) * S / 4; p.vy = -rand(80, 220) * S / 4; p.spin = rand(-300, 300);
				this.killProp(p, 2.5);
			}
			// the flower sways from the blast, she is blown back a step
			const t0 = fl.t;
			animate(fl, function (q) { q.rot = dir * Math.sin((q.t - t0) * 9) * 14 * Math.max(0, 1 - (q.t - t0) / 1.5); });
			yield* this.hold(0.7, "stand", { headDy: 1, head: { eyes: "squint" } }, "puff", function (e) { c.x = xb - dir * easeOut(e / 0.25) * 3 * S; });
			yield* this.hold(0.8, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			this.emote("what");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			vanish(this, fl, 0.8);
		}
	});

	// ------------------------------------------------------------ 52. Seifenblasen
	const BUBBLE = [".AAA.", "A..WA", "A...A", "A...A", ".AAA."];
	HE.addEvent({
		id: "blasen", n: 52, title: "Seifenblasen",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 14))) return;
			const n = 5;
			yield* this.hold(0.5, "sitFront", { head: { look: 2 } }, "sit");
			for (let i = 0; i < n; i++) {
				const fromX = c.x + (chance(0.5) ? 1 : -1) * rand(25, 50) * S;
				const b = this.prop(BUBBLE, { x: fromX, y: this.floorY - 4 * S, op: 0.8, layer: "top", fadeIn: 0.3 });
				const ph = rand(0, 6);
				b.update = function (p, dt) {
					// floats up and drifts to her nose, soft and wobbly
					const m = self.mouthPoint();
					const tx = m.x, ty = m.y - 3 * S;
					p.x += clamp(tx - p.x, -14 * S * dt, 14 * S * dt) + Math.sin(p.t * 2 + ph) * 0.4;
					p.y += clamp(ty - p.y, -10 * S * dt, 10 * S * dt) + Math.cos(p.t * 1.7 + ph) * 0.25;
					const grow = easeBack(Math.min(1, p.t / 0.7));
					const wob = Math.sin(p.t * 6 + ph) * 0.07;
					p.sx = Math.max(0.05, grow * (1 + wob)); p.sy = Math.max(0.05, grow * (1 - wob));
				};
				this.lookAt(b);
				let e = 0, swatted = false;
				while (!b.dead && e < 8) {
					const d = Math.hypot(b.x - this.mouthPoint().x, b.y - this.mouthPoint().y + 3 * S);
					c.facing = b.x > c.x ? 1 : -1;
					if (d < 14 * S && !swatted) { swatted = true; yield* this.hold(0.15, "sit", { paw: "high", head: { eyes: "wide" } }, "low"); yield* this.hold(0.2, "sit", { head: { eyes: "wide" } }, "low"); }
					else this.setPose("sit", { head: { eyes: d < 20 * S ? "squint" : "wide" } }, "low");
					if (d < 3 * S) {
						// pop! right on her nose: a ring of droplets
						b.update = null;
						b.sx = b.sy = 1.4;
						this.killProp(b, 0.08);
						sparkle(this, b.x, b.y, 7, DROP, 0.7);
						this.emoteArt(EM.star, 0.8, 0);
						yield* this.hold(0.5, "sit", { head: { eyes: "squint", ears: "flat" } }, "puff");
						break;
					}
					e += yield;
				}
				vanish(this, b, 0.3);
				yield* this.hold(rand(0.4, 0.9), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			}
			this.lookNo();
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2 } }, "sit");
		}
	});

	// ------------------------------------------------------------ 53. Wäsche-Falle
	// A sock flutters down on her head; she walks backwards blind for a few steps.
	HE.addEvent({
		id: "waesche", n: 53, title: "Wäsche-Falle",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			yield* this.hold(0.5, "stand", { head: { eyes: "open" } }, "up");
			// the sock flutters down, swaying like a leaf, speeding up at the end
			const h = this.catPoint(22, 2);
			const drop = this.prop(HE.sockArt, { x: h.x, y: -12 * S });
			let w = 0, vy = 60 * S / 4;
			while (drop.y < this.catPoint(22, 2).y && w < 4) {
				const dt = yield; w += dt;
				vy = Math.min(vy + 500 * S / 4 * dt, 420 * S / 4);
				drop.y += vy * dt;
				const sw = Math.max(0, 1 - drop.y / (this.catPoint(22, 2).y * 0.8));
				drop.x = this.catPoint(22, 2).x + Math.sin(w * 5) * 8 * S * sw;
				drop.rot = Math.sin(w * 5 + 0.8) * 25 * sw;
				if (drop.y > this.catPoint(22, 2).y - 25 * S) this.setPose("stand", { head: { eyes: "wide", look: 2 } }, "up");
			}
			this.killProp(drop);
			const sock = this.wear("sock", { fadeIn: 0.01 });
			c.sy = 0.9;
			this.emote("bang");
			yield* this.hold(0.5, "stand", { head: { eyes: "wide" } }, "puff");
			// backwards, blind, a little wobbly
			const r = this.surfRange(this.surfaces.floor);
			const back = -c.facing;
			const steps = rand(14, 22) * S;
			const x0 = c.x;
			yield* this.hold(2.4, "walk", { low: 2, head: { eyes: "wide" } }, "puff", function (e) {
				const nx = clamp(x0 + back * steps * ease(e / 2.4), r[0], r[1]);
				const d = Math.abs(nx - c.x);
				c.x = nx;
				c.rot = Math.sin(e * 5) * 3;
				c.dist = ((c.dist || 0) - d / S + 840) % 840; // the legs run backwards
				this.setPose("walk", { low: 2, head: { eyes: "wide" } }, "puff");
			});
			c.rot = 0;
			yield* this.hold(0.5, "stand", { head: { eyes: "wide" } }, "puff");
			// shake it off
			this.holdScale = true;
			yield* this.hold(0.6, "stand", { head: { eyes: "closed", ears: "flat" } }, "puff", function (e) { c.sx = 1 + Math.sin(e * 50) * 0.06 * (1 - e / 0.6); });
			this.holdScale = false;
			c.sx = 1;
			this.killProp(sock);
			const p = this.prop(HE.sockArt, { x: this.catPoint(22, 2).x, y: this.catPoint(22, 2).y, fall: true, bounce: 0.2 });
			p.vx = c.facing * 60 * S / 4; p.vy = -180 * S / 4; p.spin = 300;
			yield* this.hold(0.6, "stand", { head: { eyes: "open" } }, "up");
			this.lookAt(p);
			this.emote("what");
			yield* this.hold(1.6, "sit", { head: { eyes: "open" } }, "sit");
			this.lookNo();
			this.killProp(p, 1.5);
		}
	});

	// ---------------------------------------------------------------- 54. Selfie
	const PHONE = ["kkkk", "kAAk", "kAAk", "kAAk", "kkkk"];
	HE.addEvent({
		id: "selfie", n: 54, title: "Selfie",
		run: function* () {
			const S = this.S, c = this.cat, W = this.W, H = this.H;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			const phone = this.wear("handy", { rows: PHONE, at: [25, 6] });
			yield* this.deliverWear(phone);
			yield* this.hold(1, "sitUp", { paws: "right", head: { turn: 1, eyes: "open" } }, "up");
			// finding the right angle: the phone drifts a little
			yield* this.hold(1.2, "sitUp", { paws: "right", head: { turn: 0, look: 2, eyes: "happy" } }, "up", function (e) {
				phone.at = [25 + Math.sin(e * 3) * 0.8, 6 + Math.sin(e * 4.3) * 0.6];
			});
			phone.at = [25, 6];
			yield* this.hold(0.8, "sitUp", { paws: "right", head: { turn: 0, look: 2, mouth: "tongue" } }, "up");
			// FLASH
			const ph = this.catPoint(25, 6);
			sparkle(this, ph.x, ph.y, 6);
			const f = document.createElement("div");
			f.style.cssText = "width:" + W + "px;height:" + H + "px;background:#fff";
			const fl = this.prop(f, { x: 0, y: 0, w: W, h: H, ax: 0, ay: 0, layer: "top", op: 0.75 });
			fl.update = function (p) { p.op = 0.75 * (1 - easeOut(p.t / 0.45)); if (p.t > 0.45) this.killProp(p); };
			c.sy = 0.93;
			// dazzled
			yield* this.hold(1.6, "sitUp", { paws: "right", head: { look: 2 } }, "puff", function (e) {
				this.setPose("sitUp", { paws: "right", head: { look: 2, eyes: Math.floor(e / 0.12) % 3 === 0 ? "closed" : Math.floor(e / 0.12) % 3 === 1 ? "squint" : "dizzy" } }, "puff");
				c.rot = Math.sin(e * 4) * 4 * (1 - e / 1.6);
			});
			c.rot = 0;
			this.emoteArt(EM.star, 1.4, 0);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			yield* this.hold(1.2, "sitUp", { paws: "right", head: { turn: 1, eyes: "open" } }, "up");
			this.emote("heart");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.killProp(phone, 0.5);
		}
	});

	// ------------------------------------------------------------- 55. Schneemann
	const SNOWMAN = [
		[".......", ".......", ".......", ".......", ".......", ".......", ".......", ".WWWWW.", "WWWWWWW", "WWWWWWW", "WWWWWWW", ".WWWWW."],
		[".......", ".......", ".......", ".......", "..WWW..", ".WWkWW.", ".WWkWW.", ".WWWWW.", "WWWWWWW", "WWWWWWW", "WWWWWWW", ".WWWWW."],
		["..WWW..", ".WkWkW.", ".WWWaa.", "..WWW..", "..WWW..", ".WWkWW.", ".WWkWW.", ".WWWWW.", "WWWWWWW", "WWWWWWW", "WWWWWWW", ".WWWWW."]
	];
	const FLAKE = [".W.", "WWW", ".W."];
	const SNOWBIT = ["W"];
	HE.addEvent({
		id: "schneemann", n: 55, title: "Schneemann",
		weight: function (ctx) { return ctx.winter ? 1.5 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, H = this.H, self = this;
			if (!(yield* onFloor(this, 30))) return;
			// snow starts falling gently; flakes melt away as they reach the floor
			let snowing = true;
			const flakes = [];
			for (let i = 0; i < 18; i++) {
				const p = this.prop(FLAKE, { x: rand(0, this.W), y: -rand(0, H * 0.8), scale: Math.max(2, S - 2), op: 0.8, layer: "top" });
				const sp = rand(18, 35) * S, ph = rand(0, 6);
				p.update = function (q, dt) {
					q.y += sp * dt; q.x += Math.sin(q.t + ph) * 6 * S * dt;
					q.op = 0.8 * clamp((this.floorY - q.y) / (12 * S), 0, 1);
					if (q.y > this.floorY) { if (snowing) { q.y = -10; q.x = rand(0, this.W); } else this.killProp(q); }
				};
				flakes.push(p);
			}
			const dir = c.x < this.W / 2 ? 1 : -1;
			const sx = c.x + dir * 15 * S;
			const man = this.prop(SNOWMAN, { x: sx, y: this.floorY });
			yield* this.deliver(man);
			let sq = 1;
			animate(man, function (q, dt) { if (sq < 0.4) { sq += dt; const k = easeBack(sq / 0.4); q.sx = 1.12 - 0.12 * k; q.sy = 0.88 + 0.12 * k; } });
			c.facing = dir;
			for (let f = 0; f < 3; f++) {
				if (f) { man.frame = f; sq = 0; sparkle(self, sx, this.floorY - (4 + f * 4) * S, 5, SNOWBIT, 0.6); }
				yield* this.hold(rand(2, 3), "sit", {}, "up", function (e) {
					const k = Math.floor(e / 0.22) % 2;
					this.setPose(k ? "sit" : "eat", k ? { paw: "lick", head: { eyes: "half" } } : { dip: 0, head: { eyes: "half" } }, "up");
				});
			}
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			// a ball as a hat
			const ball = this.spawnToy("ball");
			if (ball) {
				ball.boring = 1e5;
				ball.x = c.x - dir * 14 * S; ball.y = -20 * S;
				this.lookAt(ball);
				let w = 0;
				while (!ball.surf && w < 4) w += yield;
				yield* this.walkTo(ball.x + dir * 11 * S, 12 * S);
				c.facing = -dir;
				yield* this.hold(0.3, "eat", { head: { eyes: "open" } }, "up");
				this.grabToy(ball);
				yield* this.walkTo(sx - dir * 10 * S, 12 * S);
				c.facing = dir;
				const top = this.floorY - 12 * S;
				this.addSurface("ev:schnee", function () { return { x1: sx - 3 * S, x2: sx + 3 * S, y: top, left: sx - 3 * S, right: sx + 3 * S, top: top, bottom: this.floorY }; });
				this.evSurf["ev:schnee"].stay = true;
				this.releaseCarried(false);
				ball.x = sx; ball.y = top; ball.vx = 0; ball.vy = 0; ball.surf = "ev:schnee"; ball.life = 120;
				sq = 0;
				yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
				this.lookNo();
				// later the snowman slowly melts and the ball drops
				setTimeout(function () { self.dropSurface("ev:schnee"); }, 60000);
				man.keep = 60;
				let melt = 0;
				animate(man, function (q, dt) { melt += dt; if (melt > 56) { const k = ease((melt - 56) / 4); q.sy = 1 - 0.75 * k; q.sx = 1 + 0.25 * k; } });
			}
			this.emote("heart");
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			// the snow stops: no new flakes, the last ones drift down and melt
			snowing = false;
			flakes.forEach(function (p) { fadeOutLater(self, p, rand(0.3, 2.5), 0.8); });
			yield* this.hold(2.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// --------------------------------------------------------------- 56. Picknick
	const RUG = ["RWRWRWRWRWRWRWRWRWRWRWRWRWRWRW", "WRWRWRWRWRWRWRWRWRWRWRWRWRWRWR"];
	const SANDWICH = [
		[".cccccccc.", "cccccccccc", "aaaaaaaaaa", "EfEfEfEfEf", "cccccccccc"],
		[".cccccc...", "cccccccc..", "aaaaaaaa..", "EfEfEfEf..", "cccccccc.."],
		[".ccc......", "ccccc.....", "aaaaa.....", "EfEfE.....", "ccccc....."]
	];
	const CRUMB = ["c"];
	HE.addEvent({
		id: "picknick", n: 56, title: "Picknick",
		weight: function (ctx) { return ctx.hour >= 11 && ctx.hour < 18 ? 1.2 : 0.5; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const rug = this.prop(RUG, { x: c.x, y: this.floorY + 1, layer: "back" });
			rug.k = 0;
			// Meow Prime brings the rolled-up rug and the sandwich; then the rug rolls out
			const dir = c.facing;
			const roll = this.prop([".RW.", "RWRW", "WRWR", ".WR."], { x: c.x, y: this.floorY + 1, layer: "back" });
			const sw = this.prop(SANDWICH, { x: c.x + dir * 13 * S, y: this.floorY });
			yield* this.deliver([roll, sw], { pose: "stand", opts: { head: { eyes: "open" } } });
			rug.sx = 0.05; rug.k = 1;
			roll.update = function (p) { p.op = 1 - rug.sx; p.sx = 1 + rug.sx * 3; p.sy = 1 - rug.sx * 0.7; if (rug.sx >= 0.95) this.killProp(p); };
			yield* this.hold(1.2, "stand", { head: { eyes: "open" } }, "up", function (e) { rug.sx = Math.max(0.05, easeBack(e / 1.2)); });
			rug.sx = 1;
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.say("Mahlzeit.", 1.5);
			yield* this.hold(1.5, "sitFront", { head: { look: 2 } }, "sit");
			for (let b = 0; b < 3; b++) {
				yield* this.hold(0.5, "eat", { dip: 0, head: { eyes: "closed" } }, "up");
				// a bite: crumbs fly
				for (let i = 0; i < 4; i++) {
					const p = this.prop(CRUMB, { x: sw.x + dir * (4 - b * 3) * S, y: sw.y - 4 * S, fall: true, floorOnly: true, scale: Math.max(2, S - 1) });
					p.vx = rand(-40, 40) * S / 4; p.vy = -rand(60, 140) * S / 4;
					fadeOutLater(this, p, rand(1, 2), 0.6);
				}
				if (b < 2) { sw.frame = b + 1; sw.sy = 0.9; } else vanish(this, sw, 0.25);
				for (let i = 0; i < 3; i++) {
					yield* this.hold(0.2, "sit", { head: { eyes: "closed", mouth: "chew" } }, "up", function () { if (!sw.dying) sw.sy = Math.min(1, sw.sy + 0.02); });
					yield* this.hold(0.2, "sit", { head: { eyes: "closed" } }, "up");
				}
				yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			}
			yield* this.lickLips();
			this.emote("heart");
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			yield* this.hold(1, "stand", { head: { eyes: "open" } }, "up", function (e) { rug.sx = Math.max(0.02, 1 - ease(e)); });
			this.killProp(rug, 0.2);
		}
	});

	// ----------------------------------------------------------- 57. Wackelpudding
	const JELLY = ["..ffff..", ".fzfEEf.", "fzfEEEEf", "fEEEEEEf", "fEEEEEEf", "EEEEEEEE", "SSSSSSSS"];
	HE.addEvent({
		id: "pudding", n: 57, title: "Wackelpudding",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 22))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const j = this.prop(JELLY, { x: c.x + dir * 13 * S, y: this.floorY, fall: true, floorOnly: true, op: 0.92 });
			let wob = 0;
			j.update = function (p, dt) { wob = Math.max(0, wob - dt * 0.35); const v = Math.sin(p.t * 14) * wob; p.sx = 1 + v * 0.18; p.sy = 1 - v * 0.18; };
			// plop: a big squash and a few green drops
			j.onLand = function (p) { wob = 1.4; sparkle(this, p.x, p.y - 2 * S, 5, ["f"], 0.6); };
			c.facing = dir;
			this.lookAt(j);
			yield* this.deliver(j, { wobble: false });
			let w = 0;
			while (!j.surf && w < 1) w += yield;
			c.sy = 0.9;
			yield* this.hold(1.6, "sit", { head: { eyes: "wide" } }, "puff");
			this.holdScale = true;
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.15, "sit", { paw: "high", head: { eyes: "wide" } }, "sit");
				wob = 1;
				// she wobbles along, in sync (and it fades out together)
				yield* this.hold(2.4, "sit", { head: { eyes: i === 2 ? "happy" : "wide" } }, "sit", function () { const v = Math.sin(j.t * 14) * wob; c.sx = 1 + v * 0.1; c.sy = 1 - v * 0.1; });
				c.sx = c.sy = 1;
				yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
			}
			this.holdScale = false;
			this.lookNo();
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			vanish(this, j, 1);
		}
	});

	// ------------------------------------------------------------- 58. Regenschirm
	const UMBRELLA = [
		["......n.......", "......n.......", ".....nnn......", ".....nnn......", ".....nnn......", "......d.......", "......d.......", "......d.......", "......d.......", ".....dd......."],
		["..............", "....nnnnnn....", "...nnnnnnnn...", "..nnn.nnn.nn..", "......d.......", "......d.......", "......d.......", "......d.......", "......d.......", ".....dd......."],
		[".....nnnn.....", "...nnnnnnnn...", ".nnnnnnnnnnnn.", "nnnnnnnnnnnnnn", "n..n..d..n..n.", "......d.......", "......d.......", "......d.......", "......d.......", ".....dd......."]
	];
	HE.addEvent({
		id: "schirm", n: 58, title: "Regenschirm",
		weight: function (ctx) { return ctx.rain ? 4 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, H = this.H;
			// rain drops, fading in as the shower starts
			let raining = true;
			const drops = [];
			for (let i = 0; i < 26; i++) {
				const d = document.createElement("div");
				d.style.cssText = "width:" + Math.max(1, S / 2) + "px;height:" + 3 * S + "px;background:rgba(159,214,255,0.6)";
				const p = this.prop(d, { x: rand(0, this.W), y: -rand(0, H), w: 2, h: 3 * S, ax: 1, ay: 3 * S, layer: "under", fadeIn: 1.5 });
				const sp = rand(280, 380) * S / 4;
				p.update = function (q, dt) { q.y += sp * dt; if (q.y > this.floorY) { if (!raining) { this.killProp(q); return; } q.y = -rand(0, 40) * S; q.x = rand(0, this.W); } };
				drops.push(p);
			}
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "half", ears: "flat" } }, "sit");
			// the umbrella pops open
			const um = this.wear("schirm", { rows: UMBRELLA, ax: 6.5 * S, ay: 9.5 * S, at: [24, 13] });
			yield* this.deliverWear(um);
			yield* this.hold(0.5, "sitUp", { paws: "right", head: { look: 2, eyes: "half" } }, "sit", function (e) { um.frame = e < 0.25 ? 0 : 1; });
			um.frame = 2;
			c.sy = 0.95;
			const T = rand(14, 20);
			yield* this.hold(T, "sitUp", { paws: "right", head: { look: 2, eyes: "half" } }, "sit", function (e) {
				const k = Math.floor(e / 3) % 4;
				this.setPose("sitUp", { paws: "right", head: { look: 2, eyes: k === 2 ? "closed" : "half", ears: k === 1 ? "flat" : "up" } }, "sit");
				um.at = [24, 13 + Math.sin(e * 0.9) * 0.4];
			});
			this.say("Dieses Wetter ...", 1.6);
			// the rain eases off, the umbrella folds up again
			raining = false;
			drops.forEach(function (p) { this.killProp(p, rand(0.8, 1.6)); }, this);
			yield* this.hold(1.6, "sitUp", { paws: "right", head: { look: 2, eyes: "half" } }, "sit");
			yield* this.hold(0.5, "sitUp", { paws: "right", head: { look: 2, eyes: "open" } }, "sit", function (e) { um.frame = e < 0.2 ? 1 : 0; });
			this.killProp(um, 0.4);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
		}
	});

	// --------------------------------------------------------- 59. Eis-Kopfschmerz
	const ICE = [".pp.", "pppp", "pWpp", ".WW.", "cccc", ".cc.", ".cc.", "..c."];
	HE.addEvent({
		id: "eis", n: 59, title: "Eis-Kopfschmerz",
		weight: function (ctx) { return ctx.month >= 5 && ctx.month <= 9 ? 1.6 : 0.6; },
		run: function* () {
			const S = this.S, c = this.cat;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			const ice = this.wear("eis", { rows: ICE, at: [16, 13] });
			yield* this.deliverWear(ice);
			yield* this.hold(0.6, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy" } }, "up");
			// licking: the cone goes up to her mouth and back in soft arcs
			const L = 6 * 0.6;
			yield* this.hold(L, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy" } }, "up", function (e) {
				const k = Math.max(0, Math.sin(e / 0.6 * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5);
				ice.at = [16, 13 - 2 * k];
				this.setPose("sitUp", { paws: "hold", frame: k > 0.5 ? 1 : 0, head: { look: 2, eyes: "happy", mouth: k > 0.6 ? "tongue" : "closed" } }, "up");
			});
			ice.at = [16, 13];
			// brain freeze!
			this.emoteArt(EM.cold, 1.4, 0);
			c.sy = 0.9;
			yield* this.hold(1.2, "sitUp", { paws: "hold", head: { look: 2, eyes: "squint", ears: "flat" } }, "puff");
			// a full-body shiver
			const x0 = c.x;
			this.holdScale = true;
			yield* this.hold(0.7, "sitUp", { paws: "hold", head: { look: 2, eyes: "squint", ears: "flat" } }, "puff", function (e) {
				const k = 1 - e / 0.7;
				c.x = x0 + Math.sin(e * 70) * 0.6 * S * k;
				c.sx = 1 + Math.sin(e * 45) * 0.05 * k;
				c.sy = 1 - Math.sin(e * 45) * 0.03 * k;
			});
			this.holdScale = false;
			c.x = x0; c.sx = c.sy = 1;
			yield* this.hold(1, "sitUp", { paws: "hold", head: { look: 2, eyes: "half" } }, "sit");
			yield* this.hold(1, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy", mouth: "tongue" } }, "up");
			this.killProp(ice, 0.4);
			yield* this.lickLips();
		}
	});

	// --------------------------------------------------- 60. Geist der Vergangenheit
	// A see-through baby Hildegard races in, slows down, sits in front of her
	// for a moment ... and scampers off again.
	HE.addEvent({
		id: "baby", n: 60, title: "Geist der Vergangenheit",
		run: function* () {
			const S = this.S, c = this.cat;
			const pal = Object.assign({}, this.cfg.colors || {}, { O: "#9fd4ff" });
			const sc = Math.max(2, Math.round(S * 0.6));
			const left = c.x > this.W * 0.35 ? true : c.x < this.W * 0.65 ? false : chance(0.5);
			const into = left ? 1 : -1;
			const baby = this.otherCat(pal, { scale: sc, x: left ? -30 * sc : this.W + 30 * sc, y: this.floorY, op: 0.45, layer: "front" });
			baby.flip = into;
			let dist = 0, v = 70 * sc, mode = "in";
			const stopX = c.x - into * 20 * S;
			const gaitOf = function (sp) { return sp > 45 * sc ? "run" : sp > 20 * sc ? "trot" : "walk"; };
			baby.cat.pose = "run";
			baby.update = function (p, dt) {
				// a gentle ghostly shimmer
				p.op = 0.4 + Math.sin(p.t * 4) * 0.07;
				p.y = this.floorY - Math.max(0, Math.sin(p.t * 2)) * 0.5 * sc;
				if (mode === "sit") { p.cat.tail = { angle: -0.2, curl: -0.08, len: 9, sway: Math.sin(p.t * 3) * 0.25 }; return; }
				if (mode === "in") {
					const left2 = (stopX - p.x) * into;
					v = Math.min(70 * sc, Math.max(8 * sc, left2 * 1.6));
					if (left2 < 1.5 * sc) { mode = "sit"; p.cat.pose = "sit"; p.cat.opts = { head: { eyes: "happy" } }; return; }
				} else v = Math.min(80 * sc, v + 90 * sc * dt);
				const step = v * dt;
				p.x += p.flip * step;
				dist += step / sc;
				const gait = gaitOf(v);
				p.cat.pose = gait;
				const L = SP.GAITS[gait].L;
				p.cat.opts = { phase: (Math.floor(dist) % L) / L, head: { eyes: "wide" } };
				p.cat.tail = { angle: -2.2, curl: 0.1, len: 9, sway: Math.sin(p.t * 9) * 0.3 };
				if (p.x < -40 * sc || p.x > this.W + 40 * sc) this.killProp(p);
			};
			this.lookAt(baby);
			yield* this.hold(0.3, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (mode === "in" && !baby.dead && w < 12) { this.setPose("sit", { head: { eyes: "wide" } }, "up"); w += yield; }
			// face to face with her younger self
			c.facing = baby.x > c.x ? 1 : -1;
			baby.flip = -c.facing;
			yield* this.hold(0.8, "sit", { head: { eyes: "wide" } }, "sit");
			sparkle(this, baby.x, baby.y - 10 * sc, 6);
			this.emote("heart");
			yield* this.hold(1.6, "sit", { head: { eyes: "happy" } }, "sit");
			// off she goes, back where she came from
			baby.flip = -into; v = 20 * sc; mode = "out";
			w = 0;
			while (!baby.dead && w < 12) { this.setPose("sit", { head: { eyes: "open" } }, "sit"); w += yield; }
			this.lookNo();
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.emoteArt(EM.blush, 1.4, 0);
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});
})(window);

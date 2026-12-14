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

	// --------------------------------------------------------- 41. Astronautin
	const STARS = ["Y...", "...Y", ".Y.."];
	HE.addEvent({
		id: "astronautin", n: 41, title: "Astronautin",
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.raisedSpot({ module: true }) || this.raisedSpot();
			if (sp) yield* this.goTo(sp.surf, sp.x, 15 * S);
			this.wear("helmet");
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "wide" } }, "up");
			this.say("3 ... 2 ... 1 ...", 1.6);
			yield* this.hold(1.6, "crouch", { head: { eyes: "wide" } }, "back");
			const x0 = c.x, y0 = c.y;
			const r = this.surfRange(this.surf());
			const dx = (c.x < (r[0] + r[1]) / 2 ? 1 : -1) * Math.min(40 * S, (r[1] - r[0]) * 0.6);
			let st = 0;
			yield* airborne(this, 9, function (e, dt) {
				const t = e / 9;
				const up = Math.sin(Math.PI * t);
				c.y = y0 - up * 22 * S + Math.sin(e * 2) * 2 * S * up;
				c.x = x0 + dx * ease(t);
				c.rot = Math.sin(e * 0.9) * 25 * up;
				this.setPose(Math.floor(e / 0.8) % 2 ? "jump" : "stretchBack", { amt: 0.6, phase: "up", head: { eyes: "wide", look: 2 } }, "zoom");
				st += dt;
				if (st > 1.6) { st = 0; this.emoteArt(STARS, 1.6); }
				if (e > 3 && e < 3.1) this.say("Schwerelos!", 2);
			});
			this.setPose("land", {}, "up");
			c.sx = 1.1; c.sy = 0.88;
			yield* this.hold(0.3, "land", {}, "up");
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ---------------------------------------------------------- 42. Börsencrash
	const CHART = [
		["DDDDDDDDDDDD", "DfDDDDDDDDDD", "DDfDDDDDDDDD", "DDDfDDDDDDDD", "DDDDDDDDDDDD", "DDDDDDDDDDDD", "DDDDDDDDDDDD", "ssssssssssss", "....ss.ss..."],
		["DDDDDDDDDDDD", "DfDDDDDDDDDD", "DDfDfDDDDDDD", "DDDfDfDDDDDD", "DDDDDDRDDDDD", "DDDDDDDRDDDD", "DDDDDDDDDDDD", "ssssssssssss", "....ss.ss..."],
		["DDDDDDDDDDDD", "DfDDDDDDDDDD", "DDfDfDDDDDDD", "DDDfDfDDDDDD", "DDDDDDRDDDDD", "DDDDDDDRDDDD", "DDDDDDDDRRRR", "ssssssssssss", "....ss.ss..."]
	];
	HE.addEvent({
		id: "boerse", n: 42, title: "Börsencrash",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 22))) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			const ch = this.prop(CHART, { x: c.x + dir * 15 * S, y: this.floorY, fadeIn: 0.4 });
			c.facing = dir;
			yield* this.hold(1, "sit", { head: { eyes: "open", look: 1 } }, "sit");
			this.say("Fischaktie ...", 1.6);
			yield* this.hold(1.6, "sit", { head: { eyes: "open" } }, "sit");
			ch.frame = 1;
			yield* this.hold(1.2, "sit", { head: { eyes: "wide" } }, "up");
			ch.frame = 2;
			this.emote("bang");
			this.say("NEIN!", 1.2);
			yield* this.hold(0.8, "stand", { head: { eyes: "wide", mouth: "meow" } }, "puff");
			// dramatic collapse
			yield* this.hold(rand(3.5, 5), "onBack", { head: { turn: 2, eyes: "closed", mouth: "tongue" } }, "relaxed", function (e) {
				this.setPose("onBack", { frame: e > 1 && Math.floor(e / 0.6) % 3 === 0 ? 1 : 0, head: { turn: 2, eyes: "closed", mouth: "tongue" } }, "relaxed");
			});
			yield* this.hold(0.8, "loaf", { head: { eyes: "half" } }, "sit");
			this.killProp(ch, 0.6);
			yield* this.hold(0.8, "sitFront", { head: { look: 2 } }, "sit");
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
			let dir = c.x < this.W / 2 ? 1 : -1;
			const x0 = c.x, len = Math.min(55 * S, (dir > 0 ? fr[1] - x0 : x0 - fr[0]) - 4 * S);
			// the trail: out and back again, ending right under her
			const prints = [];
			const step = 5 * S;
			const n = Math.max(2, Math.floor(len / step));
			for (let i = 1; i <= n; i++) prints.push(this.prop(PRINT, { x: x0 + dir * i * step, y: this.floorY - (i % 2) * 1, scale: Math.max(2, S - 1), layer: "back", op: 0.8, fadeIn: 0.2 }));
			for (let i = n - 1; i >= 0; i--) prints.push(this.prop(PRINT, { x: x0 + dir * (i * step + 2 * S), y: this.floorY - 2 - (i % 2), scale: Math.max(2, S - 1), layer: "back", op: 0.8, fadeIn: 0.2 }));
			this.wear("detective");
			const glass = this.wear("glass", { rows: GLASS, ax: 1 * S, ay: 1 * S, at: [26, 8] });
			glass.update = function (p) { nearHead(self, p, 12, 4); };
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.say("Hmm. Spuren.", 1.6);
			yield* this.hold(1.4, "eat", { dip: 0, head: { eyes: "open" } }, "up");
			// follow them, nose down
			for (let leg = 0; leg < 2; leg++) {
				const tx = leg === 0 ? x0 + dir * n * step : x0;
				const stops = 3;
				for (let k = 1; k <= stops; k++) {
					yield* this.walkTo(lerp(c.x, tx, 1 / (stops - k + 1)), 8 * S);
					yield* this.hold(rand(0.6, 1), "eat", { dip: 0, head: { eyes: "open" } }, "up");
				}
				if (leg === 0) { this.emote("what"); yield* this.hold(0.8, "stand", { head: { look: -1 } }, "up"); }
			}
			// they end ... at her own paws
			yield* this.hold(1, "eat", { dip: 1, head: { eyes: "wide" } }, "up");
			yield* this.hold(0.6, "sit", { paw: "lick", head: { eyes: "wide" } }, "sit");
			this.emote("bang");
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			this.say("Ach so.", 1.6);
			this.emoteArt(EM.blush, 1.4, 0);
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			prints.forEach(function (p) { self.killProp(p, 1.5); });
		}
	});

	// ------------------------------------------------------------ 44. Bodybuilding
	// Lifting a tiny dumbbell with a mouse at each end as weights.
	// a bar with a little grey mouse hanging on at each end
	const BELL = ["PP.................PP", "GGG...............GGG", "GGeSSSSSSSSSSSSSSSeGG", "GGG...............GGG", ".L.................L."];
	HE.addEvent({
		id: "hantel", n: 44, title: "Bodybuilding",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 18))) return;
			yield* this.hold(0.8, "sitFront", { head: { look: 2 } }, "sit");
			const bell = this.wear("hantel", { rows: BELL, at: [16, 13] });
			yield* this.hold(0.8, "sitUp", { paws: "hold", head: { look: 2, eyes: "open" } }, "up");
			const reps = Math.floor(rand(4, 7));
			for (let i = 0; i < reps; i++) {
				const hard = i >= reps - 2;
				bell.at = [16, 3];
				yield* this.hold(hard ? 0.9 : 0.5, "sitUp", { paws: "up", head: { look: 2, eyes: hard ? "squint" : "closed", mouth: hard ? "meow" : "closed" } }, "up", function (e) {
					this.setPose("sitUp", { paws: "up", frame: hard && Math.floor(e / 0.08) % 2 ? 1 : 0, head: { look: 2, eyes: hard ? "squint" : "closed", mouth: hard ? "meow" : "closed" } }, "up");
					bell.at = [16, 3 + (hard && Math.floor(e / 0.08) % 2 ? 1 : 0)];
				});
				bell.at = [16, 13];
				yield* this.hold(0.45, "sitUp", { paws: "hold", head: { look: 2, eyes: "open" } }, "up");
				if (i === 2) this.say("Uff!", 1);
				if (hard) this.emoteArt(EM.sweat, 1);
			}
			// drop it, thud
			this.killProp(bell);
			const m = this.catPoint(16, 14);
			const p = this.prop(BELL, { x: m.x, y: m.y, fall: true, bounce: 0.2 });
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			this.emote("heart");
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.killProp(p, 1);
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
			p.update = function (q, dt) { q.x += vx * dt; q.y += vy * dt; q.sx = q.sy = 1 + q.t * 1.2; q.op = Math.max(0, 0.9 - q.t * 1.1); if (q.t > 0.85) this.killProp(q); };
		}
	}
	HE.puff = puff;
	HE.addEvent({
		id: "zauberei", n: 45, title: "Zauberei",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 24))) return;
			const ball = this.spawnToy("ball");
			if (!ball) return;
			const dir = c.x < this.W / 2 ? 1 : -1;
			c.facing = dir;
			ball.x = c.x + dir * 15 * S; ball.y = this.floorY - 30 * S; ball.vx = 0; ball.boring = 60;
			const wand = this.wear("wand", { rows: WAND, ax: 3 * S, ay: 3 * S, at: [25, 10] });
			yield* this.hold(1.4, "sit", { head: { eyes: "open" } }, "sit");
			this.say("Simsalabim!", 1.6);
			for (let i = 0; i < 2; i++) {
				wand.at = [26, 9];
				yield* this.hold(0.3, "sit", { paw: "high", head: { eyes: "closed" } }, "sit");
				wand.at = [24, 12];
				yield* this.hold(0.3, "sit", { paw: "lick", head: { eyes: "closed" } }, "sit");
			}
			wand.at = [26, 9];
			this.setPose("sit", { paw: "high", head: { eyes: "wide" } }, "sit");
			puff(this, ball.x, ball.y - 3 * S, 6);
			this.removeToy(ball);
			yield* this.hold(1, "sit", { paw: "high", head: { eyes: "wide" } }, "sit");
			yield* this.hold(0.8, "sitFront", { head: { turn: -1, eyes: "open" } }, "sit");
			yield* this.hold(0.8, "sitFront", { head: { turn: 1, eyes: "open" } }, "sit");
			// ... where did it go? Under her!
			const b2 = this.spawnToy("ball");
			if (!b2) return;
			b2.boring = 60; b2.surf = "floor"; b2.x = c.x; b2.y = this.floorY; b2.vx = 0; b2.vy = 0;
			puff(this, c.x, c.y - 4 * S, 4);
			const y0 = c.y;
			yield* airborne(this, 2.4, function (e) {
				b2.x = c.x; b2.y = this.floorY;
				c.y = y0 - Math.min(1, e / 0.15) * 8 * S;
				c.rot = Math.sin(e * 7) * 6;
				this.setPose("sitFront", { head: { look: 2, eyes: "wide" } }, "puff");
			});
			c.x += dir * 2 * S;
			yield* this.jumpArc("floor", c.x + dir * 14 * S, { apex: 6 * S });
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
		}
	});

	// ----------------------------------------------------------- 46. Gitarrensolo
	HE.addEvent({
		id: "gitarre", n: 46, title: "Gitarrensolo",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 10))) return;
			yield* this.hold(0.8, "sitFront", { head: { look: 2 } }, "sit");
			this.say("Eins, zwei, drei, vier!", 1.4);
			yield* this.hold(1.4, "sitUp", { paws: "strum", head: { look: 2, eyes: "open" } }, { angle: -2.5, curl: -0.03, amp: 0.1, freq: 2 });
			let nt = 0;
			const T = rand(9, 13);
			yield* this.hold(T, "sitUp", {}, { angle: -2.5, curl: -0.03, amp: 0.15, freq: 4 }, function (e, dt) {
				const beat = Math.floor(e / 0.18);
				const bang = Math.floor(e / 2) % 3 === 2;
				this.setPose("sitUp", { paws: "strum", frame: beat % 2, headDy: bang ? beat % 2 : 0, head: { look: 2, eyes: bang ? "closed" : "happy", mouth: Math.floor(e / 1.3) % 3 === 0 ? "meow" : "closed" } }, { angle: -2.5, curl: -0.03, amp: 0.15, freq: 4 });
				nt += dt;
				if (nt > 0.9) { nt = 0; this.emote("note"); }
			});
			this.say("Danke, Spiegel!", 1.6);
			yield* this.hold(0.9, "sitUp", { paws: "up", head: { look: 2, eyes: "happy" } }, "up");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------ 47. Leseratte
	// She reads a tiny book called "Fisch" ... and falls asleep over it.
	const BOOK = [
		["nnnnnnnn", "nWWWWWWn", "nWaaWWWn", "naaaaWWn", "nWaaWWWn", "nWWWWWWn", "nnnnnnnn"],
		["WWWnnWWW", "WllnnllW", "WWWnnWWW", "WllnnllW", "WWWnnWWW", "WllnnllW", "nnnnnnnn"]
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
			yield* this.hold(0.6, "sitUp", { paws: "hold", head: { look: 2 } }, "up");
			this.say("„Fisch“, Band 1", 1.8);
			book.frame = 1;
			const T = rand(10, 15);
			yield* this.hold(T, "sitUp", { paws: "hold" }, "sit", function (e) {
				const k = e / T;
				const eyes = k < 0.5 ? "open" : k < 0.8 ? (Math.floor(e / 1.2) % 3 === 0 ? "closed" : "half") : "closed";
				this.setPose("sitUp", { paws: "hold", headDy: k > 0.85 ? 1 : 0, head: { look: 0, eyes: eyes } }, "sit");
			});
			// asleep over the book: book down in front of her, perfectly still
			this.killProp(book);
			const m = this.catPoint(16, 23);
			const lying = this.prop(BOOK[1], { x: m.x + c.facing * 9 * S, y: this.surf().y });
			yield* this.hold(0.8, "loaf", { head: { eyes: "closed" } }, "sit");
			this.sleeping = true;
			let zz = 0;
			yield* this.hold(rand(14, 24), "loaf", { head: { eyes: "closed" } }, "sit", function (e, dt) {
				zz += dt;
				if (zz > 3.3) { zz = 0; this.emote("zzz"); }
			});
			this.sleeping = false;
			yield* this.hold(1, "loaf", { head: { eyes: "half" } }, "sit");
			this.killProp(lying, 1);
			yield* this.stretch();
		}
	});

	// ---------------------------------------------------------------- 48. Pirat
	// Eye patch on, she sails a cardboard box along the bottom module.
	const SAIL = ["....d.......", "....dWWWW...", "....dWkWkW..", "....dWWWWWW.", "....dWWkWWW.", "....dWWWWWWW", "....d.......", "....d......."];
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
			const front = this.prop(HE.boxArt.front, { x: x0, y: s.y, fadeIn: 0.5 });
			const back = this.prop(HE.boxArt.back, { x: x0, y: s.y - 8 * S, layer: "back", fadeIn: 0.5 });
			const sail = this.prop(SAIL, { x: x0 - dir * 6 * S, y: s.y - 9 * S, layer: "back", fadeIn: 0.5 });
			sail.flip = dir;
			this.wear("patch");
			yield* this.hold(0.6, "stand", { head: { eyes: "open" } }, "up");
			c.facing = -dir;
			yield* this.jumpArc(best, x0, { noCrouch: true, apex: 8 * S, T: 0.35 });
			c.facing = dir;
			this.say("Arrr!", 1.4);
			yield* this.hold(1.2, "sit", { head: { eyes: "open", look: 1 } }, "sit");
			const T = Math.abs(x1 - x0) / (14 * S);
			yield* this.hold(T, "sit", { head: { eyes: "open", look: 1 } }, "sit", function (e) {
				const t = Math.min(1, e / T);
				c.x = lerp(x0, x1, t);
				c.rot = Math.sin(e * 2.2) * 4;
				const by = s.y + Math.sin(e * 2.2 + 1) * 0.6 * S;
				front.x = back.x = c.x; front.y = by; back.y = by - 8 * S; front.rot = back.rot = c.rot * 0.7;
				sail.x = c.x - dir * 6 * S; sail.y = by - 9 * S; sail.rot = c.rot;
				if (Math.floor(e / 3) % 3 === 1) this.setPose("sit", { head: { eyes: "open", look: 1, mouth: "meow" } }, "sit");
				else this.setPose("sit", { head: { eyes: "open", look: 1 } }, "sit");
			});
			c.rot = 0;
			this.say("Land in Sicht!", 1.4);
			yield* this.hold(1.4, "sitFront", { head: { look: 2 } }, "sit");
			yield* this.jumpArc(best, clamp(c.x - dir * 18 * S, r[0], r[1]), { apex: 8 * S });
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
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
			const sign = this.wear("schild", { rows: ["."], at: [16, 0] });
			sign.frames = [el]; sign.ax = w / 2; sign.ay = h; sign.noFlip = true;
			sign.update = function (p) { const hd = self.headLocal; if (hd) p.at = [hd[0] + 6, hd[1] + 2]; };
			const r = this.surfRange(this.surfaces.floor);
			const a = clamp(c.x - 40 * S, r[0], r[1]), b = clamp(c.x + 40 * S, r[0], r[1]);
			for (let i = 0; i < 4; i++) {
				this.say(i % 2 ? "Mehr Leckerli!" : "Wir wollen Fisch!", 1.6);
				yield* this.walkTo(i % 2 ? a : b, 11 * S);
				yield* this.hold(0.5, "stand", { head: { look: 2, mouth: "meow" } }, "up");
			}
			yield* this.hold(2, "sitFront", { head: { look: 2 } }, "sit");
		}
	});

	// ---------------------------------------------------------------- 50. Ninja
	// A puff of smoke, and the cloud whooshes her behind another module.
	HE.addEvent({
		id: "ninja", n: 50, title: "Ninja",
		run: function* () {
			const S = this.S, c = this.cat;
			this.wear("band");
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
			HE.puff(this, c.x, c.y - 6 * S, 7);
			this.catEl.style.visibility = "hidden";
			const cloud = this.prop([".XXX..XX.", "XXXXXXXXX", "XxXXXXXxX", ".XXXXXXX."], { x: c.x, y: c.y - 2 * S, layer: "top", op: 0.9 });
			const x0 = c.x, y0 = c.y, x1 = to.x, y1 = t.y;
			const T = clamp(Math.hypot(x1 - x0, y1 - y0) / (220 * S), 0.6, 1.4);
			yield* airborne(this, T, function (e) {
				const k = ease(e / T);
				c.x = lerp(x0, x1, k);
				c.y = lerp(y0, y1, k) - Math.sin(Math.PI * k) * 20 * S;
				cloud.x = c.x; cloud.y = c.y - 2 * S;
				cloud.sx = 1 + Math.sin(e * 20) * 0.1;
			});
			c.surf = to.surf; c.y = t.y;
			this.killProp(cloud);
			HE.puff(this, c.x, c.y - 6 * S, 7);
			this.catEl.style.visibility = "";
			yield* this.hold(0.9, "crouch", { head: { eyes: "half", ears: "flat" } }, "back");
			yield* this.hold(1, "stand", { head: { eyes: "half", look: 2, turn: 0 } }, "up");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
		}
	});

	// ------------------------------------------------------------ 51. Blumenduft
	const FLOWER = [
		["......", "......", "......", "......", "......", "..E...", "..EE..", "..E..."],
		["......", "......", "......", "..f...", "..E...", "..EE..", ".EE...", "..E..."],
		["......", ".j.j..", "..Y...", ".j.j..", "..E...", "..EE..", ".EE...", "..E..."],
		[".jjj..", "jjYjj.", ".jjj..", "..E...", "..E...", "..EEE.", ".EE...", "..E..."]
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
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
			for (let i = 1; i < 4; i++) { fl.frame = i; yield* this.hold(0.7, "sit", { head: { eyes: "wide" } }, "sit"); }
			this.emote("heart");
			yield* this.hold(1, "stand", { head: { eyes: "open" } }, "up");
			yield* this.hold(1.6, "eat", { dip: -1, head: { eyes: "closed" } }, "up");
			// ha ... ha ...
			yield* this.hold(0.5, "stand", { headDy: -1, head: { eyes: "squint", mouth: "meow" } }, "up");
			yield* this.hold(0.5, "stand", { headDy: -2, head: { eyes: "squint", mouth: "yawn" } }, "up");
			this.say("HATSCHI!", 1.2);
			c.sx = 0.86; c.sy = 1.12;
			c.x -= dir * 3 * S;
			this.killProp(fl);
			for (let i = 0; i < 6; i++) {
				const p = this.prop(PETAL, { x: fl.x, y: fl.y - 7 * S, fall: true, scale: Math.max(2, S - 1) });
				p.vx = dir * rand(40, 140) * S / 4; p.vy = -rand(80, 220) * S / 4; p.spin = rand(-300, 300);
				p.keep = 0; this.killProp(p, 2.5);
			}
			yield* this.hold(0.7, "stand", { headDy: 1, head: { eyes: "squint" } }, "puff");
			yield* this.hold(0.8, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			this.emote("what");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
		}
	});

	// ------------------------------------------------------------ 52. Seifenblasen
	const BUBBLE = [".AAA.", "A..WA", "A...A", "A...A", ".AAA."];
	HE.addEvent({
		id: "blasen", n: 52, title: "Seifenblasen",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 14))) return;
			let popped = 0;
			const n = 5;
			yield* this.hold(0.5, "sitFront", { head: { look: 2 } }, "sit");
			for (let i = 0; i < n; i++) {
				const fromX = c.x + (chance(0.5) ? 1 : -1) * rand(25, 50) * S;
				const b = this.prop(BUBBLE, { x: fromX, y: this.floorY - 4 * S, op: 0.8, layer: "top", fadeIn: 0.3 });
				const ph = rand(0, 6);
				b.update = function (p, dt) {
					// floats up and drifts to her nose
					const m = self.mouthPoint();
					const tx = m.x, ty = m.y - 3 * S;
					p.x += clamp(tx - p.x, -14 * S * dt, 14 * S * dt) + Math.sin(p.t * 2 + ph) * 0.4;
					p.y += clamp(ty - p.y, -10 * S * dt, 10 * S * dt);
				};
				this.lookAt(b);
				let e = 0, swatted = false;
				while (!b.dead && e < 8) {
					const d = Math.hypot(b.x - this.mouthPoint().x, b.y - this.mouthPoint().y + 3 * S);
					c.facing = b.x > c.x ? 1 : -1;
					if (d < 14 * S && !swatted) { swatted = true; yield* this.hold(0.15, "sit", { paw: "high", head: { eyes: "wide" } }, "low"); yield* this.hold(0.2, "sit", { head: { eyes: "wide" } }, "low"); }
					else this.setPose("sit", { head: { eyes: "wide" } }, "low");
					if (d < 3 * S) {
						// pop! right on her nose
						this.killProp(b);
						this.emoteArt(EM.star, 0.8, 0);
						popped++;
						yield* this.hold(0.5, "sit", { head: { eyes: "squint", ears: "flat" } }, "puff");
						break;
					}
					e += yield;
				}
				this.killProp(b);
				yield* this.hold(rand(0.4, 0.9), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			}
			this.lookNo();
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2 } }, "sit");
		}
	});

	// ------------------------------------------------------------ 53. Wäsche-Falle
	// A sock drops on her head; she walks backwards blind for a few steps.
	HE.addEvent({
		id: "waesche", n: 53, title: "Wäsche-Falle",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			yield* this.hold(0.5, "stand", { head: { eyes: "open" } }, "up");
			// the sock falls ...
			const h = this.catPoint(22, 2);
			const drop = this.prop(HE.sockArt, { x: h.x, y: -12 * S });
			let w = 0;
			while (drop.y < h.y && w < 3) { const dt = yield; w += dt; drop.y += 500 * S / 4 * dt; drop.x = this.catPoint(22, 2).x; }
			this.killProp(drop);
			const sock = this.wear("sock");
			c.sy = 0.9;
			this.emote("bang");
			yield* this.hold(0.5, "stand", { head: { eyes: "wide" } }, "puff");
			// backwards, blind
			const r = this.surfRange(this.surfaces.floor);
			const back = -c.facing;
			const steps = rand(14, 22) * S;
			const x0 = c.x;
			yield* this.hold(2.4, "walk", { low: 2, head: { eyes: "wide" } }, "puff", function (e, dt) {
				const nx = clamp(x0 + back * steps * ease(e / 2.4), r[0], r[1]);
				const d = Math.abs(nx - c.x);
				c.x = nx;
				c.dist = ((c.dist || 0) - d / S + 840) % 840; // the legs run backwards
				this.setPose("walk", { low: 2, head: { eyes: "wide" } }, "puff");
			});
			yield* this.hold(0.5, "stand", { head: { eyes: "wide" } }, "puff");
			// shake it off
			this.holdScale = true;
			yield* this.hold(0.6, "stand", { head: { eyes: "closed", ears: "flat" } }, "puff", function (e) { c.sx = 1 + Math.sin(e * 50) * 0.06; });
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
			yield* this.hold(1, "sitUp", { paws: "right", head: { turn: 1, eyes: "open" } }, "up");
			yield* this.hold(1, "sitUp", { paws: "right", head: { turn: 0, look: 2, eyes: "happy" } }, "up");
			yield* this.hold(0.8, "sitUp", { paws: "right", head: { turn: 0, look: 2, mouth: "tongue" } }, "up");
			// FLASH
			const f = document.createElement("div");
			f.style.cssText = "width:" + W + "px;height:" + H + "px;background:#fff";
			const fl = this.prop(f, { x: 0, y: 0, w: W, h: H, ax: 0, ay: 0, layer: "top", op: 0.75 });
			fl.update = function (p) { p.op = Math.max(0, 0.75 - p.t * 2.5); if (p.t > 0.4) this.killProp(p); };
			// dazzled
			yield* this.hold(1.6, "sitUp", { paws: "right", head: { look: 2 } }, "puff", function (e) {
				this.setPose("sitUp", { paws: "right", head: { look: 2, eyes: Math.floor(e / 0.12) % 3 === 0 ? "closed" : Math.floor(e / 0.12) % 3 === 1 ? "squint" : "dizzy" } }, "puff");
			});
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
	HE.addEvent({
		id: "schneemann", n: 55, title: "Schneemann",
		weight: function (ctx) { return ctx.winter ? 1.5 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, H = this.H, self = this;
			if (!(yield* onFloor(this, 30))) return;
			// snow falls
			for (let i = 0; i < 18; i++) {
				const p = this.prop(FLAKE, { x: rand(0, this.W), y: -rand(0, H * 0.8), scale: Math.max(2, S - 2), op: 0.8, layer: "top" });
				const sp = rand(18, 35) * S, ph = rand(0, 6);
				p.update = function (q, dt) { q.y += sp * dt; q.x += Math.sin(q.t + ph) * 6 * S * dt; if (q.y > this.floorY) { q.y = -10; } };
			}
			const dir = c.x < this.W / 2 ? 1 : -1;
			const sx = c.x + dir * 15 * S;
			const man = this.prop(SNOWMAN, { x: sx, y: this.floorY, fadeIn: 0.6 });
			c.facing = dir;
			for (let f = 0; f < 3; f++) {
				man.frame = f;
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
				yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
				this.lookNo();
				// later the snowman melts away and the ball drops
				setTimeout(function () { self.dropSurface("ev:schnee"); }, 60000);
				man.keep = 60;
			}
			this.emote("heart");
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// --------------------------------------------------------------- 56. Picknick
	const RUG = ["RWRWRWRWRWRWRWRWRWRWRWRWRWRWRW", "WRWRWRWRWRWRWRWRWRWRWRWRWRWRWR"];
	const SANDWICH = [
		[".cccccccc.", "cccccccccc", "aaaaaaaaaa", "EfEfEfEfEf", "cccccccccc"],
		[".cccccc...", "cccccccc..", "aaaaaaaa..", "EfEfEfEf..", "cccccccc.."],
		[".ccc......", "ccccc.....", "aaaaa.....", "EfEfE.....", "ccccc....."]
	];
	HE.addEvent({
		id: "picknick", n: 56, title: "Picknick",
		weight: function (ctx) { return ctx.hour >= 11 && ctx.hour < 18 ? 1.2 : 0.5; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const rug = this.prop(RUG, { x: c.x, y: this.floorY + 1, layer: "back" });
			rug.sx = 0.05;
			yield* this.hold(1.2, "stand", { head: { eyes: "open" } }, "up", function (e) { rug.sx = Math.max(0.05, ease(e / 1.2)); });
			rug.sx = 1;
			const dir = c.facing;
			const sw = this.prop(SANDWICH, { x: c.x + dir * 13 * S, y: this.floorY, fadeIn: 0.4 });
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.say("Mahlzeit.", 1.5);
			yield* this.hold(1.5, "sitFront", { head: { look: 2 } }, "sit");
			for (let b = 0; b < 3; b++) {
				yield* this.hold(0.5, "eat", { dip: 0, head: { eyes: "closed" } }, "up");
				if (b < 2) sw.frame = b + 1; else this.killProp(sw);
				for (let i = 0; i < 3; i++) {
					yield* this.hold(0.2, "sit", { head: { eyes: "closed", mouth: "chew" } }, "up");
					yield* this.hold(0.2, "sit", { head: { eyes: "closed" } }, "up");
				}
				yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			}
			yield* this.lickLips();
			this.emote("heart");
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			yield* this.hold(1, "stand", { head: { eyes: "open" } }, "up", function (e) { rug.sx = Math.max(0.02, 1 - ease(e)); });
			this.killProp(rug);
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
			const j = this.prop(JELLY, { x: c.x + dir * 13 * S, y: -10 * S, fall: true, floorOnly: true, op: 0.92 });
			let wob = 0;
			j.update = function (p, dt) { wob = Math.max(0, wob - dt * 0.35); const v = Math.sin(p.t * 14) * wob; p.sx = 1 + v * 0.18; p.sy = 1 - v * 0.18; };
			c.facing = dir;
			this.lookAt(j);
			let w = 0;
			while (!j.surf && w < 3) w += yield;
			wob = 1;
			yield* this.hold(1.6, "sit", { head: { eyes: "wide" } }, "sit");
			this.holdScale = true;
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.15, "sit", { paw: "high", head: { eyes: "wide" } }, "sit");
				wob = 1;
				// she wobbles along, in sync
				yield* this.hold(2.4, "sit", { head: { eyes: "wide" } }, "sit", function () { const v = Math.sin(j.t * 14) * wob; c.sx = 1 + v * 0.1; c.sy = 1 - v * 0.1; });
				c.sx = c.sy = 1;
				yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
			}
			this.holdScale = false;
			this.emote("what");
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.killProp(j, 1);
		}
	});

	// ------------------------------------------------------------- 58. Regenschirm
	const UMBRELLA = [".....nnnn.....", "...nnnnnnnn...", ".nnnnnnnnnnnn.", "nnnnnnnnnnnnnn", "n..n..d..n..n.", "......d.......", "......d.......", "......d.......", "......d.......", ".....dd......."];
	HE.addEvent({
		id: "schirm", n: 58, title: "Regenschirm",
		weight: function (ctx) { return ctx.rain ? 4 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, H = this.H;
			// rain drops
			for (let i = 0; i < 26; i++) {
				const d = document.createElement("div");
				d.style.cssText = "width:" + Math.max(1, S / 2) + "px;height:" + 3 * S + "px;background:rgba(159,214,255,0.6)";
				const p = this.prop(d, { x: rand(0, this.W), y: -rand(0, H), w: 2, h: 3 * S, ax: 1, ay: 3 * S, layer: "under" });
				const sp = rand(280, 380) * S / 4;
				p.update = function (q, dt) { q.y += sp * dt; if (q.y > this.floorY) { q.y = -rand(0, 40) * S; q.x = rand(0, this.W); } };
			}
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "half", ears: "flat" } }, "sit");
			const um = this.wear("schirm", { rows: UMBRELLA, ax: 6.5 * S, ay: 9.5 * S, at: [24, 13] });
			const T = rand(14, 20);
			yield* this.hold(T, "sitUp", { paws: "right", head: { look: 2, eyes: "half" } }, "sit", function (e) {
				const k = Math.floor(e / 3) % 4;
				this.setPose("sitUp", { paws: "right", head: { look: 2, eyes: k === 2 ? "closed" : "half", ears: k === 1 ? "flat" : "up" } }, "sit");
			});
			this.say("Dieses Wetter ...", 1.6);
			yield* this.hold(1.6, "sitUp", { paws: "right", head: { look: 2, eyes: "half" } }, "sit");
			this.killProp(um, 0.5);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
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
			yield* this.hold(0.6, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy" } }, "up");
			for (let i = 0; i < 6; i++) {
				ice.at = [16, 11];
				yield* this.hold(0.25, "sitUp", { paws: "hold", frame: 1, head: { look: 2, eyes: "happy", mouth: "tongue" } }, "up");
				ice.at = [16, 13];
				yield* this.hold(0.3, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy" } }, "up");
			}
			// brain freeze!
			this.emoteArt(EM.cold, 1.4, 0);
			c.sy = 0.92;
			yield* this.hold(1.2, "sitUp", { paws: "hold", head: { look: 2, eyes: "squint", ears: "flat" } }, "puff");
			for (let i = 0; i < 6; i++) yield* this.hold(0.09, "sitUp", { paws: "hold", head: { turn: i % 2 ? 1 : -1, eyes: "squint", ears: "flat" } }, "puff");
			yield* this.hold(1, "sitUp", { paws: "hold", head: { look: 2, eyes: "half" } }, "sit");
			yield* this.hold(1, "sitUp", { paws: "hold", head: { look: 2, eyes: "happy", mouth: "tongue" } }, "up");
			this.killProp(ice, 0.4);
			yield* this.lickLips();
		}
	});

	// --------------------------------------------------- 60. Geist der Vergangenheit
	// A see-through baby Hildegard races across the room.
	HE.addEvent({
		id: "baby", n: 60, title: "Geist der Vergangenheit",
		run: function* () {
			const S = this.S, c = this.cat;
			const pal = Object.assign({}, this.cfg.colors || {}, { O: "#9fd4ff" });
			const sc = Math.max(2, Math.round(S * 0.6));
			const left = chance(0.5);
			const baby = this.otherCat(pal, { scale: sc, x: left ? -30 * sc : this.W + 30 * sc, y: this.floorY, op: 0.45, layer: "front" });
			baby.flip = left ? 1 : -1;
			baby.cat.pose = "run";
			let dist = 0;
			const sp = 70 * sc;
			baby.update = function (p, dt) {
				const step = sp * dt;
				p.x += (left ? 1 : -1) * step;
				dist += step / sc;
				p.cat.opts = { phase: (Math.floor(dist) % 20) / 20, head: { eyes: "wide" } };
				p.cat.tail = { angle: -2.2, curl: 0.1, len: 9, sway: Math.sin(p.t * 9) * 0.3 };
				if (p.x < -40 * sc || p.x > this.W + 40 * sc) this.killProp(p);
			};
			this.lookAt(baby);
			yield* this.hold(0.3, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (!baby.dead && w < 20) { this.setPose("sit", { head: { eyes: "wide" } }, "up"); w += yield; }
			this.lookNo();
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.emote("heart");
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});
})(window);

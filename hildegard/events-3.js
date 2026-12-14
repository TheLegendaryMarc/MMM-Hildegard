/* Hildegard's random events 29-40 (see events.js for the machinery). */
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
	// animation helpers (events-2.js): popIn / popOut / toyIn / dissolve / run
	const FX = HE.fx2140;

	// --------------------------------------------------- 29. Teleport-Glitch
	// Mid-walk she glitches and comes out the wrong colors. She notices,
	// shakes herself, and she's back to normal.
	const GLITCH = { K: "#2a1a6a", k: "#3d2a8a", W: "#7fffd4", w: "#5fd0b0", E: "#ff2aa0", O: "#ff66cc", P: "#ffe25a", N: "#ffe25a" };
	HE.addEvent({
		id: "glitch", n: 29, title: "Teleport-Glitch",
		run: function* () {
			const S = this.S, c = this.cat;
			const r = this.surfRange(this.surf());
			let tx = c.x + (chance(0.5) ? 1 : -1) * rand(60, 100) * S;
			if (tx < r[0] || tx > r[1]) tx = c.x - (tx - c.x);
			tx = clamp(tx, r[0], r[1]);
			const x0 = c.x, mid = Math.abs(tx - x0) * 0.45;
			yield* this.walkTo(tx, 13 * S, function () { return Math.abs(c.x - x0) > mid; });
			// bzzzt
			const self = this, base = c.x;
			const swap = function (on) {
				self.painter.setPalette(on ? Object.assign({}, self.cfg.colors, GLITCH) : self.cfg.colors);
				self.drawnKey = null;
				self.paletteSwapped = on;
			};
			// a few glitch slices flicker next to her
			const slices = [];
			for (let i = 0; i < 3; i++) {
				const sl = this.prop([[i % 2 ? "jjjjjjjj..AAAA" : "AAAAA..jjjjjjjjj"]], { x: base + rand(-8, 8) * S, y: c.y - rand(4, 18) * S, op: 0.8 });
				sl.update = function (p) { p.op = Math.floor(p.t / 0.05 + i) % 3 ? 0.8 : 0; p.x = base + Math.sin(p.t * 40 + i * 2) * 5 * S; };
				slices.push(sl);
			}
			yield* this.hold(0.6, null, null, null, function (e) {
				const k = Math.floor(e / 0.05);
				this.catEl.style.opacity = k % 3 === 0 ? 0.35 : 1;
				c.x = base + (k % 2 ? 1 : -1) * S * (k % 4 === 1 ? 2 : 1);
				if (k % 4 === 2) swap(!this.paletteSwapped);
			});
			c.x = base;
			this.catEl.style.opacity = "";
			slices.forEach(function (sl) { self.killProp(sl, 0.15); });
			swap(true);
			yield* this.walkTo(tx, 13 * S);
			yield* this.hold(0.6, "stand", { head: { eyes: "open" } }, "up");
			yield* this.hold(1, "stand", { head: { eyes: "wide", turn: -2 } }, "up");
			this.emote("what");
			yield* this.hold(1.2, "sitFront", { head: { eyes: "wide", look: 2 } }, "puff");
			// shake it off
			this.holdScale = true;
			yield* this.hold(0.9, "stand", { head: { eyes: "closed", ears: "flat" } }, "puff", function (e) {
				c.sx = 1 + Math.sin(e * 55) * 0.07 * (1 - e / 0.9);
				// the colors dissolve back to black and white
				if (e > 0.35 && this.paletteSwapped) { FX.dissolve(this, 0.5); swap(false); }
			});
			this.holdScale = false;
			c.sx = 1;
			if (this.paletteSwapped) swap(false);
			this.emoteArt(EM.spark, 1.2, 0);
			yield* this.hold(1.5, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
		}
	});

	// ---------------------------------------------------------- 30. Disco-Nacht
	// Fridays at midnight a disco ball comes down, colored lights sweep the
	// room and she bobs her head to the beat.
	const BALL = [
		["...SsSs...", ".SsSsSsS..", "SsSiSsSsS.", "sSsSsSsSs.", "SsSsSsSsS.", ".sSsSsSs..", "...sSsS..."],
		["...sSsS...", ".sSsSsSs..", "sSsSsSisS.", "SsSsSsSsS.", "sSsSsSsSs.", ".SsSsSsS..", "...SsSs..."]
	];
	HE.addEvent({
		id: "disco", n: 30, title: "Disco-Nacht", wakes: true, anytime: true,
		weight: function (ctx) { return ctx.weekday === 6 && ctx.hour < 1 ? 10 : 0; },
		daily: function (ctx) { return ctx.weekday === 6 ? { from: 0, to: 0.6, chance: 1 } : null; },
		run: function* () {
			// with dance.js loaded she gets up and really dances (the long show)
			if (HE.discoShow) { yield* HE.discoShow.call(this, true); return; }
			const S = this.S, c = this.cat;
			const W = this.W, H = this.H;
			// the ball on its string, coming down from the ceiling
			const bx = W * 0.5;
			const str = document.createElement("div");
			str.style.cssText = "width:2px;height:" + Math.round(H * 0.16) + "px;background:#aaa";
			const line = this.prop(str, { x: bx, y: -H * 0.16, w: 2, h: Math.round(H * 0.16), ax: 1, ay: Math.round(H * 0.16), layer: "under" });
			const ball = this.prop(BALL, { x: bx, y: -H * 0.16, ay: 0, layer: "under" });
			ball.update = function (p) { const k = ease(p.t / 2.5); p.y = lerp(-10 * S, H * 0.16, k); line.y = p.y; p.frame = Math.floor(p.t * 4) % 2; };
			// colored light spots
			const cols = ["255,60,120", "60,160,255", "255,220,60", "120,255,140", "190,100,255"];
			const spots = [];
			for (let i = 0; i < cols.length; i++) {
				const el = document.createElement("div");
				const sz = Math.round(rand(110, 170) * S / 4);
				el.className = "hildegard-glow";
				el.style.width = el.style.height = sz + "px";
				el.style.background = "radial-gradient(circle, rgba(" + cols[i] + ",0.55) 0%, rgba(" + cols[i] + ",0) 70%)";
				const spot = this.prop(el, { x: bx, y: H * 0.5, w: sz, h: sz, ax: sz / 2, ay: sz / 2, layer: "under", fadeIn: 1.5, op: 0.8 });
				const ph = rand(0, 6), sp = rand(0.25, 0.5);
				spot.update = function (p) { p.x = bx + Math.sin(p.t * sp + ph) * W * 0.42; p.y = H * 0.55 + Math.cos(p.t * sp * 1.3 + ph * 2) * H * 0.38; };
				spots.push(spot);
			}
			// glints on the ball now and then
			const glint = function () {
				const g = this.prop(EM.star, { x: ball.x + rand(-4, 4) * S, y: ball.y + rand(1, 6) * S, ay: 1.5 * Math.max(2, S - 1), scale: Math.max(2, S - 1), layer: "under" });
				g.update = function (p) { const u = p.t / 0.5; p.k = Math.sin(Math.PI * Math.min(1, u)); p.sx = p.sy = 0.6 + 0.6 * p.k; if (u >= 1) this.killProp(p); };
			};
			this.dim(0.35, 2);
			if (!(yield* onFloor(this, 20))) return;
			this.emote("note");
			const T = rand(35, 50);
			let nt = 0;
			yield* this.hold(T, "sitFront", {}, "up", function (e, dt) {
				const beat = Math.floor(e / 0.25);
				const move = Math.floor(e / 4) % 4;
				if (move === 2) this.setPose("sitUp", { paws: "up", frame: beat % 2, head: { eyes: "happy", look: 2 } }, "zoom");
				else this.setPose("sitFront", { headDy: beat % 2, head: { eyes: move === 3 ? "closed" : "happy", look: 2, turn: move === 1 ? (beat % 4 < 2 ? 1 : -1) : undefined } }, "zoom");
				nt += dt;
				if (nt > 1.6) { nt = 0; this.emote("note"); }
				if (chance(dt * 2.5)) glint.call(this);
			});
			this.dim(0, 2);
			spots.forEach(function (sp) { this.killProp(sp, 2); }, this);
			const y0 = ball.y;
			ball.update = function (p) {
				if (p.up == null) p.up = 0;
				p.up += this.frameDt / 2.2;
				p.y = lerp(y0, -12 * S, ease(p.up)); line.y = p.y; p.frame = Math.floor(p.t * 4) % 2;
				if (p.up >= 1) { this.killProp(p); this.killProp(line); }
			};
			yield* this.hold(2.4, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
		}
	});

	// ----------------------------------------------------- 31. Gravitations-Test
	// She pushes a ball over the edge of a module and watches it fall.
	HE.addEvent({
		id: "gravitation", n: 31, title: "Gravitations-Test",
		weight: function () { return this.edgeSpot() ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const sp = this.edgeSpot();
			if (!sp) return;
			const s = this.surfaces[sp.surf];
			const r = this.surfRange(s);
			const start = clamp(sp.x - sp.dir * 30 * S, r[0], r[1]);
			if (!(yield* this.goTo(sp.surf, start, 15 * S))) return;
			yield* this.turn(sp.dir);
			const ball = this.spawnToy("ball");
			if (!ball) return;
			// it drops in from the top of the screen and she watches it come
			ball.x = c.x + sp.dir * 9 * S; ball.y = -8 * S; ball.vx = 0; ball.vy = 0; ball.boring = 40;
			this.lookAt(ball);
			let w = 0;
			while (!ball.surf && w < 4) { this.setPose("sit", { head: { eyes: "wide" } }, "up"); w += yield; }
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit");
			// tap ... tap ... tap
			for (let i = 0; i < 10 && ball.surf === sp.surf && !ball.dead; i++) {
				yield* this.walkTo(clamp(ball.x - sp.dir * 9 * S, r[0], r[1]), 8 * S);
				c.facing = sp.dir;
				yield* this.hold(0.15, "sit", { paw: "lick", head: { eyes: "open" } }, "sit");
				yield* this.hold(0.12, "sit", { paw: "high", head: { eyes: "open" } }, "sit");
				ball.vx = sp.dir * rand(40, 70) * S / 4;
				yield* this.hold(rand(0.6, 1.1), "sit", { head: { eyes: "open" } }, "sit");
				if (i === 2) yield* this.hold(0.8, "sit", { head: { turn: 0, look: 2 } }, "sit");
			}
			// down it goes
			yield* this.hold(1.6, "eat", { dip: 1, head: { eyes: "wide" } }, "up");
			this.lookNo();
			this.emote("heart");
			yield* this.hold(2, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			if (!ball.dead) ball.boring = 20;
		}
	});

	// ------------------------------------------------------------ 32. Fensterplatz
	// A sunbeam wanders across the room and she always lies right in it.
	HE.addEvent({
		id: "sonne", n: 32, title: "Fensterplatz", anytime: true,
		weight: function (ctx) { return ctx.hour >= 9 && ctx.hour < 17 ? 1.5 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, W = this.W, H = this.H;
			if (!(yield* onFloor(this, 0))) return;
			const fr = this.surfRange(this.surfaces.floor);
			const dir = chance(0.5) ? 1 : -1;
			const x0 = dir > 0 ? fr[0] + 10 * S : fr[1] - 10 * S;
			const x1 = dir > 0 ? Math.min(fr[1], x0 + W * 0.55) : Math.max(fr[0], x0 - W * 0.55);
			const bw = Math.round(30 * S);
			const el = document.createElement("div");
			el.className = "hildegard-beam";
			el.style.width = bw + "px"; el.style.height = Math.round(H * 1.1) + "px";
			el.style.background = "linear-gradient(to bottom, rgba(255,233,168,0) 0%, rgba(255,233,168,0.10) 40%, rgba(255,226,150,0.24) 100%)";
			el.style.borderRadius = "0 0 50% 50% / 0 0 6% 6%";
			const beam = this.prop(el, { x: x0, y: this.floorY + 3 * S, w: bw, h: H * 1.1, ax: bw / 2, ay: H * 1.1, layer: "under", fadeIn: 2 });
			beam.rot = -dir * 18;
			const T = rand(60, 90);
			beam.update = function (p, dt) {
				p.u = Math.min(1, (p.u || 0) + dt * this.cfg.timeScale / T);
				p.x = lerp(x0, x1, p.u);
			};
			const self = this;
			// a few specks of dust drifting in the light
			for (let i = 0; i < 6; i++) {
				const m = this.prop(["y"], { x: x0, y: this.floorY - rand(10, 60) * S, layer: "under", op: 0, scale: Math.max(2, S - 1) });
				const ox = rand(-0.4, 0.4), oy = rand(10, 60), ph = rand(0, 6), sp = rand(0.3, 0.7);
				m.update = function (p) {
					const h = oy + Math.sin(p.t * sp + ph) * 6;
					p.x = beam.x + (ox * bw) + Math.sin(beam.rot / 57.3) * h * S + Math.sin(p.t * sp * 1.7 + ph) * 3 * S;
					p.y = this.floorY + 3 * S - h * S;
					p.op = (beam.dying ? Math.max(0, beam.dyT / beam.dying) : Math.min(1, p.t / 3)) * (0.35 + 0.35 * Math.sin(p.t * 1.3 + ph));
					if (beam.dead) this.killProp(p);
				};
			}
			const into = function () { return clamp(beam.x, fr[0], fr[1]); };
			while (beam.u == null || beam.u < 1) {
				if (Math.abs(c.x - into()) > 6 * S) {
					yield* this.hold(0.5, "stand", { head: { eyes: "half" } }, "up");
					yield* this.walkTo(into() + dir * 6 * S, 9 * S);
				}
				const lie = pick(["sprawl", "loaf", "sprawl"]);
				yield* this.hold(rand(0.8, 1.2), "loaf", { head: { eyes: "half" } }, "sit");
				let e = 0;
				while (Math.abs(c.x - into()) < 13 * S && (beam.u == null || beam.u < 1)) {
					this.setPose(lie, lie === "sprawl" ? { head: { eyes: "happy" } } : { head: { eyes: "half" } }, "relaxed");
					e += yield;
					if (e > 60) break;
				}
				if (e > 60) break;
			}
			this.killProp(beam, 2);
			yield* this.hold(1.5, "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.stretch();
		}
	});

	// --------------------------------------------------------- 33. Pfoten-Massage
	// Treading on a module, purring, with little purr waves.
	HE.addEvent({
		id: "milchtritt", n: 33, title: "Pfoten-Massage",
		run: function* () {
			const S = this.S;
			const sp = this.raisedSpot({ module: true });
			if (sp) yield* this.goTo(sp.surf, sp.x, 14 * S);
			yield* this.hold(0.6, "sitFront", { head: { eyes: "half" } }, "sit");
			this.say("Rrrrrr ...", 2);
			let pt = 0;
			const T = rand(12, 18);
			yield* this.hold(T, "sitFront", {}, "up", function (e, dt) {
				const k = Math.floor(e / 0.32) % 2;
				const blink = (e % 4.5) > 3.6;
				this.setPose("sitFront", { paw: k ? "kneadL" : "kneadR", headDy: k, head: { eyes: blink ? "closed" : "happy", look: 2 } }, "up");
				pt += dt;
				if (pt > 1.3) { pt = 0; this.emoteArt(EM.purr, 1.6, rand(-4, 4) * S); }
			});
			yield* this.hold(2, "loaf", { head: { eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------ 34. Rache-Blick
	// After the fishing rod is gone, she keeps staring at where it was.
	HE.addEvent({
		id: "rache", n: 34, title: "Rache-Blick", random: false, button: true, anytime: true,
		weight: function () { return 0; },
		tick: function () {
			if (this.rod && this.lure) { this._lastLure = { x: this.lure.x, y: this.lure.y }; this._hadRod = true; return; }
			if (this._hadRod && !this.rod) {
				this._hadRod = false;
				if (this.cfg.events && this.eventAllowed(HE.findEvent("rache")) && chance(0.4)) this._racheT = 3;
			}
			if (this._racheT != null) {
				this._racheT -= this.frameDt || 0.016;
				if (this._racheT <= 0) {
					this._racheT = null;
					if (!this.ev && !this.sleeping && !this.rod) this.startEvent("rache");
				}
			}
		},
		run: function* () {
			const S = this.S, c = this.cat;
			const p = this._lastLure || { x: this.W * 0.5, y: this.H * 0.35 };
			this.lookAt(p.x, Math.min(p.y, c.y - 20 * S));
			c.facing = p.x >= c.x ? 1 : -1;
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "low");
			const T = rand(15, 25);
			yield* this.hold(T, "sit", { head: { eyes: "half" } }, "low", function (e) {
				const k = Math.floor(e / 2.5) % 4;
				this.setPose(k === 2 ? "crouch" : "sit", { head: { eyes: k === 1 ? "open" : "half", ears: k === 3 ? "flat" : "up" } }, "low");
			});
			this.lookNo();
			this.emoteArt(EM.anger, 1.3);
			this.say("Hmpf.", 1.4);
			yield* this.hold(1.4, "sit", { head: { eyes: "half", ears: "flat" } }, "sit");
			yield* this.turn(-c.facing);
			yield* this.walkTo(clamp(c.x + c.facing * 40 * S, this.surfRange(this.surf())[0], this.surfRange(this.surf())[1]), 11 * S);
		}
	});

	// -------------------------------------------------------- 35. Geburtstagsparty
	// On her birthday (config birthday: "MM-DD") she wears a party hat all
	// day; a few times there is cake and it rains confetti.
	const CAKE = [
		["....Y....", "....R....", "....W....", "....W....", "ppppppppp", "jpjpjpjpj", "WWWWWWWWW", "ppppppppp", "WWWWWWWWW"],
		["....a....", "....Y....", "....W....", "....W....", "ppppppppp", "jpjpjpjpj", "WWWWWWWWW", "ppppppppp", "WWWWWWWWW"],
		[".........", ".....X...", "....W....", "....W....", "ppppppppp", "jpjpjpjpj", "WWWWWWWWW", "ppppppppp", "WWWWWWWWW"]
	];
	HE.addEvent({
		id: "geburtstag", n: 35, title: "Geburtstagsparty", anytime: true,
		weight: function (ctx) { return ctx.birthday ? 6 : 0; },
		daily: function (ctx) { return ctx.birthday ? { from: 10, to: 20, chance: 1 } : null; },
		tick: function (dt, ctx) {
			if (!ctx) return;
			if (ctx.birthday && !this.bdayHat) this.bdayHat = this.wear("party", { keep: true, fadeIn: 1 });
			else if (!ctx.birthday && this.bdayHat) { this.killProp(this.bdayHat, 1); this.bdayHat = null; }
		},
		run: function* (ev, ctx) {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 24))) return;
			const hat = this.bdayHat ? null : this.wear("party");
			const dir = c.x < this.W / 2 ? 1 : -1;
			const cake = FX.popIn(this.prop(CAKE, { x: c.x + dir * 15 * S, y: this.floorY }), 0.55);
			cake.update = function (p) { if (p.frame < 2) p.frame = Math.floor(p.t * 6) % 2; };
			yield* this.hold(1.2, "sitFront", { head: { eyes: "wide", look: 2 } }, "up");
			this.confetti(45, 5);
			this.say("Miau! Geburtstag!", 2.2);
			yield* this.hold(3, "sitUp", { paws: "up" }, "zoom", function (e) {
				this.setPose("sitUp", { paws: "up", frame: Math.floor(e / 0.25) % 2, head: { eyes: "happy", look: 2 } }, "zoom");
			});
			// blow out the candle
			c.facing = dir;
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "up");
			yield* this.hold(0.5, "sit", { head: { eyes: "closed", mouth: "meow" } }, "up");
			cake.frame = 2;
			for (let i = 0; i < 2; i++) HE.steam(this, cake.x + 2 * S, cake.y - 9 * S, 8);
			this.emote("heart");
			yield* this.hold(1, "sit", { head: { eyes: "happy" } }, "up");
			yield* this.hold(rand(2, 3), "sitFront", { head: { eyes: "happy", look: 2 } }, "up");
			this.confetti(25, 3);
			this.emote("heart");
			yield* this.hold(2.5, "sitFront", { head: { eyes: "happy", look: 2 } }, "up");
			FX.popOut(this, cake, 0.55);
			if (hat) this.killProp(hat, 1);
			yield* this.hold(0.8, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
		}
	});

	// ----------------------------------------------------------- 36. Weihnachts-Chaos
	// The Christmas tree is decoration for several days (Dec 18 to Jan 6 by
	// default, option xmasTree). She sets it up once (a box drops in, she
	// pushes it into place, the tree springs out, lights on, a bauble) and
	// packs it away again at the end. In between it simply stands there and
	// every other event goes on as usual; now and then she knocks a bauble down.
	function treeRows(lit) {
		const w = 23, h = 34, rows = [];
		const L = lit === true ? "Y" : "y";
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				const cx = x - 11;
				let ch = ".";
				if (y < 3) { if ((y === 1 && Math.abs(cx) <= 1) || (y !== 1 && cx === 0)) ch = "Y"; }
				else if (y < 30) {
					// three tiers
					const tier = y < 12 ? [3, 3, 9] : y < 21 ? [10, 2, 9] : [19, 2, 11];
					const half = Math.min(tier[2], Math.floor((y - tier[0]) * 0.9) + tier[1]);
					if (Math.abs(cx) <= half) {
						ch = (x + y) % 5 === 0 ? "f" : "E";
						if (Math.abs(cx) === half) ch = "F";
						if (y % 4 === 2 && (x * 3 + y) % 7 === 0) ch = lit === "dark" ? "f" : (x + y) % 2 ? L : (lit === true ? "y" : "Y");
						if (y === 9 && cx === -4) ch = "R";
						if (y === 17 && cx === 5) ch = "j";
						if (y === 25 && cx === -6) ch = "u";
					}
				} else if (Math.abs(cx) <= 1) ch = "d";
				else if (y >= 32 && Math.abs(cx) <= 4) ch = "R";
				r += ch;
			}
			rows.push(r);
		}
		return rows;
	}
	const BAUBLE = [".Y.", "nnn", "nin", ".n."];
	const backOut = function (t) { t = clamp(t, 0, 1); const s = 1.9; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };

	HE.prototype.xmasSpot = function () {
		let f = 0.8;
		const tc = this.tree;
		if (tc && tc.X > this.W * 0.6) f = 0.2;
		return clamp(this.W * f, 30 * this.S, this.W - 30 * this.S);
	};
	// instant: the finished tree (after a reload); otherwise a dark, folded one
	HE.prototype.buildXmas = function (instant, x) {
		const S = this.S;
		if (x == null) x = this.xmasSpot();
		const tree = this.prop([treeRows(true), treeRows(false), treeRows("dark")], { x: x, y: this.floorY, layer: "back", keep: true, fadeIn: instant ? 1.5 : 0 });
		if (!instant) { tree.sy = 0.001; tree.frame = 2; }
		this.xmas = { x: x, tree: tree, bauble: null, day: this.evCtx ? this.evCtx.day : null, lit: !!instant, ready: !!instant };
		if (instant) this.hangBauble();
		this.refreshSurfaces();
		return this.xmas;
	};
	HE.prototype.finishXmas = function () {
		const x = this.xmas;
		if (!x) return;
		x.tree.sy = 1;
		x.lit = x.ready = true;
		if (!x.bauble) this.hangBauble();
		this.refreshSurfaces();
	};
	HE.prototype.removeXmas = function (fade) {
		const x = this.xmas;
		if (!x) return;
		this.killProp(x.tree, fade);
		if (x.bauble) this.killProp(x.bauble, fade);
		this.xmas = null;
		this.refreshSurfaces();
	};
	HE.prototype.hangBauble = function () {
		const x = this.xmas, S = this.S;
		x.bauble = this.prop(BAUBLE, { x: x.x + 7 * S, y: this.floorY - 19 * S, ay: 0, layer: "back", keep: true, fadeIn: 1 });
	};
	// a box she pushes along the floor in front of her
	const pushBox = function* (self, box, toX, dir) {
		const S = self.S, c = self.cat;
		if (!(yield* self.goTo("floor", box.x - dir * 17 * S, 15 * S))) return false;
		c.facing = dir;
		yield* self.hold(0.4, "crouch", { head: { eyes: "open" } }, "low");
		self.walkOpts = { low: 3 };
		box.update = function () { box.x = c.x + c.facing * 17 * S; };
		const ok = yield* self.goTo("floor", toX - dir * 17 * S, 10 * S);
		box.update = null;
		self.walkOpts = null;
		return ok;
	};

	HE.addDecor({
		id: "xmas", setup: "baum", teardown: "baumab", event: "weihnachten",
		active: function (ctx) { return ctx.xmasTree; },
		build: function () { this.buildXmas(true); }
	});

	HE.addEvent({
		id: "baum", title: "Weihnachtsbaum aufstellen", seasonal: true, random: false,
		run: function* (ev, ctx) {
			const S = this.S, c = this.cat;
			if (!ctx.xmasTree) this.decorForced.xmas = true; // started by hand
			if (this.xmas) { this.finishXmas(); this.setDecor("xmas", true); return; }
			const self = this;
			ev.undo.push(function () {
				if (self.xmas && !self.xmas.ready) { self.finishXmas(); self.setDecor("xmas", true); }
			});
			if (c.surf !== "floor") { if (!(yield* this.goTo("floor", c.x, 18 * S))) return; }
			const r = this.surfRange(this.surfaces.floor);
			const tx = this.xmasSpot();
			const dir = tx >= c.x ? 1 : -1;
			// a box drops in next to her
			const bx = clamp(Math.abs(tx - c.x) > 70 * S ? tx - dir * 40 * S : c.x + dir * 30 * S, r[0] + 20 * S, r[1] - 20 * S);
			const box = HE.makeBox(this, bx);
			let landed = false;
			box.onLand = function () { landed = true; };
			this.lookAt(box);
			yield* this.hold(0.4, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (!landed && w < 4) w += yield;
			this.emote("bang");
			yield* this.hold(1, "crouch", { head: { eyes: "wide" } }, "low");
			// push it to its place
			if (Math.abs(tx - box.x) > 4 * S && !(yield* pushBox(this, box, tx, tx >= box.x ? 1 : -1))) return;
			const side = c.x < box.x ? -1 : 1;
			c.facing = -side;
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "up");
			for (let i = 0; i < 2; i++) {
				yield* this.hold(0.16, "sit", { paw: "high", head: { eyes: "wide" } }, "up");
				yield* this.hold(0.3, "sit", { head: { eyes: "wide" } }, "up");
			}
			// the tree springs out of the box
			const x = this.buildXmas(false, box.x);
			this.emote("bang");
			this.lookAt(x.tree);
			yield* this.hold(1.1, "crouch", { head: { eyes: "wide" } }, "back", function (e) { x.tree.sy = Math.max(0.001, backOut(e / 1.1)); });
			x.tree.sy = 1;
			this.killProp(box, 0.6);
			x.ready = true;
			this.refreshSurfaces();
			yield* this.hold(1, "sit", { head: { eyes: "wide" } }, "up");
			// lights on
			yield* this.hold(0.6, "sitUp", { paws: "up", head: { eyes: "open" } }, "up");
			x.lit = true;
			this.emoteArt(EM.spark, 1.2, 0);
			yield* this.hold(1.2, "sitUp", { paws: "hold", head: { eyes: "happy" } }, "up");
			// and a bauble
			this.hangBauble();
			x.day = ctx.day;
			this.lookAt(x.bauble);
			yield* this.hold(1.2, "sit", { head: { eyes: "happy" } }, "up");
			this.emote("heart");
			yield* this.hold(1.5, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			this.lookNo();
			this.setDecor("xmas", true);
		}
	});

	HE.addEvent({
		id: "baumab", title: "Weihnachtsbaum abbauen", seasonal: true, random: false,
		run: function* (ev, ctx) {
			const S = this.S, c = this.cat;
			this.decorForced.xmas = false;
			const x = this.xmas;
			if (!x) { this.setDecor("xmas", false); return; }
			x.packing = true;
			const self = this;
			ev.undo.push(function () { if (self.xmas) self.removeXmas(1); self.setDecor("xmas", false); });
			const r = this.surfRange(this.surfaces.floor);
			const side = x.x > (r[0] + r[1]) / 2 ? -1 : 1;
			if (!(yield* this.goTo("floor", x.x + side * 24 * S, 15 * S))) return;
			c.facing = -side;
			this.lookAt(x.tree);
			yield* this.hold(1, "sit", { head: { eyes: "open" } }, "sit");
			this.emoteArt(EM.dots, 1.4);
			yield* this.hold(1.6, "sit", { head: { eyes: "half" } }, "low");
			if (x.bauble) {
				yield* this.hold(0.5, "sitUp", { paws: "up", head: { eyes: "open" } }, "up");
				this.killProp(x.bauble, 0.4);
				x.bauble = null;
				yield* this.hold(0.4, "sitUp", { paws: "hold", head: { eyes: "open" } }, "up");
			}
			x.lit = false;
			yield* this.hold(0.8, "sit", { head: { eyes: "half" } }, "low");
			// the box comes back and the tree folds into it
			const box = HE.makeBox(this, x.x);
			let landed = false;
			box.onLand = function () { landed = true; };
			let w = 0;
			while (!landed && w < 4) w += yield;
			x.ready = false;
			this.refreshSurfaces();
			yield* this.hold(0.8, "crouch", { head: { eyes: "wide" } }, "back", function (e) { const t = clamp(e / 0.8, 0, 1); x.tree.sy = Math.max(0.001, 1 + 0.06 * Math.sin(t * 3) - t * t * 1.06); });
			this.removeXmas();
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
			// push the box out of the picture (she stays inside)
			const dir = box.x < this.W / 2 ? -1 : 1;
			const edge = dir < 0 ? r[0] + 17 * S : r[1] - 17 * S;
			if (Math.abs(edge - box.x) > 4 * S) yield* pushBox(this, box, edge, dir);
			c.facing = dir;
			yield* this.hold(0.3, "sit", { paw: "high", head: { eyes: "open" } }, "up");
			this.setPose("sit", { head: { eyes: "open" } }, "up");
			const W = this.W;
			box.update = function (p, dt) { p.x += dir * 90 * S / 4 * dt; if (p.x < -40 * S || p.x > W + 40 * S) this.killProp(p); };
			this.lookAt(box);
			yield* this.hold(1.6, "sit", { head: { eyes: "open" } }, "sit");
			this.lookNo();
			this.emote("heart");
			yield* this.hold(1, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			this.setDecor("xmas", false);
		}
	});

	HE.addEvent({
		id: "weihnachten", n: 36, title: "Weihnachts-Chaos", seasonal: true,
		weight: function () { return this.xmas && this.xmas.ready && this.xmas.bauble ? 1.2 : 0; },
		tick: function () {
			const x = this.xmas;
			if (!x) return;
			x.tree.frame = x.lit ? Math.floor(this.t / 0.7) % 2 : 2;
			// a new bauble the next day
			if (x.ready && x.lit && !x.packing && !x.bauble && x.day && this.evCtx && x.day !== this.evCtx.day) this.hangBauble();
		},
		surfaces: function (surfaces) {
			const x = this.xmas;
			if (!x || !x.ready) return;
			const S = this.S;
			const y = this.floorY - 17 * S;
			surfaces["xmas"] = { id: "xmas", el: "xmas", xmas: true, x1: x.x - 10 * S, x2: x.x + 10 * S, y: y, left: x.x - 10 * S, right: x.x + 10 * S, top: y, bottom: this.floorY };
		},
		run: function* (ev, ctx) {
			const S = this.S, c = this.cat;
			// started by hand without a tree: set it up first
			if (!this.xmas || !this.xmas.ready) yield* HE.findEvent("baum").run.call(this, ev, ctx);
			const x = this.xmas;
			if (!x || !x.ready) return;
			if (!x.bauble) this.hangBauble();
			this.lookAt(x.bauble);
			if (!(yield* this.goTo("floor", clamp(x.x + (c.x < x.x ? -1 : 1) * 24 * S, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]), 15 * S))) return;
			c.facing = x.x > c.x ? 1 : -1;
			yield* this.hold(1.4, "sit", { head: { eyes: "wide" } }, "low");
			yield* this.hold(0.8, "crouch", { head: { eyes: "wide" } }, "low", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide" } }, "low");
			});
			if (!(yield* this.goTo("xmas", x.x, 20 * S))) return;
			// the tree sways
			x.tree.update = function (p) { p.rot = Math.sin(p.t * 9) * 3 * Math.max(0, 1 - (p.t - x.sway0) / 2.5); };
			x.sway0 = x.tree.t;
			const b = x.bauble;
			c.facing = b.x > c.x ? 1 : -1;
			yield* this.hold(0.6, "sit", { head: { eyes: "wide" } }, "low");
			b.update = function (p, dt) {
				p.va = (p.va || 0) + (-p.rot * 70 - p.va * 2.5) * dt;
				p.rot += p.va * dt;
			};
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.14, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
				b.va = (b.va || 0) + (i % 2 ? -1 : 1) * 260;
				yield* this.hold(0.32, "sit", { head: { eyes: "wide" } }, "low");
			}
			// off it goes
			this.killProp(b);
			x.bauble = null;
			x.day = this.eventCtx().day;
			const toy = this.makeToy("bauble", BAUBLE, { x: b.x, y: b.y + 3 * S, vx: c.facing * rand(60, 120) * S / 4, vy: -rand(80, 160) * S / 4, life: 600, bounce: 0.4, boring: 30 });
			toy.surf = null;
			x.sway0 = x.tree.t;
			this.lookAt(toy);
			yield* this.hold(1.6, "eat", { dip: 1, head: { eyes: "wide" } }, "up");
			this.emote("heart");
			yield* this.hold(1.2, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			yield* this.goTo("floor", clamp(toy.x + 14 * S, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]), 16 * S);
			this.lookNo();
		}
	});

	// ----------------------------------------------------------- 37. Ostereier-Suche
	// At Easter she hides colorful eggs on the modules and in the corners.
	const EGGS = ["R", "n", "Y", "f", "u"].map(function (c) { return [".cc.".replace(/c/g, c), "cWcc".replace(/c/g, c), "cccc".replace(/c/g, c), ".cc.".replace(/c/g, c)]; });
	const BASKET = ["..dddddddd..", ".d........d.", "d..........d", "dddddddddddd", "dUdUdUdUdUdd", ".dUdUdUdUdd.", "..dddddddd.."];
	HE.addEvent({
		id: "ostern", n: 37, title: "Ostereier-Suche", seasonal: true,
		weight: function (ctx) { return ctx.easter ? 6 : 0; },
		daily: function (ctx) { return ctx.easter ? { from: 9, to: 12, chance: 1 } : null; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 0))) return;
			const fr = this.surfRange(this.surfaces.floor);
			const bx = c.x < this.W / 2 ? fr[0] + 6 * S : fr[1] - 6 * S;
			const basket = FX.popIn(this.prop(BASKET, { x: bx, y: this.floorY, layer: "front" }), 0.5);
			const n = 3 + (chance(0.5) ? 1 : 0);
			const eggs = [];
			yield* this.hold(0.4, "stand", { head: { eyes: "wide" } }, "up");
			// the eggs hop out of the basket one after the other
			for (let i = 0; i < n; i++) {
				const egg = FX.toyIn(this.makeToy("egg", EGGS[i % EGGS.length], { x: bx, y: this.floorY - 6 * S, vx: (i - (n - 1) / 2) * 25 * S / 4 * (bx < this.W / 2 ? 1 : -1) + (bx < this.W / 2 ? 20 : -20) * S / 4, vy: -rand(150, 200) * S / 4, life: 7200, bounce: 0.3 }), 0.2);
				egg.surf = null;
				eggs.push(egg);
				yield* this.hold(0.25, "stand", { head: { eyes: "wide" } }, "up");
			}
			this.emote("bang");
			for (let i = 0; i < eggs.length; i++) {
				const egg = eggs[i];
				if (egg.dead) continue;
				const side = c.x < egg.x ? -1 : 1;
				if (!(yield* this.goTo("floor", clamp(egg.x + side * 12 * S, fr[0], fr[1]), 18 * S))) break;
				c.facing = -side;
				yield* this.hold(0.3, "eat", { head: { eyes: "open" } }, "up");
				this.grabToy(egg);
				yield* this.hold(0.2, "stand", { head: { eyes: "happy" } }, "up");
				const dest = this.carryTarget(egg);
				if (dest) yield* this.goTo(dest.surf, dest.x, 20 * S);
				yield* this.hold(0.25, "eat", { head: { eyes: "open" } }, "up");
				this.releaseCarried(false);
				egg.boring = 1e5; egg.life = 7200;
				yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			}
			FX.popOut(this, basket, 0.5);
			this.emote("heart");
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ----------------------------------------------------- 38. Gespenster-Halloween
	// At Halloween she wears a bed sheet with eye holes and floats for a bit.
	// a bed sheet over her whole body: two floating frames and the heap it leaves
	function sheetRows(frame) {
		const w = 26, h = 24, rows = [];
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				const dx = (x - 12.5) / 12.5;
				let ch = ".";
				if (frame === 2) {
					// the heap on the floor
					const top = 17 + Math.round(Math.abs(dx) * 4 + Math.sin(x * 0.9) * 0.7);
					if (y >= top) ch = y === top ? "x" : "X";
				} else {
					const top = 2 + Math.round(dx * dx * 9);
					const hem = h - 1 - ((x + frame * 2) % 5 < 2 ? 1 : 0);
					if (y >= top && y <= hem) ch = "X";
					if (y === hem && (x + frame) % 3 === 0) ch = "x";
					// eye holes with her green eyes
					if ((y === 8 || y === 9) && (x === 16 || x === 17 || x === 21 || x === 22)) ch = y === 8 && (x === 17 || x === 22) ? "E" : "k";
				}
				r += ch;
			}
			rows.push(r);
		}
		return rows;
	}
	const SHEET = [sheetRows(0), sheetRows(1), sheetRows(2)];
	HE.addEvent({
		id: "halloween", n: 38, title: "Gespenster-Halloween", seasonal: true,
		weight: function (ctx) { return ctx.halloween ? 6 : 0; },
		daily: function (ctx) { return ctx.halloween ? { from: 17, to: 21, chance: 1 } : null; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 20))) return;
			yield* this.hold(0.6, "stand", { head: { eyes: "open" } }, "up");
			const y0 = c.y - 60 * S;
			const sheet = this.prop(SHEET, { x: c.x, y: y0, op: 0.95, fadeIn: 0.5 });
			sheet.flip = c.facing;
			this.lookAt(c.x, y0 - 12 * S);
			let on = false, lift = 0;
			sheet.update = function (p, dt) {
				if (!on) {
					// it sails down, swaying a little, and settles over her
					const u = Math.min(1, p.t / 1.3);
					p.y = lerp(y0, c.y + 1, u * u);
					p.x = c.x + Math.sin(p.t * 5) * 3 * S * (1 - u);
					p.rot = Math.sin(p.t * 5 + 1) * 8 * (1 - u);
					p.frame = Math.floor(p.t * 4) % 2;
					if (u >= 1) { on = true; p.rot = 0; p.sy = 0.85; this.catEl.style.visibility = "hidden"; this.lookNo(); }
					return;
				}
				if (p.sy < 1 && !p.heap && !p.slip) p.sy = Math.min(1, p.sy + dt * 1.2);
				if (p.heap) return;
				p.x = c.x; p.flip = c.facing;
				p.y = c.y + 1 - lift + Math.sin(p.t * 3) * (lift > 0 ? 1.5 * S : 0);
				p.frame = Math.floor(p.t * 4) % 2;
			};
			let w = 0;
			while (!on && w < 3) w += yield;
			yield* this.hold(0.8, "stand", {}, "up");
			this.say("Buuuuh!", 2);
			// float up a little, drift along, come down again
			const r = this.surfRange(this.surfaces.floor);
			const tx = clamp(c.x + (chance(0.5) ? 1 : -1) * rand(40, 80) * S, r[0], r[1]);
			const x0 = c.x;
			yield* this.hold(4, "stand", {}, "up", function (e) {
				const t = e / 4;
				lift = Math.sin(Math.PI * t) * 10 * S;
				c.x = lerp(x0, tx, ease(t));
				if (Math.abs(tx - x0) > 1) c.facing = tx > x0 ? 1 : -1;
			});
			lift = 0;
			this.say("Buuuh ...", 1.5);
			yield* this.hold(1.6, "stand", {}, "up");
			// the sheet slips off: it sinks down around her, then lies in a heap
			sheet.slip = true;
			this.catEl.style.visibility = "";
			this.setPose("stand", { head: { eyes: "closed" } }, "up");
			yield* this.hold(0.5, "stand", { head: { eyes: "closed" } }, "up", function (e) { sheet.sy = lerp(1, 0.35, ease(e / 0.5)); sheet.sx = lerp(1, 1.12, ease(e / 0.5)); });
			sheet.heap = true; sheet.frame = 2; sheet.y = c.y + 1; sheet.sy = 1; sheet.sx = 1;
			yield* this.hold(0.6, "sitFront", { head: { eyes: "wide", look: 2 } }, "sit");
			this.emote("what");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
			this.killProp(sheet, 2);
			yield* this.hold(1.2, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
		}
	});

	// --------------------------------------------------------- 39. Schreck-Sprung
	// A cucumber appears behind her. She turns around ... and jumps straight
	// up in the air.
	const GURKE = [".EEEEEEEEEE.", "EfEEEfEEEfEE", "EEEfEEEfEEEf", ".EEEEEEEEEE."];
	HE.addEvent({
		id: "gurke", n: 39, title: "Schreck-Sprung",
		run: function* () {
			const S = this.S, c = this.cat;
			const r = this.surfRange(this.surf());
			let dir = c.facing;
			if (c.x - dir * 16 * S < r[0] - 4 * S || c.x - dir * 16 * S > r[1] + 4 * S) dir = -dir;
			c.facing = dir;
			yield* this.hold(rand(1.5, 2.5), "sit", { head: { look: 1, eyes: "half" } }, "sit");
			const gx = c.x - dir * 17 * S;
			const g = this.prop(GURKE, { x: gx, y: this.surf().y, fadeIn: 1.5 });
			yield* this.hold(rand(2, 3), "sit", { head: { look: 1, eyes: "half" } }, "sit");
			// a look back ...
			yield* this.hold(0.5, "sit", { head: { turn: -1, eyes: "open" } }, "sit");
			yield* this.hold(0.35, "sit", { head: { turn: -2, eyes: "wide" } }, "puff");
			// AAAH
			this.emote("bang");
			c.sy = 0.85;
			yield* this.jumpArc(c.surf, c.x + dir * 6 * S, { noCrouch: true, apex: Math.min(this.J.up * 0.6, 40 * S), T: 0.6, head: { eyes: "wide", ears: "flat" } });
			c.facing = -dir;
			c.sy = 1.08;
			this.emoteArt(EM.hiss, 1.2);
			yield* this.hold(1.6, "arch", { head: { eyes: "wide", ears: "flat", mouth: "meow" } }, "puff");
			yield* this.hold(1.2, "crouch", { head: { eyes: "wide", ears: "flat" } }, "puff");
			// very carefully closer ... a sniff ... a tap
			const gr = this.surfRange(this.surf());
			this.walkOpts = { low: 3 };
			yield* this.walkTo(clamp(g.x + dir * 14 * S, gr[0], gr[1]), 5 * S);
			this.walkOpts = null;
			c.facing = g.x > c.x ? 1 : -1;
			this.lookAt(g);
			yield* this.hold(0.8, "stand", { low: 2, headDx: 1, headDy: 3, head: { eyes: "wide", ears: "flat" } }, "low");
			yield* this.hold(0.4, "sit", { head: { eyes: "wide" } }, "low");
			yield* this.hold(0.16, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
			const gdir = c.facing;
			const gs = this.surf();
			g.update = function (p, dt) {
				p.u = (p.u || 0) + dt;
				p.x = clamp(p.x + gdir * Math.max(0, 20 - p.u * 18) * S * dt, gs.x1 + 6 * S, gs.x2 - 6 * S);
				p.rot = gdir * p.u * 120;
			};
			FX.popOut(this, g, 1.2);
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "sit");
			this.lookNo();
			this.say("Hmpf.", 1.2);
			yield* this.hold(1.2, "sit", { head: { eyes: "half" } }, "sit");
			yield* this.bGroom();
		}
	});

	// ------------------------------------------------------------ 40. Feierabend
	// In the evening she pulls a little blanket over herself, the lights dim
	// for a moment, and she sleeps under it.
	const BLANKET = [
		"..RRrRRrRRrRRrRR..",
		".RRRrRRrRRrRRrRRR.",
		"rrrrrrrrrrrrrrrrrr",
		"RRRrRRrRRrRRrRRrRR",
		"RRRrRRrRRrRRrRRrRR",
		"rrrrrrrrrrrrrrrrrr",
		"RRRrRRrRRrRRrRRrRR",
		"RRRrRRrRRrRRrRRrRR",
		".WWWWWWWWWWWWWWWW."
	];
	HE.addEvent({
		id: "feierabend", n: 40, title: "Feierabend", anytime: true,
		weight: function (ctx) { return ctx.hour >= 20 && ctx.hour < 23 ? 2 : 0; },
		daily: function (ctx) { return { from: 20, to: 22.5, chance: 0.5 }; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (chance(0.6)) { const sp = this.raisedSpot(); if (sp) yield* this.goTo(sp.surf, sp.x, 13 * S); }
			yield* this.hold(0.8, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
			yield* this.yawn();
			yield* this.hold(1, "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.hold(1.2, "curl", { head: { eyes: "closed", ears: "up" } }, "sit");
			// the blanket slides up over her
			const bl = this.wear("blanket", { rows: BLANKET, ax: 0, ay: 0, at: [10, 15], fadeIn: 0.4 });
			let e0 = 0;
			yield* this.hold(1.2, "curl", { head: { eyes: "closed", ears: "up" } }, "sit", function (e) { bl.at = [lerp(10, 2, ease(e / 1.2)), lerp(17, 14.5, ease(e / 1.2))]; e0 = e; });
			this.dim(0.5, 1.5);
			this.sleeping = true;
			let zz = 0, lit = false;
			const dur = rand(90, 240) * this.cfg.sleepiness;
			yield* this.hold(dur, "curl", { head: { eyes: "closed", ears: "up" } }, "sit", function (e, dt) {
				if (!lit && e > 6) { lit = true; this.dim(0, 3); }
				zz += dt;
				if (zz > 3.5) { zz = 0; this.emote("zzz"); }
			});
			this.sleeping = false;
			this.dim(0, 1);
			yield* this.hold(1, "curl", { head: { eyes: "half" } }, "sit");
			// blanket off
			yield* this.hold(0.8, "loaf", { head: { eyes: "half" } }, "sit", function (e) { bl.at = [lerp(2, -6, ease(e / 0.8)), 14.5]; bl.op = 1 - e / 0.8; });
			this.killProp(bl);
			yield* this.hold(0.4, "loaf", { head: { eyes: "open" } }, "sit");
			yield* this.stretch();
		}
	});
})(window);

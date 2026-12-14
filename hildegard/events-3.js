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
			const cake = this.prop(CAKE, { x: c.x + dir * 15 * S, y: this.floorY });
			cake.update = function (p) { if (p.frame < 2) p.frame = Math.floor(p.t * 6) % 2; };
			// Meow Prime brings the cake and the party hat
			yield* this.deliver(cake, { pose: "sitFront", opts: { head: { eyes: "wide", look: 2 } }, tail: "up" });
			if (hat) yield* this.deliverWear(hat);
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
	// The Christmas tree is decoration for several days (Dec 14 to Jan 6 by
	// default, option xmasTree). She sets it up once (a box is delivered, she
	// pushes it into place, the tree springs out, lights on, the baubles) and
	// packs it away again at the end. In between every other event goes on.
	// Tapping the tree knocks one bauble off (she may chase it), and now and
	// then she bats one down herself. Once the last bauble is gone the tree
	// wobbles and topples over; she gets a fright, clears it away, orders a
	// new one from Meow Prime on her tablet and sets it up again (only while
	// it is Christmas time, otherwise the fallen tree is simply packed away).
	// Which baubles are gone and whether the tree lies on the floor is kept
	// in localStorage, so a reload shows the same tree.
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
					}
				} else if (Math.abs(cx) <= 1) ch = "d";
				else if (y >= 32 && Math.abs(cx) <= 4) ch = "R";
				r += ch;
			}
			rows.push(r);
		}
		return rows;
	}
	const TREE_H = 34;
	// where the baubles hang: [x from the middle, row of the cap] in tree pixels
	const SLOTS = [[-4, 7], [4, 6], [0, 12], [-6, 15], [5, 16], [-2, 20], [-6, 24], [5, 23], [1, 26]];
	const BCOL = ["R", "n", "Y", "j", "u", "a", "n", "R", "j"];
	const baubleRows = function (i) { const c = BCOL[i % BCOL.length]; return [".S.", "i" + c + c, c + c + c, "." + c + "."]; };
	const TABLET = [
		["kkkkkkkkkkk", "kAAAAEAAAAk", "kAAAEEEAAAk", "kAAEEEEEAAk", "kAAAAdAAAAk", "kkkkkkkkkkk"],
		["kkkkkkkkkkk", "kAAAAAAAFAk", "kAAAAAAFAAk", "kAFAAAFAAAk", "kAAFAFAAAAk", "kkkkkkkkkkk"]
	];
	const backOut = function (t) { t = clamp(t, 0, 1); const s = 1.9; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
	const dust = function (self, x, y, n, dir, size) { if (HE.anim20 && HE.anim20.dust) HE.anim20.dust(self, x, y, n, dir, size); };

	const XKEY = "MMM-Hildegard.xmas";
	const loadX = function () { try { return JSON.parse(root.localStorage.getItem(XKEY) || "null") || {}; } catch (e) { return {}; } };
	HE.prototype.saveXmas = function () {
		const x = this.xmas;
		const st = x ? { gone: [], fallen: x.fallen ? 1 : 0, day: x.day } : {};
		if (x) x.baubles.forEach(function (b, i) { if (!b) st.gone.push(i); });
		try { root.localStorage.setItem(XKEY, JSON.stringify(st)); } catch (e) { /* ignore */ }
	};

	HE.prototype.xmasSpot = function () {
		let f = 0.8;
		const tc = this.tree;
		if (tc && tc.X > this.W * 0.6) f = 0.2;
		return clamp(this.W * f, 30 * this.S, this.W - 30 * this.S);
	};
	// instant: the finished tree (after a reload); otherwise a dark, folded one
	HE.prototype.buildXmas = function (instant, x) {
		if (x == null) x = this.xmasSpot();
		if (this.xmas) this.removeXmas(0.5);
		const st = instant ? loadX() : {};
		const tree = this.prop([treeRows(true), treeRows(false), treeRows("dark")], { x: x, y: this.floorY, layer: "back", keep: true, fadeIn: instant ? 1.5 : 0 });
		if (!instant) { tree.sy = 0.001; tree.frame = 2; }
		const xm = this.xmas = {
			x: x, tree: tree, baubles: SLOTS.map(function () { return null; }), dir: x > this.W / 2 ? -1 : 1,
			day: st.day || (this.evCtx ? this.evCtx.day : null), lit: !!instant, ready: !!instant
		};
		if (instant && st.fallen) {
			// it was lying on the floor when the page reloaded
			xm.fallen = xm.down = true; xm.downT = 0;
			xm.lit = xm.ready = false;
			tree.rot = xm.dir * 90;
			tree.y = this.floorY - 11 * this.S;
		} else if (instant) this.hangBaubles(st.gone || [], true);
		this.refreshSurfaces();
		return xm;
	};
	HE.prototype.finishXmas = function () {
		const x = this.xmas;
		if (!x) return;
		x.tree.sy = 1;
		x.lit = x.ready = true;
		if (!x.baubles.some(Boolean)) this.hangBaubles([], true);
		this.saveXmas();
		this.refreshSurfaces();
	};
	HE.prototype.removeXmas = function (fade) {
		const x = this.xmas;
		if (!x) return;
		const self = this;
		this.killProp(x.tree, fade);
		x.baubles.forEach(function (b) { if (b) self.killProp(b, fade); });
		this.xmas = null;
		this.refreshSurfaces();
	};
	// hang all baubles except the ones in gone; instant: fade in, else one
	// after the other springs onto the branches
	HE.prototype.hangBaubles = function (gone, instant) {
		const x = this.xmas;
		for (let i = 0; i < SLOTS.length; i++) {
			if (x.baubles[i] || gone.indexOf(i) >= 0) continue;
			const b = this.prop(baubleRows(i), { x: x.x, y: this.floorY, ay: 0, layer: "back", keep: true, fadeIn: instant ? 1 : 0 });
			b.sw = 0; b.va = 0;
			if (!instant) FX.popIn(b, 0.35, i * 0.18);
			x.baubles[i] = b;
		}
		this.placeBaubles(0);
	};
	// baubles follow the tree (its spring, sway and fall) and swing a little
	HE.prototype.placeBaubles = function (dt) {
		const x = this.xmas, S = this.S, tr = x.tree;
		const th = (tr.rot || 0) * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
		for (let i = 0; i < SLOTS.length; i++) {
			const b = x.baubles[i];
			if (!b) continue;
			const dx = SLOTS[i][0] * S, dy = (SLOTS[i][1] - TREE_H) * S * tr.sy;
			b.x = tr.x + dx * cs - dy * sn;
			b.y = tr.y + dx * sn + dy * cs;
			if (dt) { b.va += (-b.sw * 70 - b.va * 2.5) * dt; b.sw += b.va * dt; }
			b.rot = (tr.rot || 0) + b.sw;
		}
	};
	// the tree sways (a = degrees)
	HE.prototype.shakeXmas = function (a) {
		const x = this.xmas;
		if (!x) return;
		x.shake = { t: 0, a: a || 3 };
		const self = this;
		x.baubles.forEach(function (b) { if (b) b.va += rand(-1, 1) * 120 * (a || 3) / 3; });
	};
	// bauble i falls off and becomes a toy that rolls along the floor
	HE.prototype.dropBauble = function (i, push) {
		const x = this.xmas, S = this.S;
		const b = x.baubles[i];
		if (!b) return null;
		x.baubles[i] = null;
		this.killProp(b);
		const toy = this.makeToy("bauble", baubleRows(i), {
			x: b.x, y: b.y + 4 * S, vx: push * rand(50, 120) * S / 4, vy: -rand(40, 130) * S / 4,
			life: rand(45, 70), bounce: 0.45, boring: 0, roll: true
		});
		toy.surf = null;
		toy.onCatch = function (cat) {
			toy.vx = cat.cat.facing * rand(160, 320) * S / 4;
			toy.vy = -rand(80, 200) * S / 4;
			toy.surf = null;
		};
		if (!x.baubles.some(Boolean)) { x.fallen = true; x.shake = null; x.topple = { t: 0, ang: 0, w: 0 }; }
		this.saveXmas();
		return toy;
	};
	// a tap on the tree knocks the bauble nearest to the finger off
	HE.prototype.tapXmas = function (px, py) {
		const x = this.xmas, S = this.S;
		if (!x || !x.ready || x.packing || x.fallen) return false;
		if (Math.abs(px - x.x) > 12 * S || py < this.floorY - (TREE_H + 2) * S || py > this.floorY + 2 * S) return false;
		let best = -1, bd = Infinity;
		x.baubles.forEach(function (b, i) {
			if (!b) return;
			const d = Math.hypot(b.x - px, b.y + 2 * S - py);
			if (d < bd) { bd = d; best = i; }
		});
		// right on her: a tap that is not on a bauble pets her instead
		const c = this.cat;
		if (bd > 5 * S && this.cfg.petting && Math.abs(px - c.x) < 14 * S && py < c.y + 3 * S && py > c.y - 22 * S) return false;
		this.shakeXmas(2.5);
		if (best < 0) return true;
		const sx = SLOTS[best][0];
		const toy = this.dropBauble(best, sx ? Math.sign(sx) : (chance(0.5) ? 1 : -1));
		// she comes running (not while asleep, and not out of an event)
		if (toy && !x.fallen && !this.sleeping && this.cat.mode === "ground" && !this.eventBusy() && chance(0.75)) {
			this.wakeRequest = true;
			this.interrupt(this.bPlay(toy), "play bauble");
		}
		return true;
	};

	// a box she pushes along the floor in front of her
	const pushBox = function* (self, box, toX, dir) {
		const S = self.S, c = self.cat;
		const gap = (HE.boxArt && HE.boxArt.w ? HE.boxArt.w / 2 + 1 : 17) * S;
		if (!(yield* self.goTo("floor", box.x - dir * gap, 15 * S))) return false;
		c.facing = dir;
		yield* self.hold(0.4, "crouch", { head: { eyes: "open" } }, "low");
		self.walkOpts = { low: 3 };
		box.update = function () { box.x = c.x + c.facing * gap; };
		const ok = yield* self.goTo("floor", toX - dir * gap, 10 * S);
		box.update = null;
		self.walkOpts = null;
		return ok;
	};

	HE.addDecor({
		id: "xmas", setup: "baum", teardown: "baumab", event: "weihnachten",
		active: function (ctx) { return ctx.xmasTree; },
		// after a restart of the mirror she sets the tree up again with the
		// whole animation (Marc's wish) instead of it just standing there
		build: function () {
			this.removeXmas();
			delete this.decorUp.xmas;
			this.decorRestart = true;
			try { root.localStorage.removeItem(XKEY); } catch (e) { /* ignore */ }
		}
	});

	HE.addEvent({
		id: "baum", title: "Weihnachtsbaum aufstellen", seasonal: true, random: false,
		run: function* (ev, ctx) {
			const S = this.S, c = this.cat;
			if (!ctx.xmasTree) this.decorForced.xmas = true; // started by hand
			if (this.xmas && !this.xmas.fallen) { this.finishXmas(); this.setDecor("xmas", true); return; }
			if (this.xmas) this.removeXmas(1);
			const self = this;
			ev.undo.push(function () {
				if (self.xmas && !self.xmas.ready && !self.xmas.fallen) { self.finishXmas(); self.setDecor("xmas", true); }
			});
			if (c.surf !== "floor") { if (!(yield* this.goTo("floor", c.x, 18 * S))) return; }
			const r = this.surfRange(this.surfaces.floor);
			const tx = this.xmasSpot();
			const dir = tx >= c.x ? 1 : -1;
			// a box is delivered next to her
			const bx = clamp(Math.abs(tx - c.x) > 70 * S ? tx - dir * 40 * S : c.x + dir * 30 * S, r[0] + 20 * S, r[1] - 20 * S);
			const box = HE.makeBox(this, bx);
			let landed = false;
			box.onLand = function () { landed = true; };
			this.lookAt(box);
			yield* this.hold(0.4, "stand", { head: { eyes: "wide" } }, "up");
			let w = 0;
			while (!landed && w < 15) w += yield;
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
			// and the baubles, one after the other
			this.hangBaubles([], false);
			x.day = ctx.day;
			this.saveXmas();
			this.lookAt(x.baubles[2]);
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.18, "sitUp", { paws: "up", head: { eyes: "open" } }, "up");
				yield* this.hold(0.4, "sitUp", { paws: "hold", head: { eyes: "happy" } }, "up");
			}
			yield* this.hold(0.6, "sit", { head: { eyes: "happy" } }, "up");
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
			if (!x) { this.setDecor("xmas", false); this.saveXmas(); return; }
			x.packing = true;
			const self = this;
			ev.undo.push(function () { if (self.xmas) self.removeXmas(1); self.setDecor("xmas", false); self.saveXmas(); });
			const r = this.surfRange(this.surfaces.floor);
			const side = x.x > (r[0] + r[1]) / 2 ? -1 : 1;
			if (x.fallen) {
				// it lies on the floor anyway: she sighs and it is cleared away
				if (!(yield* this.goTo("floor", clamp(x.x - x.dir * 16 * S, r[0], r[1]), 15 * S))) return;
				c.facing = x.dir;
				this.lookAt(x.tree);
				this.emoteArt(EM.dots, 1.4);
				yield* this.hold(1.6, "sit", { head: { eyes: "half" } }, "low");
				for (let i = 0; i < 3; i++) dust(this, x.x + x.dir * (8 + i * 10) * S, this.floorY, 2, 0, 1);
				this.removeXmas(1.4);
				yield* this.hold(1.6, "sit", { head: { eyes: "open" } }, "sit");
				this.lookNo();
				this.setDecor("xmas", false);
				this.saveXmas();
				return;
			}
			if (!(yield* this.goTo("floor", x.x + side * 24 * S, 15 * S))) return;
			c.facing = -side;
			this.lookAt(x.tree);
			yield* this.hold(1, "sit", { head: { eyes: "open" } }, "sit");
			this.emoteArt(EM.dots, 1.4);
			yield* this.hold(1.6, "sit", { head: { eyes: "half" } }, "low");
			if (x.baubles.some(Boolean)) {
				yield* this.hold(0.5, "sitUp", { paws: "up", head: { eyes: "open" } }, "up");
				for (let i = 0; i < x.baubles.length; i++) {
					if (!x.baubles[i]) continue;
					this.killProp(x.baubles[i], 0.4);
					x.baubles[i] = null;
					yield* this.hold(0.12, "sitUp", { paws: i % 2 ? "up" : "hold", head: { eyes: "open" } }, "up");
				}
				yield* this.hold(0.4, "sitUp", { paws: "hold", head: { eyes: "open" } }, "up");
			}
			x.lit = false;
			yield* this.hold(0.8, "sit", { head: { eyes: "half" } }, "low");
			// the box comes back and the tree folds into it
			const box = HE.makeBox(this, x.x);
			let landed = false;
			box.onLand = function () { landed = true; };
			let w = 0;
			while (!landed && w < 15) w += yield;
			x.ready = false;
			this.refreshSurfaces();
			yield* this.hold(0.8, "crouch", { head: { eyes: "wide" } }, "back", function (e) { const t = clamp(e / 0.8, 0, 1); x.tree.sy = Math.max(0.001, 1 + 0.06 * Math.sin(t * 3) - t * t * 1.06); });
			this.removeXmas();
			this.saveXmas();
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

	// The tree lies on the floor: she gets a fright, clears it away, orders a
	// new one from Meow Prime on her tablet and sets it up again.
	HE.addEvent({
		id: "baumneu", title: "Neuen Weihnachtsbaum bestellen", seasonal: true, random: false, wakes: true,
		run: function* (ev, ctx) {
			const S = this.S, c = this.cat, self = this;
			const x = this.xmas;
			if (x && !x.fallen) return;
			ev.undo.push(function () {
				// cut short after the old tree was cleared away: the decoration
				// logic sets a fresh one up later
				if (!self.xmas) self.setDecor("xmas", false);
			});
			if (c.surf !== "floor") { if (!(yield* this.goTo("floor", c.x, 18 * S))) return; }
			const r = this.surfRange(this.surfaces.floor);
			if (x) {
				const mid = x.x + x.dir * 17 * S;
				this.lookAt(mid, this.floorY - 8 * S);
				c.facing = mid > c.x ? 1 : -1;
				if (Math.abs(mid - c.x) < 60 * S) {
					this.emote("bang");
					yield* this.hold(1.1, "arch", { head: { eyes: "wide", ears: "flat" } }, "puff");
				} else yield* this.hold(0.8, "stand", { head: { eyes: "wide" } }, "up");
				yield* this.hold(0.6, "sit", { head: { eyes: "wide" } }, "low");
				// over to the stand; a sniff and a sigh
				if (!(yield* this.goTo("floor", clamp(x.x - x.dir * 16 * S, r[0], r[1]), 15 * S))) return;
				c.facing = x.dir;
				yield* this.hold(0.5, "stand", { low: 1, head: { eyes: "open" } }, "up");
				yield* this.hold(0.9, "stand", { headDx: 1, headDy: 3, head: { eyes: "half" } }, "up");
				yield* this.hold(0.3, "sit", { head: { eyes: "open" } }, "up");
				this.emoteArt(EM.dots, 1.4);
				yield* this.hold(1.5, "sit", { head: { eyes: "half", ears: "flat" } }, "low");
				// it goes away in a puff of dust
				for (let i = 0; i < 3; i++) dust(this, x.x + x.dir * (8 + i * 10) * S, this.floorY, 2, 0, 1);
				this.removeXmas(1.4);
				this.saveXmas();
				yield* this.hold(1.6, "sit", { head: { eyes: "open" } }, "sit");
			}
			// order a new one
			const tab = this.prop(TABLET, { x: clamp(c.x + c.facing * 13 * S, r[0], r[1]), y: this.floorY, fadeIn: 0.5 });
			this.lookAt(tab);
			yield* this.hold(0.7, "sit", { head: { eyes: "open" } }, "low");
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.16, "sit", { paw: "high", head: { eyes: "open" } }, "low");
				yield* this.hold(0.3, "sit", { head: { eyes: "open" } }, "low");
			}
			tab.frame = 1;
			this.say("Meow Prime: 1× Weihnachtsbaum!", 2.6);
			yield* this.hold(1.2, "sit", { head: { eyes: "happy" } }, "up");
			this.emote("heart");
			yield* this.hold(1.4, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			this.killProp(tab, 0.6);
			this.lookNo();
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "sit");
			// ... and here it comes
			yield* HE.findEvent("baum").run.call(this, ev, ctx);
		}
	});

	HE.addEvent({
		id: "weihnachten", n: 36, title: "Weihnachts-Chaos", seasonal: true,
		weight: function () { const x = this.xmas; return x && x.ready && !x.fallen && x.baubles.some(Boolean) ? 1.5 : 0; },
		// she bats a bauble down most days
		daily: function (ctx) { const x = this.xmas; return x && x.ready && !x.fallen && x.baubles.some(Boolean) ? { from: 9, to: 20, chance: 0.75 } : null; },
		tick: function (dt) {
			const x = this.xmas;
			if (!x) return;
			const S = this.S, tr = x.tree;
			tr.frame = x.lit ? Math.floor(this.t / 0.7) % 2 : 2;
			// sway after a tap or a bump
			if (x.shake && !x.fallen) {
				const sh = x.shake;
				sh.t += dt;
				const k = Math.max(0, 1 - sh.t / 2.2);
				tr.rot = Math.sin(sh.t * 9) * sh.a * k * k;
				if (k <= 0) { tr.rot = 0; x.shake = null; }
			}
			// no baubles left: it wobbles and topples over (towards the middle of the screen)
			const tp = x.topple;
			if (tp && this.cat.surf !== "xmas") {
				if (x.ready) { x.ready = false; this.refreshSurfaces(); }
				tp.t += dt;
				if (tp.t < 1.4) {
					const u = tp.t / 1.4;
					tr.rot = x.dir * (Math.sin(tp.t * 11) * lerp(2, 7, u) + u * u * 6);
					tp.ang = Math.abs(tr.rot);
				} else {
					tp.w += (90 + 900 * Math.sin(tp.ang * Math.PI / 180)) * dt;
					tp.ang += tp.w * dt;
					if (tp.ang >= 90) {
						tp.ang = 90;
						if (tp.w > 90) {
							if (!tp.hit) {
								tp.hit = true;
								x.lit = false;
								dust(this, x.x + x.dir * 30 * S, this.floorY, 4, 0, 1.4);
								dust(this, x.x + x.dir * 14 * S, this.floorY, 3, 0, 1.1);
							}
							tp.w = -tp.w * 0.22;
						} else { x.topple = null; x.down = true; x.downT = 0; }
					}
					tr.rot = x.dir * tp.ang;
				}
				tr.y = this.floorY - Math.sin(Math.abs(tr.rot) * Math.PI / 180) * 11 * S;
			}
			this.placeBaubles(dt);
			// lying on the floor: once she is free, a new tree is ordered (only
			// at Christmas time; otherwise the teardown clears it away)
			if (x.down) {
				x.downT += dt;
				const season = (this.evCtx && this.evCtx.xmasTree) || this.decorForced.xmas;
				if (season && x.downT > 1.2 && this.cfg.events && !this.ev && !this.pending && !this.offscreenOK && !this.rod && !this.carried) {
					if ((this._xmasTry = (this._xmasTry || 0) - dt) <= 0) { this._xmasTry = 2; this.startEvent("baumneu", true); }
				}
			}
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
			if (!this.xmas || this.xmas.fallen || !this.xmas.ready) yield* HE.findEvent("baum").run.call(this, ev, ctx);
			const x = this.xmas;
			if (!x || !x.ready || x.fallen) return;
			if (!x.baubles.some(Boolean)) return;
			const fr = this.surfRange(this.surfaces.floor);
			if (!(yield* this.goTo("floor", clamp(x.x + (c.x < x.x ? -1 : 1) * 24 * S, fr[0], fr[1]), 15 * S))) return;
			c.facing = x.x > c.x ? 1 : -1;
			// the bauble on her side, as low as possible
			let bi = -1, bs = -Infinity;
			x.baubles.forEach(function (b, i) { if (b) { const s = SLOTS[i][1] - Math.abs(SLOTS[i][0] + c.facing * 11) * 0.5; if (s > bs) { bs = s; bi = i; } } });
			const b = x.baubles[bi];
			this.lookAt(b);
			yield* this.hold(1.4, "sit", { head: { eyes: "wide" } }, "low");
			yield* this.hold(0.8, "crouch", { head: { eyes: "wide" } }, "low", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide" } }, "low");
			});
			if (!(yield* this.goTo("xmas", x.x, 20 * S))) return;
			this.shakeXmas(3);
			c.facing = b.x > c.x ? 1 : -1;
			yield* this.hold(0.6, "sit", { head: { eyes: "wide" } }, "low");
			for (let i = 0; i < 3; i++) {
				yield* this.hold(0.14, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
				if (b.dead) break;
				b.va += (i % 2 ? -1 : 1) * 260;
				yield* this.hold(0.32, "sit", { head: { eyes: "wide" } }, "low");
			}
			// off it goes
			const toy = x.baubles[bi] ? this.dropBauble(bi, c.facing) : null;
			x.day = this.eventCtx().day;
			this.saveXmas();
			this.shakeXmas(2);
			if (toy) {
				toy.vx = c.facing * rand(60, 120) * S / 4;
				toy.boring = 30;
				this.lookAt(toy);
			}
			yield* this.hold(1.6, "eat", { dip: 1, head: { eyes: "wide" } }, "up");
			this.emote("heart");
			yield* this.hold(1.2, "sitFront", { head: { eyes: "happy", look: 2 } }, "sit");
			// down from the tree before it topples
			if (toy && !toy.dead) yield* this.goTo("floor", clamp(toy.x + 14 * S, fr[0], fr[1]), 16 * S);
			else if (c.surf === "xmas") yield* this.goTo("floor", clamp(x.x + c.facing * 22 * S, fr[0], fr[1]), 16 * S);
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
			const basket = this.prop(BASKET, { x: bx, y: this.floorY, layer: "front" });
			yield* this.deliver(basket, { pose: "stand", opts: { head: { eyes: "wide" } } });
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
			const sheet = this.prop(SHEET, { x: c.x, y: y0, op: 0.95 });
			sheet.flip = c.facing;
			// Meow Prime brings the ghost costume through the air
			yield* this.deliver(sheet, { styles: HE.meowPrime ? HE.meowPrime.AIR : null, dust: false, wobble: false });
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
			const g = this.prop(GURKE, { x: gx, y: this.surf().y });
			// a ninja courier sneaks the cucumber in behind her back
			const gd = this.deliverNow(g, { style: "ninja", dust: false });
			let gw = 0;
			yield* this.hold(rand(2, 3), "sit", { head: { look: 1, eyes: "half" } }, "sit", function (e, dt) { gw += dt; });
			while (!gd.landed && gw < 12) { this.setPose("sit", { head: { look: 1, eyes: "half" } }, "sit"); gw += yield; }
			yield* this.hold(0.6, "sit", { head: { look: 1, eyes: "half" } }, "sit");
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
			const bl = this.wear("blanket", { rows: BLANKET, ax: 0, ay: 0, at: [10, 15] });
			yield* this.deliverWear(bl);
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

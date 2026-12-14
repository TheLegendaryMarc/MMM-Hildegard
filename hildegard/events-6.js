/* Hildegard's random events 81-100 (see events.js for the machinery).
 *
 * Everything here fades, grows, slides or swings in and out (never pops):
 * small helpers below (grow, shrink, swap, freeY) do the easing.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE || !HE.addEvent) return;
	const EM = HE.EMOTE;
	const ART = HE.ART;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
	const easeOut = function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
	const backOut = function (t) { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
	const onFloor = HE.onFloor;
	const art = HE.eventArt;

	// ------------------------------------------------------------- wearables

	HE.WEAR.fire = {
		0: { dx: 0, dy: -4, rows: ["....RRRR....", "..RRRYYRRR..", ".RRRRYYRRRR.", ".RRRRRRRRRR.", "rrrrrrrrrrrr"] },
		2: { dx: 0, dy: -4 }
	};
	HE.WEAR.tophat = {
		0: { dx: 2, dy: -6, rows: [".DDDDDD.", ".DlDDDD.", ".DlDDDD.", ".DlDDDD.", ".RRRRRR.", "DDDDDDDD"] },
		2: { dx: 1, dy: -6 }
	};
	HE.WEAR.monocle = {
		0: { dx: 7, dy: 3, rows: [".YYY.", "Y...Y", "Y...Y", "Y...Y", ".YYY.", "....Y", "....Y"] },
		1: { dx: 8, dy: 3 },
		2: { dx: 4, dy: 3 }
	};
	HE.WEAR.turban = {
		0: { dx: 0, dy: -3, rows: ["....uuuu....", "..uuvuuuvu..", ".uuuuuYuuuu.", ".uvuuuRuuvu."] },
		2: { dx: 0, dy: -3 }
	};

	// ---------------------------------------------------------------- helpers

	// Fade in while growing from a smaller size, with a little overshoot.
	function grow(p, sec, from) {
		const T = sec || 0.5;
		from = from == null ? 0.3 : from;
		const up = p.update;
		p.k = 0; p.fadeIn = T * 0.7;
		p.sx = p.sy = from;
		p.update = function (q, dt) {
			if (!q.grown) {
				const k = q.t / T;
				if (k >= 1) { q.grown = true; q.sx = q.sy = 1; } else q.sx = q.sy = lerp(from, 1, backOut(k));
			}
			if (up) up.call(this, q, dt);
		};
		return p;
	}
	// Shrink and fade away.
	function shrink(self, p, sec) {
		if (!p || p.dead || p.dying) return;
		const T = sec || 0.5, sx = p.sx, sy = p.sy, t0 = p.t;
		const up = p.update;
		p.update = function (q, dt) {
			if (up) up.call(this, q, dt);
			const k = ease((q.t - t0) / T);
			q.sx = sx * (1 - 0.6 * k); q.sy = sy * (1 - 0.6 * k);
		};
		p.grown = true;
		self.killProp(p, T);
	}
	// Cross-dissolve a prop into another picture (same place).
	function swap(self, p, rows, o) {
		const q = self.prop(rows, Object.assign({ x: p.x, y: p.y, layer: p.layer, fadeIn: 0.45 }, o || {}));
		q.flip = p.flip;
		self.killProp(p, 0.5);
		return q;
	}
	// Let her y move freely for a while (she rides, floats, sits in things).
	// Returns a function that puts her back on her surface.
	function freeY(self) {
		const c = self.cat;
		const surf = c.surf;
		c.mode = "air";
		const back = function () {
			if (c.mode !== "air") return;
			c.mode = "ground"; c.rot = 0;
			const s = self.surfaces[c.surf] || self.surfaces[surf];
			if (s) c.y = s.y;
		};
		self.ev.undo.push(back);
		return function () { back(); self.checkFooting(); };
	}
	// A DOM thing (text sign, light) as a prop.
	function domProp(self, el, o) {
		self.root.appendChild(el);
		const w = el.offsetWidth, h = el.offsetHeight;
		self.root.removeChild(el);
		return self.prop(el, Object.assign({ w: w, h: h, ax: w / 2, ay: h }, o || {}));
	}
	function glow(self, color, w, h, o) {
		const d = document.createElement("div");
		d.style.cssText = "width:" + Math.round(w) + "px;height:" + Math.round(h) + "px;border-radius:50%;background:radial-gradient(ellipse at center," + color + " 0%,rgba(0,0,0,0) 70%)";
		return self.prop(d, Object.assign({ w: w, h: h, ax: w / 2, ay: h / 2, fadeIn: 0.8 }, o || {}));
	}
	// A little rising, fading thing (notes, sparkles) at x, y.
	function floatUp(self, rows, x, y, o) {
		o = o || {};
		const S = self.S;
		const p = self.prop(rows, { x: x, y: y, scale: o.scale || Math.max(2, S - 1), layer: "top", fadeIn: 0.2 });
		const vx = o.vx != null ? o.vx : rand(-4, 4) * S, life = o.life || 1.4;
		p.update = function (q, dt) {
			q.x += vx * dt + Math.sin(q.t * 5) * 0.3;
			q.y -= (o.vy || 9) * S * dt;
			if (q.t > life * 0.6 && !q.dying) this.killProp(q, life * 0.4);
		};
		return p;
	}
	// A white flash over the whole screen, fading quickly.
	function flash(self, op) {
		const W = self.W, H = self.H;
		const f = document.createElement("div");
		f.style.cssText = "width:" + W + "px;height:" + H + "px;background:#fff";
		const fl = self.prop(f, { x: 0, y: 0, w: W, h: H, ax: 0, ay: 0, layer: "top", op: op || 0.5 });
		fl.update = function (p) { p.op = Math.max(0, (op || 0.5) * (1 - easeOut(p.t / 0.45))); if (p.t > 0.45) this.killProp(p); };
	}
	// Confetti that keeps falling to the ground after the event is over.
	function confetti(self, n, sec) {
		self.confetti(n, sec);
		for (let i = self.props.length - n; i < self.props.length; i++) if (self.props[i]) self.props[i].keep = true;
	}
	// Steady snow (or leaves) from the top; returns the flakes.
	function snowfall(self, n, rows, o) {
		o = o || {};
		const S = self.S, H = self.H, out = [];
		for (let i = 0; i < n; i++) {
			const p = self.prop(rows, { x: rand(0, self.W), y: -rand(4, H * 0.9) - 4 * S, scale: o.scale || Math.max(2, S - 2), op: o.op || 0.8, layer: "top" });
			const sp = rand(14, 26) * S, ph = rand(0, 6);
			p.update = function (q, dt) {
				q.y += sp * dt;
				q.x += Math.sin(q.t * 0.9 + ph) * 7 * S * dt;
				if (q.y > this.floorY) { if (q.stop) this.killProp(q); else { q.y = -4 * S; q.x = rand(0, this.W); } }
			};
			out.push(p);
		}
		return out;
	}
	function fadeAll(self, list, sec) { list.forEach(function (p) { p.stop = true; self.killProp(p, sec); }); }
	// A small sign with text (DOM, so the letters stay crisp).
	function textBoard(self, text, o) {
		o = o || {};
		const S = self.S;
		const el = document.createElement("div");
		el.style.cssText = "display:flex;flex-direction:column;align-items:center";
		const board = document.createElement("div");
		board.textContent = text;
		board.style.cssText = "background:" + (o.bg || "#f4eec8") + ";color:" + (o.fg || "#26262e") + ";font:700 " + Math.round((o.size || 2.4) * S) + "px/1.15 'Courier New',monospace;padding:" + S + "px " + 2 * S + "px;border:" + Math.max(2, Math.round(S / 2)) + "px solid " + (o.border || "#7a5230") + ";white-space:nowrap;border-radius:" + Math.round(S / 2) + "px";
		el.appendChild(board);
		if (o.legs) {
			const legs = document.createElement("div");
			legs.style.cssText = "display:flex;justify-content:space-between;width:70%";
			for (let i = 0; i < 2; i++) {
				const l = document.createElement("div");
				l.style.cssText = "width:" + Math.max(2, Math.round(S / 2)) + "px;height:" + Math.round(o.legs * S) + "px;background:#7a5230";
				legs.appendChild(l);
			}
			el.appendChild(legs);
		}
		return el;
	}
	// The side of the floor with more room (1 = right, -1 = left).
	function roomySide(self) { return self.cat.x < self.W / 2 ? 1 : -1; }

	// ------------------------------------------------- 81. Roboterstaubsauger-Taxi
	// A robot vacuum drives up behind her, she hops on and rides across the
	// screen, very dignified, then gets off and it drives away again.
	const TAXI = [
		[".....YY.....", "....ssss....", "..sSSSSSSs..", ".sSSjSSSSSs.", "ssssssssssss", ".kk......kk."],
		[".....aa.....", "....ssss....", "..sSSSSSSs..", ".sSSnSSSSSs.", "ssssssssssss", ".kk......kk."]
	];
	HE.addEvent({
		id: "taxi", n: 81, title: "Roboterstaubsauger-Taxi",
		run: function* () {
			const S = this.S, c = this.cat, W = this.W;
			if (!(yield* onFloor(this, 0))) return;
			const fr = this.surfRange(this.surfaces.floor);
			const dir = roomySide(this);
			// room behind her for the taxi to stop
			const xs = dir > 0 ? clamp(c.x, fr[0] + 16 * S, fr[0] + (fr[1] - fr[0]) * 0.35) : clamp(c.x, fr[1] - (fr[1] - fr[0]) * 0.35, fr[1] - 16 * S);
			if (Math.abs(xs - c.x) > 2) yield* this.walkTo(xs, 14 * S);
			const stopX = xs - dir * 15 * S;
			const ts = Math.round(S * 1.5);
			const top = function (self) { return self.floorY - 4.5 * ts; };
			const taxi = this.prop(TAXI, { x: dir > 0 ? -14 * ts : W + 14 * ts, y: this.floorY, scale: ts });
			taxi.flip = dir;
			let tx = stopX, v = 0, done = false;
			const vmax = 30 * S;
			taxi.update = function (p, dt) {
				p.frame = Math.floor(p.t * 2.5) % 2;
				const d = tx - p.x;
				if (Math.abs(d) < 0.5) { v = 0; p.x = tx; }
				else {
					// ease in, brake before the target
					v = Math.min(vmax, v + 40 * S * dt, Math.sqrt(2 * 40 * S * Math.abs(d)) + 2 * S);
					p.x += Math.sign(d) * Math.min(Math.abs(d), v * dt);
				}
				p.y = this.floorY + (v > 2 && Math.floor(p.t * 16) % 2 ? -0.5 : 0);
				if (done && (p.x < -20 * S || p.x > W + 20 * S)) this.killProp(p);
			};
			this.lookAt(taxi);
			yield* this.hold(0.4, "stand", { head: { eyes: "open" } }, "up");
			yield* this.turn(-dir);
			let w = 0;
			while (Math.abs(taxi.x - stopX) > 1 && w < 8) { this.setPose("sit", { head: { eyes: "open" } }, "up"); w += yield; }
			this.lookNo();
			yield* this.hold(0.5, "sit", { head: { eyes: "half" } }, "up");
			// hop on
			const back = freeY(this);
			const x0 = c.x, y0 = c.y;
			yield* this.hold(0.2, "crouch", { head: { eyes: "open" } }, "back");
			yield* this.hold(0.38, "jump", {}, "back", function (e) {
				const t = Math.min(1, e / 0.38);
				c.x = lerp(x0, taxi.x, ease(t));
				c.y = lerp(y0, top(this), t) - Math.sin(Math.PI * t) * 7 * S;
				this.setPose("jump", { phase: t < 0.5 ? "up" : "down", head: { eyes: "open" } }, "back");
			});
			c.x = taxi.x; c.y = top(this);
			c.sx = 1.08; c.sy = 0.92;
			yield* this.hold(0.3, "land", {}, "up");
			yield* this.hold(0.5, "sit", { head: { eyes: "open" } }, "sit");
			yield* this.turn(dir);
			this.say("Zum Fischmarkt, bitte.", 1.8);
			yield* this.hold(1.4, "sit", { head: { eyes: "half", look: 1 } }, "sit", function () { c.x = taxi.x; c.y = top(this); });
			// the ride
			tx = dir > 0 ? fr[1] - 12 * S : fr[0] + 12 * S;
			let e2 = 0;
			while (Math.abs(taxi.x - tx) > 1 && e2 < 30) {
				const dt = yield;
				e2 += dt;
				c.x = taxi.x; c.y = top(this) + (v > 2 && Math.floor(taxi.t * 16) % 2 ? -0.5 : 0);
				const k = Math.floor(e2 / 2.5) % 4;
				this.setPose("sit", { head: { eyes: k === 2 ? "closed" : "half", look: k === 3 ? 2 : 1 } }, "sit");
			}
			c.x = taxi.x;
			yield* this.hold(0.6, "sit", { head: { eyes: "half", look: 1 } }, "sit");
			// hop off forward
			const x1 = c.x, y1 = c.y, xl = clamp(c.x + dir * 12 * S, fr[0], fr[1]);
			yield* this.hold(0.34, "jump", {}, "back", function (e) {
				const t = Math.min(1, e / 0.34);
				c.x = lerp(x1, xl, ease(t));
				c.y = lerp(y1, this.floorY, t) - Math.sin(Math.PI * t) * 5 * S;
				this.setPose("jump", { phase: t < 0.5 ? "up" : "down", head: { eyes: "open" } }, "back");
			});
			back();
			c.sx = 1.08; c.sy = 0.92;
			yield* this.hold(0.25, "land", {}, "up");
			this.say("Stimmt so.", 1.4);
			yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			// the taxi turns around and drives off
			taxi.flip = -dir; done = true;
			tx = dir > 0 ? -40 * S : W + 40 * S;
			this.lookAt(taxi);
			yield* this.hold(2.2, "sitFront", { head: { eyes: "half" } }, "sit");
			this.lookNo();
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ---------------------------------------------------------- 82. Mittagspause
	// She puts up a "Bin gleich zurück" sign and lies down right next to it.
	HE.addEvent({
		id: "mittagspause", n: 82, title: "Mittagspause",
		anytime: true,
		weight: function (ctx) { return ctx.hour >= 11.5 && ctx.hour < 14.5 ? 2.5 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 28))) return;
			const dir = roomySide(this);
			c.facing = dir;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			yield* this.hold(0.6, "sitUp", { paws: "hold", head: { look: 2 } }, "up");
			// the sign comes out of her paws and goes down beside her
			const from = this.catPoint(16, 12);
			const sign = domProp(this, textBoard(this, "Bin gleich zurück", { legs: 5 }), { x: from.x, y: from.y, fadeIn: 0.3 });
			sign.sx = sign.sy = 0.4;
			const to = { x: c.x + dir * 20 * S, y: this.floorY };
			yield* this.hold(0.9, "sitUp", { paws: dir > 0 ? "right" : "left", head: { look: 2, eyes: "open" } }, "up", function (e) {
				const t = ease(e / 0.9);
				sign.x = lerp(from.x, to.x, t);
				sign.y = lerp(from.y, to.y, t) - Math.sin(Math.PI * t) * 6 * S;
				sign.sx = sign.sy = lerp(0.4, 1, backOut(e / 0.9));
			});
			sign.x = to.x; sign.y = to.y; sign.sx = sign.sy = 1;
			yield* this.hold(0.5, "sitFront", { head: { look: 2 } }, "sit");
			this.say("So.", 1);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			// lie down right next to it
			yield* this.hold(1, "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.hold(1.2, "curl", { head: { eyes: "closed" } }, "relaxed");
			this.sleeping = true;
			let zz = 0;
			yield* this.hold(rand(16, 26), "curl", { head: { eyes: "closed" } }, "relaxed", function (e, dt) {
				zz += dt;
				if (zz > 3.3) { zz = 0; this.emote("zzz"); }
			});
			this.sleeping = false;
			yield* this.hold(0.8, "loaf", { head: { eyes: "half" } }, "sit");
			yield* this.yawn();
			yield* this.stretch();
			// take it down again
			yield* this.hold(0.6, "sit", { head: { eyes: "open", look: 1 } }, "up");
			shrink(this, sign, 0.6);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------- 83. Lichtpunkt
	// A red laser dot darts about. She chases it ... until it sits on her own paw.
	HE.addEvent({
		id: "lichtpunkt", n: 83, title: "Lichtpunkt",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 20))) return;
			const fr = this.surfRange(this.surfaces.floor);
			const d = document.createElement("div");
			const ds = Math.max(6, Math.round(2.6 * S));
			d.style.cssText = "width:" + ds + "px;height:" + ds + "px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#ff3030 35%,rgba(255,0,0,0.5) 60%,rgba(255,0,0,0) 75%);box-shadow:0 0 " + ds + "px #ff2020";
			const dot = this.prop(d, { x: c.x + roomySide(this) * 30 * S, y: this.floorY - 1, w: ds, h: ds, ax: ds / 2, ay: ds / 2, layer: "top", fadeIn: 0.6 });
			dot.tx = dot.x; dot.ty = dot.y; dot.kk = 3;
			dot.update = function (p, dt) {
				if (p.zip && p.t >= p.zip.at) { p.tx = p.zip.x; p.ty = p.zip.y; p.kk = p.zip.k; p.zip = null; }
				if (p.follow) { const q = self.catPoint(23, 23); p.tx = q.x; p.ty = q.y - 1; p.kk = p.follow; }
				const a = 1 - Math.exp(-dt * p.kk);
				p.x += (p.tx - p.x) * a + Math.sin(p.t * 23) * 0.15;
				p.y += (p.ty - p.y) * a + Math.cos(p.t * 19) * 0.15;
			};
			this.lookAt(dot);
			yield* this.hold(1, "stand", { head: { eyes: "wide" } }, "low");
			const spot = function () {
				let x;
				do { x = rand(fr[0], fr[1]); } while (Math.abs(x - c.x) < 25 * S && fr[1] - fr[0] > 60 * S);
				return x;
			};
			for (let round = 0; round < 3; round++) {
				// stalk, wiggle, pounce ... and it is gone
				if (Math.abs(dot.x - c.x) > 34 * S) yield* this.walkTo(dot.x - Math.sign(dot.x - c.x) * 26 * S, 13 * S);
				c.facing = dot.x > c.x ? 1 : -1;
				yield* this.hold(rand(0.9, 1.5), "crouch", {}, "back", function (e) {
					this.setPose("crouch", { wiggle: e > 0.4 ? Math.round(Math.sin(e * 26)) : 0, head: { eyes: "wide" } }, "back");
				});
				dot.zip = { at: dot.t + 0.18, x: spot(), y: this.floorY - 1, k: 7 };
				yield* this.jumpArc("floor", clamp(dot.x, fr[0], fr[1]), { noCrouch: true, apex: 8 * S });
				c.sx = 1.1; c.sy = 0.9;
				yield* this.hold(0.35, "land", { head: { eyes: "wide" } }, "back");
				yield* this.hold(0.6, "stand", { head: { eyes: "wide" } }, "low");
				if (round === 1) {
					// up the wall, out of reach: she chatters at it
					dot.zip = { at: dot.t, x: clamp(c.x + c.facing * 20 * S, 10 * S, this.W - 10 * S), y: this.floorY - 45 * S, k: 2.5 };
					let ch = 0;
					yield* this.hold(3, "sit", {}, "low", function (e, dt) {
						ch += dt;
						this.setPose("sit", { head: { eyes: "wide", mouth: Math.floor(e / 0.09) % 2 && e % 1 < 0.6 ? "meow" : "closed" } }, "low");
						if (ch > 1.2) { ch = 0; dot.tx = clamp(dot.tx + rand(-8, 8) * S, 10 * S, this.W - 10 * S); dot.ty = this.floorY - rand(35, 55) * S; }
					});
					dot.zip = { at: dot.t, x: spot(), y: this.floorY - 1, k: 2 };
					yield* this.hold(1.2, "stand", { head: { eyes: "wide" } }, "low");
				}
			}
			// ... and then it sits on her own paw
			dot.follow = 2.2;
			yield* this.hold(2, "stand", { head: { eyes: "wide" } }, "low");
			yield* this.hold(1.6, "eat", { dip: 0, head: { eyes: "wide" } }, "low");
			for (let i = 0; i < 2; i++) {
				yield* this.hold(0.3, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
				dot.follow = 12;
				yield* this.hold(0.25, "sit", { head: { eyes: "wide" } }, "low");
				yield* this.hold(0.8, "eat", { dip: 0, head: { eyes: "wide" } }, "low");
			}
			this.emote("what");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			this.killProp(dot, 0.8);
			this.lookNo();
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			yield* this.washFace(1);
		}
	});

	// ------------------------------------------------------------ 84. Fotoshooting
	// A camera on a tripod; three poses, a flash each time.
	const CAMERA = [
		["..SS.....", "DDDDDDD..", "DDDDDDDsA", "DDRDDDDsA", "DDDDDDD..", "...ll....", "...ll....", "..l..l...", ".l....l..", "l......l."],
		["..YY.....", "DDDDDDD..", "DDDDDDDsA", "DDRDDDDsA", "DDDDDDD..", "...ll....", "...ll....", "..l..l...", ".l....l..", "l......l."]
	];
	HE.addEvent({
		id: "fotoshooting", n: 84, title: "Fotoshooting",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 30))) return;
			const dir = roomySide(this);
			const cam = this.prop(CAMERA, { x: c.x + dir * 28 * S, y: this.floorY });
			cam.flip = -dir;
			yield* this.deliver(cam);
			c.facing = dir;
			this.lookAt(cam.x, cam.y - 8 * S);
			yield* this.hold(1, "sit", { head: { eyes: "open" } }, "up");
			this.lookNo();
			this.say("Mein Typ ist gefragt.", 1.8);
			const poses = [
				["sitFront", { head: { look: 2, eyes: "happy" } }, "sit"],
				["sitUp", { paws: dir > 0 ? "right" : "left", head: { turn: dir, eyes: "open" } }, "up"],
				["loaf", { head: { look: 2, eyes: "half", mouth: "tongue" } }, "sit"]
			];
			for (let i = 0; i < 3; i++) {
				const p = poses[i];
				yield* this.hold(1.2, p[0], p[1], p[2]);
				yield* this.hold(0.6, p[0], p[1], p[2], function (e) { cam.frame = Math.floor(e / 0.15) % 2 ? 1 : 0; });
				cam.frame = 1;
				flash(this, 0.45);
				this.emoteArt(EM.star, 0.9, 0);
				yield* this.hold(0.35, p[0], p[1], p[2]);
				cam.frame = 0;
				yield* this.hold(0.6, p[0], Object.assign({}, p[1], { head: Object.assign({}, p[1].head, { eyes: "squint" }) }), p[2]);
			}
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.say("Keine Autogramme, bitte.", 1.8);
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			shrink(this, cam, 0.6);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// -------------------------------------------------------------- 85. Laubhaufen
	// In autumn leaves come down and pile up; she dives in, only the tail shows.
	const LEAVES = [["oa.", "aaa", ".aU"], ["RR.", "RRR", ".RU"], ["YY.", "YaY", ".YU"], ["aa.", "aUa", ".aU"]];
	function pileRows() {
		const w = 34, h = 15, rows = [];
		const cols = "aaRRYoUa";
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				const dx = (x - (w - 1) / 2) / (w / 2), dy = (h - y) / h;
				const edge = Math.sqrt(Math.max(0, 1 - dx * dx)) * (0.85 + 0.15 * Math.sin(x * 1.7));
				if (dy > edge) { r += "."; continue; }
				const n = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
				r += y > h - 3 && n < 0.3 ? "U" : cols[Math.floor(n * cols.length)];
			}
			rows.push(r);
		}
		return rows;
	}
	const TAIL_UP = ["..GG.", ".GkkG", ".Gkk.", "GkkG.", "GkkG.", "GkkG.", "GkkG.", "GkkG.", "GkkG."];
	function leafSpray(self, x, y, n, dirBias) {
		const S = self.S;
		for (let i = 0; i < n; i++) {
			const p = self.prop(pick(LEAVES), { x: x + rand(-8, 8) * S, y: y, fall: true, floorOnly: true, scale: Math.max(2, S - 1), keep: 0 });
			p.vx = (rand(-1, 1) + (dirBias || 0)) * rand(40, 140) * S / 4; p.vy = -rand(160, 320) * S / 4; p.spin = rand(-400, 400);
			p.onLand = function (q) { this.killProp(q, rand(1.5, 3)); };
		}
	}
	HE.addEvent({
		id: "laubhaufen", n: 85, title: "Laubhaufen",
		seasonal: true,
		weight: function (ctx) { return ctx.month >= 9 && ctx.month <= 11 ? 1.8 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 30))) return;
			const dir = roomySide(this);
			const px = c.x + dir * 34 * S;
			// the pile starts flat and grows as the leaves land
			const pile = this.prop(pileRows(), { x: px, y: this.floorY + 1, fadeIn: 0.6 });
			let goal = 0.08;
			pile.sy = 0.08;
			pile.update = function (q, dt) { if (!q.squash) q.sy += (goal - q.sy) * (1 - Math.exp(-dt * 3)); };
			let landed = 0;
			const N = 24;
			for (let i = 0; i < N; i++) {
				const p = this.prop(pick(LEAVES), { x: px + rand(-40, 40) * S, y: -rand(4, 30) * S - i * 5 * S, scale: Math.max(2, S - 1), layer: "top" });
				const ph = rand(0, 6), sp = rand(20, 32) * S, sw = rand(10, 18) * S, x0 = p.x;
				p.update = function (q, dt) {
					q.y += sp * dt;
					// sways like a pendulum on the way down, drifting toward the pile
					q.x = lerp(x0, px + Math.sin(ph) * 8 * S, clamp(q.y / this.floorY, 0, 1)) + Math.sin(q.t * 2 + ph) * sw * 0.3;
					q.rot = Math.sin(q.t * 2 + ph) * 40;
					if (q.y >= this.floorY - goal * 13 * S) { landed++; goal = Math.min(1, 0.08 + landed / N); q.update = null; this.killProp(q, 0.4); }
				};
			}
			this.lookAt(px, this.floorY - 30 * S);
			let w = 0;
			yield* this.hold(2, "sit", { head: { eyes: "open" } }, "sit");
			while (landed < N && w < 14) { this.setPose("sit", { head: { eyes: "wide" } }, "low"); w += yield; }
			goal = 1;
			this.lookAt(px, this.floorY - 6 * S);
			yield* this.hold(1, "stand", { head: { eyes: "wide" } }, "low");
			// wiggle ... and dive in
			c.facing = dir;
			yield* this.walkTo(px - dir * 26 * S, 12 * S);
			yield* this.hold(rand(1.2, 1.8), "crouch", {}, "back", function (e) {
				this.setPose("crouch", { wiggle: e > 0.5 ? Math.round(Math.sin(e * 26)) : 0, head: { eyes: "wide" } }, "back");
			});
			this.lookNo();
			yield* this.jumpArc("floor", px, { noCrouch: true, apex: 14 * S });
			leafSpray(this, px, this.floorY - 8 * S, 12, 0);
			pile.squash = true;
			const sink = freeY(this);
			this.catEl.style.transition = "opacity 0.25s";
			this.catEl.style.opacity = 0;
			this.ev.undo.push(function () { self.catEl.style.transition = ""; });
			yield* this.hold(0.5, "loaf", { head: { eyes: "closed" } }, "back", function (e) {
				c.y = this.floorY;
				const k = Math.min(1, e / 0.5);
				pile.sy = 1 - Math.sin(k * Math.PI * 2) * 0.12 * (1 - k);
				pile.sx = 1 + Math.sin(k * Math.PI * 2) * 0.08 * (1 - k);
			});
			pile.sx = pile.sy = 1;
			// only the tail sticks out, twitching now and then
			const tail = this.prop(TAIL_UP, { x: px - dir * 6 * S, y: this.floorY - 4 * S });
			const ty = this.floorY - 11 * S;
			tail.update = function (q, dt) {
				q.y += (ty - q.y) * (1 - Math.exp(-dt * 4));
				q.rot = Math.sin(q.t * 2.2) * 10 + (Math.floor(q.t / 2.5) % 2 ? Math.sin(q.t * 14) * 8 : 0);
				q.flip = -dir;
			};
			yield* this.hold(rand(6, 9), "loaf", { head: { eyes: "closed" } }, "back");
			// out she comes
			tail.update = null;
			this.killProp(tail, 0.2);
			leafSpray(this, px, this.floorY - 10 * S, 14, dir * 0.5);
			this.catEl.style.opacity = "";
			const x0 = c.x, y0 = c.y, x1 = clamp(px + dir * 18 * S, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]);
			c.facing = dir;
			yield* this.hold(0.45, "jump", {}, "zoom", function (e) {
				const t = Math.min(1, e / 0.45);
				c.x = lerp(x0, x1, ease(t));
				c.y = lerp(y0, this.floorY, t) - Math.sin(Math.PI * t) * 12 * S;
				this.setPose("jump", { phase: t < 0.5 ? "up" : "down", head: { eyes: "happy" } }, "zoom");
			});
			sink();
			pile.squash = true;
			shrink(this, pile, 1.6);
			const leaf = this.wear("blatt", { rows: LEAVES[1], at: [20, 1], scale: Math.max(2, S - 1) });
			leaf.update = function (p) { const h = self.headLocal; if (h) p.at = [h[0] + 7, h[1] + 0.5]; };
			yield* this.hold(0.3, "land", { head: { eyes: "happy" } }, "up");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.emote("heart");
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.killProp(leaf, 0.6);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------- 86. Schneeflocken-Fang
	// In winter she snaps at snowflakes; one lands right on her nose.
	const FLAKE = [".W.", "WWW", ".W."];
	const BIG_FLAKE = ["W.W.W", ".WAW.", "WAWAW", ".WAW.", "W.W.W"];
	HE.addEvent({
		id: "schneeflocke", n: 86, title: "Schneeflocken-Fang",
		seasonal: true,
		weight: function (ctx) { return ctx.winter ? 1.8 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			const snow = snowfall(this, 24, FLAKE);
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			yield* this.hold(1, "sit", { head: { eyes: "wide", look: 1 } }, "up");
			// snaps: always a little too late
			for (let i = 0; i < 2; i++) {
				const m = this.mouthPoint();
				const f = this.prop(FLAKE, { x: m.x + c.facing * rand(6, 12) * S, y: -6 * S, scale: Math.max(2, S - 1), layer: "top" });
				const fx = f.x;
				f.update = function (q, dt) { q.y += 26 * S * dt; q.x = fx + Math.sin(q.t * 2) * 3 * S; if (q.y > this.floorY) this.killProp(q); };
				this.lookAt(f);
				let w = 0;
				while (f.y < m.y - 8 * S && w < 6) { this.setPose("sit", { head: { eyes: "wide" } }, "up"); w += yield; }
				yield* this.hold(0.2, "sit", { headDy: -1, head: { eyes: "wide", mouth: "meow" } }, "up");
				yield* this.hold(0.5, "sit", { head: { eyes: "open" } }, "up");
				this.emote("what");
				yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "up");
			}
			// the big one, very slowly, right onto her nose
			const big = this.prop(BIG_FLAKE, { x: this.mouthPoint().x, y: -8 * S, scale: Math.max(2, S - 1), layer: "top" });
			let onNose = false;
			big.update = function (q, dt) {
				const m = self.mouthPoint();
				if (onNose) { q.x = m.x - c.facing * 1 * S; q.y = m.y - 2.5 * S; return; }
				q.y += 15 * S * dt;
				q.x += (m.x + Math.sin(q.t * 1.3) * 10 * S * Math.max(0, 1 - q.y / m.y) - q.x) * (1 - Math.exp(-dt * 2));
				q.rot = q.t * 40;
				if (q.y >= m.y - 2.5 * S) onNose = true;
			};
			this.lookAt(big);
			let w = 0;
			while (!onNose && w < 25) { this.setPose("sit", { head: { eyes: "wide" } }, "up"); w += yield; }
			this.lookNo();
			big.rot = 0;
			yield* this.hold(1.6, "sitFront", { head: { look: 2, eyes: "squint" } }, "puff");
			this.emoteArt(EM.cold, 1.2, 0);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "wide" } }, "puff");
			// it melts away
			shrink(this, big, 1.2);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "squint" } }, "sit");
			for (let i = 0; i < 6; i++) yield* this.hold(0.08, "sitFront", { head: { turn: i % 2 ? 1 : -1, eyes: "closed", ears: "flat" } }, "puff");
			yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "closed", mouth: "lickUp" } }, "sit");
			this.say("Brr.", 1.2);
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			fadeAll(this, snow, 2);
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});

	// -------------------------------------------------------------- 87. Glückskeks
	const COOKIE = ["..oooo..", ".oaaaao.", "oaaooaao", "oao..oao", ".o....o."];
	const COOKIE_L = ["..oo", ".oaa", "oaao", "oao.", ".o.."];
	const COOKIE_R = ["oo..", "aao.", "oaao", ".oao", "..o."];
	const SLIP = ["WWWWWWWWWW", "WlWllWlllW", "WWWWWWWWWW"];
	HE.addEvent({
		id: "glueckskeks", n: 87, title: "Glückskeks",
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 24))) return;
			const dir = roomySide(this);
			c.facing = dir;
			const kx = c.x + dir * 13 * S;
			const ck = this.prop(COOKIE, { x: kx, y: this.floorY, fall: true, floorOnly: true });
			yield* this.deliver(ck, { pose: "sit", opts: { head: { eyes: "wide" } } });
			this.lookAt(ck);
			let w = 0;
			while (!ck.surf && w < 1) { this.setPose("sit", { head: { eyes: "wide" } }, "up"); w += yield; }
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "up");
			yield* this.hold(1, "eat", { dip: 0, head: { eyes: "half" } }, "up");
			// tap, tap ... crack
			for (let i = 0; i < 2; i++) {
				yield* this.hold(0.25, "sit", { paw: "high", head: { eyes: "open" } }, "up");
				yield* this.hold(0.35, "sit", { head: { eyes: "open" } }, "up", function (e) { ck.rot = Math.sin(e * 30) * 10 * (1 - e / 0.35); });
				ck.rot = 0;
			}
			yield* this.hold(0.25, "sit", { paw: "high", head: { eyes: "closed" } }, "up");
			this.killProp(ck);
			const l = this.prop(COOKIE_L, { x: kx - 2 * S, y: this.floorY }), r = this.prop(COOKIE_R, { x: kx + 2 * S, y: this.floorY });
			const slip = this.prop(SLIP, { x: kx, y: this.floorY - 2 * S, fadeIn: 0.3, layer: "top" });
			slip.sx = 0.1;
			this.emoteArt(EM.star, 0.8, 0);
			yield* this.hold(0.8, "sit", { head: { eyes: "wide" } }, "up", function (e) {
				const t = easeOut(e / 0.8);
				l.x = kx - (2 + 3 * t) * S; r.x = kx + (2 + 3 * t) * S;
				l.rot = -25 * t; r.rot = 25 * t;
				slip.y = this.floorY - (2 + 9 * t) * S;
				slip.sx = lerp(0.1, 1, ease(e / 0.8));
			});
			yield* this.hold(0.6, "stand", { headDy: 1, head: { eyes: "open" } }, "up");
			this.say("„Du bekommst bald Fisch.“", 2.6);
			yield* this.hold(2.6, "stand", { headDy: 1, head: { eyes: "open" } }, "up");
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "wide" } }, "up");
			this.say("Bald?", 1.2);
			yield* this.hold(0.4, "sitFront", { head: { look: 2, eyes: "wide", mouth: "meow" } }, "up");
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "open" } }, "up");
			this.emote("heart");
			shrink(this, slip, 0.6);
			this.killProp(l, 1.2); this.killProp(r, 1.2);
			yield* this.lickLips();
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ---------------------------------------------------------------- 88. Telefonat
	// A banana rings. She answers it, nods importantly, hangs up.
	const BANANA = ["U......U", "YY....YY", ".YYYYYY.", "..yyyy.."];
	const BANANA_V = ["U..", "YY.", ".YY", ".YY", ".YY", "YY.", "U.."];
	const RING = ["A....A", ".A..A.", "A....A"];
	HE.addEvent({
		id: "telefonat", n: 88, title: "Telefonat",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 24))) return;
			const dir = roomySide(this);
			const bx = c.x + dir * 22 * S;
			const ban = this.prop(BANANA, { x: bx, y: this.floorY });
			yield* this.deliver(ban);
			let ringing = true, rt = 0;
			ban.update = (function (up) {
				return function (q, dt) {
					if (up) up.call(this, q, dt);
					if (!ringing) { q.rot = 0; return; }
					const on = q.t % 1.4 < 0.8;
					q.rot = on ? Math.sin(q.t * 60) * 6 : 0;
					rt += dt;
					if (on && rt > 0.4) { rt = 0; floatUp(self, RING, q.x, q.y - 4 * S, { vy: 6, life: 0.8, vx: 0 }); }
				};
			})(ban.update);
			this.lookAt(ban);
			yield* this.hold(1.6, "sit", { head: { eyes: "wide" } }, "up");
			this.lookNo();
			yield* this.walkTo(bx - dir * 11 * S, 12 * S);
			yield* this.hold(0.5, "eat", { dip: 1, head: { eyes: "open" } }, "up");
			ringing = false;
			this.killProp(ban, 0.15);
			yield* this.hold(0.3, "sitFront", { head: { look: 2 } }, "sit");
			const ph = this.wear("banane", { rows: BANANA_V, at: [23, 5] });
			ph.update = function (p) { const h = self.headLocal; if (h) p.at = [h[0] + 11.5, h[1] + 5]; };
			yield* this.hold(0.6, "sitUp", { paws: "right", head: { look: 2, eyes: "open" } }, "up");
			const lines = ["Ja, Hildegard?", "Mhm.", "Mhm ...", "Fisch? Wie viel?", "Abgemacht."];
			for (let i = 0; i < lines.length; i++) {
				const talk = i === 0 || i >= 3;
				if (talk) this.say(lines[i], 1.6);
				yield* this.hold(talk ? 1.6 : 1.4, "sitUp", {}, "up", function (e) {
					const nod = !talk && Math.floor(e / 0.35) % 2;
					if (!talk && e < 0.1 && i > 0) this.say(lines[i], 1.3);
					this.setPose("sitUp", { paws: "right", headDy: nod ? 1 : 0, head: { look: 2, eyes: "half", mouth: talk && e < 0.6 && Math.floor(e / 0.15) % 2 ? "meow" : "closed" } }, "up");
				});
			}
			// hang up: the banana goes back down
			this.killProp(ph);
			const pt = this.catPoint(ph.at[0], ph.at[1]);
			const down = this.prop(BANANA, { x: pt.x, y: pt.y });
			const to = this.catPoint(26, 24);
			yield* this.hold(0.5, "sitUp", { paws: "hold", head: { look: 2, eyes: "half" } }, "up", function (e) {
				const t = ease(e / 0.5);
				down.x = lerp(pt.x, to.x, t); down.y = lerp(pt.y, to.y, t);
			});
			yield* this.hold(0.5, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.say("Geschäftlich.", 1.6);
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			shrink(this, down, 0.6);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// -------------------------------------------------------------- 89. Meditation
	// Cross-legged, eyes closed, she floats a little above the ground. Ommm.
	const SPARK = ["Y"];
	HE.addEvent({
		id: "meditation", n: 89, title: "Meditation",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (c.y < 40 * S && !(yield* onFloor(this, 10))) return;
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit");
			const base = c.y;
			const aura = glow(this, "rgba(190,170,255,0.55)", 26 * S, 6 * S, { x: c.x, y: base - 1 * S, layer: "back", op: 0 });
			const ring = glow(this, "rgba(200,190,255,0.25)", 34 * S, 34 * S, { x: c.x, y: base - 10 * S, layer: "back", op: 0 });
			const done = freeY(this);
			const T = rand(14, 18);
			let om = 1.2, sp = 0;
			yield* this.hold(T, "sitFront", { head: { look: 2, eyes: "closed" } }, "sit", function (e, dt) {
				// up in 3 s, down in the last 2.5 s, a slow breath in between
				const up = ease(e / 3) * (1 - ease((e - (T - 2.5)) / 2.5));
				c.y = base - up * (6 * S + Math.sin(e * 1.6) * 1 * S);
				aura.op = up * (0.7 + Math.sin(e * 1.6) * 0.2); aura.sx = 1 - up * 0.25 + Math.sin(e * 1.6) * 0.05;
				ring.op = up * (0.5 + Math.sin(e * 0.8) * 0.2); ring.y = c.y - 10 * S;
				om -= dt; sp += dt;
				if (om <= 0 && e < T - 3) { om = 4.2; this.say("Ommm ...", 2.6); }
				if (sp > 0.5 && up > 0.5) { sp = 0; floatUp(self, SPARK, c.x + rand(-10, 10) * S, c.y - rand(0, 10) * S, { vy: 5, life: 1.6, vx: rand(-2, 2) * S }); }
				// once she peeks with one eye
				const peek = e > T * 0.55 && e < T * 0.55 + 0.7;
				this.setPose("sitFront", { head: { look: 2, eyes: peek ? "half" : "closed" } }, "sit");
			});
			done();
			this.killProp(aura, 0.8); this.killProp(ring, 0.8);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.emote("heart");
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// --------------------------------------------------------------- 90. Feuerwehr
	// A mouse is stuck up on the highest module. Helmet on, a tiny ladder
	// extends, she climbs up and carries the mouse down on her head.
	function ladderSpot(self) {
		const S = self.S, fr = self.surfRange(self.surfaces.floor);
		let best = null;
		for (const id in self.surfaces) {
			const t = self.surfaces[id];
			if (t.floor || t.ev || t.tree || t.xmas) continue;
			if (t.y < 30 * S || self.floorY - t.y < 30 * S) continue;
			const tr = self.surfRange(t);
			if (tr[1] - tr[0] < 34 * S) continue;
			[[t.left != null ? t.left : t.x1, 1], [t.right != null ? t.right : t.x2, -1]].forEach(function (sd) {
				const wallX = sd[0] - sd[1] * 2 * S;
				const stand = wallX - sd[1] * 12 * S, landX = sd[0] + sd[1] * 12 * S;
				if (stand < fr[0] || stand > fr[1] || landX < tr[0] || landX + sd[1] * 14 * S < tr[0] || landX + sd[1] * 14 * S > tr[1]) return;
				// nothing in the way between the floor and the top
				for (const o in self.surfaces) {
					const u = self.surfaces[o];
					if (u === t || u.floor) continue;
					if (wallX > u.x1 - 4 * S && wallX < u.x2 + 4 * S && u.y > t.y && u.y < self.floorY) return;
				}
				if (!best || t.y < best.t.y) best = { id: id, t: t, wallX: wallX, side: sd[1], stand: stand, landX: landX };
			});
		}
		return best;
	}
	function ladderRows(h) {
		const rows = [];
		for (let y = 0; y < h; y++) rows.push(y % 4 === 1 ? "dtttd" : "d...d");
		return rows;
	}
	HE.addEvent({
		id: "feuerwehr", n: 90, title: "Feuerwehr",
		weight: function () { return ladderSpot(this) ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			const sp = ladderSpot(this);
			if (!sp) return;
			const t = sp.t, side = sp.side;
			if (!(yield* this.goTo("floor", sp.stand, 18 * S))) return;
			// the mouse up there, trembling
			const mx = sp.landX + side * 14 * S;
			const mouse = this.prop([ART.mouse0, ART.mouse1], { x: mx, y: t.y, fadeIn: 0.8 });
			mouse.flip = -side;
			let mode = "wait", bang = 0;
			mouse.update = function (q, dt) {
				const s = this.surfaces[sp.id];
				if (mode === "wait") {
					q.x = mx + (Math.floor(q.t * 18) % 2 ? 0.5 : -0.5);
					if (s) q.y = s.y;
					bang += dt;
					if (bang > 1.3 && q.k >= 1) { bang = 0; floatUp(self, ART.bang, q.x, q.y - 6 * S, { vy: 5, life: 0.9, vx: 0 }); }
				} else if (mode === "ride") {
					const h = self.headLocal;
					if (h) { const p = self.catPoint(h[0] + 6, h[1] + 1); q.x = p.x; q.y = p.y; }
					q.flip = c.facing;
				}
			};
			c.facing = side;
			this.lookAt(mouse);
			yield* this.hold(1.5, "sit", { head: { eyes: "wide" } }, "up");
			this.emote("bang");
			yield* this.hold(0.6, "stand", { head: { eyes: "wide" } }, "up");
			this.lookNo();
			const helmet = this.wear("fire");
			yield* this.deliverWear(helmet, { pose: "stand", opts: { head: { eyes: "wide" } } });
			this.say("Feuerwehr!", 1.4);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "open" } }, "up");
			// the ladder extends upward
			const h = Math.round((this.floorY - t.y) / S) + 3;
			const lad = this.prop(ladderRows(h), { x: sp.wallX, y: this.floorY, layer: "back", fadeIn: 0.2 });
			lad.el.style.clipPath = "inset(100% 0 0 0)";
			yield* this.hold(1.4, "sit", { head: { eyes: "open", look: 1 } }, "up", function (e) {
				lad.el.style.clipPath = "inset(" + ((1 - easeOut(e / 1.4)) * 100).toFixed(1) + "% 0 0 0)";
			});
			lad.el.style.clipPath = "";
			yield* this.climb(sp.wallX, side, t.y + 1 * S);
			yield* this.hopFromWall(sp.id, sp.landX);
			if (c.surf !== sp.id) return;
			yield* this.walkTo(mx - side * 9 * S, 10 * S);
			yield* this.hold(0.6, "eat", { dip: 0, head: { eyes: "happy" } }, "up");
			// the mouse hops onto her head
			mode = "hop";
			const m0 = { x: mouse.x, y: mouse.y };
			yield* this.hold(0.45, "stand", { head: { eyes: "open" } }, "up", function (e) {
				const k = Math.min(1, e / 0.45), hl = this.headLocal || [16, 0];
				const p = this.catPoint(hl[0] + 6, hl[1] + 1);
				mouse.x = lerp(m0.x, p.x, ease(k)); mouse.y = lerp(m0.y, p.y, k) - Math.sin(Math.PI * k) * 6 * S;
			});
			mode = "ride";
			yield* this.hold(0.6, "stand", { head: { eyes: "happy" } }, "up");
			// down she jumps, carefully
			yield* this.jumpArc("floor", clamp(sp.stand - side * 6 * S, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]), { apex: 4 * S });
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			// the mouse hops down and scurries off
			mode = "hop";
			const m1 = { x: mouse.x, y: mouse.y }, mx2 = c.x + c.facing * 12 * S;
			yield* this.hold(0.4, "sitFront", { head: { look: 2, eyes: "open" } }, "sit", function (e) {
				const k = Math.min(1, e / 0.4);
				mouse.x = lerp(m1.x, mx2, ease(k)); mouse.y = lerp(m1.y, this.floorY, k) - Math.sin(Math.PI * k) * 5 * S;
			});
			mouse.y = this.floorY;
			floatUp(this, ART.heart, mouse.x, mouse.y - 6 * S, { vy: 6, life: 1.4, vx: 0 });
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			const run = mouse.x < this.W / 2 ? -1 : 1;
			mouse.flip = run;
			mode = "run";
			mouse.update = function (q, dt) {
				q.x += run * 45 * S * dt; q.frame = Math.floor(q.t * 10) % 2;
				if (q.x < -12 * S || q.x > this.W + 12 * S) this.killProp(q);
			};
			this.lookAt(mouse);
			this.say("Gern geschehen.", 1.6);
			yield* this.hold(1.6, "sit", { head: { eyes: "happy" } }, "sit");
			this.lookNo();
			// the ladder slides back down
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit", function (e) {
				lad.el.style.clipPath = "inset(" + (ease(e / 1) * 100).toFixed(1) + "% 0 0 0)";
			});
			this.killProp(lad, 0.2);
			this.killProp(helmet, 0.6);
			this.emote("heart");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------------ 91. Pokal
	const TROPHY = [
		"Y.YYWYY.Y",
		"Y.YYYYY.Y",
		".YYYoYYY.",
		"..YYoYY..",
		"...YYY...",
		"....Y....",
		"....Y....",
		"..UUUUU..",
		"..UYYYU..",
		"..UUUUU.."
	];
	HE.addEvent({
		id: "pokal", n: 91, title: "Pokal",
		run: function* () {
			const S = this.S, c = this.cat, H = this.H;
			if (!(yield* onFloor(this, 18))) return;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			// a spotlight from above, everything else a little darker
			this.dim(0.35, 1.2);
			const beam = document.createElement("div");
			const bw = 44 * S;
			beam.style.cssText = "width:" + bw + "px;height:" + Math.round(c.y + 2 * S) + "px;background:linear-gradient(to bottom,rgba(255,240,180,0),rgba(255,240,180,0.22));clip-path:polygon(40% 0,60% 0,100% 100%,0 100%)";
			const spot = this.prop(beam, { x: c.x, y: c.y + 2 * S, w: bw, h: c.y + 2 * S, ax: bw / 2, ay: c.y + 2 * S, layer: "back", fadeIn: 1.2 });
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			// the trophy floats down into her paws
			yield* this.hold(0.6, "sitUp", { paws: "up", head: { look: 2, eyes: "wide" } }, "up");
			const end = this.catPoint(15.5, 2);
			const tro = this.prop(TROPHY, { x: end.x, y: -2 * S, fadeIn: 0.4 });
			let e0 = 0;
			const T = 2.2;
			while (e0 < T) {
				const dt = yield;
				e0 += dt;
				const k = easeOut(e0 / T);
				tro.y = lerp(-2 * S, end.y, k);
				tro.x = end.x + Math.sin(e0 * 3) * 4 * S * (1 - k);
				tro.rot = Math.sin(e0 * 3) * 10 * (1 - k);
				this.setPose("sitUp", { paws: "up", head: { look: 2, eyes: "wide" } }, "up");
			}
			this.killProp(tro);
			const held = this.wear("pokal", { rows: TROPHY, at: [15.5, 2], ay: TROPHY.length * S, fadeIn: 0 });
			held.k = 1;
			confetti(this, 40, 4);
			this.say("Beste Katze!", 2.2);
			yield* this.hold(3.2, "sitUp", {}, "up", function (e) {
				const f = Math.floor(e / 0.3) % 2;
				this.setPose("sitUp", { paws: "up", frame: f, head: { look: 2, eyes: "happy", mouth: e < 1.2 ? "meow" : "closed" } }, "up");
				held.at = [15.5, 2 + f];
			});
			this.emote("heart");
			// she puts it down beside her (it stays a while)
			const pt = this.catPoint(15.5, 2);
			this.killProp(held);
			const down = this.prop(TROPHY, { x: pt.x, y: pt.y, keep: 75 });
			const to = { x: c.x + roomySide(this) * 14 * S, y: this.floorY };
			yield* this.hold(0.7, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit", function (e) {
				const k = ease(e / 0.7);
				down.x = lerp(pt.x, to.x, k); down.y = lerp(pt.y, to.y, k) - Math.sin(Math.PI * k) * 4 * S;
			});
			down.x = to.x; down.y = to.y;
			this.dim(0, 1.5);
			this.killProp(spot, 1.5);
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});

	// -------------------------------------------------------- 92. Kühlschrank-Licht
	// A little fridge opens, the light falls on her; she comes out with a sausage.
	function fridgeRows(open, sausage) {
		const rows = [];
		const w = 12, h = 18;
		for (let y = 0; y < h; y++) {
			let r = "";
			for (let x = 0; x < w; x++) {
				let ch;
				if (y === h - 1) ch = x === 1 || x === 2 || x === 9 || x === 10 ? "s" : ".";
				else if (y === 0) ch = x === 0 || x === w - 1 ? "." : "S";
				else if (x === 0 || x === w - 1) ch = "S";
				else if (open === 0) {
					ch = y === 6 ? "S" : x === 10 ? "w" : x === 8 && (y === 3 || y === 4 || (y >= 8 && y <= 10)) ? "s" : "W";
				} else {
					const inside = open === 2 || x <= 5;
					if (!inside) ch = x === 6 ? "S" : "w";
					else if (y === 6 || y === 11) ch = "w";
					else if (y === 2 && (x === 3 || x === 4)) ch = "Y";
					else if (y >= 7 && y <= 10 && x === 7) ch = "W";
					else if (y >= 8 && y <= 10 && x === 8) ch = "W";
					else if (sausage && y === 10 && x >= 2 && x <= 5) ch = "R";
					else if (y >= 13 && y <= 15 && (x === 3 || x === 4 || x === 8)) ch = "E";
					else ch = "I";
				}
				r += ch;
			}
			// the open door on the hinge side
			r += open === 2 ? (y === 0 || y === h - 1 ? "...." : ".Sw.") : "....";
			rows.push(r);
		}
		return rows;
	}
	const SAUSAGE = [["URRRRRRU", ".RRRRRR."], ["URRRR...", ".RRR...."], ["URR.....", ".R......"]];
	HE.addEvent({
		id: "kuehlschrank", n: 92, title: "Kühlschrank-Licht",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 34))) return;
			const dir = roomySide(this);
			const fx = c.x + dir * 30 * S;
			const frames = [fridgeRows(0, true), fridgeRows(1, true), fridgeRows(2, true), fridgeRows(2, false)];
			const fs = Math.round(S * 1.5);
			const fr = this.prop(frames, { x: fx, y: this.floorY, layer: "back", scale: fs });
			fr.flip = dir > 0 ? 1 : -1;
			yield* this.deliver(fr, { pose: "sit", opts: { head: { eyes: "wide" } } });
			this.lookAt(fx, this.floorY - 14 * S);
			yield* this.hold(1.4, "sit", { head: { eyes: "wide" } }, "up");
			this.lookNo();
			yield* this.walkTo(fx - dir * (6 * fs + 9 * S), 13 * S);
			c.facing = dir;
			yield* this.hold(0.5, "stand", { head: { eyes: "open" } }, "up");
			// the door swings open, warm light
			fr.frame = 1;
			yield* this.hold(0.15, "stand", { head: { eyes: "wide" } }, "up");
			fr.frame = 2;
			const light = glow(this, "rgba(255,236,170,0.5)", 56 * S, 40 * S, { x: fx - dir * 4 * fs, y: this.floorY - 12 * S, layer: "top", op: 0 });
			light.update = function (p) { p.op = Math.min(0.8, p.t * 1.2); };
			yield* this.hold(0.8, "stand", { head: { eyes: "wide" } }, "up");
			// head in, rummage
			yield* this.hold(2.4, "eat", {}, "up", function (e) {
				this.setPose("eat", { dip: Math.floor(e / 0.4) % 2 ? -1 : 0, head: { eyes: "happy" } }, "up");
			});
			fr.frame = 3;
			const sau = this.wear("wurst", { rows: SAUSAGE, at: [26, 10] });
			sau.update = function (p) { const m = self.mouthLocal; if (m) p.at = [m[0] + 1, m[1] + 0.5]; };
			yield* this.hold(0.5, "stand", { head: { eyes: "happy", mouth: "carry" } }, "up");
			// door shut, light off, fridge away
			fr.frame = 1;
			light.update = function (p) { p.op = Math.max(0, p.op - 0.03); };
			this.killProp(light, 0.6);
			yield* this.hold(0.15, "stand", { head: { eyes: "happy", mouth: "carry" } }, "up");
			fr.frame = 0;
			this.walkOpts = { head: { mouth: "carry", eyes: "happy" } };
			yield* this.walkTo(fx - dir * 32 * S, 16 * S);
			this.walkOpts = null;
			shrink(this, fr, 0.8);
			yield* this.hold(0.6, "sit", { head: { eyes: "happy", mouth: "carry" } }, "sit");
			sau.update = null;
			sau.at = [24, 22];
			yield* this.hold(0.4, "sit", { head: { eyes: "happy" } }, "sit");
			for (let b = 0; b < 3; b++) {
				yield* this.hold(0.5, "eat", { dip: 0, head: { eyes: "closed" } }, "up");
				if (b < 2) sau.frame = b + 1; else this.killProp(sau, 0.2);
				for (let i = 0; i < 3; i++) {
					yield* this.hold(0.2, "sit", { head: { eyes: "closed", mouth: "chew" } }, "up");
					yield* this.hold(0.2, "sit", { head: { eyes: "closed" } }, "up");
				}
			}
			yield* this.lickLips();
			this.emote("heart");
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ------------------------------------------------------------ 93. Wahrsagerin
	// Turban on, paws over the crystal ball: she sees ... a fish.
	function ballRows(ph) {
		const rows = [];
		const n = 11;
		for (let y = 0; y < n; y++) {
			let r = "";
			for (let x = 0; x < n; x++) {
				const dx = x - 5, dy = y - 5, d = Math.hypot(dx, dy);
				if (d > 5.3) { r += "."; continue; }
				if (d > 4.4) { r += "v"; continue; }
				if (x === 3 && y === 2) { r += "W"; continue; }
				const a = Math.atan2(dy, dx) + ph;
				r += Math.sin(a * 2 + d * 0.9) > 0.55 ? "v" : "b";
			}
			rows.push(r);
		}
		rows.push("..UUUUUUU..", ".UdddddddU.", "UUUUUUUUUUU");
		return rows;
	}
	const MINI_FISH = ["..OOO.O", ".OOOOOO", "OeOOO.O", ".OOO..."];
	HE.addEvent({
		id: "wahrsagerin", n: 93, title: "Wahrsagerin",
		anytime: true,
		weight: function (ctx) { return ctx.hour >= 18 || ctx.hour < 2 ? 1.5 : 0.6; },
		run: function* () {
			const S = this.S, c = this.cat;
			if (!(yield* onFloor(this, 24))) return;
			const dir = roomySide(this);
			c.facing = dir;
			const bx = c.x + dir * 16 * S, by = this.floorY;
			this.dim(0.45, 2);
			const halo = glow(this, "rgba(176,107,255,0.55)", 30 * S, 30 * S, { x: bx, y: by - 8 * S, layer: "back", op: 0 });
			const ball = this.prop([ballRows(0), ballRows(1), ballRows(2), ballRows(3)], { x: bx, y: by });
			yield* this.deliver(ball);
			let spin = 0.25;
			ball.update = (function (up) { return function (q, dt) { if (up) up.call(this, q, dt); q.frame = Math.floor(q.t / spin) % 4; }; })(ball.update);
			halo.update = function (p) { p.op = Math.min(1, p.t / 1.5) * (0.55 + Math.sin(p.t * 2) * 0.2); };
			yield* this.deliverWear(this.wear("turban"));
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.say("Ich sehe ...", 1.8);
			yield* this.hold(4, "sitUp", {}, "up", function (e) {
				const k = Math.floor(e / 0.45) % 2;
				spin = lerp(0.25, 0.08, e / 4);
				this.setPose("sitUp", { paws: k ? "left" : "right", frame: Math.floor(e / 0.15) % 2, head: { look: 2, eyes: "closed" } }, "up");
			});
			// a fish appears in the ball
			const fish = this.prop(MINI_FISH, { x: bx, y: by - 5 * S, layer: "top", scale: Math.max(2, S - 1), fadeIn: 1.2 });
			fish.update = function (q) { q.x = bx + Math.sin(q.t * 1.5) * 1.5 * S; q.flip = Math.cos(q.t * 1.5) > 0 ? 1 : -1; q.op = 0.75 + Math.sin(q.t * 3) * 0.2; };
			spin = 0.3;
			yield* this.hold(0.8, "sitUp", { paws: "hold", head: { look: 2, eyes: "wide" } }, "up");
			this.emote("bang");
			this.say("... Fisch!", 1.8);
			yield* this.hold(1.8, "sitUp", { paws: "hold", head: { look: 2, eyes: "wide", mouth: "meow" } }, "up");
			yield* this.lickLips();
			this.emote("heart");
			this.killProp(fish, 1);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			shrink(this, ball, 0.8);
			this.killProp(halo, 0.8);
			this.dim(0, 1.5);
			yield* this.hold(1.5, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});

	// --------------------------------------------------------------- 94. Sandburg
	// In summer she digs a sandcastle ... and sits in it like in a litter box.
	function castleRows(stage) {
		const W = 24;
		const rows = [];
		if (stage === 0) return ["........cccccc..........", ".....cccccccccccc.......", "...cccccocccccccccc.....", ".cccccccccccccccocccc..."];
		const tower = stage >= 2;
		const H = stage === 1 ? 6 : stage === 2 ? 10 : 12;
		for (let y = 0; y < H; y++) {
			let r = "";
			for (let x = 0; x < W; x++) {
				const tw = (x >= 1 && x <= 4) || (x >= 19 && x <= 22);
				const top = H - y; // height from the ground
				let ch = ".";
				if (tw && tower && top <= 10) ch = top === 10 ? (x % 2 ? "C" : ".") : (top === 7 && (x === 2 || x === 20) ? "C" : "c");
				else if (top <= 5) ch = top === 5 ? (x % 2 ? "c" : ".") : (top === 2 && x >= 10 && x <= 13 ? "C" : "c");
				if (stage === 3 && x === 3 && top > 10) ch = top === 12 ? "R" : "d";
				if (stage === 3 && x === 4 && top === 12) ch = "R";
				r += ch;
			}
			rows.push(r);
		}
		return rows;
	}
	const CASTLE_FRONT = ["c.c.c.c.c.c.c.c.c.c.c.c.", "cccccccccccccccccccccccc", "cccccccccCcCcccccccccccc"];
	HE.addEvent({
		id: "sandburg", n: 94, title: "Sandburg",
		seasonal: true,
		weight: function (ctx) { return ctx.month >= 6 && ctx.month <= 8 ? 1.6 : 0; },
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 30))) return;
			const dir = roomySide(this);
			c.facing = dir;
			const cx = c.x + dir * 28 * S;
			const cs = Math.round(S * 1.5);
			let castle = grow(this.prop(castleRows(0), { x: cx, y: this.floorY + 1, layer: "back", scale: cs }), 0.6, 0.6);
			yield* this.hold(0.8, "sit", { head: { eyes: "open" } }, "up");
			yield* this.walkTo(cx - dir * 24 * S, 10 * S);
			c.facing = dir;
			const grains = function () {
				for (let i = 0; i < 3; i++) {
					const g = self.prop(["c"], { x: cx - dir * rand(6, 16) * S, y: self.floorY - 3 * S, fall: true, floorOnly: true, scale: Math.max(2, S - 1) });
					g.vx = rand(-90, 90) * S / 4; g.vy = -rand(120, 240) * S / 4;
					g.onLand = function (q) { this.killProp(q, 0.8); };
				}
			};
			// dig and pat, the castle rises in three steps
			for (let st = 1; st <= 3; st++) {
				let gt = 0;
				yield* this.hold(2.2, "sit", {}, "up", function (e, dt) {
					const k = Math.floor(e / 0.22) % 2;
					this.setPose(k ? "sit" : "eat", k ? { paw: "high", head: { eyes: "happy" } } : { dip: 0, head: { eyes: "happy" } }, "up");
					gt += dt;
					if (gt > 0.44) { gt = 0; grains(); }
				});
				castle = swap(this, castle, castleRows(st), { scale: cs });
				yield* this.hold(0.4, "sit", { head: { eyes: "open" } }, "up");
			}
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.emote("heart");
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			// ... it would make a fine litter box
			yield* this.hold(0.8, "sit", { head: { eyes: "half", look: 1 } }, "sit");
			const front = this.prop(CASTLE_FRONT, { x: cx, y: this.floorY + 1, fadeIn: 0.2, scale: cs });
			const done = freeY(this);
			const x0 = c.x, y0 = c.y, yIn = this.floorY - 2 * cs;
			yield* this.hold(0.4, "jump", {}, "back", function (e) {
				const t = Math.min(1, e / 0.4);
				c.x = lerp(x0, cx, ease(t)); c.y = lerp(y0, yIn, t) - Math.sin(Math.PI * t) * 8 * S;
				this.setPose("jump", { phase: t < 0.5 ? "up" : "down", head: { eyes: "open" } }, "back");
			});
			c.y = yIn;
			yield* this.hold(0.3, "land", {}, "up");
			yield* this.hold(2.5, "squat", { head: { eyes: "half", look: 2 } }, "up");
			yield* this.hold(1.2, "squat", { head: { eyes: "open", look: -1 } }, "up");
			// scratch, scratch: sand flies
			for (let i = 0; i < 4; i++) {
				yield* this.hold(0.25, "stand", { head: { eyes: "half" } }, "up");
				grains(); grains();
				yield* this.hold(0.25, "squat", { head: { eyes: "half" } }, "up");
			}
			const x1 = clamp(cx + dir * 24 * S, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]);
			yield* this.hold(0.4, "jump", {}, "up", function (e) {
				const t = Math.min(1, e / 0.4);
				c.x = lerp(cx, x1, ease(t)); c.y = lerp(yIn, this.floorY, t) - Math.sin(Math.PI * t) * 8 * S;
				this.setPose("jump", { phase: t < 0.5 ? "up" : "down", head: { eyes: "open" } }, "up");
			});
			done();
			yield* this.hold(0.3, "land", {}, "up");
			// a tower crumbles
			castle = swap(this, castle, castleRows(1), { scale: cs });
			grains(); grains();
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.say("Sehr königlich.", 1.6);
			yield* this.hold(1.8, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			shrink(this, castle, 1);
			this.killProp(front, 1);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// ---------------------------------------------------------- 95. Synchronschwimmen
	// A little pool; she tests the water with a paw and jumps back in horror.
	function poolRows(ph) {
		const W = 30, rows = [];
		rows.push("SS" + ".".repeat(W - 4) + "SS");
		for (let y = 1; y < 6; y++) {
			let r = "S";
			for (let x = 1; x < W - 1; x++) {
				if (y === 1) r += (x + ph) % 6 === 0 ? "b" : (x + ph) % 6 === 1 ? "A" : "n";
				else r += (x * 3 + y * 5 + ph * 2) % 11 === 0 ? "b" : "n";
			}
			rows.push(r + "S");
		}
		rows.push("S".repeat(W));
		return rows;
	}
	const DUCK = ["..YY.", ".YYka", "YYYY.", ".YYY."];
	HE.addEvent({
		id: "schwimmen", n: 95, title: "Synchronschwimmen",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 34))) return;
			const dir = roomySide(this);
			const px = c.x + dir * 30 * S;
			const pool = this.prop([poolRows(0), poolRows(1), poolRows(2)], { x: px, y: this.floorY + 1, layer: "back" });
			const duck = this.prop(DUCK, { x: px + dir * 6 * S, y: this.floorY - 4 * S, scale: Math.max(2, S - 1) });
			// Meow Prime delivers the paddling pool, duck included
			yield* this.deliver([pool, duck]);
			pool.update = (function (up) { return function (q, dt) { if (up) up.call(this, q, dt); q.frame = Math.floor(q.t * 3) % 3; }; })(pool.update);
			duck.update = function (q) { q.y = this.floorY - 4 * S + Math.sin(q.t * 2.5) * 0.6 * S; q.x = px + dir * 6 * S + Math.sin(q.t * 0.6) * 4 * S; q.rot = Math.sin(q.t * 2.5) * 6; };
			c.facing = dir;
			this.lookAt(px, this.floorY - 3 * S);
			yield* this.hold(1.4, "sit", { head: { eyes: "wide" } }, "up");
			this.lookNo();
			// to the edge, a sniff
			const edge = px - dir * 15 * S;
			yield* this.walkTo(edge - dir * 7 * S, 9 * S);
			c.facing = dir;
			yield* this.hold(1.2, "eat", { dip: 0, head: { eyes: "half" } }, "up");
			yield* this.hold(0.6, "sit", { head: { eyes: "open" } }, "up");
			// one paw ... in
			yield* this.hold(0.5, "sit", { paw: "high", head: { eyes: "wide" } }, "up");
			const tip = this.catPoint(27, 22);
			for (let i = 0; i < 3; i++) {
				const rg = document.createElement("div");
				const rw = 6 * S;
				rg.style.cssText = "width:" + rw + "px;height:" + Math.round(rw / 3) + "px;border-radius:50%;border:" + Math.max(1, Math.round(S / 3)) + "px solid rgba(255,255,255,0.8)";
				const ripple = this.prop(rg, { x: tip.x + dir * 4 * S, y: this.floorY - 4 * S, w: rw, h: rw / 3, ax: rw / 2, ay: rw / 6, layer: "top" });
				ripple.update = function (q) { const k = (q.t - i * 0.25) / 1.2; if (k < 0) { q.op = 0; return; } q.sx = q.sy = 0.3 + k * 1.6; q.op = Math.max(0, 0.9 * (1 - k)); if (k >= 1) this.killProp(q); };
			}
			yield* this.hold(0.25, "sit", { paw: "lick", head: { eyes: "wide" } }, "up");
			// WET!
			this.emote("bang");
			const done = freeY(this);
			const x0 = c.x, y0 = c.y, x1 = clamp(c.x - dir * 16 * S, this.surfRange(this.surfaces.floor)[0], this.surfRange(this.surfaces.floor)[1]);
			yield* this.hold(0.42, "arch", {}, "puff", function (e) {
				const t = Math.min(1, e / 0.42);
				c.x = lerp(x0, x1, ease(t)); c.y = lerp(y0, this.floorY, t) - Math.sin(Math.PI * t) * 10 * S;
				this.setPose("arch", { head: { eyes: "wide", ears: "flat" } }, "puff");
			});
			done();
			yield* this.hold(0.6, "arch", { head: { eyes: "wide", ears: "flat" } }, "puff");
			// shake the paw dry
			for (let i = 0; i < 7; i++) yield* this.hold(0.07, "sit", { paw: i % 2 ? "high" : "lift", head: { eyes: "squint", ears: "flat" } }, "puff");
			this.say("Nass?! Nein.", 1.6);
			yield* this.hold(1.4, "sit", { head: { eyes: "half", ears: "flat" } }, "low");
			yield* this.turn(-dir);
			yield* this.washFace(1);
			shrink(this, pool, 1);
			this.killProp(duck, 0.8);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});

	// -------------------------------------------------------------- 96. Kunstkritik
	// A golden frame appears around the clock; she studies it like a painting.
	HE.addEvent({
		id: "kunstkritik", n: 96, title: "Kunstkritik",
		weight: function () { return this.findModule(/clock/i) ? 1 : 0; },
		run: function* () {
			const S = this.S, c = this.cat;
			const el = this.findModule(/clock/i);
			if (!el) return;
			const r = el.getBoundingClientRect();
			const pad = 3 * S, bw = Math.max(3, Math.round(1.2 * S));
			const fw = r.width + 2 * pad, fh = r.height + 2 * pad;
			const box = document.createElement("div");
			box.style.cssText = "position:relative;width:" + Math.round(fw) + "px;height:" + Math.round(fh) + "px;box-sizing:border-box;border:" + bw + "px solid #c9a227;box-shadow:inset 0 0 0 " + Math.max(1, Math.round(S / 3)) + "px #7a5a10,0 0 0 " + Math.max(1, Math.round(S / 3)) + "px #7a5a10";
			const plate = document.createElement("div");
			plate.textContent = "„Die Zeit“, Öl auf Spiegel";
			plate.style.cssText = "position:absolute;left:50%;top:100%;transform:translate(-50%," + S + "px);background:#c9a227;color:#26262e;font:700 " + Math.round(1.8 * S) + "px/1.2 'Courier New',monospace;padding:" + Math.round(S / 3) + "px " + S + "px;white-space:nowrap";
			box.appendChild(plate);
			const frame = this.prop(box, { x: r.left - pad + fw / 2, y: r.top - pad + fh / 2, w: fw, h: fh, ax: fw / 2, ay: fh / 2, layer: "back", fadeIn: 1.2 });
			frame.update = function (q) { if (q.t < 1.2) q.sx = q.sy = 1.04 - 0.04 * easeOut(q.t / 1.2); };
			// a spot below it with a view
			const cx = (r.left + r.right) / 2;
			const below = this.surfaceBelow(cx, r.bottom + 2 * S, 0);
			const go = below && this.reachable(below.id) ? below.id : "floor";
			const sr = this.surfRange(this.surfaces[go]);
			const side = c.x < cx ? -1 : 1;
			const x1 = clamp(cx + side * 22 * S, sr[0], sr[1]);
			if (!(yield* this.goTo(go, x1, 14 * S))) return;
			this.lookAt(cx, (r.top + r.bottom) / 2);
			yield* this.deliverWear(this.wear("monocle"));
			this.lookAt(cx, (r.top + r.bottom) / 2);
			const lines = ["Hmm.", "Interessant ...", "Diese Ziffern ...", "Sehr ... zeitlos."];
			for (let i = 0; i < lines.length; i++) {
				this.say(lines[i], 2);
				yield* this.hold(2.6, "sit", {}, "sit", function (e) {
					const nod = Math.floor(e / 0.9) % 2 && i % 2 === 0;
					this.setPose("sit", { paw: i === 1 || i === 3 ? "lick" : null, headDy: nod ? 1 : 0, head: { eyes: "half" } }, "sit");
				});
				if (i === 1) {
					// a step back, a second look from the other side
					yield* this.walkTo(clamp(cx - side * 18 * S, sr[0], sr[1]), 8 * S);
					c.facing = cx > c.x ? 1 : -1;
				}
			}
			this.lookNo();
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			this.say("Ein Meisterwerk.", 1.8);
			this.emote("heart");
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.killProp(frame, 1.2);
			yield* this.hold(1.2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});

	// ------------------------------------------------------------ 97. Pfeifkonzert
	// She whistles a tune; a bird flies in and whistles back.
	const BIRD = [
		["n.n....", ".nnn...", "..nnnnY", "..nnn..", "...k..."],
		[".......", "..nnn..", "nnnnnnY", "..nnn..", "...k..."]
	];
	const NOTE = ["..nnn", "..n.n", "..n.n", "nnn.n", "nnn..", "....."];
	HE.addEvent({
		id: "pfeifkonzert", n: 97, title: "Pfeifkonzert",
		run: function* () {
			const S = this.S, c = this.cat, self = this, W = this.W;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			const whistle = function* (n, fast) {
				for (let i = 0; i < n; i++) {
					this.emote("note");
					yield* this.hold(fast ? 0.3 : 0.5, "sitFront", { headDy: i % 2, head: { look: 2, eyes: "closed", mouth: i % 2 ? "meow" : "closed" } }, "sit");
				}
			};
			yield* whistle.call(this, 4);
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			// the bird: in from the edge to a perch near her
			const fromLeft = c.x > W / 2;
			let perch = null;
			for (const id in this.surfaces) {
				const s = this.surfaces[id];
				if (s.floor || s.y > c.y - 18 * S || s.y < 12 * S) continue;
				const x = clamp(c.x, s.x1 + 4 * S, s.x2 - 4 * S);
				if (Math.abs(x - c.x) > 60 * S) continue;
				if (!perch || Math.abs(x - c.x) < Math.abs(perch.x - c.x)) perch = { x: x, y: s.y };
			}
			if (!perch) perch = { x: clamp(c.x + (fromLeft ? -1 : 1) * 30 * S, 10 * S, W - 10 * S), y: Math.max(14 * S, c.y - 40 * S), hover: true };
			const bird = this.prop(BIRD, { x: fromLeft ? -10 * S : W + 10 * S, y: perch.y - 30 * S, layer: "top" });
			bird.flip = fromLeft ? 1 : -1;
			const b0 = { x: bird.x, y: bird.y };
			let state = "in", sing = 0;
			bird.update = function (q, dt) {
				if (state === "in") {
					const k = Math.min(1, q.t / 2.4);
					q.x = lerp(b0.x, perch.x, easeOut(k));
					q.y = lerp(b0.y, perch.y, ease(k)) - Math.sin(Math.PI * k) * 8 * S;
					q.frame = Math.floor(q.t * 8) % 2;
					if (k >= 1) { state = "sit"; q.t0 = q.t; }
				} else if (state === "sit") {
					q.frame = perch.hover ? Math.floor(q.t * 8) % 2 : 1;
					q.y = perch.y + (sing > 0 ? -Math.abs(Math.sin(q.t * 9)) * 1.2 * S : 0) + (perch.hover ? Math.sin(q.t * 4) * 1.5 * S : 0);
					q.flip = self.cat.x > q.x ? 1 : -1;
				} else {
					q.x += q.flip * 34 * S * dt; q.y -= 10 * S * dt; q.frame = Math.floor(q.t * 8) % 2;
					if (q.x < -12 * S || q.x > W + 12 * S) this.killProp(q);
				}
			};
			this.lookAt(bird);
			let w = 0;
			while (state === "in" && w < 4) { this.setPose("sitFront", { head: { eyes: "wide" } }, "sit"); w += yield; }
			const birdSings = function* (n, fast) {
				sing = 1;
				for (let i = 0; i < n; i++) {
					floatUp(self, NOTE, bird.x, bird.y - 5 * S, { vy: 8, life: 1.3 });
					yield* this.hold(fast ? 0.3 : 0.45, "sitFront", { head: { eyes: "wide" } }, "sit");
				}
				sing = 0;
			};
			yield* birdSings.call(this, 3);
			yield* this.hold(0.8, "sitFront", { head: { eyes: "wide" } }, "sit");
			this.lookNo();
			yield* whistle.call(this, 3);
			this.lookAt(bird);
			yield* birdSings.call(this, 3);
			this.lookNo();
			yield* whistle.call(this, 2, true);
			this.lookAt(bird);
			yield* birdSings.call(this, 2, true);
			// together
			sing = 1;
			let nt = 0;
			yield* this.hold(3, "sitFront", {}, "sit", function (e, dt) {
				nt += dt;
				if (nt > 0.35) { nt = 0; floatUp(self, NOTE, bird.x, bird.y - 5 * S, { vy: 8, life: 1.3 }); this.emote("note"); }
				this.setPose("sitFront", { headDy: Math.floor(e / 0.35) % 2, head: { look: 2, eyes: "happy" } }, "sit");
			});
			sing = 0;
			yield* this.hold(0.6, "sitFront", { head: { eyes: "open" } }, "sit");
			state = "out";
			bird.flip = fromLeft ? -1 : 1;
			yield* this.hold(2, "sitFront", { head: { eyes: "open" } }, "sit");
			this.lookNo();
			this.emote("heart");
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// --------------------------------------------------------------- 98. Drachenflug
	// A kite on a string, the end of it in her mouth.
	function kiteRows() {
		const rows = [];
		for (let y = 0; y < 11; y++) {
			let r = "";
			const hw = y <= 4 ? y : (10 - y) * 0.8;
			for (let x = 0; x < 9; x++) {
				const dx = x - 4;
				if (Math.abs(dx) > hw + 0.01) { r += "."; continue; }
				if (dx === 0 || y === 4) { r += "d"; continue; }
				r += y < 4 ? (dx < 0 ? "R" : "Y") : (dx < 0 ? "n" : "j");
			}
			rows.push(r);
		}
		return rows;
	}
	const BOW = ["R.R", ".R.", "R.R"];
	HE.addEvent({
		id: "drachen", n: 98, title: "Drachenflug",
		run: function* () {
			const S = this.S, c = this.cat, self = this, W = this.W;
			if (!(yield* onFloor(this, 34))) return;
			const fr = this.surfRange(this.surfaces.floor);
			const dir = roomySide(this);
			c.facing = dir;
			const kite = this.prop(kiteRows(), { x: c.x + dir * 12 * S, y: this.floorY });
			kite.rot = dir * 80;
			yield* this.deliver(kite);
			// string: a thin line from her mouth to the kite
			const sd = document.createElement("div");
			sd.style.cssText = "width:100px;height:" + Math.max(1, Math.round(S / 4)) + "px;background:rgba(235,235,235,0.75)";
			const str = this.prop(sd, { x: 0, y: 0, w: 100, h: 1, ax: 0, ay: 0.5, layer: "back", op: 0 });
			let wind = 0, lift = 0, held = false;
			str.update = function (q) {
				const a = held ? self.mouthPoint() : { x: kite.x - dir * 12 * S, y: this.floorY - 0.5 * S };
				const b = { x: kite.x, y: kite.y };
				q.x = a.x; q.y = a.y;
				q.sx = Math.hypot(b.x - a.x, b.y - a.y) / 100;
				q.rot = Math.atan2(b.y - a.y, b.x - a.x) * 57.2958;
				q.op = Math.min(1, kite.k * 1.2);
			};
			// streamer bows trail behind the kite
			const bows = [];
			for (let i = 0; i < 4; i++) bows.push(this.prop(BOW, { x: kite.x, y: kite.y, scale: Math.max(2, S - 2), fadeIn: 0.8 }));
			kite.update = function (q, dt) {
				let px = q.x, py = q.y;
				for (let i = 0; i < bows.length; i++) {
					const b = bows[i];
					const tx = px - Math.sin(q.t * 3 + i) * 2 * S * lift, ty = py + 4 * S;
					b.x += (tx - b.x) * (1 - Math.exp(-dt * 8)); b.y += (ty - b.y) * (1 - Math.exp(-dt * 8));
					b.rot = Math.sin(q.t * 4 + i) * 30;
					px = b.x; py = b.y;
				}
				if (!lift) return;
				// up into the sky, dancing in the wind
				const tx = clamp(c.x - c.facing * 34 * S + Math.sin(q.t * 0.7) * 14 * S, 10 * S, W - 10 * S);
				const ty = Math.max(14 * S, c.y - (60 + wind * 14) * S + Math.sin(q.t * 1.1) * 6 * S);
				q.x += (tx - q.x) * (1 - Math.exp(-dt * 1.2 * lift));
				q.y += (ty - q.y) * (1 - Math.exp(-dt * 1.2 * lift));
				q.rot += ((Math.sin(q.t * 1.3) * 18 - c.facing * 10) - q.rot) * (1 - Math.exp(-dt * 3));
			};
			yield* this.hold(1, "sit", { head: { eyes: "open" } }, "up");
			// pick up the end of the string
			yield* this.walkTo(clamp(kite.x - dir * 12 * S, fr[0], fr[1]), 10 * S);
			c.facing = dir;
			yield* this.hold(0.5, "eat", { dip: 1, head: { eyes: "open" } }, "up");
			held = true;
			this.walkOpts = { head: { mouth: "carry", eyes: "happy" } };
			yield* this.hold(0.4, "stand", { head: { mouth: "carry", eyes: "open" } }, "up");
			// run, the kite takes off behind her
			lift = 1;
			yield* this.walkTo(dir > 0 ? fr[0] + (fr[1] - fr[0]) * 0.8 : fr[0] + (fr[1] - fr[0]) * 0.2, 24 * S);
			this.walkOpts = null;
			yield* this.hold(6, "sit", { head: { mouth: "carry", eyes: "happy", look: 1 } }, "up");
			// a gust: up on her toes
			wind = 1;
			this.emote("bang");
			const done = freeY(this);
			const y0 = c.y, x0 = c.x;
			yield* this.hold(1.4, "stand", {}, "zoom", function (e) {
				c.y = y0 - Math.sin(Math.min(1, e / 1.4) * Math.PI) * 4 * S;
				c.x = x0 - c.facing * ease(e / 1.4) * 4 * S;
				this.setPose("stand", { head: { mouth: "carry", eyes: "wide" } }, "zoom");
			});
			done();
			wind = 0;
			yield* this.hold(5, "sit", { head: { mouth: "carry", eyes: "happy", look: 1 } }, "up");
			// the wind drops, the kite comes down beside her
			lift = 0;
			const k0 = { x: kite.x, y: kite.y, r: kite.rot }, kx = clamp(c.x - c.facing * 16 * S, fr[0], fr[1]);
			yield* this.hold(2.6, "sit", { head: { mouth: "carry", eyes: "open", look: 1 } }, "up", function (e) {
				const k = ease(e / 2.6);
				kite.x = lerp(k0.x, kx, k) + Math.sin(e * 3) * 4 * S * (1 - k);
				kite.y = lerp(k0.y, this.floorY, k);
				kite.rot = lerp(k0.r, -c.facing * 80, k);
			});
			held = false;
			yield* this.hold(0.5, "sit", { head: { eyes: "happy" } }, "sit");
			this.emote("heart");
			this.killProp(kite, 1); this.killProp(str, 1);
			bows.forEach(function (b) { self.killProp(b, 1); });
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
		}
	});

	// --------------------------------------------------------------- 99. Zeitreise
	// A short sepia moment like an old film: top hat, monocle, a stately stroll.
	const SEPIA = { K: "#2a1d12", k: "#3a2a1c", W: "#efe0c0", w: "#c8b490", P: "#c9a07a", N: "#c9967a", E: "#a09060", e: "#1a120a", h: "#fff4dc", l: "#7a6650", m: "#6a4030", t: "#d09a80", O: "#8a7458" };
	HE.addEvent({
		id: "zeitreise", n: 99, title: "Zeitreise",
		run: function* () {
			const S = this.S, c = this.cat, self = this, W = this.W, H = this.H;
			if (!(yield* onFloor(this, 30))) return;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			// the old film look: warm tint, dark corners, a flicker
			const ov = document.createElement("div");
			ov.style.cssText = "width:" + W + "px;height:" + H + "px;background:radial-gradient(ellipse at center,rgba(150,100,40,0.22) 45%,rgba(40,22,6,0.8) 100%)";
			const film = this.prop(ov, { x: 0, y: 0, w: W, h: H, ax: 0, ay: 0, layer: "top", op: 0 });
			let fade = 1, fl = 0;
			film.update = function (q, dt) {
				fl -= dt;
				if (fl <= 0) { fl = 0.08; q.flick = 0.9 + Math.random() * 0.1; }
				q.base = clamp((q.base || 0) + fade * dt / 1.5, 0, 1);
				q.op = q.base * (q.flick || 1);
			};
			const scratches = [];
			for (let i = 0; i < 2; i++) {
				const s = document.createElement("div");
				s.style.cssText = "width:" + Math.max(1, Math.round(S / 4)) + "px;height:" + H + "px;background:rgba(255,240,210,0.35)";
				const p = this.prop(s, { x: rand(0, W), y: 0, w: 1, h: H, ax: 0, ay: 0, layer: "top", op: 0 });
				p.update = function (q) { if (Math.random() < 0.05) q.x = rand(0, W); q.op = film.op * (Math.random() < 0.7 ? 0.7 : 0); };
				scratches.push(p);
			}
			// she blinks into sepia
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			const blink = function* (toSepia) {
				yield* this.hold(0.3, null, null, null, function (e) {
					const k = e / 0.3;
					this.catEl.style.opacity = (1 - Math.sin(k * Math.PI) * 0.75).toFixed(2);
					if (k > 0.5 && !blink.done) {
						blink.done = true;
						if (toSepia) { this.painter.setPalette(Object.assign({}, this.cfg.colors || {}, SEPIA)); this.paletteSwapped = true; }
						else { this.painter.setPalette(this.cfg.colors); this.paletteSwapped = false; }
						this.drawnKey = null;
					}
				});
				blink.done = false;
				this.catEl.style.opacity = "";
			};
			yield* blink.call(this, true);
			// intertitle
			const card = document.createElement("div");
			card.textContent = "Hildegard, 1926";
			card.style.cssText = "background:#1a120a;color:#efe0c0;font:italic 700 " + Math.round(3.6 * S) + "px/1.2 Georgia,serif;padding:" + 2 * S + "px " + 5 * S + "px;border:" + Math.max(2, Math.round(S / 2)) + "px double #efe0c0;white-space:nowrap";
			const tc = domProp(this, card, { x: W / 2, y: H * 0.3, layer: "top", fadeIn: 0.6 });
			tc.ay = tc.h / 2;
			yield* this.hold(2.4, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			this.killProp(tc, 0.6);
			const hat = this.wear("tophat");
			const mono = this.wear("monocle");
			yield* this.hold(1, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
			// a stately stroll, chin up
			const fr = this.surfRange(this.surfaces.floor);
			const a = clamp(c.x - 35 * S, fr[0], fr[1]), b = clamp(c.x + 35 * S, fr[0], fr[1]);
			this.walkOpts = { head: { eyes: "half" }, headDy: -1 };
			yield* this.walkTo(c.x < W / 2 ? b : a, 8 * S);
			yield* this.hold(0.6, "stand", { headDy: -1, head: { eyes: "half", look: 2 } }, "up");
			yield* this.walkTo(c.x < W / 2 ? b : a, 8 * S);
			this.walkOpts = null;
			// a bow to the audience
			yield* this.hold(0.6, "stand", { head: { eyes: "half", look: 2 } }, "up");
			yield* this.hold(0.9, "stand", { low: 4, headDy: 1, head: { eyes: "closed", turn: 0 } }, "up");
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			// back to now
			this.killProp(hat, 0.6); this.killProp(mono, 0.6);
			fade = -1;
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
			yield* blink.call(this, false);
			yield* this.hold(0.8, "sitFront", { head: { look: 2, eyes: "wide" } }, "sit");
			this.killProp(film, 0.3);
			scratches.forEach(function (p) { self.killProp(p, 0.3); });
			this.emote("what");
			yield* this.hold(1.4, "sitFront", { head: { look: 2, eyes: "open" } }, "sit");
		}
	});

	// ---------------------------------------------------------------- 100. Jubiläum
	// A "100" banner swings down from the top, she bows, confetti.
	const DIGITS = {
		"1": ["..W..", ".WW..", "W.W..", "..W..", "..W..", "..W..", "WWWWW"],
		"0": [".WWW.", "W...W", "W..WW", "W.W.W", "WW..W", "W...W", ".WWW."]
	};
	function bannerRows(text) {
		const inner = [];
		for (let y = 0; y < 7; y++) inner.push(text.split("").map(function (ch) { return DIGITS[ch][y]; }).join("."));
		const w = inner[0].length + 6;
		const rows = ["Y".repeat(w), "Y" + "R".repeat(w - 2) + "Y"];
		inner.forEach(function (r) { rows.push("YRR" + r.replace(/\./g, "R") + "RRY"); });
		rows.push("Y" + "R".repeat(w - 2) + "Y", "Y".repeat(w));
		let fringe = "";
		for (let x = 0; x < w; x++) fringe += x % 2 ? "." : "Y";
		rows.push(fringe);
		return rows;
	}
	HE.addEvent({
		id: "jubilaeum", n: 100, title: "Jubiläum",
		run: function* () {
			const S = this.S, c = this.cat, self = this;
			if (!(yield* onFloor(this, 24))) return;
			yield* this.hold(0.6, "sitFront", { head: { look: 2 } }, "sit");
			// the banner hangs on two strings from above the screen and swings
			const rows = bannerRows("100");
			const bs = Math.round(S * 1.5);
			const bw = rows[0].length * bs, bh = rows.length * bs;
			const wrap = document.createElement("div");
			wrap.style.cssText = "position:relative;width:" + bw + "px;height:" + bh + "px";
			const cv = art(rows, bs);
			cv.style.display = "block";
			const by = Math.max(10 * S, c.y - 46 * S - bh);
			const L = by + 8 * S;
			[2 * bs, bw - 3 * bs].forEach(function (x) {
				const s = document.createElement("div");
				s.style.cssText = "position:absolute;left:" + x + "px;bottom:100%;width:" + Math.max(1, Math.round(S / 3)) + "px;height:" + Math.round(L) + "px;background:rgba(230,230,230,0.7)";
				wrap.appendChild(s);
			});
			wrap.appendChild(cv);
			const bx = clamp(c.x, bw / 2 + 4 * S, this.W - bw / 2 - 4 * S);
			const ban = this.prop(wrap, { x: bx, y: -bh - L, w: bw, h: bh, ax: bw / 2, ay: -L, layer: "top" });
			let swing = 0, mode = "down";
			ban.update = function (q, dt) {
				if (mode === "down") {
					const k = Math.min(1, q.t / 1.8);
					q.y = lerp(-bh - 2 * L, -8 * S, easeOut(k));
					if (k >= 1) { mode = "hang"; q.th = q.t; }
				} else if (mode === "hang") {
					const e = q.t - q.th;
					q.rot = Math.sin(e * 3.2) * 9 * Math.exp(-e * 0.8) + swing * Math.sin(q.t * 2) * 2;
				} else {
					q.y -= (q.vy = (q.vy || 0) + 900 * S / 4 * dt) * dt * 0.4;
					q.rot *= 0.95;
					if (q.y < -bh - 2 * L) this.killProp(q);
				}
			};
			this.lookAt(bx, by + bh / 2);
			yield* this.hold(2.2, "sitFront", { head: { eyes: "wide" } }, "sit");
			this.emote("bang");
			yield* this.hold(0.8, "sitFront", { head: { eyes: "wide" } }, "up");
			this.lookNo();
			// the bow
			yield* this.hold(0.5, "stand", { head: { look: 2, eyes: "open" } }, "up");
			confetti(this, 70, 5);
			swing = 1;
			yield* this.hold(1.1, "stand", { low: 4, headDy: 1, head: { eyes: "closed", turn: 0 } }, "up");
			yield* this.hold(0.6, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit");
			this.emote("heart");
			this.say("Danke! Auf die nächsten 100!", 2.6);
			let st = 0;
			yield* this.hold(4, "sitFront", { head: { look: 2, eyes: "happy" } }, "sit", function (e, dt) {
				st += dt;
				if (st > 0.6) { st = 0; floatUp(self, EM.star, c.x + rand(-14, 14) * S, c.y - rand(14, 26) * S, { vy: 4, life: 1.2 }); }
			});
			this.emote("heart");
			mode = "up";
			yield* this.hold(2, "sitFront", { head: { look: 2, eyes: "half" } }, "sit");
		}
	});
})(window);

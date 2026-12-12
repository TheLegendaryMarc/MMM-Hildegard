/* Hildegard feeding: a food bowl on the floor, hunger that follows her
 * mealtimes, a scoop that pours kibble when you tap the bowl, eating at the
 * bowl, licking her lips and washing her face afterwards.
 *
 * Plugs into HildegardEngine through a few small hooks (buildBowl,
 * placeBowl, updateFeeding, feedingWeights, tapBowl). Everything here is a
 * handful of small elements moved with CSS transforms, like the rest of her,
 * so it stays cheap on a Raspberry Pi 4.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE) return;
	const E = HE.prototype;
	const TAU = Math.PI * 2;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

	Object.assign(HE.DEFAULTS, {
		feeding: false,         // food bowl on the floor, tap it to fill it (off by default)
		bowlPosition: null,     // 0..1 across the screen; default: away from the toy box
		mealTimes: [7, 18],     // hours when she gets hungry fastest and waits at her bowl
		hungerHours: 8,         // hours from "just ate" to "really hungry"
		rememberHunger: true    // keep hunger and bowl contents across restarts
	});

	const PAL = {
		C: "#3f7fd0", // bowl
		c: "#a8d0ff", // bowl rim
		D: "#1b3254", // inside of the bowl
		T: "#7a5230", // kibble
		t: "#b07a48", // kibble, light
		g: "#d6d6e0", // scoop
		G: "#9a9aa8", // scoop shade
		W: "#ffffff",
		H: "#ff5c8a"
	};

	// The bowl is drawn in two layers so her head goes *into* it: the food and
	// the back rim sit behind the cat, the front wall in front of her.
	const BOWL_FRONT = [
		"cccccccccccccc",
		".CCCCCCCCCCCC.",
		".CCCCCHCHCCCC.",
		"..CCCCCHCCCC.."
	];
	const BOWL_BACK = [
		["..............", ".cccccccccccc.", "cDDDDDDDDDDDDc"],
		["..............", ".cccccccccccc.", "cDDtTDDDDTtDDc"],
		["..............", ".cccccccccccc.", "cTtTtTtTtTtTtc"],
		["..............", ".cTtTtTtTtTtc.", "cTtTtTtTtTtTtc"],
		["....tTtTtT....", ".TtTtTtTtTtTt.", "cTtTtTtTtTtTtc"]
	];
	// a little measuring scoop with kibble in it and a handle on the right
	const SCOOP = [
		"GggggggG...",
		"gTtTtTtg...",
		"gWWWWWWgGGG",
		"gWWWWWWg..G",
		"gWWWWWWgGGG",
		".gWWWWg....",
		"..gggg....."
	];
	const KIBBLE = ["Tt"];
	const FOOD_EMOTE = ["..tTt..", ".TtTtT.", "ccccccc", ".CCCCC.", "..CCC.."];

	function art(rows, scale) {
		const h = rows.length, w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
		const c = document.createElement("canvas");
		c.width = w * scale; c.height = h * scale;
		const x = c.getContext("2d");
		rows.forEach(function (r, y) {
			for (let i = 0; i < r.length; i++) {
				const ch = r[i];
				if (ch === "." || !PAL[ch]) continue;
				x.fillStyle = PAL[ch];
				x.fillRect(i * scale, y * scale, scale, scale);
			}
		});
		return c;
	}

	const STORE_KEY = "MMM-Hildegard.feeding";

	// ----------------------------------------------------------------- setup

	E.buildBowl = function () {
		if (!this.cfg.feeding) return;
		const S = this.S;
		const b = this.bowl = { x: 0, y: 0, bounce: 0, level: -1, kibble: [], crumbs: [] };
		b.back = document.createElement("div");
		b.back.className = "hildegard-sprite hildegard-bowl";
		b.backFrames = BOWL_BACK.map(function (rows, i) {
			const c = art(rows, S);
			c.style.display = i ? "none" : "";
			b.back.appendChild(c);
			return c;
		});
		b.front = art(BOWL_FRONT, S);
		b.front.className = "hildegard-sprite hildegard-bowl";
		// back layer behind the cat, front wall in front of her
		this.root.insertBefore(b.back, this.catEl);
		this.root.insertBefore(b.front, this.catEl.nextSibling);
		b.scoop = art(SCOOP, S);
		b.scoop.className = "hildegard-sprite hildegard-scoop";
		b.scoop.style.display = "none";
		this.root.appendChild(b.scoop);
		this.kibbleArt = KIBBLE;
		ART_EMOTE(this);

		this.food = 0;
		this.hunger = 0.35;
		this.loadFeeding();
		this.placeBowl();
		this.showBowlLevel();
	};

	// the emote list in the engine reads ART[kind]; give it a food bubble
	function ART_EMOTE(self) {
		if (self._foodEmote) return;
		self._foodEmote = true;
		const orig = self.emote;
		self.emote = function (kind) {
			if (kind !== "food") return orig.call(this, kind);
			const S = this.S;
			if (this.emotes.length > 5) return;
			const el = art(FOOD_EMOTE, Math.max(2, S - 1));
			el.className = "hildegard-emote";
			this.root.appendChild(el);
			this.emotes.push({ el: el, t: 0, dur: 1.6, kind: kind, dx: rand(-2, 2) * S });
		};
	}

	E.placeBowl = function () {
		const b = this.bowl;
		if (!b) return;
		const S = this.S, W = this.W;
		let f = this.cfg.bowlPosition;
		if (f == null || f === "") {
			const pos = String(this.cfg.toyBoxPosition || "");
			f = !this.cfg.toyBox ? 0.7 : /left/.test(pos) ? 0.38 : /center/.test(pos) ? 0.3 : 0.62;
		}
		b.x = clamp(Number(f) * W, 30 * S, W - 30 * S);
		b.y = this.floorY;
		this.drawBowl();
	};

	E.drawBowl = function () {
		const b = this.bowl, S = this.S;
		const sy = 1 - b.bounce * 0.12, sx = 1 + b.bounce * 0.06;
		const x = Math.round(b.x - 7 * S), y = Math.round(b.y - 4 * S);
		const tf = " scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")";
		b.front.style.transform = "translate3d(" + x + "px," + y + "px,0)" + tf;
		b.back.style.transform = "translate3d(" + x + "px," + (y - 3 * S) + "px,0)" + tf;
		b.front.style.transformOrigin = "50% " + 4 * S + "px";
		b.back.style.transformOrigin = "50% " + 7 * S + "px";
	};

	E.showBowlLevel = function () {
		const b = this.bowl;
		const lvl = this.food <= 0.01 ? 0 : clamp(Math.ceil(this.food * 4), 1, 4);
		if (lvl === b.level) return;
		if (b.level >= 0) b.backFrames[b.level].style.display = "none";
		b.backFrames[lvl].style.display = "";
		b.level = lvl;
	};

	// ------------------------------------------------------------ persistence

	E.loadFeeding = function () {
		if (!this.cfg.rememberHunger) return;
		try {
			const d = JSON.parse(root.localStorage.getItem(STORE_KEY) || "null");
			if (!d) return;
			const hours = Math.max(0, (Date.now() - d.t) / 3600000);
			this.hunger = clamp((d.hunger || 0) + hours / this.cfg.hungerHours, 0, 1);
			this.food = clamp(d.food || 0, 0, 1);
		} catch (e) { /* no storage, start fresh */ }
	};

	E.saveFeeding = function () {
		if (!this.cfg.rememberHunger) return;
		try { root.localStorage.setItem(STORE_KEY, JSON.stringify({ hunger: this.hunger, food: this.food, t: Date.now() })); } catch (e) { /* ignore */ }
	};

	// ----------------------------------------------------------------- hunger

	// 0..1, how close it is to one of her mealtimes
	E.mealTime = function () {
		const h = this.hour != null ? this.hour : new Date().getHours();
		let best = 0;
		(this.cfg.mealTimes || []).forEach(function (m) {
			let d = Math.abs(h - m); d = Math.min(d, 24 - d);
			best = Math.max(best, Math.exp(-0.5 * (d / 0.9) * (d / 0.9)));
		});
		return best;
	};

	E.updateFeeding = function (dt) {
		const b = this.bowl;
		if (!b) return;
		const ldt = dt * this.cfg.timeScale;
		// hungrier around mealtimes, slower while asleep
		const rate = (1 + 2.2 * this.mealTime()) * (this.sleeping ? 0.5 : 1) / (this.cfg.hungerHours * 3600 * 1.6);
		this.hunger = clamp(this.hunger + rate * ldt, 0, 1);
		this._saveT = (this._saveT || 0) + dt;
		if (this._saveT > 30) { this._saveT = 0; this.saveFeeding(); }

		if (b.bounce > 0) { b.bounce = Math.max(0, b.bounce - dt * 5); this.drawBowl(); b.bounced = true; }
		else if (b.bounced) { b.bounced = false; this.drawBowl(); }
		if (Math.abs(b.y - this.floorY) > 0.5) this.placeBowl();
		this.updateScoop(dt);
		this.updateKibble(dt);
	};

	// the brain asks: how much does she want to eat or beg right now?
	E.feedingWeights = function (w) {
		if (!this.bowl) return;
		const h = this.hunger, meal = this.mealTime();
		if (this.food > 0.02) {
			w.eat = h > 0.2 ? 2 + 16 * h : 0.25;
		} else if (h > 0.55) {
			w.beg = (h - 0.5) * 5 * (1 + 2 * meal);
		}
		if (h > 0.6) w.sleep *= 1 - 0.6 * (h - 0.6) / 0.4;
	};

	// ------------------------------------------------------------------ input

	E.tapBowl = function (x, y) {
		const b = this.bowl, S = this.S;
		if (!b) return false;
		if (Math.abs(x - b.x) > 10 * S || y < b.y - 14 * S || y > b.y + 4 * S) return false;
		this.fillBowl();
		return true;
	};

	E.fillBowl = function () {
		const b = this.bowl;
		if (!b) return;
		if (b.pour) return; // already pouring
		if (this.food > 0.9) {
			// full already: the bowl just clinks
			b.bounce = 1;
		} else {
			b.pour = { t: 0, n: 0, total: Math.max(6, Math.round(24 * (1 - this.food))), per: (1 - this.food) / Math.max(6, Math.round(24 * (1 - this.food))) };
			b.scoop.style.display = "";
		}
		this.foodCalled();
	};

	// she hears the scoop
	E.foodCalled = function () {
		if (!this.cat || this.doing === "eat bowl") return;
		const h = this.hunger;
		if (this.sleeping && h < 0.3 && chance(0.6)) { this.earT = -0.01; return; }
		if (h < 0.12 && chance(0.5)) { this.earT = -0.01; return; }
		this.wakeRequest = true;
		this.interrupt(this.bEatBowl(true), "eat bowl");
	};

	// ------------------------------------------------------- scoop and kibble

	E.updateScoop = function (dt) {
		const b = this.bowl, p = b.pour, S = this.S;
		if (!p) return;
		p.t += dt;
		const t = p.t;
		// timeline: appear, tip over, pour with a little shake, tip back, leave
		const T_IN = 0.3, T_TIP = 0.65, T_POUR = T_TIP + 0.045 * p.total + 0.3, T_BACK = T_POUR + 0.3, T_OUT = T_BACK + 0.3;
		let ang = 0, alpha = 1, dy = 0;
		if (t < T_IN) { alpha = t / T_IN; dy = -(1 - ease(t / T_IN)) * 8 * S; }
		else if (t < T_TIP) ang = -112 * ease((t - T_IN) / (T_TIP - T_IN));
		else if (t < T_POUR) ang = -112 + Math.sin(t * 22) * 6;
		else if (t < T_BACK) ang = -112 * (1 - ease((t - T_POUR) / (T_BACK - T_POUR)));
		else if (t < T_OUT) { alpha = 1 - (t - T_BACK) / (T_OUT - T_BACK); dy = -ease((t - T_BACK) / (T_OUT - T_BACK)) * 10 * S; }
		else { b.pour = null; b.scoop.style.display = "none"; return; }
		// the lip (top-left corner) hangs over the middle of the bowl
		const lx = b.x + 1 * S, ly = b.y - 21 * S + dy;
		b.scoop.style.transformOrigin = "0 0";
		b.scoop.style.transform = "translate3d(" + Math.round(lx) + "px," + Math.round(ly) + "px,0) rotate(" + ang.toFixed(1) + "deg)";
		b.scoop.style.opacity = alpha.toFixed(2);
		if (t >= T_TIP - 0.05 && t < T_POUR - 0.2) {
			p.acc = (p.acc || 0) + dt;
			while (p.acc > 0.045 && p.n < p.total) {
				p.acc -= 0.045;
				p.n++;
				this.spawnKibble(lx - rand(0, 1.5) * S, ly + rand(-1, 1) * S, rand(-8, 5) * S, rand(0, 15) * S, p.per);
			}
		}
	};

	E.spawnKibble = function (x, y, vx, vy, amount) {
		const S = this.S, b = this.bowl;
		const el = art(KIBBLE, Math.max(2, S - 1));
		el.className = "hildegard-sprite";
		this.root.insertBefore(el, b.front);
		b.kibble.push({ x: x, y: y, vx: vx, vy: vy, el: el, amount: amount, rot: rand(0, 90), spin: rand(-400, 400), life: 1.5 });
	};

	E.updateKibble = function (dt) {
		const b = this.bowl, S = this.S, g = 1700 * S / 4;
		for (let i = b.kibble.length - 1; i >= 0; i--) {
			const k = b.kibble[i];
			k.vy += g * dt;
			k.x += k.vx * dt; k.y += k.vy * dt; k.rot += k.spin * dt;
			k.life -= dt;
			const top = b.y - (5 + Math.max(0, b.level - 2)) * S;
			if (k.crumb) {
				// a crumb that missed or flew out: rests on the floor and fades
				if (k.y >= b.y) { k.y = b.y; k.vy = 0; k.vx *= 0.8; k.spin = 0; }
				if (k.life <= 0) { k.el.parentNode && k.el.parentNode.removeChild(k.el); b.kibble.splice(i, 1); continue; }
				k.el.style.opacity = Math.min(1, k.life).toFixed(2);
			} else if (k.vy > 0 && k.y >= top) {
				if (Math.abs(k.x - b.x) < 6.5 * S) {
					this.food = clamp(this.food + k.amount, 0, 1);
					this.showBowlLevel();
					b.bounce = Math.max(b.bounce, 0.35);
					k.el.parentNode && k.el.parentNode.removeChild(k.el);
					b.kibble.splice(i, 1);
					if (!b.pour || b.pour.n >= b.pour.total) this.saveFeeding();
					continue;
				}
				k.crumb = true; k.life = 2.5; k.vy = -k.vy * 0.3;
			}
			k.el.style.transform = "translate3d(" + Math.round(k.x - S) + "px," + Math.round(k.y - S) + "px,0) rotate(" + Math.round(k.rot / 90) * 90 + "deg)";
		}
	};

	// a crumb flying out of the bowl while she eats
	E.spillCrumb = function () {
		const b = this.bowl, S = this.S, c = this.cat;
		const k = { x: b.x + rand(-3, 3) * S, y: b.y - 5 * S, vx: rand(10, 40) * S * (chance(0.5) ? 1 : -1), vy: -rand(25, 45) * S, amount: 0, rot: 0, spin: rand(-500, 500), life: 2.2, crumb: true };
		if (c && Math.sign(k.vx) === c.facing) k.vx *= 0.5;
		k.el = art(KIBBLE, Math.max(2, S - 1));
		k.el.className = "hildegard-sprite";
		this.root.insertBefore(k.el, b.front);
		b.kibble.push(k);
	};

	// ------------------------------------------------------------- behaviors

	// Where she stands to eat: her mouth is ~11.5 art px in front of her x.
	E.bowlSpot = function () {
		const b = this.bowl, S = this.S, c = this.cat;
		let side = c.x < b.x ? -1 : 1;
		const r = this.surfRange(this.surfaces.floor);
		if (b.x + side * 11.5 * S < r[0] || b.x + side * 11.5 * S > r[1]) side = -side;
		return { x: b.x + side * 11.5 * S, facing: -side, side: side };
	};

	// Back away from the bowl a little, so she can sit beside it.
	E.backOff = function* (spot) {
		const c = this.cat, S = this.S;
		const x0 = c.x, x1 = this.clampToSurf(this.surf(), this.bowl.x + spot.side * 17 * S);
		let e = 0;
		while (e < 0.35) {
			e += yield;
			c.x = lerp(x0, x1, ease(e / 0.35));
			this.setPose("stand", { head: { eyes: "half" } }, "up");
		}
		// sitting front-on, the tail lies on the side away from the bowl
		c.facing = spot.side;
	};

	E.bEatBowl = function* (called) {
		const S = this.S, c = this.cat, self = this;
		this.doing = "eat bowl";
		const h0 = this.hunger;
		if (called) {
			// ears up: she heard the scoop
			this.emote(h0 > 0.45 ? "bang" : "note");
			yield* this.wait(0.35, this.pose.name === "curl" || this.pose.name === "loaf" ? "loaf" : "stand", { head: { eyes: "wide", look: 2 } }, "up");
		}
		const spot = this.bowlSpot();
		const speed = h0 > 0.55 ? 46 * S : h0 > 0.25 ? 22 * S : 14 * S;
		if (!(yield* this.goTo("floor", spot.x, speed))) return;
		c.facing = spot.facing;
		const sitBeside = function () { c.facing = spot.side; };
		// wait for the scoop to finish, tail up, meowing
		let w = 0;
		while (this.bowl.pour || (this.food <= 0.01 && this.bowl.kibble.some(function (k) { return !k.crumb; }))) {
			const m = Math.floor(w / 0.45) % 3 === 1;
			sitBeside();
			this.setPose("sitFront", { head: { eyes: "open", look: 2, mouth: m ? "meow" : "closed" } }, "up");
			w += yield;
			if (w > 6) break;
		}
		// sniff
		c.facing = spot.facing;
		yield* this.wait(0.35, "eat", { dip: -2, head: { eyes: "open", look: 1 } }, "up");
		yield* this.wait(0.45, "eat", { dip: 0, head: { eyes: "half" } }, "up");
		yield* this.wait(0.3, "eat", { dip: 1, head: { eyes: "closed" } }, "up");
		if (this.food <= 0.01) {
			// empty! look at you, complain
			yield* this.backOff(spot);
			for (let i = 0; i < 2; i++) {
				this.emote("food");
				yield* this.wait(0.5, "sitFront", { head: { eyes: "open", look: 2, mouth: "meow" } }, "low");
				yield* this.wait(0.9, "sitFront", { head: { eyes: "open", look: 2 } }, "low");
			}
			return;
		}
		if (this.hunger < 0.12 && chance(0.6)) {
			// not hungry: a polite sniff and off she goes
			yield* this.wait(0.6, "stand", { head: { look: 2 } }, "relaxed");
			return;
		}
		// how much she wants: a bit more than her hunger, never more than there is
		let want = clamp(this.hunger + 0.15, 0.12, 1);
		const bite = 0.022;
		let bites = 0, chewing = 0;
		this.setPose("eat", { dip: 1, head: { eyes: "closed" } }, TAIL_EAT);
		while (want > 0 && this.food > 0.005) {
			if (this.wakeRequest) break;
			// a crunchy mouthful: head down, chomp chomp
			const dip = 1 + (bites % 3 === 2 ? 1 : 0);
			yield* this.wait(0.16, "eat", { dip: dip, head: { eyes: "closed" } }, TAIL_EAT);
			yield* this.wait(0.14, "eat", { dip: dip - 1, head: { eyes: "closed", mouth: "chew", ears: bites % 7 === 3 ? "twitchL" : undefined } }, TAIL_EAT);
			const eat = Math.min(bite, this.food, want);
			this.food -= eat; want -= eat;
			this.hunger = clamp(this.hunger - eat * 0.9, 0, 1);
			this.showBowlLevel();
			bites++;
			if (chance(0.07)) this.spillCrumb();
			if (bites % 9 === 0 && want > 0.04) {
				// head up, chew, look around, then back in
				chewing = Math.floor(rand(2, 5));
				for (let i = 0; i < chewing; i++) {
					yield* this.wait(0.17, "eat", { dip: -3, head: { eyes: i % 2 ? "half" : "open", look: i === 1 ? 2 : 1, mouth: "chew" } }, TAIL_EAT);
					yield* this.wait(0.15, "eat", { dip: -3, head: { eyes: "half", look: 1 } }, TAIL_EAT);
				}
				if (chance(0.3)) this.emote("heart");
			}
		}
		this.saveFeeding();
		// done: lift the head, step back, lick the lips
		yield* this.wait(0.25, "eat", { dip: -3, head: { eyes: "half", mouth: "chew" } }, "up");
		yield* this.backOff(spot);
		yield* this.lickLips();
		if (h0 > 0.4) this.emote("heart");
		yield* this.washFace(Math.floor(rand(1, 3)));
		if (h0 > 0.5 && chance(0.45)) {
			// food coma
			yield* this.wait(rand(1, 2), "sitFront", { head: { eyes: "half" } }, "sit");
			yield* this.bNap();
		}
		this.doing = "";
	};

	const TAIL_EAT = { angle: 3.5, curl: 0.07, amp: 0.12, freq: 0.35 };

	// tongue out left, right and over the nose a few times, eyes squeezed shut
	E.lickLips = function* () {
		const n = Math.floor(rand(3, 6));
		yield* this.wait(0.2, "sitFront", { head: { eyes: "happy" } }, "sit");
		for (let i = 0; i < n; i++) {
			const m = i % 3 === 2 ? "lickUp" : i % 2 ? "lickL" : "lickR";
			yield* this.wait(0.17, "sitFront", { headDy: i % 2, head: { eyes: "happy", mouth: m } }, "sit");
			yield* this.wait(0.13, "sitFront", { head: { eyes: "happy", mouth: "chew" } }, "sit");
		}
		yield* this.wait(0.35, "sitFront", { head: { eyes: "half" } }, "sit");
	};

	// lick the paw, wipe it over the face
	E.washFace = function* (rounds) {
		for (let r = 0; r < rounds; r++) {
			for (let i = 0; i < 3; i++) {
				yield* this.wait(0.2, "sitFront", { paw: "lick", headDy: 1, head: { eyes: "closed", mouth: "tongue" } }, "sit");
				yield* this.wait(0.18, "sitFront", { paw: "lick", headDy: 1, head: { eyes: "closed" } }, "sit");
			}
			for (let i = 0; i < 2; i++) {
				yield* this.wait(0.24, "sitFront", { paw: "lick", headDy: 0, head: { eyes: "closed", ears: "twitchL" } }, "sit");
				yield* this.wait(0.24, "sitFront", { paw: "lick", headDy: 2, head: { eyes: "closed" } }, "sit");
			}
		}
		yield* this.wait(rand(0.6, 1.4), "sitFront", { head: { eyes: "open", look: 2 } }, "sit");
	};

	// hungry and the bowl is empty: sit by it and tell everyone
	E.bBeg = function* () {
		const S = this.S, c = this.cat;
		const spot = this.bowlSpot();
		if (!(yield* this.goTo("floor", spot.x, (this.hunger > 0.8 ? 22 : 15) * S))) return;
		c.facing = spot.facing;
		yield* this.wait(0.4, "eat", { dip: 0, head: { eyes: "half" } }, "low"); // sniffs the empty bowl
		yield* this.backOff(spot);
		const end = rand(8, 16);
		let e = 0, k = 0;
		while (e < end) {
			if (this.food > 0.02) { yield* this.bEatBowl(false); return; }
			if (this.wakeRequest) return;
			if (k % 2 === 0) this.emote("food");
			yield* this.wait(0.45, "sitFront", { head: { eyes: "open", look: 2, mouth: "meow" } }, "low");
			const pause = rand(1.2, 2.6);
			// now and then a side glance at the empty bowl
			const side = k % 3 === 2;
			c.facing = side ? spot.facing : spot.side;
			yield* this.wait(pause, side ? "sit" : "sitFront", { head: { eyes: "open", look: side ? 1 : 2 } }, "low");
			c.facing = spot.side;
			e += 0.45 + pause; k++;
		}
		yield* this.wait(rand(1, 3), "loaf", { head: { eyes: "half" } }, "sit");
	};
})(window);

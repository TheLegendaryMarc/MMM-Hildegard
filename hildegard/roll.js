/* Hildegard rolls over: she lies down, flops onto her side and rolls onto
 * her back, white belly up and paws in the air. Up there she wiggles from
 * side to side, paddles with her paws, bats at nothing or just dozes for a
 * moment, then either rolls on over to the other side or back again, and
 * gets up (often with a little wash afterwards).
 *
 * Part of her everyday life (not an event): chosen in life() with the
 * other behaviors, most often when she is relaxed but awake, around
 * late morning and in the evening, seldom at night.
 *
 * Every frame comes from the "roll" pose in sprites.js (p 0 = on her side,
 * 1 = on her back, 2 = rolled over), played in small eased steps, so a
 * handful of cached frames makes a smooth roll on a Raspberry Pi 4.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE) return;
	const E = HE.prototype;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
	const weighted = HE.weighted;

	HE.DEFAULTS.rolling = true; // rolls over and lies on her back now and then

	// Weight for life(): a relaxed, content thing to do. Most likely when she
	// is awake but not wild (activity around 0.4-0.6), rarer at both ends.
	E.rollWeight = function (a) {
		if (!this.cfg.rolling) return 0;
		return (0.25 + 2.4 * a * (1 - a)) * (this.cfg.rollFrequency == null ? 1 : this.cfg.rollFrequency);
	};

	// Plays the roll from p0 to p1 over sec seconds, eased, in steps of 1/6
	// (each step is one cached frame). opts(p, t) gives the other options.
	E.rollTo = function* (p0, p1, sec, opts) {
		let e = 0;
		while (true) {
			const t = Math.min(1, e / sec);
			const p = Math.round(lerp(p0, p1, smooth(t)) * 6) / 6;
			this.setPose("roll", Object.assign({}, opts ? opts(p, t) : { head: { eyes: "half" } }, { p: p }), "relaxed");
			if (t >= 1) return;
			const dt = yield;
			e += dt * this.cfg.timeScale;
			if (this.wakeRequest) e += sec; // hurry up
		}
	};

	// Shows one pose for sec seconds (no automatic in-betweens: manualPose).
	E.rollHold = function* (sec, opts) {
		this.setPose("roll", opts, "relaxed");
		let e = 0;
		while (e < sec) {
			e += (yield) * this.cfg.timeScale;
			if (this.wakeRequest) return false;
		}
		return true;
	};

	E.bRoll = function* () {
		const c = this.cat, S = this.S;
		// she needs room to stretch out: not on a narrow module or the cat tree
		const s = this.surf();
		if (s.tree || s.x2 - s.x1 < 46 * S) {
			const r = this.surfRange(this.surfaces.floor);
			const ok = yield* this.goTo("floor", clamp(c.x, r[0], r[1]), rand(11, 15) * S);
			if (!ok) return;
		} else if (chance(0.5)) {
			const r = this.surfRange(s);
			yield* this.walkTo(clamp(c.x + rand(-1, 1) * 60 * S, r[0], r[1]), rand(10, 13) * S);
		}
		// lying down (the usual in-betweens: lower, lower, loaf)
		yield* this.wait(rand(0.3, 0.8), "stand", { head: { eyes: chance(0.5) ? "half" : "open" } }, "relaxed");
		yield* this.wait(rand(0.6, 1.4), "loaf", { head: { eyes: "half" } }, "relaxed");
		if (this.wakeRequest) return;

		this.manualPose = true;
		const self = this;
		const side = function (ex) { return { p: 0, head: { eyes: ex } }; }; // on her side
		// flop onto her side
		this.setPose("loaf", { headDy: 2, head: { eyes: "half" } }, "relaxed");
		yield* this.wait(0.12);
		yield* this.rollHold(rand(0.4, 1.2), side("half"));
		// and over onto her back, wiggling her way up
		yield* this.rollTo(0, 1, rand(0.55, 0.8), function (p, t) { return { wig: t > 0.3 && t < 0.8 ? (t < 0.55 ? 1 : -1) : 0, head: { eyes: "half" } }; });

		// up there: a little show
		const mood = weighted({ wiggle: 3, relax: 2, play: 1.4 });
		const dur = rand(2.5, 6.5);
		const eyes = mood === "play" ? "open" : mood === "relax" ? "half" : "happy";
		if (chance(mood === "relax" ? 0.25 : 0.45)) this.emote("heart");
		let e = 0, next = 0, wig = 0, kick = 0, bat = 0, blink = 0;
		while (e < dur && !this.wakeRequest) {
			next -= this.brainDt * this.cfg.timeScale;
			if (next <= 0) {
				if (mood === "wiggle") {
					// rubbing her back on the floor: twist, twist, pause
					wig = wig > 0 ? -1 : 1;
					kick = wig > 0 ? 1 : 2;
					next = rand(0.14, 0.22);
					if (chance(0.12)) { wig = 0; kick = 0; next = rand(0.5, 1.1); }
				} else if (mood === "play") {
					// batting at something above her
					bat = bat ? 0 : (chance(0.7) ? 1 : 0);
					kick = chance(0.4) ? (kick === 1 ? 2 : 1) : 0;
					wig = chance(0.2) ? (chance(0.5) ? 1 : -1) : 0;
					next = bat ? rand(0.15, 0.25) : rand(0.25, 0.6);
				} else {
					// relaxed: lying still, now and then a lazy paw stretch or slow blink
					wig = 0; bat = 0;
					kick = chance(0.3) ? (chance(0.5) ? 1 : 2) : 0;
					blink = chance(0.35) ? rand(0.6, 1.4) : 0;
					next = rand(0.6, 1.6);
				}
			}
			if (blink > 0) blink -= this.brainDt * this.cfg.timeScale;
			const ex = mood === "relax" && blink > 0 ? "closed" : eyes;
			this.setPose("roll", { p: 1, wig: wig, kick: kick, bat: bat, head: { eyes: ex, mouth: mood === "play" && bat ? "meow" : undefined } }, "relaxed");
			const dt = yield;
			e += dt * this.cfg.timeScale;
		}

		// out of it: on over to the other side, or back the way she came
		if (!this.wakeRequest && chance(0.55)) {
			yield* this.rollTo(1, 2, rand(0.55, 0.8), function (p, t) { return { wig: t > 0.2 && t < 0.6 ? -1 : 0, head: { eyes: "half" } }; });
			yield* this.rollHold(rand(0.4, 1.4), { p: 2, head: { eyes: "half" } });
			this.setPose("loaf", { headDy: 2, head: { eyes: "half" } }, "relaxed");
			yield* this.wait(0.12);
		} else {
			yield* this.rollTo(1, 0, rand(0.5, 0.7), function () { return { head: { eyes: "half" } }; });
			yield* this.rollHold(rand(0.3, 0.9), side("half"));
			this.setPose("loaf", { headDy: 2, head: { eyes: "half" } }, "relaxed");
			yield* this.wait(0.12);
		}
		this.setPose("loaf", { head: { eyes: "open" } }, "sit");
		this.manualPose = false;
		this.wakeRequest = false;
		yield* this.wait(rand(0.5, 1.5), "loaf", { head: { eyes: "open" } }, "sit");
		// cats often wash after a good roll
		if (chance(0.35)) yield* self.bGroom();
	};
})(typeof window !== "undefined" ? window : this);

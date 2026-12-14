/* Hildegard dances: a disco ball comes down from the ceiling, colored
 * lights sweep over the mirror and she stands up on her hind legs and
 * dances, with real moves: hip swing, disco finger, paws in the air,
 * rolling paws, side steps, clapping, kicks and a full pirouette.
 *
 * The "dance" pose (front view, upright on her hind legs) is added to the
 * sprites here, with in-between frames for standing up and getting down
 * (TRANSITIONS) and its natural head view (HEAD_DEFAULT). Every move is a
 * handful of cached frames played on the beat, so it stays smooth on a
 * Raspberry Pi 4. The lights are plain radial gradients moved by
 * transform (no filters, no blur).
 *
 * Event 101 "Tanzfläche" (any time); event 30 "Disco-Nacht" (Friday
 * midnight) uses the same show, a bit longer.
 */
(function (root) {
	"use strict";

	const SP = root.HildegardSprites;
	const HE = root.HildegardEngine;
	if (!SP || !SP.POSES) return;

	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

	// ------------------------------------------------------------ the pose

	// Back of her head (12 x 11): all black, ears from behind.
	const HEAD_BACK = [
		".K........K.",
		".KK......KK.",
		"KKKK....KKKK",
		"KKKKKkkKKKKK",
		"KKKKKKKKKKKK",
		"KKKKkKKkKKKK",
		"KKKKKKKKKKKK",
		"kKKKKKKKKKKk",
		".KKKKKKKKKK.",
		"..KKKKKKKK..",
		"...kKKKKk..."
	];

	// Upright on her hind legs, seen from the front, like sitUp but standing.
	// o.rise 0..1: 0 = sitting up (in-between), 1 = standing tall.
	// o.sway -2..2: hips out to one side (the head leans the other way).
	// o.bob 0/1: knees bent on the beat.
	// o.arms: down, up, hips, point, pointLow, out, wave, roll, clap, chest.
	// o.frame 0/1 wiggles the arms. o.step "L"/"R": one hind paw lifted;
	// o.kick "L"/"R": one hind leg kicked out to the side.
	// o.view: 0 front, 1 three quarters, 2 profile, 3 back; negative = the
	// same turned the other way (a pirouette is 0 1 2 3 -2 -1 0).
	const CX = 15.5;
	function dance(g0, o) {
		o = o || {};
		const view = o.view | 0, av = Math.min(3, Math.abs(view)), back = av === 3;
		const rise = o.rise == null ? 1 : clamp(o.rise, 0, 1);
		const sway = clamp(o.sway || 0, -2, 2);
		const bob = o.bob ? 1 : 0;
		const f = o.frame ? 1 : 0;
		const g = new SP.Grid(); // body, drawn full width, squeezed for the turned views
		const hipY = Math.round(lerp(19.6, 18, rise)) + bob;
		const cy = lerp(14.2, 11.6, rise) + bob, ry = lerp(8.4, 7.2, rise);
		const shift = function (y) { return Math.round(sway * clamp((y - 6) / 13, 0, 1)); };
		const sy = Math.round(cy - ry * 0.45); // shoulders
		const shx = shift(sy);
		const Lsh = [CX - 3.5 + shx, sy], Rsh = [CX + 3.5 + shx, sy];
		// an arm: drawn on its own, then laid over the body with a thin
		// shaded edge where it crosses the white chest, so it still reads
		const arm = function (s, pts, c) {
			const a = new SP.Grid();
			let p0 = s;
			for (let i = 0; i < pts.length; i++) {
				const p1 = [Math.round(CX + pts[i][0] + shx), Math.round(sy + pts[i][1])];
				limbLine(a, Math.round(p0[0]), Math.round(p0[1]), p1[0], p1[1], c);
				p0 = p1;
			}
			a.set(p0[0], p0[1], "W"); a.set(p0[0] + 1, p0[1], "W"); a.set(p0[0], p0[1] + 1, "W"); a.set(p0[0] + 1, p0[1] + 1, "W");
			const GW = SP.GW;
			for (let i = 0; i < a.p.length; i++) {
				if (a.p[i]) { g.p[i] = a.p[i]; continue; }
				const x = i % GW;
				const n = (x > 0 && a.p[i - 1]) || (x < GW - 1 && a.p[i + 1]) || a.p[i - GW] || a.p[i + GW];
				if (n && (g.p[i] === "W" || g.p[i] === "w")) g.p[i] = "O";
			}
		};
		// arms: [left, right], each a list of points relative to (CX, shoulders)
		const A = {
			down: [[[-4, 6]], [[3, 6]]],
			chest: [[[-2, 4 - f]], [[1, 4 - f]]],
			up: [[[-8, -3], [-9 - f, -9 + f]], [[7, -3], [8 + f, -9 + f]]],
			hips: [[[-8, 3], [-5, 7]], [[7, 3], [4, 7]]],
			point: [[[-8, 3], [-5, 7]], [[7, -4], [10, -9 + f]]],
			pointLow: [[[-8, 3], [-5, 7]], [[8, 5], [10, 9 - f]]],
			out: [[[-8, -1 + f], [-11, -2 + f]], [[7, -1 - f], [10, -2 - f]]],
			wave: [[[-8, 3], [-5, 7]], [[7, -3], [7 + f * 3, -9]]],
			roll: f ? [[[-3, 2]], [[1, 5]]] : [[[-3, 5]], [[1, 2]]],
			clap: f ? [[[-2, 1]], [[1, 1]]] : [[[-5, 2]], [[4, 2]]]
		};
		const arms = A[o.arms] || A.down;
		// arms seen from behind (or the far one in profile) go behind the body
		const behind = back ? [0, 1] : av === 2 ? [0] : [];
		behind.forEach(function (i) { arm(i ? Rsh : Lsh, arms[i], "w"); });

		// hind legs
		if (rise < 0.5) {
			g.ellipse(11.5, 19.8, 3.4, 3.8, function (x, y) { return y < 17 && x < 11 ? "k" : "K"; });
			g.ellipse(19.5, 19.8, 3.4, 3.8, function (x, y) { return y < 17 && x > 20 ? "k" : "K"; });
			g.stamp(["WWW"], 9, 23); g.stamp(["WWW"], 20, 23);
		} else {
			const hx = shift(hipY);
			const leg = function (side) {
				const x = side < 0 ? 12.5 + hx : 18.5 + hx; // hip
				const step = o.step === (side < 0 ? "L" : "R"), kick = o.kick === (side < 0 ? "L" : "R");
				g.ellipse(x, hipY, 2.7, 3, side < 0 ? function (xx, yy) { return yy < hipY - 1 && xx < x - 1 ? "k" : "K"; } : "K");
				if (kick) {
					const fx = Math.round(x + side * 7), fy = 20;
					limbLine(g, Math.round(x), hipY + 1, fx, fy, "K");
					limbLine(g, Math.round(x), hipY + 2, fx, fy + 1, "K");
					g.stamp(["WW", "WW"], side < 0 ? fx - 1 : fx, fy);
					return;
				}
				const kx = Math.round(x + side * (step ? 1.5 : 0.5)), footY = step ? 21 : 23;
				for (let y = hipY + 1; y <= footY - 1; y++) {
					const c = y >= footY - 2 ? "W" : "K";
					const xx = y <= hipY + 2 ? Math.round(x) : kx;
					g.set(xx - 1, y, c); g.set(xx, y, c);
				}
				// paw (toes point out a little)
				if (side < 0) g.stamp(["WWW"], kx - 2, footY); else g.stamp(["WWW"], kx - 1, footY);
			};
			leg(-1); leg(1);
		}

		// torso, row by row so the hips can swing out
		const rx = lerp(5, 5.2, rise);
		for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
			const dy = (y - cy) / ry;
			if (dy * dy > 1) continue;
			const half = rx * Math.sqrt(1 - dy * dy), d = shift(y);
			for (let x = Math.ceil(CX - half); x <= Math.floor(CX + half); x++) {
				const u = x - CX; // -4.5 .. 4.5
				let c;
				if (back) c = Math.abs(u + 0.5) < 1 && y < cy ? "k" : "K"; // a sheen along the spine
				else if (av === 2) c = u > 0.5 ? (u > half - 1.2 && y < cy - 2 ? "K" : "W") : "K"; // chest in front
				else {
					const wh = y < cy - 2 ? 1.6 : 2.3, c0 = av === 1 ? 1.5 : 0;
					c = Math.abs(u - c0) <= wh ? "W" : Math.abs(u - c0) <= wh + 1 && y > cy - 1 ? "w" : "K";
				}
				g.set(x + d, y, c);
			}
		}
		// arms in front
		[0, 1].forEach(function (i) { if (behind.indexOf(i) < 0) arm(i ? Rsh : Lsh, arms[i], av === 2 && !i ? "w" : "W"); });

		// squeeze for the turned views, and mirror for negative ones
		const w = [1, 0.72, 0.55, 1][av], flip = view < 0;
		const mx = function (x) { const xx = Math.round(CX + (x - CX) * w); return flip ? 31 - xx : xx; };
		for (let y = -SP.OY; y < SP.GH - SP.OY; y++) {
			for (let x = -SP.OX; x < SP.GW - SP.OX; x++) {
				const c = g.get(x, y);
				if (c) g0.set(mx(x), y, c);
			}
		}
		// head (not squeezed): leans against the hips
		const hdx = -Math.round(sway / 2) + [0, 1, 1, 0][av];
		const hy = Math.round(lerp(-1, -3, rise)) + bob + (o.headDy || 0);
		let hx = 10 + hdx;
		if (flip) hx = 31 - hx - 11;
		if (back) {
			g0.stamp(flip ? HEAD_BACK.map(function (r) { return r.split("").reverse().join(""); }) : HEAD_BACK, hx, hy);
			g0.head = [hx, hy, 0]; g0.mouth = null;
		} else {
			const h = Object.assign({ look: 2 }, o.head || {});
			if (av) h.turn = (flip ? -1 : 1) * Math.min(2, av);
			SP_head(g0, hx, hy, h);
		}
		// tail: up and swishing behind her; seen from behind it is in front
		const tb = flip ? 31 - 20 : 20;
		if (back) return { base: [Math.round(CX + shift(hipY)), hipY + 1], tail: { angle: -1.75, curl: 0.1, len: 10, onTop: true } };
		return { base: [tb + shift(hipY), hipY], tail: { angle: flip ? -2.4 : -0.75, curl: flip ? 0.1 : -0.1, len: 10 } };
	}

	// a 1 px line (arms, kicked legs)
	function limbLine(g, x0, y0, x1, y1, c) {
		const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
		for (let i = 0; i <= n; i++) {
			const x = Math.round(lerp(x0, x1, i / n)), y = Math.round(lerp(y0, y1, i / n));
			g.set(x, y, c);
			if (Math.abs(y1 - y0) >= Math.abs(x1 - x0)) g.set(x + 1, y, c); else g.set(x, y + 1, c);
		}
	}

	function SP_head(g, x, y, h) { SP.head(g, x, y, h); }

	SP.POSES.dance = dance;

	// in-between frames: standing up on her hind legs and getting down again
	const T = SP.TRANSITIONS;
	const SQUAT = ["squat", {}, 0.09], SIT_DOWN = ["sit", { headDy: 1 }, 0.08], SIT_TURN = ["sit", { head: { look: 2 } }, 0.1];
	const UP0 = ["sitUp", { paws: "hold" }, 0.09], UP1 = ["dance", { rise: 0.6, arms: "chest" }, 0.09];
	const add = function (k, v) { if (!T[k]) T[k] = v; };
	add("stand>dance", [SQUAT, SIT_DOWN, SIT_TURN, UP0, UP1]);
	add("dance>stand", [UP1, UP0, SIT_TURN, SIT_DOWN, SQUAT]);
	add("sitFront>dance", [["sitFront", { headDy: -1 }, 0.08], UP0, UP1]);
	add("dance>sitFront", [UP1, UP0, ["sitFront", { headDy: -1 }, 0.08]]);
	add("sit>dance", [SIT_TURN, UP0, UP1]);
	add("dance>sit", [UP1, UP0, SIT_TURN]);
	add("sitUp>dance", [UP1]);
	add("dance>sitUp", [UP1]);
	add("loaf>dance", [["loaf", { headDy: -2 }, 0.08], ["loaf", { headDy: -4 }, 0.08], SIT_TURN, UP0, UP1]);
	add("dance>loaf", [UP1, UP0, SIT_TURN, ["loaf", { headDy: -4 }, 0.08], ["loaf", { headDy: -2 }, 0.08]]);

	if (!HE || !HE.addEvent) return;
	if (HE.HEAD_DEFAULT) HE.HEAD_DEFAULT.dance = 0;
	const EM = HE.EMOTE;
	const onFloor = HE.onFloor;

	// ----------------------------------------------------------- the show

	// disco ball, 12 x 11, three frames: the mirror tiles turn
	const BALL = (function () {
		const frames = [];
		for (let k = 0; k < 4; k++) {
			const rows = [];
			for (let y = 0; y < 11; y++) {
				let r = "";
				for (let x = 0; x < 12; x++) {
					const dx = (x - 5.5) / 6, dy = (y - 5) / 5.6;
					if (dx * dx + dy * dy > 1) { r += "."; continue; }
					// tiles: a grid that slides sideways as the ball turns
					const lon = Math.floor((Math.asin(clamp(dx / Math.sqrt(Math.max(0.01, 1 - dy * dy)), -1, 1)) / Math.PI * 2 + 1) * 3 + k * 0.75);
					const lat = Math.floor((dy + 1) * 3);
					const lit = (lon + lat) % 2 === 0;
					const rim = dx * dx + dy * dy > 0.6;
					r += lit ? (rim ? "S" : "i") : (rim ? "l" : "s");
				}
				rows.push(r);
			}
			frames.push(rows);
		}
		return frames;
	})();
	const LIGHTS = ["255,60,140", "60,170,255", "255,220,60", "110,255,140", "190,100,255", "255,140,40"];

	// Builds the disco: string + ball coming down, light spots, rays.
	// Returns { ball, line, spots, rays, glint(), away() }.
	function disco(self, bx) {
		const S = self.S, W = self.W, H = self.H;
		const hang = Math.round(H * 0.16);
		const str = document.createElement("div");
		str.style.cssText = "width:2px;height:" + hang + "px;background:linear-gradient(#666,#bbb)";
		const line = self.prop(str, { x: bx, y: -hang, w: 2, h: hang, ax: 1, ay: hang, layer: "under" });
		const ball = self.prop(BALL, { x: bx, y: -hang, ay: 0, layer: "under" });
		ball.down = 0;
		ball.update = function (p) {
			if (p.up != null) { p.up += this.frameDt / 2.2; p.y = lerp(p.y0, -14 * S, ease(p.up)); if (p.up >= 1) { this.killProp(p); this.killProp(line); } }
			else { p.down = Math.min(1, p.down + this.frameDt / 2.6); p.y = lerp(-14 * S, hang, ease(p.down)); }
			line.y = p.y;
			p.frame = Math.floor(p.t * 6) % 4;
			p.rot = Math.sin(p.t * 1.3) * 4; // swings a little on its string
		};
		// light spots sweeping over the whole mirror
		const spots = [];
		for (let i = 0; i < LIGHTS.length; i++) {
			const el = document.createElement("div");
			const sz = Math.round(rand(90, 150) * S / 4);
			el.className = "hildegard-glow";
			el.style.width = el.style.height = sz + "px";
			el.style.background = "radial-gradient(circle, rgba(" + LIGHTS[i] + ",0.6) 0%, rgba(" + LIGHTS[i] + ",0.25) 35%, rgba(" + LIGHTS[i] + ",0) 70%)";
			const spot = self.prop(el, { x: bx, y: hang, w: sz, h: sz, ax: sz / 2, ay: sz / 2, layer: "under", fadeIn: 1.6, op: 0.85 });
			const ph = rand(0, 6), sp = rand(0.3, 0.6), dir = i % 2 ? 1 : -1;
			spot.update = function (p) {
				const a = p.t * sp * dir + ph;
				p.x = bx + Math.sin(a) * W * 0.45;
				p.y = H * 0.55 + Math.cos(a * 1.3 + ph) * H * 0.38;
				p.sx = p.sy = 1 + 0.15 * Math.sin(p.t * 2.2 + ph); // pulse
			};
			spots.push(spot);
		}
		// soft rays from the ball, turning slowly
		const rays = [];
		for (let i = 0; i < 4; i++) {
			const el = document.createElement("div");
			const len = Math.round(H * 0.7), wd = Math.round(10 * S);
			el.className = "hildegard-beam";
			el.style.width = wd + "px"; el.style.height = len + "px";
			el.style.background = "linear-gradient(rgba(" + LIGHTS[i] + ",0.35), rgba(" + LIGHTS[i] + ",0))";
			el.style.clipPath = "polygon(45% 0, 55% 0, 100% 100%, 0 100%)";
			const ray = self.prop(el, { x: bx, y: hang, w: wd, h: len, ax: wd / 2, ay: 0, layer: "under", fadeIn: 2.5, op: 0.7 });
			const a0 = i * 90;
			ray.update = function (p) {
				p.x = ball.x; p.y = ball.y + 5 * S;
				p.rot = a0 + p.t * 22;
				p.op = 0.45 + 0.25 * Math.sin(p.t * 3 + i);
			};
			rays.push(ray);
		}
		return {
			ball: ball, line: line, spots: spots, rays: rays,
			ready: function () { return ball.down >= 1; },
			glint: function () {
				const sc = Math.max(2, S - 1);
				const g = self.prop(EM.star, { x: ball.x + rand(-4, 4) * S, y: ball.y + rand(2, 9) * S, ay: 1.5 * sc, scale: sc, layer: "under" });
				g.update = function (p) { const u = p.t / 0.5; p.k = Math.sin(Math.PI * Math.min(1, u)); p.sx = p.sy = 0.6 + 0.6 * p.k; if (u >= 1) this.killProp(p); };
			},
			away: function () {
				spots.concat(rays).forEach(function (p) { self.killProp(p, 1.8); });
				ball.y0 = ball.y; ball.up = 0;
			}
		};
	}

	// The dance itself: moves on the beat. A move is a list of frames, one
	// per half beat: [opts, dxSteps] (dxSteps moves her sideways in art px).
	const BEAT = 0.5; // 120 bpm
	const M = {
		hipSwing: function () {
			const a = pick(["hips", "chest", "down"]);
			return [-1, -2, -1, 0, 1, 2, 1, 0].map(function (s, i) { return { arms: a, sway: s, bob: i % 2, head: { eyes: "happy" } }; });
		},
		discoFinger: function () {
			const out = [];
			for (let i = 0; i < 4; i++) {
				out.push({ arms: "point", sway: 1, head: { eyes: "open", turn: 1 } });
				out.push({ arms: "pointLow", sway: -1, bob: 1, head: { eyes: "open", turn: 1 } });
			}
			return out;
		},
		pawsUp: function () {
			const out = [];
			for (let i = 0; i < 8; i++) out.push({ arms: "up", frame: i % 2, step: i % 4 === 1 ? "L" : i % 4 === 3 ? "R" : null, bob: i % 2, head: { eyes: "happy", mouth: i % 4 === 2 ? "meow" : undefined } });
			return out;
		},
		paddle: function () {
			const out = [];
			for (let i = 0; i < 8; i++) out.push({ arms: "roll", frame: i % 2, sway: i % 4 < 2 ? 1 : -1, bob: i % 2, head: { eyes: "open" } });
			return out;
		},
		sideStep: function (dir) {
			const out = [];
			for (let i = 0; i < 8; i++) {
				const d = i < 4 ? dir : -dir;
				out.push({ arms: i % 2 ? "out" : "clap", frame: i % 2, step: i % 2 ? (d > 0 ? "R" : "L") : null, sway: d, bob: (i + 1) % 2, head: { eyes: "happy" }, dx: d * 3 });
			}
			return out;
		},
		clap: function () {
			const out = [];
			for (let i = 0; i < 8; i++) out.push({ arms: "clap", frame: i % 2, bob: i % 2, sway: i % 4 === 0 ? -1 : i % 4 === 2 ? 1 : 0, head: { eyes: i % 2 ? "happy" : "open" } });
			return out;
		},
		kicks: function () {
			const out = [];
			for (let i = 0; i < 8; i++) out.push({ arms: "out", frame: 0, kick: i % 4 === 1 ? "L" : i % 4 === 3 ? "R" : null, bob: i % 2 ? 0 : 1, head: { eyes: "wide" } });
			return out;
		},
		wave: function () {
			const out = [];
			for (let i = 0; i < 8; i++) out.push({ arms: "wave", frame: i % 2, sway: i % 2 ? 1 : -1, head: { eyes: "happy" } });
			return out;
		}
	};
	// a pirouette on one beat count: front, three quarters, profile, back, ...
	const SPIN = [0, 1, 2, 3, -2, -1, 0];

	function* spin(self, arms) {
		for (let i = 1; i < SPIN.length; i++) {
			yield* self.hold(0.085, "dance", { view: SPIN[i], arms: arms, bob: i === 3 ? 1 : 0, head: { eyes: "happy", turnFix: Math.max(-2, Math.min(2, SPIN[i] === 3 ? 0 : SPIN[i])) } }, "up");
		}
	}

	// Moves her sideways smoothly, but never off her surface.
	function slide(self, dx, sec, r) {
		const c = self.cat, x0 = c.x, x1 = clamp(c.x + dx, r[0], r[1]);
		return function (e) { c.x = lerp(x0, x1, ease(e / sec)); };
	}

	function* routine(self, T, d) {
		const S = self.S, c = self.cat;
		const r = self.surfRange(self.surf());
		let t = 0, nt = 0, spun = false, last = null;
		const order = ["hipSwing", "discoFinger", "pawsUp", "paddle", "sideStep", "clap", "kicks", "wave"];
		while (t < T) {
			let name = pick(order);
			if (name === last) name = pick(order);
			last = name;
			const frames = name === "sideStep" ? M.sideStep(c.x < (r[0] + r[1]) / 2 ? 1 : -1) : M[name]();
			for (let i = 0; i < frames.length; i++) {
				const fr = frames[i];
				const opts = { arms: fr.arms, frame: fr.frame, sway: fr.sway, bob: fr.bob, step: fr.step, kick: fr.kick, head: fr.head };
				const mv = fr.dx ? slide(self, fr.dx * S, BEAT * 0.8, r) : null;
				let e = 0;
				yield* self.hold(BEAT / 2, "dance", opts, "up", function (ee, dt) {
					e = ee;
					if (mv) mv(e);
					nt += dt;
					if (nt > 1.4) { nt = 0; self.emote("note"); }
					if (d && chance(dt * 2.5)) d.glint();
				});
				// the off beat: knees straighten (or bend), arms hold
				const o2 = Object.assign({}, opts, { bob: opts.bob ? 0 : 1, frame: fr.frame });
				yield* self.hold(BEAT / 2, "dance", o2, "up", function (ee, dt) {
					if (mv) mv(e + ee);
					if (d && chance(dt * 2.5)) d.glint();
				});
				t += BEAT;
			}
			// a pirouette now and then (always at least one)
			if ((!spun && t > T * 0.4) || chance(0.25)) {
				spun = true;
				yield* self.hold(0.25, "dance", { arms: "up", bob: 1, head: { eyes: "happy" } }, "up");
				yield* spin(self, "up");
				if (chance(0.4)) yield* spin(self, "up");
				t += 1;
			}
		}
		// big finish: disco finger up, held
		yield* self.hold(0.3, "dance", { arms: "chest", bob: 1, head: { eyes: "open" } }, "up");
		self.emoteArt(EM.spark, 1.4, 0);
		yield* self.hold(1.8, "dance", { arms: "point", sway: 2, head: { eyes: "happy" } }, "up");
	}

	// The whole show. long: Friday-midnight version.
	function* show(long) {
		const S = this.S, c = this.cat;
		if (!(yield* onFloor(this, 30))) return;
		// she hears the music first
		this.emote("note");
		yield* this.hold(1.2, "sitFront", { head: { eyes: "open", look: 0 } }, "up");
		const d = disco(this, c.x);
		this.dim(0.4, 2.5);
		this.lookAt(d.ball);
		let w = 0;
		while (!d.ready() && w < 4) { this.setPose("sitFront", { head: { eyes: "wide" } }, "up"); w += yield; }
		this.lookNo();
		yield* this.hold(0.5, "sitFront", { head: { eyes: "happy" } }, "up");
		// head bobbing in, then up she gets
		yield* this.hold(2, "sitFront", {}, "up", function (e) {
			const b = Math.floor(e / (BEAT / 2));
			this.setPose("sitFront", { headDy: b % 2, head: { eyes: "happy", look: 2 } }, "up");
			if (chance(this.frameDt * 2.5)) d.glint();
		});
		yield* this.hold(0.6, "dance", { arms: "chest", head: { eyes: "open" } }, "up");
		yield* routine(this, long ? rand(45, 60) : rand(26, 36), d);
		// lights off, ball back up, she sits down happy
		this.dim(0, 2.5);
		d.away();
		yield* this.hold(0.6, "dance", { arms: "chest", head: { eyes: "happy" } }, "up");
		this.emote("heart");
		yield* this.hold(2.4, "sitFront", { head: { eyes: "half", look: 2 } }, "sit");
	}
	HE.discoShow = show;
	HE.danceRoutine = routine;

	// ---------------------------------------------------- 101. Tanzfläche
	HE.addEvent({
		id: "tanz", n: 101, title: "Tanzfläche", anytime: true,
		// a little more likely in the evening, rare deep in the night
		weight: function (ctx) { return ctx.hour >= 18 ? 1.6 : ctx.hour < 6 ? 0.3 : 1; },
		run: function* () { yield* show.call(this, false); }
	});
})(typeof window !== "undefined" ? window : this);

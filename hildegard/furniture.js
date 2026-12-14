/* Hildegard's furniture: bigger cat things from the toy box. A second menu
 * folds out upward from the cat button (cat bed, food bowl, water fountain,
 * scratching post, crinkle tunnel, cat grass). Every piece is delivered by
 * Meow Prime, stays a few minutes and she uses it: sleeps in the bed, eats,
 * drinks, scratches, races through the tunnel, nibbles the grass. Then it
 * shrinks away again, smoothly.
 *
 * Plugs into HildegardEngine through small hooks (buildFurnMenu,
 * furnWeights, bFurn, updateFurn, furnNotify). Delivery goes through the
 * shared Meow Prime helper (this.deliverNow, delivery.js) when it is there.
 * Every piece is two or three small canvases moved with CSS transforms by
 * the event props (events.js), cheap on a Raspberry Pi 4.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE || !HE.prototype.prop) return;
	const E = HE.prototype;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
	const easeIn = function (t) { t = clamp(t, 0, 1); return t * t * t; };
	const easeBack = function (t) { t = clamp(t, 0, 1); const s = 1.7; t -= 1; return 1 + t * t * ((s + 1) * t + s); };

	Object.assign(HE.DEFAULTS, {
		furniture: true,          // furniture menu above the toy box button
		furnitureItems: ["bed", "bowl", "fountain", "post", "tunnel", "grass"],
		furnitureMinutes: 5,      // how long a piece stays on the screen
		furnitureMax: 3,          // at most this many pieces at once
		randomFurniture: true,    // Meow Prime also brings a random piece now and then
		randomFurnitureInterval: [30, 60] // minutes between two surprise deliveries (min, max)
	});

	// ---------------------------------------------------------------- art
	const PAL = {
		// bed
		b: "#8796c0", B: "#5a6890", o: "#3e4866", c: "#f1e6cc", C: "#d8c8a4",
		// bowl (pink, so it never looks like the kibble bowl of feeding.js)
		P: "#e0558a", p: "#ffb3cf", D: "#5a1f33", T: "#8e3a2a", t: "#c0644c", W: "#ffffff",
		// fountain
		F: "#f2f4f8", f: "#c4cad6", A: "#7fd4ff", a: "#3c9ad8", i: "#ffffff", n: "#3b6fd8",
		// scratching post
		s: "#d8c7a2", S: "#b9a47c", g: "#9a9aa6", G: "#6e6e7a", R: "#e2434b", r: "#ff8a8f", l: "#cfcfcf",
		// tunnel
		u: "#8a5cf0", v: "#b694ff", U: "#5a36b0", k: "#140e1c",
		// grass
		E: "#4caf50", e: "#8ee07a", h: "#2e7d32", M: "#c8643c", m: "#9a4528", O: "#e8915e"
	};
	function art(rows, scale) { return HE.pixelArt(rows, PAL, scale); }

	// A grid of palette letters drawn by code (round things are easier so).
	function grid(w, h) {
		const g = [];
		for (let y = 0; y < h; y++) g.push(new Array(w).fill("."));
		g.set = function (x, y, ch) { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = ch; };
		g.rows = function () { return g.map(function (r) { return r.join(""); }); };
		return g;
	}

	// Cat bed: a plush ring seen a little from above. The back half (and the
	// cushion) sits behind her, the front rim in front, so she lies *in* it.
	function bedArt() {
		const w = 36, h = 14, cx = 17.5, cy = 6.5;
		const back = grid(w, h), front = grid(w, h);
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const ox = (x - cx) / 17.8, oy = (y - cy) / 7;
				if (ox * ox + oy * oy > 1) continue;
				const ix = (x - cx) / 13.2, iy = (y - 5.6) / 3.6;
				const inner = ix * ix + iy * iy <= 1;
				if (inner) { back.set(x, y, y <= 3 ? "C" : "c"); continue; }
				const edge = ox * ox + oy * oy > 0.8;
				if (y > 5.6) {
					// front rim: light on top, darker below, outline at the bottom
					front.set(x, y, edge && y > 9 ? "o" : y < 8 ? "b" : "B");
				} else back.set(x, y, edge && y < 2 ? "o" : y < 2 ? "b" : "B");
			}
		}
		return { back: back.rows(), front: front.rows() };
	}

	// Food bowl, two layers like the feeding bowl: food behind her head,
	// the front wall in front of it. Wet food in three levels.
	const BOWL_FRONT = [
		"pppppppppppppp",
		".PPPPPPPPPPPP.",
		".PPPPPWPWPPPP.",
		"..PPPPPWPPPP.."
	];
	const BOWL_BACK = [
		["..............", ".pppppppppppp.", "pDDDDDDDDDDDDp"],
		["..............", ".pppppppppppp.", "pDDtTDDDTtTDDp"],
		["..............", ".pTtTtTtTtTtp.", "pTtTtTtTtTtTtp"],
		["....tTtTtT....", ".TtTtTtTtTtTt.", "pTtTtTtTtTtTtp"]
	];

	// Water fountain: a white bowl with a bubbling spout (three frames).
	const FOUNT_BASE = [
		"..aAAAAAAAAAa..",
		".fFFFFFFFFFFFf.",
		".FFFFFFFFFFFFF.",
		".FFFnnnnnnnFFF.",
		".FFFFFFFFFFFFF.",
		"..fFFFFFFFFFf..",
		"..fffffffffff.."
	];
	const FOUNT_TOP = [
		["......iAi......", ".......A.......", ".....AaAaA....."],
		[".......i.......", "......AAA......", "....aAAiAAa...."],
		["...............", ".......A.......", ".....AaiaA....."]
	];
	const FOUNT = FOUNT_TOP.map(function (t) { return t.concat(FOUNT_BASE); });

	// Scratching post: sisal trunk on a grey base, a pompom on a string.
	function postArt() {
		const rows = ["..gggggggggggg..", "..GGGGGGGGGGGG.."];
		for (let i = 0; i < 20; i++) rows.push(i % 2 ? ".....SssssS....." : ".....ssssss.....");
		rows.push(".gggggggggggggg.", "gggggggggggggggg", "GGGGGGGGGGGGGGGG");
		return rows;
	}

	// Crinkle tunnel seen from the side, a dark opening at each end.
	function tunnelArt() {
		const w = 42, h = 18;
		const g = grid(w, h);
		for (let x = 2; x < w - 2; x++) {
			for (let y = 0; y < h; y++) {
				if ((x === 2 || x === w - 3) && (y === 0 || y === h - 1)) continue;
				const ring = (x - 2) % 6 === 0;
				g.set(x, y, ring ? "U" : y <= 1 ? "v" : y >= h - 2 ? "U" : y === 3 ? "v" : "u");
			}
		}
		[[2.2, 1], [w - 3.2, -1]].forEach(function (end) {
			for (let y = 0; y < h; y++) {
				for (let x = 0; x < w; x++) {
					const ox = (x - end[0]) / 2.6, oy = (y - (h - 1) / 2) / ((h - 0.5) / 2);
					const d = ox * ox + oy * oy;
					if (d <= 0.55) g.set(x, y, "k");
					else if (d <= 1) g.set(x, y, "U");
				}
			}
		});
		return g.rows();
	}

	// Cat grass in a clay pot; the blades sway (three frames).
	function grassArt() {
		const blades = [[2, 7, -1], [3, 10, 0], [4, 8, 1], [5, 12, 0], [6, 9, -1], [7, 11, 1], [8, 8, 0], [9, 10, 1], [10, 7, 1]];
		const frames = [];
		[-1, 0, 1].forEach(function (sway) {
			const g = grid(13, 18);
			blades.forEach(function (bl, i) {
				const lean = bl[2] + sway * (i % 2 ? 1 : 0.6);
				for (let k = 0; k < bl[1]; k++) {
					const y = 11 - k, x = Math.round(bl[0] + lean * (k / bl[1]) * 1.6 * (k > bl[1] / 2 ? 1 : 0.5));
					g.set(x, y, k > bl[1] - 3 ? "e" : i % 3 === 0 ? "h" : "E");
				}
			});
			const pot = ["OOOOOOOOOOOOO", ".MMMMMMMMMMM.", ".MMMMMMMMMMM.", "..MMMMMMMMM..", "..mMMMMMMMm..", "...mmmmmmm..."];
			pot.forEach(function (r, y) { for (let x = 0; x < r.length; x++) if (r[x] !== ".") g.set(x, 12 + y, r[x]); });
			frames.push(g.rows());
		});
		return frames;
	}

	const BED = bedArt();
	const ITEMS = HE.FURNITURE = {
		bed: { title: "Katzenbett", w: 36, h: 14 },
		bowl: { title: "Futternapf", w: 14, h: 7 },
		fountain: { title: "Trinkbrunnen", w: 15, h: 10 },
		post: { title: "Kratzsäule", w: 16, h: 25 },
		tunnel: { title: "Raschel-Tunnel", w: 42, h: 18 },
		grass: { title: "Katzengras", w: 13, h: 18 }
	};
	const ICONS = {
		bed: BED.back.map(function (r, y) { return r.split("").map(function (ch, x) { const f = BED.front[y][x]; return f !== "." ? f : ch; }).join(""); }),
		bowl: BOWL_BACK[3].concat(BOWL_FRONT),
		fountain: FOUNT[0],
		post: postArt(),
		tunnel: tunnelArt(),
		grass: grassArt()[1]
	};
	HE.FURNITURE_ICONS = ICONS; // for the Meow Prime shop window (shop.js)
	HE.furnArt = art;

	// ------------------------------------------------------------ the menu

	E.buildFurnMenu = function (box, keepOpen, collapsible) {
		const cfg = this.cfg, self = this;
		if (!cfg.furniture) return;
		const kinds = (cfg.furnitureItems || []).filter(function (k) { return ITEMS[k]; });
		if (!kinds.length) return;
		const tray = this.furnTray = document.createElement("div");
		tray.className = "hildegard-furn-tray";
		this.furnBtns = {};
		kinds.forEach(function (k, i) {
			const b = document.createElement("button");
			b.className = "hildegard-toy-btn hildegard-furn-item";
			b.setAttribute("aria-label", ITEMS[k].title);
			b.title = ITEMS[k].title;
			b.style.setProperty("--n", i + 1);
			b.style.setProperty("--rn", kinds.length - i);
			const rows = ICONS[k];
			const size = Math.max(rows.length, rows[0].length);
			const cv = art(rows, Math.max(1, Math.floor(40 / size)));
			b.appendChild(cv);
			b.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); });
			b.addEventListener("click", function (ev) {
				ev.stopPropagation();
				if (collapsible && !box.classList.contains("open")) return;
				box.classList.add("awake");
				keepOpen();
				b.classList.remove("ping"); void b.offsetWidth; b.classList.add("ping");
				self.orderFurniture(k);
			});
			self.furnBtns[k] = b;
			tray.appendChild(b);
		});
		if (/top/.test(String(cfg.toyBoxPosition))) box.classList.add("furn-down");
		box.appendChild(tray);
	};

	E.markFurnBtn = function (kind, on) {
		const b = this.furnBtns && this.furnBtns[kind];
		if (b) b.classList.toggle("here", !!on);
	};

	E.furnNotify = function (name, payload) {
		if (name !== "HILDEGARD_FURNITURE" && name !== "HILDEGARD_DELIVER") return;
		const k = payload && (payload.item || payload.kind || payload.type) || payload;
		if (ITEMS[k]) this.orderFurniture(k);
	};

	// ------------------------------------------------------------ ordering

	// Tapped in the menu: deliver it, or if it is already here, let it stay longer.
	E.orderFurniture = function (kind) {
		if (!ITEMS[kind] || !this.props || !this.cat) return false;
		this.furn = this.furn || [];
		this.furnQueue = this.furnQueue || [];
		const here = this.furn.find(function (f) { return f.kind === kind && f.state !== "gone"; });
		if (here) {
			if (here.state === "ready") { here.life = this.furnLife(); this.furnWobble(here, 0.14, 0.5); }
			else if (here.state === "leaving" && !here.fading) { here.state = "ready"; here.life = this.furnLife(); }
			return true;
		}
		if (this.furnQueue.indexOf(kind) >= 0) return true;
		this.furnQueue.push(kind);
		return true;
	};
	E.furnLife = function () { return Math.max(0.2, Number(this.cfg.furnitureMinutes) || 5) * 60; };

	// A spot on the floor with room for w art px, away from the toy box,
	// the kibble bowl, the cat tree and the other pieces.
	E.furnSpot = function (w) {
		const S = this.S, self = this;
		const r = this.surfRange(this.surfaces.floor);
		const half = w / 2 * S;
		const lo = Math.max(r[0], half + 4 * S), hi = Math.min(r[1], this.W - half - 4 * S);
		const avoid = [];
		(this.furn || []).forEach(function (f) { if (f.state !== "gone") avoid.push([f.x, (f.w / 2 + 6) * S]); });
		if (this.bowl) avoid.push([this.bowl.x, 16 * S]);
		if (this.tree) avoid.push([this.tree.X, 14 * S]);
		if (this.toyBoxEl) {
			const tg = this.toyBoxEl.querySelector(".hildegard-toy-toggle") || this.toyBoxEl;
			const b = tg.getBoundingClientRect();
			if (b.bottom > this.floorY - 60 * S) avoid.push([(b.left + b.right) / 2, (b.right - b.left) / 2 + 10 * S]);
		}
		let best = (lo + hi) / 2, bestD = -Infinity;
		for (let i = 0; i < 36; i++) {
			const x = hi > lo ? rand(lo, hi) : (lo + hi) / 2;
			let d = 1e9;
			avoid.forEach(function (a) { d = Math.min(d, Math.abs(x - a[0]) - a[1] - half); });
			// not right on top of her, either
			if (self.cat.surf === "floor") d = Math.min(d, Math.abs(x - self.cat.x) - half + 4 * S);
			if (d > bestD) { bestD = d; best = x; }
		}
		return best;
	};

	// An event prop drawn with this file's palette (rows or a list of frames).
	E.furnProp = function (rows, o) {
		const S = this.S;
		const frames = (Array.isArray(rows[0]) ? rows : [rows]).map(function (r) { return art(r, o.scale || S); });
		const p = this.prop(frames[0], o);
		for (let i = 1; i < frames.length; i++) { frames[i].style.display = "none"; p.el.appendChild(frames[i]); }
		p.frames = frames;
		return p;
	};

	// Build the props of a piece, at x on the floor, invisible until delivered.
	E.makeFurniture = function (kind, x) {
		const S = this.S, y = this.floorY;
		const d = ITEMS[kind];
		const f = { kind: kind, x: x, y: y, w: d.w, h: d.h, state: "coming", life: this.furnLife(), props: [], uses: 0, id: "furn:" + kind + ":" + Math.floor(rand(1e5, 1e6)) };
		const add = function (p) { p.op = 1; p.k = 0; f.props.push(p); return p; };
		if (kind === "bed") {
			f.main = add(this.furnProp(BED.back, { x: x, y: y, keep: true, layer: "back" }));
			f.front = add(this.furnProp(BED.front, { x: x, y: y, keep: true }));
		} else if (kind === "bowl") {
			f.food = 1;
			f.main = add(this.furnProp(BOWL_BACK.slice().reverse(), { x: x, y: y - 4 * S, keep: true, layer: "back" }));
			f.front = add(this.furnProp(BOWL_FRONT, { x: x, y: y, keep: true }));
		} else if (kind === "fountain") {
			f.main = add(this.furnProp(FOUNT, { x: x, y: y, keep: true, layer: "back" }));
		} else if (kind === "post") {
			f.main = add(this.furnProp(postArt(), { x: x, y: y, keep: true, layer: "back" }));
			// a pompom dangling from the top on a string
			const str = document.createElement("div");
			str.style.cssText = "width:" + Math.max(1, Math.round(S / 2)) + "px;height:" + 9 * S + "px;background:#cfcfcf";
			f.str = add(this.prop(str, { x: x + 5 * S, y: y - 23 * S, w: Math.max(1, Math.round(S / 2)), h: 9 * S, ay: 0, keep: true, layer: "back" }));
			f.pom = add(this.furnProp([".RR.", "RrRR", "RRrR", ".RR."], { x: x + 5 * S, y: y - 14 * S, keep: true, layer: "back", ay: 0 }));
		} else if (kind === "tunnel") {
			f.main = add(this.furnProp(tunnelArt(), { x: x, y: y, keep: true }));
		} else if (kind === "grass") {
			f.main = add(this.furnProp(grassArt(), { x: x, y: y, keep: true, layer: "back" }));
		}
		// the front layer follows the back layer's squash and wobble
		if (f.front) f.front.update = function (p) { p.sx = f.main.sx; p.sy = f.main.sy; p.rot = f.main.rot; };
		const self = this;
		f.main.update = function (p, dt) { self.animFurn(f, p, dt); };
		return f;
	};

	// Little idle animations: water bubbles, grass sways, the pompom swings.
	E.animFurn = function (f, p, dt) {
		const S = this.S;
		f.t = (f.t || 0) + dt;
		if (f.kind === "fountain") p.frame = Math.floor(f.t / 0.16) % 3;
		else if (f.kind === "grass") {
			f.wig = Math.max(0, (f.wig || 0) - dt * 0.8);
			const sp = 0.9 + f.wig * 6;
			f.ph = (f.ph || 0) + dt * sp;
			p.frame = [1, 2, 1, 0][Math.floor(f.ph) % 4];
		} else if (f.kind === "bowl") {
			const lvl = f.food <= 0.01 ? 0 : f.food < 0.34 ? 1 : f.food < 0.67 ? 2 : 3;
			p.frame = 3 - lvl;
		}
		if (f.pom) {
			f.pv = (f.pv || 0) - (f.pa || 0) * 30 * dt - (f.pv || 0) * 1.2 * dt;
			f.pa = (f.pa || 0) + f.pv * dt;
			f.pa = clamp(f.pa, -1.2, 1.2);
			const ax = p.x + 5 * S, ay = p.y - 23 * S * p.sy;
			f.str.x = ax; f.str.y = ay; f.str.rot = -f.pa * 57.3; f.str.sy = p.sy;
			f.pom.x = ax + Math.sin(f.pa) * 9 * S;
			f.pom.y = ay + Math.cos(f.pa) * 9 * S * p.sy - S;
			f.pom.op = f.str.op = p.op; f.pom.k = f.str.k = p.k;
		}
	};

	E.furnWobble = function (f, amt, sec) {
		const A = HE.anim20, p = f.main;
		if (!A) return;
		A.run(this, sec || 0.5, function (t) {
			const w = Math.sin(t * Math.PI * 3) * (1 - t) * (amt || 0.15);
			p.sy = 1 - w; p.sx = 1 + w * 0.8;
		}, function () { p.sx = p.sy = 1; });
	};

	// Big things come by van, hamster, catapult, parachute, drone or UFO.
	const FURN_STYLES = ["van", "hamster", "catapult", "chute", "drone", "ufo"];

	// Meow Prime brings it. With the shared delivery helper (delivery.js) it
	// comes in a Meow Prime way; without it, it simply springs up softly.
	E.deliverFurniture = function (kind) {
		const S = this.S, self = this;
		const d = ITEMS[kind];
		// room for it: send the oldest piece away first
		const live = (this.furn || []).filter(function (f) { return f.state !== "gone"; });
		const max = Math.max(1, this.cfg.furnitureMax || 3);
		if (live.length >= max) {
			const old = live.filter(function (f) { return f.state === "ready"; })[0];
			if (old) { old.life = 0; old.forced = true; }
			else return false; // wait until one is free
		}
		const x = this.furnSpot(d.w);
		const f = this.makeFurniture(kind, x);
		this.furn.push(f);
		this.markFurnBtn(kind, true);
		const ready = function () {
			if (f.state !== "coming") return;
			f.state = "ready";
			f.props.forEach(function (p) { if (p.k < 1 && !p.fadeIn) p.fadeIn = 0.3; });
			if (f.kind === "bed") self.furnSurface(f);
			self.furnWobble(f, 0.2, 0.6);
			self.furnArrived(f);
		};
		f.ready = ready;
		if (this.deliverNow) {
			let h = null;
			try { h = this.deliverNow(f.props, { styles: FURN_STYLES, noLook: true, onDone: ready }); } catch (e) { h = null; }
			if (h) { f.waitT = 0; f.dlv = h; this.furnWatch(f); return true; }
		}
		// fallback: a soft spring up out of the floor
		f.props.forEach(function (p) { p.k = 0; p.fadeIn = 0.35; });
		f.main.sx = 0.3; f.main.sy = 0.1;
		const A = HE.anim20;
		if (A) {
			A.dust(this, x - d.w / 2 * S, this.floorY, 3, -1, 1);
			A.dust(this, x + d.w / 2 * S, this.floorY, 3, 1, 1);
			A.run(this, 0.6, function (t) { f.main.sx = lerp(0.3, 1, easeBack(t)); f.main.sy = lerp(0.1, 1, easeBack(t)); }, ready);
		} else ready();
		return true;
	};

	// The bed is a little raised surface she can hop into.
	E.furnSurface = function (f) {
		if (!this.addSurface) return;
		const S = this.S, x = f.x, self = this;
		this.addSurface(f.id, function () {
			const y = self.floorY - 4 * S;
			return { x1: x - 13 * S, x2: x + 13 * S, y: y, left: x - 17 * S, right: x + 17 * S, top: y, bottom: self.floorY, furn: true };
		});
		if (this.evSurf[f.id]) this.evSurf[f.id].stay = true;
	};

	// Is she free to come and look? (not asleep, not busy with you)
	E.furnFree = function () {
		if (this.sleeping || this.offscreenOK || this.rod || this.ev || this.carried) return false;
		if (/^(petted|rod|eat bowl|beg)/.test(this.doing || "")) return false;
		return !this.furnUser;
	};
	// A delivery is on its way: she sits up and watches it come.
	E.furnWatch = function (f) {
		if (!this.furnFree()) return;
		this.furnWatching = f;
		this.interrupt(this.bFurnWatch(f), "play furn watch");
	};
	E.bFurnWatch = function* (f) {
		const S = this.S, c = this.cat;
		this.lookAt({ x: f.x, y: f.y - 10 * S, dead: false, kind: "look" });
		yield* this.hold(0.5, "stand", { head: { eyes: "wide", ears: "up" } }, "up");
		let e = 0;
		while (f.state === "coming" && e < 40) {
			// eyes on the Meow Prime courier while it brings the thing
			const car = f.dlv && f.dlv.carriers && f.dlv.carriers.find(function (q) { return !q.dead; });
			const tx = car ? car.x : f.x;
			if (car && this.huntTarget !== car) this.lookAt(car);
			if (Math.abs(tx - c.x) > 6 * S) c.facing = tx > c.x ? 1 : -1;
			this.setPose("sit", { head: { eyes: "wide", ears: e % 3 > 2.6 ? "twitchR" : "up" } }, "up");
			e += yield;
		}
		this.furnWatching = null;
		if (f.state !== "ready") return;
		yield* this.bFurnNew(f);
	};

	// It is here: if she is awake and free, she comes to look right away.
	E.furnArrived = function (f) {
		if (this.furnWatching === f && this.doing === "play furn watch") return; // she is already on it
		if (!this.furnFree()) return;
		this.interrupt(this.bFurnNew(f), "play furn new");
	};

	// Delivery in progress: she watches (see bFurnWatch), then tries it out.
	E.bFurnNew = function* (f) {
		const S = this.S, c = this.cat;
		this.lookAt({ x: f.x, y: f.y - f.h * S / 2, dead: false, kind: "look" });
		this.emote("bang");
		yield* this.hold(0.6, "stand", { head: { eyes: "wide", ears: "up" } }, "up");
		this.lookNo();
		if (f.state !== "ready") return;
		yield* this.useFurn(f, true);
	};

	// --------------------------------------------------------------- update

	// Now and then Meow Prime brings something on its own: every 30 to 60
	// minutes, but not at night and not while she sleeps (it waits for her).
	E.randomFurnDue = function (ldt) {
		const cfg = this.cfg;
		if (!cfg.furniture || !cfg.randomFurniture) return;
		const iv = cfg.randomFurnitureInterval || [30, 60];
		const next = function () { return rand(Number(iv[0]) || 30, Number(iv[1] || iv[0]) || 60) * 60; };
		if (this.furnRandT == null) this.furnRandT = next();
		this.furnRandT -= ldt;
		if (this.furnRandT > 0) return;
		const h = this.now ? this.now().getHours() : new Date().getHours();
		const live = (this.furn || []).filter(function (f) { return f.state !== "gone"; });
		if (this.sleeping || h >= 22 || h < 7 || this.ev || this.offscreenOK || (this.furnQueue || []).length || live.length >= (cfg.furnitureMax || 3)) {
			this.furnRandT = 120; // try again in two minutes
			return;
		}
		this.furnRandT = next();
		const here = live.map(function (f) { return f.kind; });
		const kinds = (cfg.furnitureItems || []).filter(function (k) { return ITEMS[k] && here.indexOf(k) < 0; });
		if (!kinds.length) return;
		const w = {};
		const meal = this.mealTime ? this.mealTime() : 0;
		const a = this.activity ? this.activity() : 0.5;
		kinds.forEach(function (k) {
			w[k] = k === "bowl" ? 1 + 4 * meal : k === "bed" ? 0.6 + 1.6 * (1 - a) : k === "tunnel" ? 0.6 + 1.4 * a : 1;
		});
		this.orderFurniture(HE.weighted(w));
	};

	E.updateFurn = function (dt, ldt) {
		if (!this.props) return;
		const furn = this.furn || (this.furn = []);
		this.randomFurnDue(ldt);
		// next one from the queue, one delivery at a time
		const queue = this.furnQueue || [];
		const coming = furn.some(function (f) { return f.state === "coming"; });
		if (queue.length && !coming && this.cat && !this.offscreenOK) {
			if (this.deliverFurniture(queue[0])) queue.shift();
		}
		// she was pulled away (petting, the rod...): the piece is free again
		if (this.furnUser && (this.doing || "").indexOf("furn") < 0 && this.brain !== this.furnGen) {
			this.furnUser.user = false;
			this.furnUser = null;
		}
		for (let i = furn.length - 1; i >= 0; i--) {
			const f = furn[i];
			if (f.state === "coming") {
				// a delivery that never reports back still arrives
				f.waitT = (f.waitT || 0) + dt;
				if (f.waitT > 45 && f.ready) { f.props.forEach(function (p) { p.fadeIn = 0.5; }); f.ready(); }
				continue;
			}
			if (f.state === "ready") {
				f.life -= ldt;
				if (f.life <= 0) { f.state = "leaving"; f.leaveT = 0; }
			}
			if (f.state === "leaving") {
				f.leaveT += dt;
				if (f.user || this.cat.surf === f.id) {
					// asleep in the bed: let her finish a little, then wake her gently
					if (f.leaveT > (f.forced ? 4 : 75) && !f.woke) { f.woke = true; this.wakeRequest = true; }
					continue;
				}
				if (!f.fading) this.removeFurniture(f);
			}
			if (f.state === "gone") furn.splice(i, 1);
		}
	};

	// Shrinks down into the floor with a little puff, never just vanishes.
	E.removeFurniture = function (f) {
		const S = this.S, self = this, A = HE.anim20;
		f.fading = true;
		if (this.dropSurface) this.dropSurface(f.id);
		if (this.huntTarget && this.huntTarget.furn === f) this.huntTarget = null;
		const p = f.main;
		const sx0 = p.sx || 1, sy0 = p.sy || 1;
		const done = function () {
			f.props.forEach(function (q) { self.killProp(q); });
			f.state = "gone";
			if (!(self.furn || []).some(function (o) { return o !== f && o.kind === f.kind && o.state !== "gone"; })) self.markFurnBtn(f.kind, false);
		};
		if (!A) { f.props.forEach(function (q) { self.killProp(q, 0.6); }); setTimeout(done, 650); return; }
		A.run(this, 0.25, function (t) { p.sy = sy0 * (1 + 0.08 * Math.sin(t * Math.PI)); p.sx = sx0 * (1 - 0.05 * Math.sin(t * Math.PI)); }, function () {
			A.dust(self, f.x - f.w / 2 * S, self.floorY, 2, -1, 0.8);
			A.dust(self, f.x + f.w / 2 * S, self.floorY, 2, 1, 0.8);
			A.run(self, 0.7, function (t) {
				const k = easeIn(t);
				p.sy = lerp(1, 0.05, k); p.sx = lerp(1, 1.15, k);
				f.props.forEach(function (q) { q.op = 1 - ease(t); });
			}, done);
		});
	};

	// ------------------------------------------------------------- the brain

	// How much she wants each piece right now (added to her life() weights).
	E.furnWeights = function (w, a) {
		const furn = this.furn;
		if (!furn || !furn.length) return;
		const self = this;
		furn.forEach(function (f) {
			if (f.state !== "ready" || f.life < 15) return;
			if (self.cat.surf !== "floor" && !self.reachable("floor")) return;
			let x = 0;
			if (f.kind === "bed") { x = 1 + 9 * Math.pow(1 - a, 1.4); w.sleep *= 0.35; w.nap *= 0.5; }
			else if (f.kind === "bowl") x = f.food > 0.02 ? 2.5 + (self.hunger != null ? 10 * self.hunger : 3) : 0.15;
			else if (f.kind === "fountain") x = 1.4 + a;
			else if (f.kind === "post") x = 1 + 2.4 * a;
			else if (f.kind === "tunnel") x = 0.6 + 5 * a * a;
			else if (f.kind === "grass") x = 1.1;
			// new things are interesting
			if (f.uses < 2) x *= 1.8;
			if (x > 0) w["furn:" + f.id] = x;
		});
	};

	E.bFurn = function* (id) {
		const f = (this.furn || []).find(function (o) { return o.id === id; });
		if (!f || f.state !== "ready") return;
		yield* this.useFurn(f, false);
	};

	E.useFurn = function* (f, first) {
		f.user = true;
		f.uses++;
		this.furnFirst = !!first;
		this.furnUser = f;
		this.furnGen = this.brain;
		this.doing = (f.kind === "bowl" ? "eat furn " : "play furn ") + f.kind;
		if (f.kind === "bed") yield* this.useBed(f, first);
		else if (f.kind === "bowl") yield* this.useBowl(f, first);
		else if (f.kind === "fountain") yield* this.useFountain(f, first);
		else if (f.kind === "post") yield* this.usePost(f, first);
		else if (f.kind === "tunnel") yield* this.useTunnel(f, first);
		else if (f.kind === "grass") yield* this.useGrass(f, first);
		f.user = false;
		if (this.furnUser === f) this.furnUser = null;
		this.walkOpts = null;
		this.lookNo();
	};

	// Walk to stand `gap` art px beside it (the side she is on), facing it.
	E.furnApproach = function* (f, gap, speed) {
		const S = this.S, c = this.cat;
		let side = c.x < f.x ? -1 : 1;
		const r = this.surfRange(this.surfaces.floor);
		let x = f.x + side * gap * S;
		if (x < r[0] || x > r[1]) { side = -side; x = f.x + side * gap * S; }
		// something new: she trots over, curious
		speed = Math.max(speed || 15 * S, this.furnFirst ? 24 * S : 0);
		if (c.surf !== "floor" || Math.abs(c.x - x) > 1) {
			if (!(yield* this.goTo("floor", x, speed))) return null;
		}
		c.x = x;
		yield* this.turn(-side);
		c.facing = -side;
		return side;
	};

	E.sniff = function* (sec) {
		yield* this.hold(0.35, "stand", { low: 1, head: { eyes: "open" } }, "up");
		yield* this.hold(sec || 0.8, "stand", { headDx: 1, headDy: 3, head: { eyes: "half" } }, "up", function (e) {
			this.setPose("stand", { headDx: 1, headDy: 3 + (Math.floor(e / 0.18) % 2), head: { eyes: "half" } }, "up");
		});
	};

	// ---- cat bed: sniff, hop in, knead, turn around, curl up and sleep
	E.useBed = function* (f, first) {
		const S = this.S, c = this.cat;
		const side = yield* this.furnApproach(f, 26, 14 * S);
		if (side == null) return;
		yield* this.sniff(first ? 1 : 0.5);
		if (!this.surfaces[f.id]) return;
		yield* this.jumpArc(f.id, f.x + side * 2 * S, { apex: 10 * S, T: 0.42 });
		this.furnWobble(f, 0.22, 0.6);
		if (HE.anim20) HE.anim20.dust(this, f.x, this.floorY - 4 * S, 2, 0, 0.5);
		yield* this.hold(0.3, "stand", { head: { eyes: "open" } }, "up");
		yield* this.knead(rand(1.8, 3.5));
		const turns = Math.floor(rand(1, 3));
		for (let i = 0; i < turns; i++) {
			yield* this.turn(-c.facing);
			yield* this.hold(rand(0.2, 0.4), "stand", { head: { eyes: "half" } }, "up");
		}
		yield* this.hold(rand(0.8, 1.4), "loaf", { head: { eyes: "half" } }, "sit");
		yield* this.hold(rand(0.4, 0.8), "loaf", { head: { eyes: "closed" } }, "sit");
		// fast asleep, perfectly still (only the ZZZ float up)
		const head = { eyes: "closed", ears: "up" };
		this.setPose("curl", { breath: 0, head: head }, "sit");
		this.sleeping = true;
		this.wakeRequest = false;
		const dur = rand(60, 160) * this.cfg.sleepiness;
		let e = 0, zz = 0;
		while (e < dur && f.state === "ready" || (f.state === "leaving" && !this.wakeRequest)) {
			const dt = yield;
			e += dt * this.cfg.timeScale; zz += dt;
			if (this.wakeRequest) break;
			if (zz > rand(2.8, 4.5)) { zz = 0; this.emote("zzz"); }
		}
		this.sleeping = false;
		this.wakeRequest = false;
		yield* this.wait(rand(0.8, 1.4), "loaf", { head: { eyes: "half" } }, "sit");
		if (chance(0.7)) yield* this.yawn();
		yield* this.hold(0.3, "stand", { head: { eyes: "open" } }, "up");
		// hop out on the roomier side
		const r = this.surfRange(this.surfaces.floor);
		let out = c.facing;
		if (f.x + out * 28 * S > r[1] || f.x + out * 28 * S < r[0]) out = -out;
		yield* this.jumpArc("floor", f.x + out * 28 * S, { apex: 8 * S, T: 0.4 });
		this.furnWobble(f, 0.12, 0.4);
		if (chance(0.6)) yield* this.stretch();
	};

	// ---- food bowl: wet food! eat, chew, lick the lips, wash the face
	E.useBowl = function* (f, first) {
		const S = this.S, c = this.cat;
		const side = yield* this.furnApproach(f, 11.5, (this.hunger || 0) > 0.5 ? 30 * S : 18 * S);
		if (side == null) return;
		yield* this.hold(0.35, "eat", { dip: -2, head: { eyes: "open", look: 1 } }, "up");
		yield* this.hold(0.5, "eat", { dip: 0, head: { eyes: "half" } }, "up");
		if (f.food <= 0.01) {
			// empty: a reproachful look
			yield* this.hold(0.6, "sitFront", { head: { eyes: "open", look: 2, mouth: "meow" } }, "low");
			yield* this.hold(1, "sitFront", { head: { eyes: "open", look: 2 } }, "low");
			return;
		}
		if (first) this.emote("heart");
		const tail = { angle: 3.5, curl: 0.07, amp: 0.12, freq: 0.35 };
		let want = rand(0.35, 0.6) + (this.hunger || 0) * 0.5;
		let bites = 0;
		while (want > 0 && f.food > 0.005 && f.state !== "gone") {
			const dip = 1 + (bites % 3 === 2 ? 1 : 0);
			yield* this.hold(0.17, "eat", { dip: dip, head: { eyes: "closed" } }, tail);
			yield* this.hold(0.15, "eat", { dip: dip - 1, head: { eyes: "closed", mouth: "chew", ears: bites % 7 === 3 ? "twitchL" : undefined } }, tail);
			const bite = Math.min(0.035, f.food, want);
			f.food -= bite; want -= bite;
			if (this.hunger != null) this.hunger = clamp(this.hunger - bite * 0.8, 0, 1);
			bites++;
			if (bites % 10 === 0 && want > 0.05) {
				for (let i = 0; i < 3; i++) {
					yield* this.hold(0.18, "eat", { dip: -3, head: { eyes: i % 2 ? "half" : "happy", look: 1, mouth: "chew" } }, tail);
					yield* this.hold(0.15, "eat", { dip: -3, head: { eyes: "half", look: 1 } }, tail);
				}
			}
		}
		if (this.saveFeeding && this.bowl) this.saveFeeding();
		yield* this.hold(0.25, "eat", { dip: -3, head: { eyes: "half", mouth: "chew" } }, "up");
		if (this.lickLips) {
			yield* this.hold(0.3, "stand", { head: { eyes: "half" } }, "up");
			c.facing = side;
			yield* this.lickLips();
			if (chance(0.6)) this.emote("heart");
			if (this.washFace && chance(0.7)) yield* this.washFace(1);
		} else yield* this.hold(1, "sitFront", { head: { eyes: "happy" } }, "sit");
	};

	// ---- water fountain: lap lap lap, and now and then bat at the bubbles
	E.useFountain = function* (f, first) {
		const S = this.S, c = this.cat;
		const side = yield* this.furnApproach(f, 12, 15 * S);
		if (side == null) return;
		this.lookAt({ x: f.x, y: f.y - 9 * S, dead: false, kind: "look" });
		if (first) {
			// what IS that? it moves!
			yield* this.hold(0.8, "crouch", { head: { eyes: "wide" } }, "low");
			yield* this.batWater(f, side, 2);
		}
		this.lookNo();
		const rounds = Math.floor(rand(1, 3));
		for (let r = 0; r < rounds; r++) {
			const laps = Math.floor(rand(10, 22));
			yield* this.hold(0.25, "eat", { dip: -3, head: { eyes: "half" } }, "relaxed");
			for (let i = 0; i < laps; i++) {
				yield* this.hold(0.11, "eat", { dip: -3, head: { eyes: "closed", mouth: "tongue" } }, "relaxed");
				yield* this.hold(0.11, "eat", { dip: -4, head: { eyes: "closed" } }, "relaxed");
				if (i % 5 === 4) this.furnDrop(f, side, 1);
			}
			yield* this.hold(rand(0.4, 0.9), "eat", { dip: -5, head: { eyes: "half", look: 1 } }, "relaxed");
			if (chance(0.35)) yield* this.batWater(f, side, Math.floor(rand(1, 3)));
		}
		yield* this.hold(0.3, "stand", { head: { eyes: "half" } }, "up");
		if (this.lickLips) { c.facing = side; yield* this.lickLips(); }
	};
	E.batWater = function* (f, side, n) {
		for (let i = 0; i < n; i++) {
			yield* this.hold(0.25, "sit", { head: { eyes: "wide" } }, "low");
			yield* this.hold(0.14, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
			this.furnDrop(f, side, 3);
			this.furnWobble(f, 0.06, 0.3);
			yield* this.hold(0.3, "sit", { head: { eyes: "wide", ears: "twitchL" } }, "low");
		}
	};
	// a few water drops that splash out and fade
	E.furnDrop = function (f, side, n) {
		const S = this.S;
		for (let i = 0; i < n; i++) {
			const p = this.furnProp(["A"], { x: f.x + rand(-2, 2) * S, y: f.y - 9 * S, scale: Math.max(2, S - 1), layer: "front" });
			let vx = -side * rand(-10, 30) * S, vy = -rand(20, 45) * S;
			const fy = this.floorY - rand(0, 1) * S;
			p.update = function (q, dt) {
				if (vy != null) {
					vy += 260 * S * dt; q.x += vx * dt; q.y += vy * dt;
					if (q.y >= fy && vy > 0) { q.y = fy; vy = null; q.sx = 1.6; q.sy = 0.5; }
				}
				q.op = q.t > 0.7 ? Math.max(0, 1 - (q.t - 0.7) / 0.5) : 1;
				if (q.t > 1.2) this.killProp(q);
			};
		}
	};

	// ---- scratching post: stretch up, scratch scratch, swat the pompom
	E.usePost = function* (f, first) {
		const S = this.S, c = this.cat;
		const side = yield* this.furnApproach(f, 10, 16 * S);
		if (side == null) return;
		const rounds = first ? 2 : Math.floor(rand(1, 3));
		for (let r = 0; r < rounds; r++) {
			const dur = rand(1.8, 4), sp = rand(0.1, 0.17);
			let e = 0, i = 0;
			while (e < dur) {
				yield* this.hold(sp, "scratch", { frame: i % 2, head: { eyes: chance(0.85) ? "half" : "closed" } }, "relaxed");
				e += sp; i++;
				if (i % 2) f.main.rot = side * 0.8; else f.main.rot = 0;
				if (i % 6 === 0 && HE.anim20) HE.anim20.dust(this, f.x - side * 3 * S, f.y - rand(6, 14) * S, 1, -side, 0.4);
			}
			f.main.rot = 0;
			yield* this.hold(rand(0.3, 0.6), "stand", {}, "up");
			if (f.pom && chance(first ? 1 : 0.6)) {
				// the pompom! swat it
				this.lookAt(f.pom);
				for (let k = 0; k < Math.floor(rand(2, 4)); k++) {
					yield* this.hold(0.3, "sit", { head: { eyes: "wide" } }, "low");
					yield* this.hold(0.15, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
					f.pv = (f.pv || 0) + side * -rand(2.5, 4);
				}
				yield* this.hold(0.8, "sit", { head: { eyes: "wide" } }, "low");
				this.lookNo();
			}
		}
		yield* this.hold(rand(0.4, 1), "sitFront", { head: { eyes: "happy" } }, "sit");
	};

	// ---- tunnel: wiggle, dash in, rustle around inside, peek out, zoom off
	E.useTunnel = function* (f, first) {
		const S = this.S, c = this.cat, half = f.w / 2;
		const side = yield* this.furnApproach(f, half + 13, 18 * S);
		if (side == null) return;
		const runs = first ? 2 : Math.floor(rand(1, 4));
		let from = side;
		for (let r = 0; r < runs; r++) {
			// butt wiggle at the opening
			yield* this.hold(0.6, "crouch", { wiggle: 1, head: { eyes: "wide" } }, "back", function (e) {
				this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide" } }, "back");
			});
			// low and fast into the tunnel
			this.walkOpts = { low: 5, headDy: 3, head: { eyes: "wide", ears: "flat" } };
			yield* this.walkTo(f.x + from * 4 * S, 30 * S);
			this.furnWobble(f, 0.06, 0.4);
			// rustle rustle, in the dark
			yield* this.hold(rand(0.8, 2), "crouch", { head: { eyes: "wide" } }, "low", function (e) {
				f.main.sx = 1 + Math.sin(e * 18) * 0.012; f.main.sy = 1 - Math.sin(e * 18) * 0.02;
			});
			f.main.sx = f.main.sy = 1;
			// creep to the other end and peek out
			const peekX = f.x - from * (half - 8) * S;
			yield* this.walkTo(peekX, 10 * S);
			this.walkOpts = null;
			c.facing = -from;
			yield* this.hold(rand(1, 2.2), "crouch", { head: { eyes: "wide", look: chance(0.5) ? 1 : 0 } }, "low");
			// out and away with a zoom
			this.walkOpts = null;
			const away = f.x - from * (half + 30) * S;
			yield* this.walkTo(away, 44 * S);
			if (r < runs - 1) {
				yield* this.hold(0.5, "stand", { head: { eyes: "wide" } }, "back");
				yield* this.walkTo(f.x - from * (half + 13) * S, 18 * S);
				yield* this.turn(from);
				from = -from;
			}
		}
		yield* this.hold(rand(0.6, 1.2), "sitFront", { head: { eyes: "wide" } }, "puff");
	};

	// ---- cat grass: sniff, nibble, chew, a blade flies off
	E.useGrass = function* (f, first) {
		const S = this.S, c = this.cat;
		const side = yield* this.furnApproach(f, 12, 14 * S);
		if (side == null) return;
		yield* this.sniff(first ? 1.2 : 0.6);
		const bites = Math.floor(rand(5, 11));
		for (let i = 0; i < bites; i++) {
			yield* this.hold(0.2, "eat", { dip: -5, head: { eyes: "half" } }, "relaxed");
			f.wig = 1;
			yield* this.hold(0.16, "eat", { dip: -4, head: { eyes: "closed", mouth: "chew" } }, "relaxed");
			yield* this.hold(0.16, "eat", { dip: -5, head: { eyes: "closed", mouth: "chew" } }, "relaxed");
			if (chance(0.25)) this.furnBlade(f, side);
			if (i % 4 === 3) yield* this.hold(rand(0.4, 0.8), "eat", { dip: -6, head: { eyes: "half", look: 1, mouth: "chew" } }, "relaxed");
		}
		yield* this.hold(0.3, "stand", { head: { eyes: "half" } }, "up");
		if (this.lickLips) { c.facing = side; yield* this.lickLips(); }
	};
	E.furnBlade = function (f, side) {
		const S = this.S;
		const p = this.furnProp(["e", "E", "E"], { x: f.x + rand(-2, 2) * S, y: f.y - 14 * S, scale: Math.max(2, S - 1), layer: "front" });
		let vx = -side * rand(5, 20) * S, vy = -rand(10, 25) * S;
		const spin = rand(-300, 300);
		p.update = function (q, dt) {
			if (vy != null) {
				vy = Math.min(vy + 120 * S * dt, 14 * S);
				q.x += vx * dt + Math.sin(q.t * 6) * 6 * S * dt; q.y += vy * dt; q.rot += spin * dt;
				if (q.y >= this.floorY - S) { q.y = this.floorY - S; vy = null; q.rot = 90; }
			}
			if (q.t > 2.5 && !q.dying) this.killProp(q, 1);
		};
	};
})(window);

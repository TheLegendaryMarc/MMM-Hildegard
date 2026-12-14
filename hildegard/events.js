/* Hildegard's random events: little gags that happen now and then (every
 * 2 to 4 hours by default), some only on certain dates (Christmas,
 * Halloween, Easter, her birthday, full moon, Friday midnight).
 *
 * This file is the shared machinery: scheduling, props (small pixel-art
 * things on the screen), things she wears (hats, glasses), speech bubbles,
 * extra surfaces, screen dimming, confetti and a second painted cat. The
 * events themselves live in events-1.js ... events-4.js and register with
 * HildegardEngine.addEvent({ id, n, title, weight, run }).
 *
 * It plugs into HildegardEngine through small hooks (buildEvents,
 * updateEvents, renderEvents, extraSurfaces, eventNotify, startEvent).
 * Everything is a handful of small elements moved with CSS transforms, so
 * it stays cheap on a Raspberry Pi 4.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE) return;
	const E = HE.prototype;
	const SP = root.HildegardSprites;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
	const makeCanvas = function (w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

	Object.assign(HE.DEFAULTS, {
		events: true,              // random events (little gags) now and then
		eventInterval: [120, 240], // minutes between two random events (min, max)
		eventButton: true,         // a gift box button in the toy box starts a random event
		eventList: null,           // only these events (ids or numbers), null = all
		eventsOff: [],             // never these events (ids or numbers)
		seasonal: true,            // holiday events and decorations (Christmas tree)
		xmasTree: ["12-14", "01-06"], // Christmas tree stands from/to ("MM-DD"), false = never
		birthday: null,            // Hildegard's birthday, "MM-DD" (party hat and confetti)
		debugDate: null,           // pretend it is this date, "YYYY-MM-DD" (testing)
		debugRain: false           // pretend the weather module reports rain (testing)
	});

	// --------------------------------------------------------------- palette
	// The toy palette plus colors for the event props.
	const PAL = Object.assign({}, HE.TOY_PAL, {
		A: "#9fe6ff", // glass, light blue
		C: "#a8743e", // cardboard
		c: "#d4a86a", // cardboard, light
		D: "#26262e", // dark
		E: "#3a9a4a", // green
		F: "#22602e", // dark green
		f: "#7fd36a", // light green
		I: "#ffe9a8", // warm light
		M: "#f4eec8", // moon
		m: "#d6cd9a", // moon shade
		S: "#e4e4ee", // silver
		s: "#7a7a88", // steel
		U: "#4a2e1a", // dark brown
		X: "#eef2f8", // smoke, sheet
		x: "#b8c0d0", // smoke shade
		a: "#ff9f1c", // orange
		j: "#e83e8c", // magenta
		n: "#3b6fd8", // blue
		p: "#ffd1dc", // light pink
		q: "#5a3a22", // coffee
		u: "#8a5cf0", // purple
		y: "#fff3a0", // light yellow
		z: "#b6f0c8", // mint
		d: "#7a5230", // wood
		w: "#c4c4ce", // white in shade
		k: "#111116", // near black
		l: "#6a6a78", // grey line
		i: "#ffffff"
	});
	HE.EVENT_PAL = PAL;
	function art(rows, scale) { return HE.pixelArt(rows, PAL, scale); }
	HE.eventArt = art;

	// ------------------------------------------------------------ accessories
	// Things she wears on her head. Per head view (0 front, 1 three quarters,
	// 2 profile): rows and where they sit relative to the head's top left
	// corner (the head is 12 x 11 art pixels). Views -1 / -2 are mirrored.
	const WEAR = {
		party: {
			0: { dx: 3, dy: -5, rows: ["...W...", "...Y...", "..jYj..", "..YjY..", ".jYjYj.", ".YjYjY.", "jYjYjYj"] },
			2: { dx: 2, dy: -5 }
		},
		crown: {
			0: { dx: 4, dy: -3, rows: ["Y.Y.Y", "YYYYY", "YRYnY", "YYYYY"] },
			2: { dx: 3, dy: -3 }
		},
		chef: {
			0: { dx: 3, dy: -5, rows: [".WW.WW.", "WWWWWWW", "WWWWWWW", ".WWWWW.", ".wwwww.", ".WWWWW."] },
			2: { dx: 2, dy: -5 }
		},
		detective: {
			0: { dx: 1, dy: -2, rows: ["...dddd...", "..dTdTdd..", ".dddddddd.", "dd......dd"] },
			2: { dx: 0, dy: -2 }
		},
		shades: {
			0: { dx: 0, dy: 5, rows: ["SWDDSSSSWDDS", ".SDS....SDS."] },
			1: { dx: 0, dy: 5, rows: ["SWDDSSSSSWDS", ".SDS.....SS."] },
			2: { dx: 0, dy: 5, rows: ["SSSSSWDDS...", ".....SDS...."] }
		},
		patch: {
			0: { dx: 0, dy: 3, rows: ["........SSSS", "....SSSS....", "sDDDs.......", ".DDD........"] },
			1: { dx: 0, dy: 3, rows: ["........SSSS", "....SSSS....", "sDDDs.......", ".DDD........"] },
			2: { dx: 0, dy: 3, rows: ["SSSS........", "....SS......", ".....DDDs...", ".....DDD...."] }
		},
		tie: {
			0: { dx: 4, dy: 11, rows: ["RRRR", ".RR.", ".RR.", "RRRR", "RRRR", ".RR."] },
			1: { dx: 5, dy: 11 },
			2: { dx: 6, dy: 10 }
		},
		helmet: {
			0: { dx: -2, dy: -3, rows: helmetRows() }
		},
		sock: {
			0: { dx: 1, dy: -3, rows: ["..nnnn....", ".nWnWnn...", "nnnnnnnnn.", "nWnWnWnnnn", ".......nnn"] },
			2: { dx: 0, dy: -3 }
		}
	};
	function helmetRows() {
		const n = 16, rows = [];
		for (let y = 0; y < n; y++) {
			let r = "";
			for (let x = 0; x < n; x++) {
				const d = Math.hypot(x - 7.5, y - 7.5);
				if (y >= 14) r += x > 2 && x < 13 ? "s" : ".";
				else if (d > 6.6 && d <= 7.8) r += "A";
				else if ((x === 4 && y >= 3 && y <= 5) || (x === 5 && y === 3)) r += "W";
				else r += ".";
			}
			rows.push(r);
		}
		return rows;
	}
	HE.WEAR = WEAR;

	function wearFrames(kind, S) {
		const w = WEAR[kind];
		const base = w[0];
		const views = {};
		[0, 1, 2].forEach(function (v) {
			const d = w[v] || (v === 1 ? w[0] : w[2] || w[0]);
			views[v] = { dx: d.dx, dy: d.dy, rows: d.rows || (v === 2 && w[2] && w[2].rows) || base.rows };
		});
		const out = {};
		[-2, -1, 0, 1, 2].forEach(function (t) {
			const v = views[Math.abs(t)];
			const rows = t < 0 ? v.rows.map(function (r) { return r.split("").reverse().join(""); }) : v.rows;
			const wd = Math.max.apply(null, rows.map(function (r) { return r.length; }));
			out[t] = { canvas: art(rows, S), dx: t < 0 ? 12 - v.dx - wd : v.dx, dy: v.dy };
		});
		return out;
	}

	// little emotes for the events
	const EMOTE = HE.EMOTE = {
		hiss: ["R.R.R", ".RRR.", "RRRRR", ".RRR.", "R.R.R"],
		anger: ["RR.RR", "R...R", ".....", "R...R", "RR.RR"],
		sweat: [".A.", ".A.", "AAA", "AAA", ".A."],
		spark: ["..Y..", ".YYY.", "YYYYY", ".YYY.", "..Y.."],
		purr: ["l...l...", ".l.l.l.l", "..l...l."],
		dots: ["W.W.W"],
		shards: ["A...A..", ".A.Y..A", "..A.A.."],
		star: ["Y.Y", ".Y.", "Y.Y"],
		cold: ["A.A.A", ".AAA.", "AAAAA", ".AAA.", "A.A.A"]
	};

	// ------------------------------------------------------------- registry

	const EVENTS = HE.EVENTS = [];
	HE.addEvent = function (def) {
		EVENTS.push(def);
		EVENTS.sort(function (a, b) { return (a.n || 999) - (b.n || 999); });
	};
	// Decorations that stay for several days (the Christmas tree): she sets
	// them up with their own event (setup) and packs them away again
	// (teardown); in between other events go on as usual.
	// { id, setup: eventId, teardown: eventId, active(ctx), build() (instant, after a reload) }
	const DECOR = HE.DECOR = [];
	HE.addDecor = function (d) { DECOR.push(d); };
	function findEvent(key) {
		if (key == null || key === "") return null;
		const n = Number(key);
		for (let i = 0; i < EVENTS.length; i++) {
			const d = EVENTS[i];
			if (d.id === key || (!isNaN(n) && d.n === n)) return d;
		}
		return null;
	}
	HE.findEvent = findEvent;

	const STORE = "MMM-Hildegard.events";

	// ----------------------------------------------------------------- setup

	E.buildEvents = function () {
		this.props = [];
		this.evSurf = {};
		this.evDone = {};
		this.evRecent = [];
		this.evPlan = {};
		this.decorUp = {};
		this.decorForced = {};
		try {
			const d = JSON.parse(root.localStorage.getItem(STORE) || "null");
			if (d) { this.evDone = d.done || {}; this.evRecent = d.recent || []; this.decorUp = d.decor || {}; }
		} catch (e) { /* no storage */ }
		// a layer under everything she does (dimming, light, sunbeams)
		this.fxUnder = document.createElement("div");
		this.fxUnder.className = "hildegard-fx";
		this.root.insertBefore(this.fxUnder, this.root.firstChild);
		this.dimEl = document.createElement("div");
		this.dimEl.className = "hildegard-dim";
		this.fxUnder.appendChild(this.dimEl);
		// speech bubble
		this.bubbleEl = document.createElement("div");
		this.bubbleEl.className = "hildegard-bubble";
		this.bubbleEl.style.fontSize = Math.round(3.4 * this.S) + "px";
		this.root.appendChild(this.bubbleEl);
		this.bubble = null;
		const self = this;
		EVENTS.forEach(function (d) { if (d.setup) d.setup.call(self); });
		// demo: start a given event once she has walked in
		if (this.cfg.demoEvent != null && this.cfg.demoEvent !== "") this.evDemo = { key: this.cfg.demoEvent, t: 1.2 };
	};

	E.saveEvents = function () {
		try {
			// forget old once-a-day marks
			const keep = {}, today = this.dayKey(this.now());
			for (const k in this.evDone) if (k.slice(-10) >= today.slice(0, 8) + "00" || k.indexOf("year") >= 0) keep[k] = 1;
			this.evDone = keep;
			root.localStorage.setItem(STORE, JSON.stringify({ done: this.evDone, recent: this.evRecent.slice(-20), decor: this.decorUp }));
		} catch (e) { /* ignore */ }
	};

	E.setDecor = function (id, up) {
		if (up) this.decorUp[id] = 1; else delete this.decorUp[id];
		this.saveEvents();
	};

	// ------------------------------------------------------------ dates

	// "MM-DD" .. "MM-DD" (may run over New Year)
	function inWindow(win, month, day) {
		if (!win || !win.length) return false;
		const k = function (s) { const m = /(\d{1,2})-(\d{1,2})$/.exec(String(s)); return m ? +m[1] * 100 + +m[2] : null; };
		const a = k(win[0]), b = k(win[1]), v = month * 100 + day;
		if (a == null || b == null) return false;
		return a <= b ? v >= a && v <= b : v >= a || v <= b;
	}

	// "Now", with the demo's pretend date and hour.
	E.now = function () {
		const real = new Date();
		let d = real;
		const dd = this.cfg.debugDate;
		if (dd) {
			const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(dd));
			if (m) d = new Date(+m[1], +m[2] - 1, +m[3], real.getHours(), real.getMinutes(), real.getSeconds());
		}
		const h = this.cfg.debugHour;
		if (h != null && h !== "" && !isNaN(Number(h))) {
			d = new Date(d.getTime());
			const hh = Number(h);
			d.setHours(Math.floor(hh), Math.round((hh % 1) * 60), 0, 0);
		}
		return d;
	};
	E.dayKey = function (d) {
		const p = function (n) { return (n < 10 ? "0" : "") + n; };
		return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
	};

	// Age of the moon in days (0 = new moon, ~14.8 = full moon).
	function moonAge(d) {
		const syn = 29.530588853;
		const ref = Date.UTC(2000, 0, 6, 18, 14);
		const days = (d.getTime() - ref) / 86400000;
		return ((days % syn) + syn) % syn;
	}
	HE.moonAge = moonAge;

	// Easter Sunday (Gregorian), as a Date at local midnight.
	function easter(y) {
		const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
		const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
		const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
		const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
		const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
		return new Date(y, month - 1, day);
	}
	HE.easter = easter;

	// Everything an event may want to know about "now".
	E.eventCtx = function () {
		const d = this.now();
		const hour = d.getHours() + d.getMinutes() / 60;
		const month = d.getMonth() + 1, day = d.getDate();
		const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate());
		const eDays = Math.round((mid - easter(d.getFullYear())) / 86400000);
		const age = moonAge(d);
		let bday = false;
		const b = this.cfg.birthday;
		if (b) {
			const m = /(\d{1,2})-(\d{1,2})$/.exec(String(b));
			if (m) bday = +m[1] === month && +m[2] === day;
		}
		const seasonal = this.cfg.seasonal !== false;
		return {
			date: d, day: this.dayKey(d), hour: hour, month: month, dom: day, weekday: d.getDay(),
			night: hour >= 22 || hour < 6,
			fullMoon: Math.abs(age - 14.77) < 1.1, moonAge: age,
			easter: seasonal && eDays >= -2 && eDays <= 1,
			christmas: seasonal && month === 12 && day <= 26,
			xmasTree: seasonal && inWindow(this.cfg.xmasTree, month, day),
			halloween: seasonal && month === 10 && day === 31,
			winter: month === 12 || month <= 2,
			birthday: bday,
			seasonal: seasonal,
			rain: this.isRaining()
		};
	};

	// ------------------------------------------------------------ weather

	E.eventNotify = function (name, payload) {
		if (name === "HILDEGARD_EVENT") { this.startEvent(payload && (payload.name || payload.id || payload.n) || payload || null, true); return; }
		if (name === "CURRENTWEATHER_TYPE" && payload) {
			this.weatherType = String(payload.type || payload);
			this.weatherT = Date.now();
		}
	};

	// Does the weather module say rain? Asks the notification it sends, and
	// looks at the weather icons (weathericons classes) and emoji on screen.
	E.isRaining = function () {
		if (this.cfg.debugRain) return true;
		const wet = /rain|shower|thunder|storm|sleet|drizzle|sprinkle/i;
		if (this.weatherType && Date.now() - this.weatherT < 3 * 3600000 && wet.test(this.weatherType)) return true;
		const now = Date.now();
		if (this._rainT && now - this._rainT < 30000) return this._rain;
		this._rainT = now;
		let rain = false;
		const mods = document.querySelectorAll(".module.weather, .module.currentweather, .module.MMM-OpenWeatherMapForecast, .module[class*='eather']");
		for (let i = 0; i < mods.length && !rain; i++) {
			const m = mods[i];
			// the current weather: the first icon of the module
			const icon = m.querySelector("[class*='wi-']");
			if (icon && wet.test(icon.className)) rain = true;
			const txt = (m.textContent || "").slice(0, 200);
			if (/[🌧☔⛈🌦]/u.test(txt.slice(0, 60))) rain = true;
		}
		this._rain = rain;
		return rain;
	};

	// ------------------------------------------------------------- modules

	// The first visible module whose class or id matches re.
	E.findModule = function (re) {
		const els = document.querySelectorAll(".module");
		for (let i = 0; i < els.length; i++) {
			const el = els[i];
			if (el.classList.contains("MMM-Hildegard")) continue;
			if (!re.test(el.className) && !re.test(el.id)) continue;
			const r = el.getBoundingClientRect();
			if (r.width < 4 || r.height < 4) continue;
			if ((this.cfg.ignoreModules || []).some(function (n) { return el.classList.contains(n); })) continue;
			return el;
		}
		return null;
	};
	// The module element under a surface id ("module_2_clock:0" -> element).
	E.surfEl = function (id) {
		const s = this.surfaces[id];
		if (!s || s.floor || s.tree || s.ev) return null;
		return document.getElementById(s.el) || null;
	};
	// A raised surface she can get to (a module or the cat tree); null if none.
	E.raisedSpot = function (opts) {
		opts = opts || {};
		const self = this, S = this.S;
		const ids = Object.keys(this.surfaces).filter(function (id) {
			const s = self.surfaces[id];
			if (s.floor || s.ev) return false;
			if (opts.module && (s.tree || !document.getElementById(s.el))) return false;
			const r = self.surfRange(s);
			return r[1] - r[0] > (opts.minW || 6 * S) && self.reachable(id);
		});
		if (!ids.length) return null;
		const id = pick(ids), s = this.surfaces[id], r = this.surfRange(s);
		return { surf: id, s: s, x: rand(r[0], r[1]), r: r };
	};
	// A spot at the edge of a raised surface with a drop below: for pushing
	// things over the edge and looking down after them.
	E.edgeSpot = function () {
		const self = this, S = this.S;
		const cands = [];
		for (const id in this.surfaces) {
			const s = this.surfaces[id];
			if (s.floor || s.ev || !this.reachable(id)) continue;
			const r = this.surfRange(s);
			if (r[1] - r[0] < 4 * S) continue;
			[[r[1], 1, s.x2], [r[0], -1, s.x1]].forEach(function (e) {
				const below = self.surfaceBelow(e[2] + e[1] * 4 * S, s.y + 2 * S, 0);
				if (below.y - s.y > 20 * S && e[2] + e[1] * 4 * S > 0 && e[2] + e[1] * 4 * S < self.W) cands.push({ surf: id, x: e[0], dir: e[1], edge: e[2], below: below });
			});
		}
		return cands.length ? pick(cands) : null;
	};

	// Extra surfaces that exist only for a while (a ledge in front of the
	// clock, a cardboard box, the Christmas tree): kept in this.evSurf and
	// merged in every time the surfaces are measured.
	E.extraSurfaces = function (surfaces) {
		const self = this;
		EVENTS.forEach(function (d) { if (d.surfaces) d.surfaces.call(self, surfaces); });
		for (const id in this.evSurf) {
			const e = this.evSurf[id];
			const s = e.fn ? e.fn.call(this) : e;
			if (s) surfaces[id] = Object.assign({ id: id, ev: true }, s);
		}
	};
	// Adds a temporary surface; fn returns {x1, x2, y, left, right, top, bottom}.
	E.addSurface = function (id, fn) {
		this.evSurf[id] = { fn: fn };
		this.refreshSurfaces();
		return this.surfaces[id] || null;
	};
	// Removes it as soon as she is not standing on it.
	E.dropSurface = function (id) {
		if (!this.evSurf[id]) return;
		this.evSurf[id].dying = true;
	};
	E.updateEvSurfaces = function () {
		let changed = false;
		for (const id in this.evSurf) {
			if (this.evSurf[id].dying && this.cat.surf !== id) { delete this.evSurf[id]; changed = true; }
		}
		if (changed) this.refreshSurfaces();
	};
	// A ledge across the face of a module element at height y (screen px):
	// she can sit "in front of" a module.
	E.ledgeOn = function (id, el, yFn) {
		return this.addSurface(id, function () {
			if (!el.isConnected) return null;
			const r = el.getBoundingClientRect();
			if (r.width < 4) return null;
			const y = yFn(r);
			return { x1: r.left, x2: r.right, y: y, left: r.left, right: r.right, top: y, bottom: r.bottom, el: el.id };
		});
	};

	// ------------------------------------------------------------- props

	// A small pixel-art thing on the screen. rows: art rows, or a list of
	// frames (lists of rows), or a ready canvas. x, y: where its anchor
	// (default: bottom middle) is on the screen.
	E.prop = function (rows, o) {
		o = o || {};
		const S = this.S, sc = o.scale || S;
		const el = document.createElement("div");
		el.className = "hildegard-sprite hildegard-prop";
		let frames;
		if (rows instanceof HTMLElement) frames = [rows];
		else frames = (Array.isArray(rows[0]) ? rows : [rows]).map(function (r) { return art(r, sc); });
		frames.forEach(function (c, i) { c.style.display = i ? "none" : ""; el.appendChild(c); });
		const w = o.w || frames[0].width, h = o.h || frames[0].height;
		const p = {
			el: el, frames: frames, frame: 0, shown: 0, w: w, h: h,
			x: o.x || 0, y: o.y || 0, ax: o.ax != null ? o.ax : w / 2, ay: o.ay != null ? o.ay : h,
			rot: 0, sx: 1, sy: 1, flip: 1, op: o.op != null ? o.op : 1, fadeIn: o.fadeIn != null ? o.fadeIn : 0, k: o.fadeIn ? 0 : 1,
			vx: 0, vy: 0, fall: !!o.fall, floorOnly: !!o.floorOnly, bounce: o.bounce || 0, surf: null, dead: false, kind: o.kind || "prop",
			keep: o.keep || 0, update: o.update || null, layer: o.layer || "front", t: 0
		};
		el.style.transformOrigin = p.ax + "px " + p.ay + "px";
		el.style.opacity = 0;
		this.insertProp(el, p.layer);
		this.props.push(p);
		if (this.ev && !o.keep) this.ev.props.push(p);
		return p;
	};
	E.insertProp = function (el, layer) {
		if (layer === "back") this.root.insertBefore(el, this.catEl);
		else if (layer === "under") this.fxUnder.appendChild(el);
		else if (layer === "top") this.root.appendChild(el);
		else this.root.insertBefore(el, this.catEl.nextSibling);
	};
	E.killProp = function (p, fade) {
		if (!p || p.dead) return;
		if (fade) { p.dying = fade; p.dyT = fade; return; }
		p.dead = true;
		if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
		if (this.huntTarget === p) this.huntTarget = null;
	};
	E.setFrame = function (p, i) { p.frame = i; };

	E.updateProps = function (dt) {
		const S = this.S, g = 1800 * S / 4;
		for (let i = this.props.length - 1; i >= 0; i--) {
			const p = this.props[i];
			if (p.dead) { this.props.splice(i, 1); continue; }
			p.t += dt;
			if (p.fadeIn && p.k < 1) p.k = Math.min(1, p.k + dt / p.fadeIn);
			if (p.dying) {
				p.dyT -= dt;
				if (p.dyT <= 0) { this.killProp(p); this.props.splice(i, 1); continue; }
			}
			if (p.keep && p.keep !== true) { p.keep -= dt; if (p.keep <= 0 && !p.dying) this.killProp(p, 0.8); }
			if (p.update) p.update.call(this, p, dt);
			if (p.fall && !p.surf) {
				p.vy += g * dt;
				const ny = p.y + p.vy * dt;
				p.x += p.vx * dt;
				p.rot += (p.spin || 0) * dt;
				if (p.vy > 0) {
					const s = p.floorOnly ? this.surfaces.floor : this.surfaceBelow(p.x, p.y, 0);
					if (ny >= s.y) {
						p.y = s.y;
						if (p.bounce && p.vy > 120 * S / 4) { p.vy = -p.vy * p.bounce; p.vx *= 0.7; }
						else { p.vy = 0; p.vx = 0; p.surf = s.id; p.spin = 0; if (p.onLand) p.onLand.call(this, p); }
						continue;
					}
				}
				p.y = ny;
				if (p.y > this.H + 80 * S) this.killProp(p);
			} else if (p.fall && p.surf) {
				const s = this.surfaces[p.surf];
				if (!s) p.surf = null; else p.y = s.y;
			}
		}
	};

	E.renderEvents = function () {
		const S = this.S;
		for (let i = 0; i < this.props.length; i++) {
			const p = this.props[i];
			if (p.dead) continue;
			if (p.wear) { this.placeWear(p); continue; }
			if (p.cat) this.drawOtherCat(p);
			if (p.frames.length > 1 && p.shown !== p.frame) {
				p.frames[p.shown].style.display = "none";
				p.frames[p.frame].style.display = "";
				p.shown = p.frame;
			}
			const op = p.op * p.k * (p.dying ? Math.max(0, p.dyT / p.dying) : 1);
			const tf = "translate3d(" + Math.round(p.x - p.ax) + "px," + Math.round(p.y - p.ay) + "px,0)" +
				(p.rot ? " rotate(" + p.rot.toFixed(1) + "deg)" : "") +
				(p.flip !== 1 || p.sx !== 1 || p.sy !== 1 ? " scale(" + (p.flip * p.sx).toFixed(3) + "," + p.sy.toFixed(3) + ")" : "");
			if (tf !== p.tf) { p.tf = tf; p.el.style.transform = tf; }
			const os = op.toFixed(2);
			if (os !== p.os) { p.os = os; p.el.style.opacity = os; }
		}
		this.placeBubble();
	};

	// ---------------------------------------------------------------- wear

	// Put something on her: a hat or glasses (WEAR kinds, follow her head)
	// or a held / body thing: rows plus at = [x, y] in her own art
	// coordinates (feet at y 24, x 16 = middle) where its anchor goes.
	E.wear = function (kind, o) {
		o = o || {};
		const S = this.S;
		const el = document.createElement("div");
		el.className = "hildegard-sprite hildegard-prop";
		const p = {
			el: el, wear: true, kind: kind, op: 1, k: 0, fadeIn: o.fadeIn != null ? o.fadeIn : 0.25, frames: [], t: 0,
			keep: o.keep || 0, dead: false, at: o.at || null, noFlip: !!o.noFlip, frame: 0, shown: -1, update: o.update || null
		};
		if (WEAR[kind]) {
			p.views = this._wearCache && this._wearCache[kind] || ((this._wearCache || (this._wearCache = {}))[kind] = wearFrames(kind, S));
		} else {
			const rows = o.rows;
			p.frames = (Array.isArray(rows[0]) ? rows : [rows]).map(function (r) { return art(r, o.scale || S); });
			p.ax = o.ax != null ? o.ax : p.frames[0].width / 2;
			p.ay = o.ay != null ? o.ay : p.frames[0].height / 2;
		}
		el.style.transformOrigin = "0 0";
		el.style.opacity = 0;
		this.insertProp(el, o.layer || "front");
		this.props.push(p);
		if (this.ev && !o.keep) this.ev.props.push(p);
		return p;
	};

	// Glue a worn thing onto her, through her flip, squash and rotation.
	E.placeWear = function (p) {
		const S = this.S, c = this.cat;
		const xf = this.catXf || { fx: c.facing, rot: 0 };
		const es = this.edgeShift || [0, 0];
		let lx, ly, cv;
		if (p.views) {
			const h = this.headLocal;
			if (!h) { p.el.style.opacity = 0; return; }
			const turn = clamp(h[2] | 0, -2, 2);
			const v = p.views[turn];
			cv = v.canvas;
			lx = h[0] + v.dx; ly = h[1] + v.dy;
		} else {
			cv = p.frames[p.frame] || p.frames[0];
			lx = p.at[0]; ly = p.at[1];
		}
		if (p.cv !== cv) { if (p.cv) p.el.removeChild(p.cv); p.el.appendChild(cv); p.cv = cv; }
		const a = xf.rot / 57.2958, cs = Math.cos(a), sn = Math.sin(a);
		const fx = p.noFlip ? Math.abs(xf.fx) : xf.fx;
		let ox = (lx - 16) * S * xf.fx, oy = (ly - 24) * S * c.sy;
		// held things: their own anchor sits at the point
		if (!p.views) { ox -= p.ax * fx; oy -= p.ay * c.sy; }
		const gx = c.x + es[0] + ox * cs - oy * sn;
		const gy = c.y + es[1] + ox * sn + oy * cs;
		const tf = "translate3d(" + Math.round(gx) + "px," + Math.round(gy) + "px,0) rotate(" + xf.rot.toFixed(1) + "deg) scale(" + fx.toFixed(3) + "," + c.sy.toFixed(3) + ")";
		if (tf !== p.tf) { p.tf = tf; p.el.style.transform = tf; }
		const op = p.op * p.k * (p.dying ? Math.max(0, p.dyT / p.dying) : 1);
		const os = op.toFixed(2);
		if (os !== p.os) { p.os = os; p.el.style.opacity = os; }
	};

	// --------------------------------------------------------------- bubble

	// A speech bubble over her head for sec seconds.
	E.say = function (text, sec) {
		this.bubble = { text: text, t: 0, dur: sec || 2 };
		this.bubbleEl.textContent = text;
		this.bubbleW = null;
		this.placeBubble();
		this.bubbleEl.style.opacity = 1;
	};
	E.hush = function () { this.bubble = null; if (this.bubbleEl) this.bubbleEl.style.opacity = 0; };
	E.placeBubble = function () {
		const b = this.bubble;
		if (!b) return;
		b.t += this.frameDt || 0.016;
		if (b.t > b.dur) { this.hush(); return; }
		const S = this.S, c = this.cat, es = this.edgeShift || [0, 0];
		const h = this.headLocal;
		const xf = this.catXf || { fx: c.facing };
		const hx = h ? h[0] + 6 : 22, hy = h ? h[1] : 4;
		const x = c.x + es[0] + (hx - 16) * S * xf.fx;
		const y = c.y + es[1] + (hy - 24) * S - 3 * S;
		if (this.bubbleW == null) { this.bubbleW = this.bubbleEl.offsetWidth; this.bubbleH = this.bubbleEl.offsetHeight; }
		const bx = clamp(x - this.bubbleW / 2, 4, this.W - this.bubbleW - 4);
		const by = Math.max(4, y - this.bubbleH);
		const tf = "translate3d(" + Math.round(bx) + "px," + Math.round(by) + "px,0)";
		if (tf !== this._btf) { this._btf = tf; this.bubbleEl.style.transform = tf; }
	};

	// ------------------------------------------------------------- effects

	// Dim the screen (everything but her) to op over sec seconds.
	E.dim = function (op, sec) {
		this.dimEl.style.transitionDuration = (sec || 1.5) + "s";
		this.dimEl.style.opacity = op;
	};

	// A little emote made from event art (rises over her head).
	E.emoteArt = function (rows, dur, dx) {
		if (this.emotes.length > 5) return;
		this.addEmote(art(rows, Math.max(2, this.S - 1)), dur || 1.4, "ev", dx != null ? dx : rand(-3, 3) * this.S);
	};

	// Confetti from the top of the screen.
	E.confetti = function (n, sec) {
		const S = this.S, cols = ["#e2434b", "#ffe25a", "#4aa8ff", "#7fd36a", "#e83e8c", "#ff9f1c", "#b06bff"];
		for (let i = 0; i < n; i++) {
			const el = document.createElement("div");
			el.className = "hildegard-confetti";
			el.style.background = pick(cols);
			el.style.width = Math.round(S * rand(0.8, 1.4)) + "px";
			el.style.height = Math.round(S * rand(1.6, 2.6)) + "px";
			const x = rand(0, this.W), delay = rand(0, (sec || 4) * 0.6);
			this.prop(el, { x: x, y: -20 - rand(0, 60), w: 4, h: 4, ax: 2, ay: 2, layer: "top", update: function (p, dt) {
				if (p.t < delay) return;
				p.vy = p.vy || rand(50, 110) * S / 4;
				p.y += p.vy * dt;
				p.x += Math.sin(p.t * p.wf + p.ph) * 18 * S / 4 * dt;
				p.rot = Math.sin(p.t * 3 + p.ph) * 70;
				p.sx = Math.cos(p.t * p.wf * 1.3 + p.ph);
				if (p.y > this.floorY - 1) { p.y = this.floorY - 1; p.update = null; this.killProp(p, rand(2, 4)); }
			} }).wf = rand(2, 4);
		}
		const ps = this.props;
		for (let i = ps.length - n; i < ps.length; i++) if (ps[i]) ps[i].ph = rand(0, 6);
	};

	// A second cat, painted with another palette (another cat, a ghost...).
	// Returns a prop with .cat = { pose, opts, tail }; set those to animate.
	E.otherCat = function (palette, o) {
		o = o || {};
		const sc = o.scale || this.S;
		const cv = makeCanvas(SP.GW * sc, SP.GH * sc);
		const p = this.prop(cv, { x: o.x, y: o.y, ax: (SP.OX + 16) * sc, ay: (SP.FEET_ROW + 1) * sc, layer: o.layer || "back", op: o.op, fadeIn: o.fadeIn });
		p.cat = { painter: new SP.Painter(palette), ctx: cv.getContext("2d"), cv: cv, pose: "stand", opts: {}, tail: { angle: -1.95, curl: 0.06, len: 11, sway: 0 }, key: null };
		p.cat.ctx.imageSmoothingEnabled = false;
		return p;
	};
	E.drawOtherCat = function (p) {
		const c = p.cat;
		const f = c.painter.get(c.pose, c.opts, c.tail, makeCanvas);
		if (f.key === c.key) return;
		c.key = f.key;
		c.ctx.clearRect(0, 0, c.cv.width, c.cv.height);
		c.ctx.drawImage(f.canvas, 0, 0, c.cv.width, c.cv.height);
	};

	// A point in her own art coordinates (feet at y 24, x 16 = middle) on the screen.
	E.catPoint = function (lx, ly) {
		const S = this.S, c = this.cat;
		const xf = this.catXf || { fx: c.facing, rot: 0 };
		const es = this.edgeShift || [0, 0];
		const a = xf.rot / 57.2958, cs = Math.cos(a), sn = Math.sin(a);
		const ox = (lx - 16) * S * xf.fx, oy = (ly - 24) * S * c.sy;
		return { x: c.x + es[0] + ox * cs - oy * sn, y: c.y + es[1] + ox * sn + oy * cs };
	};
	// Where her mouth is on the screen right now.
	E.mouthPoint = function () {
		const m = this.mouthLocal || [26, 10];
		return this.catPoint(m[0], m[1]);
	};

	// A toy-like thing that uses the toy physics and can be carried in her
	// mouth (grabToy), but that she does not play with on her own.
	E.makeToy = function (kind, rows, o) {
		o = o || {};
		const S = this.S;
		const frames = (Array.isArray(rows[0]) ? rows : [rows]).map(function (r) { return art(r, S); });
		const toy = Object.assign({ kind: kind, x: 0, y: -20 * S, vx: 0, vy: 0, r: 3 * S, life: 120, bounce: 0.25, boring: 1e5, age: 0, spin: 0 }, o);
		toy.frames = frames;
		toy.el = document.createElement("div");
		toy.el.className = "hildegard-sprite";
		frames.forEach(function (f, i) { f.style.display = i ? "none" : ""; toy.el.appendChild(f); });
		toy.w = frames[0].width; toy.h = frames[0].height;
		this.root.appendChild(toy.el);
		this.toys.push(toy);
		return toy;
	};

	// Her eyes follow a point or prop (fake hunt target).
	E.lookAt = function (x, y) {
		if (x && typeof x === "object") { this.huntTarget = x; return; }
		this.huntTarget = { x: x, y: y, dead: false, kind: "look" };
	};
	E.lookNo = function () { this.huntTarget = null; };

	// Stand / sit for sec seconds, but as a plain loop that keeps going even
	// if wakeRequest is set (events should not be cut short by that).
	E.hold = function* (sec, pose, opts, tail, each) {
		if (pose) this.setPose(pose, opts, tail);
		let e = 0;
		while (e < sec) {
			const dt = yield;
			e += dt * this.cfg.timeScale;
			if (each) each.call(this, e, dt);
		}
	};

	// --------------------------------------------------------- scheduling

	E.eventAllowed = function (d) {
		const cfg = this.cfg;
		const list = cfg.eventList;
		const has = function (arr) { return arr && arr.some(function (k) { return k === d.id || Number(k) === d.n; }); };
		if (list && list.length && !has(list)) return false;
		if (has(cfg.eventsOff)) return false;
		return true;
	};

	E.eventWeight = function (d, ctx) {
		if (!this.eventAllowed(d)) return 0;
		if (d.seasonal && !ctx.seasonal) return 0;
		let w = d.weight ? d.weight.call(this, ctx) : 1;
		if (!w) return 0;
		if (this.evRecent.indexOf(d.id) >= 0) w *= 0.1 + 0.9 * (1 - (this.evRecent.length - this.evRecent.lastIndexOf(d.id)) / 20);
		return Math.max(0, w);
	};

	E.pickEvent = function (ctx, fromUser) {
		const w = {};
		let any = false;
		for (let i = 0; i < EVENTS.length; i++) {
			const d = EVENTS[i];
			if (d.random === false && !(fromUser && d.button)) continue;
			let x = this.eventWeight(d, ctx);
			// from the toy box button, the time-of-day ones can come any time
			if (!x && fromUser && d.anytime && this.eventAllowed(d)) x = 0.6;
			if (x > 0) { w[d.id] = x; any = true; }
		}
		if (!any) return null;
		return findEvent(HE.weighted(w));
	};

	// Is she in the middle of something that an event should not cut into?
	E.eventBusy = function (d) {
		if (this.ev || this.pending || this.offscreenOK) return true;
		if (this.rod || this.carried) return true;
		if (/^(eat|play|rod|petted|beg)/.test(this.doing || "")) return true;
		if (this.sleeping && !(d && d.wakes)) return true;
		return false;
	};

	// Start an event now: key = id or number, null = a random one.
	E.startEvent = function (key, fromUser) {
		if (!this.props) return false;
		const ctx = this.eventCtx();
		const d = key == null || key === "" ? this.pickEvent(ctx, fromUser) : findEvent(key);
		if (!d) return false;
		if (this.ev) this.endEvent();
		if (this.offscreenOK && !fromUser) return false;
		this.releaseCarried(true);
		const gen = this.runEvent(d, ctx);
		this.wakeRequest = true;
		this.interrupt(gen, "event " + d.id);
		this.evGen = gen;
		this.evRecent.push(d.id);
		if (this.evRecent.length > 20) this.evRecent.shift();
		this.saveEvents();
		return true;
	};

	E.runEvent = function* (d, ctx) {
		const ev = this.ev = { def: d, ctx: ctx, props: [], undo: [], t0: this.t };
		this.sleeping = false;
		this.wakeRequest = false;
		yield* d.run.call(this, ev, ctx);
		if (this.ev === ev) this.endEvent();
	};

	// Tidy up after an event (also when something interrupted it).
	E.endEvent = function () {
		const ev = this.ev;
		if (!ev) return;
		this.ev = null;
		this.evGen = null;
		const self = this;
		ev.props.forEach(function (p) { if (!p.keep) self.killProp(p, 0.35); });
		ev.undo.forEach(function (fn) { try { fn.call(self); } catch (e) { /* ignore */ } });
		for (const id in this.evSurf) if (!this.evSurf[id].stay) this.dropSurface(id);
		this.hush();
		this.holdScale = false;
		this.walkOpts = null;
		this.manualPose = false;
		this.turnFast = false;
		if (this.huntTarget && (this.huntTarget.kind === "look" || this.huntTarget.kind === "prop")) this.huntTarget = null;
		this.catEl.style.visibility = "";
		this.catEl.style.opacity = "";
		if (this.paletteSwapped) { this.painter.setPalette(this.cfg.colors); this.drawnKey = null; this.paletteSwapped = false; }
		this.dim(0, 1.2);
		this.cat.sx = this.cat.sy = 1;
		if (this.doing && this.doing.indexOf("event") === 0) this.doing = "";
	};

	E.updateEvents = function (dt, ldt) {
		if (!this.props) return;
		// interrupted (petting, the rod, a fall...): clean up
		if (this.ev && this.brain !== this.evGen && this.pending !== this.evGen) this.endEvent();
		this.updateProps(dt);
		this.updateEvSurfaces();
		let ctxDue = (this._ctxT = (this._ctxT || 0) - dt) <= 0;
		if (ctxDue) { this._ctxT = 5; this.evCtx = this.eventCtx(); }
		const ctx = this.evCtx;
		const self = this;
		EVENTS.forEach(function (d) { if (d.tick) d.tick.call(self, dt, ctx); });

		if (this.evDemo && !this.offscreenOK) {
			this.evDemo.t -= dt;
			if (this.evDemo.t <= 0 && this.cat.mode === "ground") {
				const k = this.evDemo.key;
				this.evDemo = null;
				this.startEvent(k, true);
			}
		}
		if (!this.cfg.events || this.offscreenOK) return;

		// decorations: after a reload put up what was standing, then set up / pack away by date
		if (ctxDue) {
			if (!this.decorInit) {
				this.decorInit = true;
				for (let i = 0; i < DECOR.length; i++) if (this.decorUp[DECOR[i].id]) DECOR[i].build.call(this);
			}
			for (let i = 0; i < DECOR.length; i++) {
				const d = DECOR[i];
				const up = !!this.decorUp[d.id];
				const want = !!(d.active.call(this, ctx) || this.decorForced[d.id]) && this.eventAllowed(findEvent(d.event || d.setup));
				if (want === up || ((ctx.hour < 8 || ctx.hour >= 21.5) && !this.decorRestart) || this.eventBusy()) continue;
				if (this.startEvent(want ? d.setup : d.teardown)) { this.decorRestart = false; ctxDue = false; break; }
			}
		}

		// appointments: events that belong to a time of day or a date
		if (ctxDue) {
			for (let i = 0; i < EVENTS.length; i++) {
				const d = EVENTS[i];
				if (!d.daily || !this.eventAllowed(d) || (d.seasonal && !ctx.seasonal)) continue;
				const win = d.daily.call(this, ctx);
				if (!win) continue;
				const key = d.id + "@" + ctx.day;
				if (this.evDone[key]) continue;
				let plan = this.evPlan[d.id];
				if (!plan || plan.day !== ctx.day) {
					plan = this.evPlan[d.id] = { day: ctx.day, at: chance(win.chance == null ? 1 : win.chance) ? rand(win.from, win.from + (win.to - win.from) * 0.6) : null };
				}
				if (plan.at == null || ctx.hour < plan.at || ctx.hour > win.to) continue;
				if (this.eventBusy(d)) continue;
				this.evDone[key] = 1;
				this.startEvent(d.id);
				break;
			}
		}

		// the random timer: one event every 2-4 hours (slower at night)
		const iv = this.cfg.eventInterval || [120, 240];
		if (this.nextEventIn == null) this.nextEventIn = rand(iv[0], iv[1]) * 60 * rand(0.2, 0.5);
		this.nextEventIn -= ldt * (ctx && ctx.night ? 0.5 : 1);
		if (this.nextEventIn > 0) return;
		if (this.eventBusy()) { this.nextEventIn = rand(30, 90); return; }
		this.nextEventIn = this.startEvent(null) ? rand(iv[0], iv[1]) * 60 : 300;
	};
})(window);

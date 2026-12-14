/* Hildegard engine: world, cat brain, toys, fishing rod, rendering.
 *
 * Performance notes (Raspberry Pi 4): there is no full-screen canvas. The cat
 * and every toy are small elements moved with CSS transforms, which the GPU
 * composites. The cat's little canvas is only repainted when her pixel pose
 * actually changes (a dozen times a second at most), and module positions are
 * measured once a second.
 */
(function (root) {
	"use strict";

	const SP = root.HildegardSprites;
	const TAU = Math.PI * 2;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };
	const smooth = function (t) { return t * t * (3 - 2 * t); };
	const easeOut = function (t) { return 1 - (1 - t) * (1 - t); };

	function weighted(obj) {
		let sum = 0, k;
		for (k in obj) sum += Math.max(0, obj[k]);
		let r = Math.random() * sum;
		for (k in obj) { r -= Math.max(0, obj[k]); if (r <= 0) return k; }
		return Object.keys(obj)[0];
	}
	function makeCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
	function pixelArt(rows, pal, scale) {
		const h = rows.length, w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
		const c = makeCanvas(w * scale, h * scale);
		const x = c.getContext("2d");
		rows.forEach(function (r, y) {
			for (let i = 0; i < r.length; i++) {
				const ch = r[i];
				if (ch === "." || ch === " ") continue;
				x.fillStyle = pal[ch];
				x.fillRect(i * scale, y * scale, scale, scale);
			}
		});
		return c;
	}

	const DEFAULTS = {
		scale: 4,                 // size of one art pixel in screen pixels
		fps: 60,                  // frame cap; 30 halves the CPU load
		zIndex: 1000,
		colors: {},               // override palette entries, see README
		sleepiness: 1,            // >1 sleeps longer, <1 shorter
		energy: 1,                // >1 more active overall
		timeScale: 1,             // speeds up the clock of her life (demo/testing)
		debugHour: null,          // pretend it is this hour (0-24)
		toyBox: true,             // touch buttons to drop toys
		toyBoxPosition: "bottom_right",
		toyBoxCollapsed: true,    // toys hide behind a little cat button
		toyBoxAutoClose: 8000,    // ms until the toy box closes again (0 = never)
		autoToys: true,           // she sometimes finds toys on her own
		randomToys: true,         // toys get tossed in at random times
		randomToyInterval: [5, 20], // minutes between random toys (min, max)
		randomToyTypes: ["ball", "mouse", "laser", "butterfly", "treat"],
		catTree: false,           // true, "left"|"right"|"center" or { position, x, height, levels, width, reach, pompom, colors } (see README)
		rod: true,                // touch & drag anywhere = fishing rod
		rodLength: 110,
		rodLinger: 5,             // seconds the rod stays after you let go
		petting: true,            // tap her to pet her
		climbModules: true,
		climbWalls: true,         // climb the screen edges to reach high modules
		jumpHeight: null,         // px, default 75 * scale
		jumpDistance: null,       // px, default 90 * scale
		floorOffset: 0,           // px above the bottom of the screen
		ignoreModules: [],        // module names she should never sit on
		minPlatformWidth: null,   // px, default 30 * scale
		showName: false,
		name: "Hildegard",
		smoothTransitions: true,  // in-between frames and soft blends between poses
		debug: false
	};

	// ------------------------------------------------------------- toy art

	const TOY_PAL = {
		R: "#e2434b", r: "#ff8a8f", G: "#9a9aa8", g: "#c8c8d4", e: "#111", N: "#ff9fb2", P: "#f5b6c4",
		O: "#f39c32", o: "#ffd08a", Y: "#ffe25a", B: "#4aa8ff", b: "#9fd4ff", V: "#b06bff", v: "#e0c0ff",
		W: "#ffffff", K: "#222", T: "#7a5230", t: "#a87444", L: "#6a6a78", H: "#ff5c8a", h: "#ffb3c8", Z: "#cfd8ff"
	};
	const ART = {
		ball: [
			"..RRRR..",
			".RrRRrRR",
			"RRrRRrRR",
			"RrRRrRRR",
			"RRRrRRrR",
			"RRrRRrRR",
			".RRRrRR.",
			"..RRRR.."
		],
		mouse0: [
			".....PP....",
			"....GGGG...",
			"..GGGGGGGe.",
			"LGGGgGGGGGN",
			"L..GGGGGG..",
			".L..K...K.."
		],
		mouse1: [
			".....PP....",
			"....GGGG...",
			"..GGGGGGGe.",
			"LGGGgGGGGGN",
			".L.GGGGGG..",
			"L....K.K..."
		],
		fish: [
			"....OOOO..O",
			"..OOooOOOOO",
			".OeOoooOOO.",
			"..OOooOOOOO",
			"....OOOO..O"
		],
		fly0: [
			"VV.....VV",
			"VvV.K.VvV",
			"VvvVKVvvV",
			".VVVKVVV.",
			"..VvKvV..",
			"..VV.VV.."
		],
		fly1: [
			".........",
			".VV.K.VV.",
			"VvvVKVvvV",
			".VVVKVVV.",
			"..VvKvV..",
			"........."
		],
		feather: [
			"..Y..",
			".YBY.",
			".BbB.",
			"BbBbB",
			"BbBbB",
			".BbB.",
			".HhH.",
			"HhHhH",
			".HhH.",
			"..T.."
		],
		heart: [".HH.HH.", "HhHHHHH", "HHHHHHH", ".HHHHH.", "..HHH..", "...H..."],
		zzz: ["ZZZZ", "..Z.", ".Z..", "ZZZZ"],
		bang: ["YY", "YY", "YY", "YY", "..", "YY"],
		what: [".ZZZ.", "Z...Z", "...Z.", "..Z..", ".....", "..Z.."],
		note: ["..ZZZ", "..Z.Z", "..Z.Z", "ZZZ.Z", "ZZZ..", "....."],
		// toy box button for a random event: a little gift box
		surprise: [
			"..Y..Y..",
			"...YY...",
			"BBBYYBBB",
			"BbbYYbbB",
			"BBBYYBBB",
			".BbYYbB.",
			".BbYYbB.",
			".BBYYBB."
		]
	};

	// ============================================================= Engine

	function HildegardEngine(config, opts) {
		this.cfg = Object.assign({}, DEFAULTS, config || {});
		this.opts = opts || {};
		const S = this.S = Math.max(1, Math.round(this.cfg.scale));
		this.J = {
			up: this.cfg.jumpHeight || 75 * S,
			x: this.cfg.jumpDistance || 90 * S
		};
		this.minW = this.cfg.minPlatformWidth || 30 * S;
		this.painter = new SP.Painter(this.cfg.colors);
		this.toys = [];
		this.emotes = [];
		this.surfaces = {};
		this.t = 0;
		this.lifeT = 0;
		this.running = false;
		this.visible = true;
	}

	const E = HildegardEngine.prototype;

	// ------------------------------------------------------------ lifecycle

	E.start = function () {
		if (this.running) return;
		this.running = true;
		this.buildDom();
		this.onResize();
		this.refreshSurfaces();
		this.spawnCat();
		this.brain = this.life();
		this.last = performance.now();
		this.lastDraw = 0;
		const self = this;
		this._raf = function (ts) { self.loop(ts); };
		requestAnimationFrame(this._raf);
		this._resize = function () { self.onResize(); self.refreshSurfaces(); };
		window.addEventListener("resize", this._resize);
		this.bindInput();
	};

	E.stop = function () {
		this.running = false;
		clearTimeout(this._blinkT);
		clearTimeout(this._boxT);
		window.removeEventListener("resize", this._resize);
		this.unbindInput();
		if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
	};

	E.setVisible = function (v) {
		this.visible = v;
		if (this.root) this.root.style.display = v ? "" : "none";
	};

	E.notify = function (name, payload) {
		if (this.eventNotify) this.eventNotify(name, payload);
		if (this.weatherNotify) this.weatherNotify(name, payload);
		if (this.furnNotify) this.furnNotify(name, payload);
		switch (name) {
			case "HILDEGARD_TOY": this.spawnToy((payload && payload.type) || payload || "ball"); break;
			case "HILDEGARD_SLEEP": this.forceSleep = true; this.interrupt(this.bSleep(true), "sleep"); break;
			case "HILDEGARD_WAKE": this.wakeRequest = true; break;
			case "HILDEGARD_FEED": if (this.fillBowl) this.fillBowl(); break;
			case "USER_PRESENCE": if (payload === true && chance(0.5)) this.wakeRequest = true; break;
			default: break;
		}
		if (/^(MODULE_DOM_CREATED|DOM_OBJECTS_CREATED|CALENDAR_EVENTS|NEWS_FEED)/.test(name)) this.refreshSoon = true;
	};

	// ------------------------------------------------------------------ DOM

	E.buildDom = function () {
		const S = this.S, cfg = this.cfg;
		const root = this.root = document.createElement("div");
		root.className = "hildegard-layer";
		root.style.zIndex = cfg.zIndex;

		// the cat tree sits behind her
		this.treeHost = document.createElement("div");
		this.treeHost.className = "hildegard-tree";
		root.appendChild(this.treeHost);

		// the canvas holds her at 1 px per art pixel and CSS scales it up
		// (pixelated): a new frame is one tiny putImageData, no upscaling
		this.catEl = makeCanvas(SP.GW, SP.GH);
		this.catEl.style.width = SP.GW * S + "px";
		this.catEl.style.height = SP.GH * S + "px";
		this.catEl.className = "hildegard-cat";
		this.catCtx = this.catEl.getContext("2d");
		this.catCtx.imageSmoothingEnabled = false;
		this.catEl.style.transformOrigin = (SP.OX + 16) * S + "px " + (SP.FEET_ROW + 1) * S + "px";
		root.appendChild(this.catEl);

		if (cfg.showName) {
			this.nameEl = document.createElement("div");
			this.nameEl.className = "hildegard-name";
			this.nameEl.textContent = cfg.name;
			root.appendChild(this.nameEl);
		}

		// fishing rod
		const svgNS = "http://www.w3.org/2000/svg";
		this.rodSvg = document.createElementNS(svgNS, "svg");
		this.rodSvg.setAttribute("class", "hildegard-rod");
		this.rodLine = document.createElementNS(svgNS, "polyline");
		this.rodLine.setAttribute("class", "hildegard-rod-line");
		this.rodSvg.appendChild(this.rodLine);
		this.rodSvg.style.display = "none";
		root.appendChild(this.rodSvg);
		// a little smaller than the cat's pixels so it reads as a dainty toy
		this.lureEl = pixelArt(ART.feather, TOY_PAL, Math.max(2, S - 1));
		this.lureEl.className = "hildegard-sprite";
		this.lureEl.style.display = "none";
		root.appendChild(this.lureEl);

		if (cfg.debug) {
			this.debugEl = document.createElement("div");
			this.debugEl.className = "hildegard-debug";
			root.appendChild(this.debugEl);
			this.debugInfo = document.createElement("div");
			this.debugInfo.className = "hildegard-debug-info";
			root.appendChild(this.debugInfo);
		}

		if (cfg.toyBox) this.buildToyBox();
		document.body.appendChild(root);
		if (this.buildBowl) this.buildBowl();
		if (this.buildEvents) this.buildEvents();
	};

	// Hildegard's face for the toy box button, 12 x 11, outlined so the
	// black fur shows on a black mirror.
	const CAT_FACE = [
		".K........K.",
		".KK......KK.",
		"KKPK....KPKK",
		"KKPPKkkKPPKK",
		"KKKKKWWKKKKK",
		"KEEEKWWKEEEK",
		"KEeEKWWKEeEK",
		"kKKKWWWWKKKk",
		"KKKWWNNWWKKK",
		".KWWWwwWWWK.",
		"..WWWWWWWW.."
	];
	function catFace(eyes, pal, scale) {
		const rows = CAT_FACE.map(function (r) { return r.split(""); });
		const put = function (y, s) { rows[y].splice(1, 3, s[0], s[1], s[2]); rows[y].splice(8, 3, s[0], s[1], s[2]); };
		if (eyes === "closed") { put(5, "KKK"); put(6, "lll"); }
		else if (eyes === "happy") { put(5, "KlK"); put(6, "lKl"); }
		else if (eyes === "wide") { put(5, "hee"); put(6, "eee"); }
		// 1 px outline around the face
		const h = rows.length + 2, w = rows[0].length + 2;
		const out = [];
		for (let y = 0; y < h; y++) {
			let line = "";
			for (let x = 0; x < w; x++) {
				const at = function (yy, xx) { const r = rows[yy - 1]; const c = r && r[xx - 1]; return c && c !== "." ? c : null; };
				const c = at(y, x);
				if (c) line += c;
				else if (at(y - 1, x) || at(y + 1, x) || at(y, x - 1) || at(y, x + 1)) line += "O";
				else line += ".";
			}
			out.push(line);
		}
		return pixelArt(out, pal, scale);
	}

	E.buildToyBox = function () {
		const self = this;
		const cfg = this.cfg;
		const pos = String(cfg.toyBoxPosition);
		const box = this.toyBoxEl = document.createElement("div");
		box.className = "hildegard-toybox hildegard-" + pos.replace("_", "-");
		const collapsible = cfg.toyBoxCollapsed !== false;
		if (!collapsible) box.classList.add("open", "static");
		// toys fan out away from the screen edge the box sits at
		if (!/left/.test(pos)) box.classList.add("from-right");

		let toggle = null, faces = null;
		const close = function () {
			clearTimeout(self._boxT);
			if (!collapsible) return;
			box.classList.remove("open");
			if (toggle) toggle.setAttribute("aria-expanded", "false");
			if (faces) setFace("open");
		};
		this.closeToyBox = close; // the Meow Prime shop (shop.js) folds the box away
		const keepOpen = function () {
			clearTimeout(self._boxT);
			const ms = cfg.toyBoxAutoClose;
			self._boxT = setTimeout(collapsible && ms ? close : function () { box.classList.remove("awake"); }, collapsible ? ms || 0 : 4000);
		};
		const setFace = function (k) {
			if (!faces || toggle._face === k) return;
			toggle._face = k;
			toggle.replaceChild(faces[k], toggle.firstChild);
		};

		if (collapsible) {
			const pal = Object.assign({}, SP.DEFAULT_PALETTE, cfg.colors || {});
			faces = { open: catFace("open", pal, 3), happy: catFace("happy", pal, 3), closed: catFace("closed", pal, 3) };
			toggle = document.createElement("button");
			toggle.className = "hildegard-toy-btn hildegard-toy-toggle";
			toggle.setAttribute("aria-label", "Spielzeugkiste");
			toggle.setAttribute("aria-expanded", "false");
			toggle.appendChild(faces.open);
			toggle._face = "open";
			toggle.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); });
			toggle.addEventListener("click", function (ev) {
				ev.stopPropagation();
				if (box.classList.contains("open")) { close(); return; }
				box.classList.add("open");
				toggle.setAttribute("aria-expanded", "true");
				setFace("happy");
				keepOpen();
			});
			box.appendChild(toggle);
			// she blinks now and then while the box is closed
			const blink = function () {
				self._blinkT = setTimeout(function () {
					if (!box.classList.contains("open")) {
						setFace("closed");
						setTimeout(function () { if (!box.classList.contains("open")) setFace("open"); }, 140);
					}
					blink();
				}, 3500 + Math.random() * 5000);
			};
			blink();
		}

		const tray = document.createElement("div");
		tray.className = "hildegard-toy-tray";
		const toys = [["ball", ART.ball], ["mouse", ART.mouse0], ["laser", null], ["butterfly", ART.fly0], ["treat", ART.fish]];
		// a surprise button: starts one of her random events (events.js)
		if (this.startEvent && cfg.eventButton !== false) toys.push(["event", ART.surprise]);
		toys.forEach(function (d, i) {
			const b = document.createElement("button");
			b.className = "hildegard-toy-btn hildegard-toy-item";
			b.setAttribute("aria-label", d[0]);
			// distance from the cat button: the nearest toy comes out first
			const n = box.classList.contains("from-right") ? toys.length - i : i + 1;
			b.style.setProperty("--n", n);
			b.style.setProperty("--rn", toys.length + 1 - n);
			if (d[1]) b.appendChild(pixelArt(d[1], TOY_PAL, 3));
			else { const dot = document.createElement("span"); dot.className = "hildegard-laser-icon"; b.appendChild(dot); }
			b.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); });
			b.addEventListener("click", function (ev) {
				ev.stopPropagation();
				if (collapsible && !box.classList.contains("open")) return;
				box.classList.add("awake");
				keepOpen();
				if (d[0] === "event") self.startEvent(null, true);
				else self.spawnToy(d[0], true);
			});
			tray.appendChild(b);
		});
		if (box.classList.contains("from-right")) box.insertBefore(tray, toggle);
		else box.appendChild(tray);
		this.root.appendChild(box);
		// bigger cat things that fold out upward (furniture.js)
		if (this.buildFurnMenu) this.buildFurnMenu(box, keepOpen, collapsible);
	};

	E.onResize = function () {
		this.W = window.innerWidth;
		this.H = window.innerHeight;
		this.floorY = this.H - this.cfg.floorOffset;
		if (this.rodSvg) {
			this.rodSvg.setAttribute("width", this.W);
			this.rodSvg.setAttribute("height", this.H);
		}
		if (this.bowl) this.placeBowl();
		if (this.treeHost) this.layoutTree();
	};

	// ------------------------------------------------------------- cat tree

	// Reads a length from the config: px number, "40%" / "300px" string, or a fraction (0..1) of total.
	const cfgLen = function (v, total) {
		if (v == null || v === "") return null;
		if (typeof v === "string") {
			const n = parseFloat(v);
			if (isNaN(n)) return null;
			return /%\s*$/.test(v) ? n / 100 * total : n;
		}
		if (typeof v !== "number" || isNaN(v)) return null;
		return v >= 0 && v <= 1 ? v * total : v;
	};

	const TREE_COLORS = {
		outline: "#3a3a3a",   // dark edge around everything
		sisal: "#cdbd9c",     // trunk rope, light stripe
		sisalDark: "#bfae8c", // trunk rope, dark stripe
		board: "#8c8c8c",     // levels
		boardShade: "#6e6e6e" // underside of the levels
	};

	E.layoutTree = function () {
		const S = this.S;
		let tc = this.cfg.catTree;
		this.treeHost.innerHTML = "";
		this.tree = null;
		if (!tc) return;
		if (tc === true) tc = {};
		if (typeof tc === "string") tc = { position: tc };
		let pos = String(tc.position || tc.side || "left").toLowerCase();
		if (pos === "centre" || pos === "middle") pos = "center";
		if (pos !== "right" && pos !== "center") pos = "left";
		const F = this.floorY - (cfgLen(tc.bottom, this.H) || 0);
		const wf = clamp(Number(tc.width) || 1, 0.5, 2.5);
		const col = Object.assign({}, TREE_COLORS, tc.colors || {});

		// height and number of levels (she needs room to sit between two levels)
		let H = cfgLen(tc.height, this.H);
		if (H == null) H = 0.45 * this.H;
		H = Math.max(90 * S, Math.min(H, F - 30 * S));
		let n = Math.round(Number(tc.levels) || 3);
		n = clamp(n, 1, Math.max(1, Math.min(6, Math.floor(H / (26 * S)))));

		// where the trunk stands
		let X = cfgLen(tc.x, this.W);
		if (X == null) X = pos === "left" ? 36 * S : pos === "right" ? this.W - 36 * S : this.W / 2;
		X += Number(tc.offset) || 0;
		// which way the levels reach: toward the middle of the screen unless told otherwise
		let dir;
		if (tc.reach === "left") dir = -1;
		else if (tc.reach === "right") dir = 1;
		else dir = X > this.W / 2 + 1 ? -1 : 1;

		// the levels, alternating front and back, the top one is a bed above the trunk
		const sw = function (a, b) { return [a * S * wf, b * S * wf]; };
		const shapes = [sw(-4, 28), sw(-34, 4)];
		const rel = [];
		for (let i = 0; i < n; i++) {
			const yy = Math.round(F - H * (i + 1) / n);
			rel.push({ id: "tree:" + (i + 1), y: yy, s: i === n - 1 ? sw(-16, 16) : shapes[i % 2], bed: i === n - 1 });
		}
		// keep the whole tree on screen
		let lo = -22 * S * wf, hi = 22 * S * wf;
		rel.forEach(function (p) {
			const a = dir > 0 ? p.s[0] : -p.s[1], b = dir > 0 ? p.s[1] : -p.s[0];
			lo = Math.min(lo, a); hi = Math.max(hi, b);
		});
		X = clamp(X, -lo + 2 * S, this.W - hi - 2 * S);
		const plats = rel.map(function (p) {
			const x1 = dir > 0 ? X + p.s[0] : X - p.s[1], x2 = dir > 0 ? X + p.s[1] : X - p.s[0];
			const o = { id: p.id, y: p.y, x1: Math.round(x1), x2: Math.round(x2) };
			if (p.bed) o.bed = true;
			return o;
		});
		const top = plats[plats.length - 1];

		let pompom = null;
		if (tc.pompom !== false) {
			const L = Math.min(0.22 * H, (H / n) * 0.75);
			const ax = X + dir * 13 * S * wf, ay = top.y + 5 * S;
			pompom = { kind: "pompom", ax: ax, ay: ay, L: L, th: 0, om: 0, x: ax, y: ay + L, dead: false };
			pompom.onCatch = function (cat) { pompom.om += cat.cat.facing * rand(2.5, 4.5); if (chance(0.25)) cat.emote("note"); };
		}
		this.tree = { X: X, F: F, H: H, dir: dir, plats: plats, top: top.id, low: plats[0].id, pompom: pompom };

		// draw it once, in pixel blocks of size S
		const left = X + lo - 2 * S;
		const right = X + hi + 2 * S;
		const cTop = top.y - 8 * S;
		const cv = makeCanvas(Math.ceil(right - left), Math.ceil(F - cTop + S));
		const g = cv.getContext("2d");
		const R = function (x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x - left), Math.round(y - cTop), Math.round(w), Math.round(h)); };
		const post = function (cx, y1, y2) {
			R(cx - 3 * S - 1, y1, 6 * S + 2, y2 - y1, col.outline);
			for (let y = y1; y < y2; y += S) R(cx - 3 * S, y, 6 * S, S, Math.floor((y - y1) / S) % 2 ? col.sisalDark : col.sisal);
		};
		const board = function (x1, y, x2, h) {
			R(x1 - 1, y - 1, x2 - x1 + 2, h + 2, col.outline);
			R(x1, y, x2 - x1, h, col.board);
			R(x1, y + h - S, x2 - x1, S, col.boardShade);
		};
		post(X, top.y + 4 * S, F - 3 * S);
		board(X - 22 * S * wf, F - 3 * S, X + 22 * S * wf, 3 * S);
		plats.forEach(function (p) { board(p.x1, p.y, p.x2, 4 * S); });
		cv.className = "hildegard-sprite";
		cv.style.transform = "translate3d(" + Math.round(left) + "px," + Math.round(cTop) + "px,0)";
		this.treeHost.appendChild(cv);

		// the dangling pompom
		if (pompom) {
			pompom.lineEl = document.createElement("div");
			pompom.lineEl.className = "hildegard-pompom-line";
			pompom.lineEl.style.height = Math.round(pompom.L) + "px";
			pompom.ballEl = pixelArt([".HhH.", "HhHHH", "HHHhH", "HhHHH", ".HHH."], TOY_PAL, S);
			pompom.ballEl.className = "hildegard-sprite";
			this.treeHost.appendChild(pompom.lineEl);
			this.treeHost.appendChild(pompom.ballEl);
		}
		if (this.surfaces) this.refreshSurfaces();
	};

	E.updateTree = function (dt) {
		const t = this.tree;
		if (!t) return;
		const p = t.pompom;
		if (!p) return;
		const g = 1800 * this.S / 4;
		p.om += (-(g / p.L) * Math.sin(p.th) - 0.7 * p.om) * dt;
		p.om += (Math.random() - 0.5) * dt * 0.6; // a draft in the room
		p.th += p.om * dt;
		p.th = clamp(p.th, -1.3, 1.3);
		p.x = p.ax + Math.sin(p.th) * p.L;
		p.y = p.ay + Math.cos(p.th) * p.L;
	};

	E.renderTree = function () {
		const t = this.tree;
		if (!t) return;
		const p = t.pompom;
		if (!p) return;
		p.lineEl.style.transform = "translate3d(" + Math.round(p.ax) + "px," + Math.round(p.ay) + "px,0) rotate(" + (-p.th * 57.3).toFixed(1) + "deg)";
		const w = p.ballEl.width;
		p.ballEl.style.transform = "translate3d(" + Math.round(p.x - w / 2) + "px," + Math.round(p.y - w / 3) + "px,0)";
	};

	// ------------------------------------------------------------- surfaces

	E.moduleRects = function () {
		const out = [];
		const ignore = this.cfg.ignoreModules || [];
		const selfId = this.opts.selfId;
		const els = document.querySelectorAll(".module");
		for (let i = 0; i < els.length; i++) {
			const el = els[i];
			if (selfId && el.id === selfId) continue;
			if (el.classList.contains("MMM-Hildegard")) continue;
			if (ignore.some(function (n) { return el.classList.contains(n); })) continue;
			if (el.closest(".region.fullscreen")) continue;
			if (el.classList.contains("hidden")) continue;
			const cs = window.getComputedStyle(el);
			if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.2) continue;
			const r = el.getBoundingClientRect();
			if (r.width < 4 || r.height < 4) continue;
			if (r.width > this.W * 0.9 && r.height > this.H * 0.8) continue;
			out.push({ id: el.id || "m" + i, left: r.left, right: r.right, top: r.top, bottom: r.bottom });
		}
		return out;
	};

	E.refreshSurfaces = function () {
		const S = this.S;
		const rects = this.moduleRects();
		const surfaces = { floor: { id: "floor", x1: 0, x2: this.W, y: this.floorY, floor: true, left: 0, right: this.W, top: this.floorY, bottom: this.H } };
		const catH = 22 * S;
		const minW = this.minW;
		rects.forEach(function (r) {
			if (r.top < 18 * S) return; // no room for her above it
			let free = [[r.left, r.right]];
			rects.forEach(function (o) {
				if (o === r) return;
				if (o.bottom > r.top - catH && o.top < r.top - 1 && o.right > r.left && o.left < r.right) {
					const a = o.left - 6 * S, b = o.right + 6 * S;
					const next = [];
					free.forEach(function (iv) {
						if (b <= iv[0] || a >= iv[1]) { next.push(iv); return; }
						if (a > iv[0]) next.push([iv[0], a]);
						if (b < iv[1]) next.push([b, iv[1]]);
					});
					free = next;
				}
			});
			free.forEach(function (iv, k) {
				if (iv[1] - iv[0] < minW) return;
				const id = r.id + ":" + k;
				surfaces[id] = { id: id, el: r.id, x1: iv[0], x2: iv[1], y: r.top, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
			});
		});
		if (this.extraSurfaces) this.extraSurfaces(surfaces);
		if (this.tree) {
			const S2 = this.S;
			this.tree.plats.forEach(function (p) {
				surfaces[p.id] = { id: p.id, el: p.id, tree: true, x1: p.x1, x2: p.x2, y: p.y, left: p.x1, right: p.x2, top: p.y, bottom: p.y + 4 * S2 };
			});
		}
		this.surfaces = surfaces;
		this.rects = rects;
		if (this.cfg.debug) this.drawDebug();
	};

	E.drawDebug = function () {
		const el = this.debugEl;
		if (!el) return;
		let html = "";
		for (const id in this.surfaces) {
			const s = this.surfaces[id];
			html += "<div style=\"left:" + s.x1 + "px;top:" + (s.y - 2) + "px;width:" + (s.x2 - s.x1) + "px\"></div>";
		}
		el.innerHTML = html;
	};

	// The surface something at (x, y) would land on.
	E.surfaceBelow = function (x, y, margin) {
		margin = margin == null ? 3 * this.S : margin;
		let best = null;
		for (const id in this.surfaces) {
			const s = this.surfaces[id];
			if (x < s.x1 || x > s.x2) continue;
			if (s.y < y - margin) continue;
			if (!best || s.y < best.y) best = s;
		}
		return best || this.surfaces.floor;
	};

	E.surfRange = function (s) {
		const m = s.floor ? 14 * this.S : 9 * this.S;
		// never so close to the screen edge that nose or tail stick out
		const e = this.edgeMargin();
		return [Math.max(s.x1 + m, e), Math.min(s.x2 - m, this.W - e)];
	};
	// half her length (nose to tail) plus a little air: standing this far from
	// the screen edge, every pose fits on the screen whichever way she faces
	E.edgeMargin = function () { return 19 * this.S; };
	// how far outside the screen she has to be to be fully hidden
	E.offX = function () { return 24 * this.S; };
	E.clampToSurf = function (s, x) {
		if (s.floor && this.offscreenOK) return clamp(x, -this.offX(), this.W + this.offX());
		const r = this.surfRange(s);
		return r[0] > r[1] ? (s.x1 + s.x2) / 2 : clamp(x, r[0], r[1]);
	};

	// ------------------------------------------------------------- the cat

	E.spawnCat = function () {
		const fl = this.surfaces.floor;
		// she never pops up out of nowhere: she starts outside and walks in
		const fromLeft = chance(0.5);
		this.cat = {
			x: fromLeft ? -this.offX() : this.W + this.offX(), y: fl.y, surf: "floor", facing: fromLeft ? 1 : -1,
			mode: "ground", rot: 0, tilt: 0, sx: 1, sy: 1, dist: 0, v: 0
		};
		this.offscreenOK = true; // until she has walked in
		this.pose = { name: "sit", opts: {} };
		this.face = this.cat.facing;
		this.rotShown = 0;
		this.trans = null;
		this.dis = null;
		this.shownFam = null;
		this.headDyShown = 0;
		this.headTurn = 0;      // head view on screen: -2..2 (see sprites.js head)
		this.headGoal = 0;
		this.headStepT = 0;
		this.glance = null;     // a short idle look to the side or at you
		this.glanceT = rand(2, 5);
		this.huntTarget = null;
		this.tail = { angle: 3.05, curl: -0.035, len: 11, sway: 0 };
		this.tailMood = TAIL.sit;
		this.blinkT = rand(2, 5);
		this.earT = rand(4, 10);
		this.twitchT = rand(3, 8);
		this.twitch = 0;
	};

	// tail moods: angle, curl, sway amplitude and speed
	const TAIL = {
		up: { angle: -1.95, curl: 0.06, amp: 0.25, freq: 0.9 },
		relaxed: { angle: 3.75, curl: 0.1, amp: 0.3, freq: 0.6 },
		low: { angle: 3.05, curl: 0.0, amp: 0.55, freq: 2.6 },
		back: { angle: 3.3, curl: -0.03, amp: 0.15, freq: 3 },
		sit: { angle: 3.05, curl: -0.035, amp: 0.25, freq: 0.5 },
		zoom: { angle: -2.4, curl: 0.1, amp: 0.2, freq: 3 },
		puff: { angle: -1.7, curl: 0.0, amp: 0.05, freq: 1 }
	};

	E.setPose = function (name, opts, tailMood) {
		const prev = this.pose;
		this.pose = { name: name, opts: opts || {} };
		if (tailMood) this.tailMood = TAIL[tailMood] || tailMood;
		// manualPose: the behavior draws its own in-betweens (stretching)
		if (prev && this.cfg.smoothTransitions && !this.manualPose) this.planTransition(prev, this.pose);
	};

	// ------------------------------------------------------- transitions
	// When the pose changes, play a few in-between frames (sitting down,
	// lying down, stretching...) before the new pose. The brain does not wait
	// for them; they only change what is drawn. Eyes and mouth get in-betweens
	// too (half-closed eyes, a small open mouth before a yawn).

	E.planTransition = function (prev, next) {
		// where she is visibly coming from: the in-between on screen, if any
		if (this.trans && this.trans.turning) return; // finish turning first (endTurn blends on)
		const shown = this.trans ? this.trans.frames[this.trans.i] : null;
		const fromName = shown ? shown.name : prev.name;
		const fromOpts = shown ? shown.opts : prev.opts;
		const from = SP.family(fromName, fromOpts), to = SP.family(next.name, next.opts);
		if (from === to) {
			if (this.trans && this.trans.to !== to) this.trans = null;
			if (!this.trans) this.planFace(prev.opts.head, next.opts.head, next);
			return;
		}
		if (this.trans && this.trans.to === to) return; // already on the way there
		// from the in-between on screen if that works, else from where she was heading
		const steps = SP.transition(from, to) || (this.trans ? SP.transition(this.trans.to, to) : null);
		if (!steps) { this.trans = null; return; }
		this.trans = {
			to: to, i: 0, e: 0,
			frames: steps.map(function (st) { return { name: st[0], opts: st[1], d: st[2] }; })
		};
	};

	// Eyes: open <-> closed passes through half-closed. Mouth: a small open
	// mouth before and after a yawn.
	E.planFace = function (h0, h1, next) {
		h0 = h0 || {}; h1 = h1 || {};
		const e0 = h0.eyes || "open", e1 = h1.eyes || "open";
		const m0 = h0.mouth || "closed", m1 = h1.mouth || "closed";
		let mid = null, d = 0.08;
		if ((e0 === "open" || e0 === "wide") && e1 === "closed") mid = { eyes: "half" };
		else if (e0 === "closed" && (e1 === "open" || e1 === "wide" || e1 === "happy")) mid = { eyes: "half" };
		if ((m0 === "closed" && m1 === "yawn") || (m0 === "yawn" && m1 === "closed")) { mid = Object.assign(mid || {}, { mouth: "meow", eyes: "half" }); d = 0.12; }
		if (!mid) return;
		const opts = Object.assign({}, next.opts, { head: Object.assign({}, h1, mid) });
		this.trans = { to: SP.family(next.name, next.opts), i: 0, e: 0, face: true, frames: [{ name: next.name, opts: opts, d: d, full: true }] };
	};

	E.updateTransition = function (dt) {
		this.checkTurn();
		const tr = this.trans;
		if (!tr) return;
		tr.e += dt;
		while (tr.e >= tr.frames[tr.i].d) {
			tr.e -= tr.frames[tr.i].d;
			tr.i++;
			if (tr.i >= tr.frames.length) {
				this.trans = null;
				if (tr.turning) this.endTurn(tr);
				return;
			}
		}
	};

	// Turning around (left <-> right) on the ground: instead of mirroring the
	// sprite in one frame, the body gets narrower while her face turns toward
	// you, the picture flips while she faces you, and she widens again the
	// other way. In the air or while climbing a quick squeeze is used instead.
	E.checkTurn = function () {
		const c = this.cat;
		if (this.faceShown == null) this.faceShown = c.facing;
		const tr = this.trans;
		if (tr && tr.turning) {
			// changed her mind before the flip: just turn back
			if (c.facing === tr.oldFacing && tr.i < tr.flipAt) { this.trans = null; this.endTurn(tr, true); }
			return;
		}
		if (c.facing === this.faceShown) return;
		const old = this.faceShown;
		this.faceShown = c.facing;
		if (!this.cfg.smoothTransitions || c.mode !== "ground") return; // updateBody squeezes instead
		const shown = tr ? tr.frames[tr.i] : this.pose;
		const fam = SP.family(shown.name, shown.opts);
		const fast = this.pose.name === "run" || this.pose.name === "trot" || fam === "crouch" || this.turnFast;
		const tf = SP.turnFrames(fam === "crouch" ? "stand" : fam, fast);
		if (!tf) return;
		this.face = c.facing; // no squeeze on top of the drawn turn
		this.trans = {
			to: fam, i: 0, e: 0, turning: true, oldFacing: old, flipAt: tf.pre.length,
			frames: tf.pre.concat(tf.post)
		};
	};

	E.endTurn = function (tr, cancelled) {
		if (!cancelled) {
			// the head ends three quarters toward the new direction, then turns on by itself
			this.headTurn = 1; this.headStepT = 0; this.headFacing = this.cat.facing;
		}
		// whatever pose the brain chose meanwhile: blend into it from standing/sitting
		const shown = tr.frames[tr.frames.length - 1];
		if (this.cfg.smoothTransitions) this.planTransition({ name: shown.name === "turnStand" ? "stand" : shown.name, opts: {} }, this.pose);
	};

	// Facing to draw with: the old one until the turn reaches its flip.
	E.drawFacing = function () {
		const tr = this.trans;
		if (tr && tr.turning && tr.i < tr.flipAt) return tr.oldFacing;
		return null;
	};

	// What to draw this frame: the in-between or the pose itself.
	E.shownPose = function () {
		const tr = this.trans;
		if (!tr) return this.pose;
		const f = tr.frames[tr.i];
		if (f.full) return f;
		const head = Object.assign({}, this.pose.opts.head || {}, f.opts.head || {});
		return { name: f.name, opts: Object.assign({}, f.opts, { head: head }) };
	};

	E.activity = function () {
		let h;
		if (this.cfg.debugHour != null && this.cfg.debugHour !== "") h = Number(this.cfg.debugHour);
		else { const d = new Date(); h = d.getHours() + d.getMinutes() / 60; }
		this.hour = h;
		const g = function (mu, s) { let d = Math.abs(h - mu); d = Math.min(d, 24 - d); return Math.exp(-0.5 * (d / s) * (d / s)); };
		// crepuscular: peaks at dawn and dusk, sleepy midday, a little 3 am madness
		let a = 0.14 + 0.72 * g(6.5, 1.5) + 0.82 * g(19.5, 1.9) + 0.12 * g(12.5, 3) + 0.32 * g(3.2, 0.45);
		a *= this.cfg.energy;
		return clamp(a, 0.05, 1);
	};

	// --------------------------------------------------------------- loop

	E.loop = function (ts) {
		if (!this.running) return;
		requestAnimationFrame(this._raf);
		const minDt = 1000 / this.cfg.fps - 2;
		if (ts - this.lastDraw < minDt) return;
		this.lastDraw = ts;
		let dt = (ts - this.last) / 1000;
		this.last = ts;
		if (document.hidden || !this.visible) return;
		// short hiccups are made up, so she keeps her real speed even at
		// 10-20 fps; only a long stall (the Pi busy elsewhere) is not
		// caught up in one jump
		dt = Math.min(dt, 0.1);
		this.frameDt = dt;
		this.update(dt);
		this.render();
	};

	E.update = function (dt) {
		this.t += dt;
		const ldt = dt * this.cfg.timeScale;
		this.lifeT += ldt;

		this._sinceRefresh = (this._sinceRefresh || 0) + dt;
		if (this._sinceRefresh > 1 || this.refreshSoon) {
			this._sinceRefresh = 0; this.refreshSoon = false;
			this.refreshSurfaces();
			this.checkFooting();
		}

		this.updateRod(dt);
		this.updateToys(dt);
		this.updateTree(dt);
		this.updateRandomToys(ldt);
		this.updateEmotes(dt);
		if (this.updateFeeding) this.updateFeeding(dt);
		if (this.updateEvents) this.updateEvents(dt, ldt);
		if (this.updateFurn) this.updateFurn(dt, ldt);

		// interrupts happen only with four paws on the ground
		if (this.pending && this.cat.mode === "ground") {
			this.releaseCarried(true);
			this.brain = this.pending;
			this.pending = null;
			this.manualPose = false;
			this.sleeping = false;
			this.cat.sx = this.cat.sy = 1;
			this.cat.rot = 0;
			this.catEl.style.visibility = "";
			this.holdScale = false;
			this.walkOpts = null;
			// still walking in from outside: first all the way onto the screen
			if (this.offscreenOK) this.brain = this.thenWalkIn(this.brain);
		}
		// stay on top of modules that move
		if (this.cat.mode === "ground") {
			const s = this.surfaces[this.cat.surf];
			if (s) this.cat.y = s.y;
		}
		this.brainDt = dt;
		const r = this.brain.next(dt);
		if (r.done) { this.releaseCarried(true); this.brain = this.life(); }

		this.updateFace(dt);
		this.updateHead(dt);
		this.updateTail(dt);
		this.updateTransition(dt);
		this.updateBody(dt);
		// relax squash and tilt
		const c = this.cat;
		if (!this.holdScale) {
			c.sx = lerp(c.sx, 1, Math.min(1, dt * 10));
			c.sy = lerp(c.sy, 1, Math.min(1, dt * 10));
		}
		if (c.mode !== "air") c.tilt = lerp(c.tilt, 0, Math.min(1, dt * 12));
		if (this.debugInfo) this.debugInfo.textContent = (this.hour || 0).toFixed(1) + "h  activity " + this.activity().toFixed(2) + (this.bowl ? "  hunger " + this.hunger.toFixed(2) + "  bowl " + this.food.toFixed(2) : "") + "  " + (this.doing || "");
	};

	E.interrupt = function (gen, label) {
		this.pending = gen;
		this.huntTarget = null;
		if (label) this.doing = label;
		this.wakeRequest = false;
	};

	// Her current surface vanished or moved away: fall.
	E.checkFooting = function () {
		const c = this.cat;
		if (c.mode !== "ground") return;
		let s = this.surfaces[c.surf];
		if (!s) {
			// same module, other free stretch?
			const el = String(c.surf).split(":")[0];
			for (const id in this.surfaces) {
				const o = this.surfaces[id];
				if (o.el === el && c.x >= o.x1 && c.x <= o.x2) { s = o; c.surf = id; }
			}
		}
		if (!s || (!s.floor && (c.x < s.x1 - 6 * this.S || c.x > s.x2 + 6 * this.S))) {
			// the ground is gone: fall right away, whatever she was doing
			this.pending = null;
			this.sleeping = false;
			this.releaseCarried(true);
			this.manualPose = false;
			this.brain = this.fallThen();
		}
	};

	E.updateFace = function (dt) {
		this.blinkT -= dt;
		if (this.blinkT < -0.14) {
			// sometimes a quick double blink, otherwise an irregular pause
			this.blinkT = this._dbl ? rand(0.15, 0.3) : rand(2, 7.5);
			this._dbl = !this._dbl && chance(0.2);
		}
		this.earT -= dt;
		if (this.earT < -0.18) this.earT = rand(3, 12);
		this.twitchT -= dt;
		if (this.twitchT < 0) { this.twitchT = rand(2, 9); this.twitch = 1; }
		this.twitch = Math.max(0, this.twitch - dt * 2.2);
	};

	// ------------------------------------------------------- head turning
	// The head has five views: facing you (0), three quarters (1) and profile
	// (2) toward the way she faces, and the same looking back over her
	// shoulder (-1, -2). Each frame picks where she wants to look; the head
	// then turns one view at a time (front, three quarters, profile), so it
	// never snaps. Order: an explicit head.turn from the behavior, then what
	// she is watching (fishing rod, toy she hunts, things flying by), then
	// head.look from the behavior, then little idle glances, then the pose's
	// natural view.

	// side-view bodies look where they go; front-facing ones look at you
	const HEAD_DEFAULT = { sitUp: 0, brick: 0, onBack: 0, roll: 0, turnStand: 0, walk: 2, trot: 2, run: 2, jump: 2, climb: 2, crouch: 2, land: 2, eat: 2, stand: 2, squat: 2, sit: 2, sitFront: 0, loaf: 0, curl: 0, stretch: 1, stretchBack: 2, scratch: 2, earScratch: 0, sprawl: 0, arch: 1 };
	// how far she will turn her head while watching something, per pose
	const HEAD_FREE = { sitUp: 1, stand: 1, squat: 1, sit: 1, sitFront: 1, loaf: 1, land: 1 };

	E.gazeTarget = function () {
		if (this.sleeping) return null;
		if (this.rod && this.lure && !this.lure.dead) return this.lure;
		const h = this.huntTarget;
		if (h && !h.dead) return h;
		// things that move catch her eye
		let best = null, bd = this.W * 0.6;
		for (let i = 0; i < this.toys.length; i++) {
			const t = this.toys[i];
			if (t.dead || t.boring > 0) continue;
			if (t.kind !== "butterfly" && t.kind !== "laser" && t.kind !== "mouse" && !(Math.abs(t.vx || 0) + Math.abs(t.vy || 0) > 40)) continue;
			const d = Math.hypot(t.x - this.cat.x, t.y - this.cat.y);
			if (d < bd) { bd = d; best = t; }
		}
		return best;
	};

	// look: head.look values from the behaviors mapped onto the head views
	function lookToTurn(look, front) {
		if (look === 2) return 0;
		if (front) return look === 1 ? 1 : look === -1 ? -1 : 0;
		return look === 1 ? 2 : look === -1 ? -2 : 1;
	}

	E.updateHead = function (dt) {
		const c = this.cat, S = this.S;
		const name = this.pose.name, h = this.pose.opts.head || {};
		const front = name === "sitFront";
		const def = HEAD_DEFAULT[name] == null ? 0 : HEAD_DEFAULT[name];
		let goal = def, eyeUp = false;
		// the body turned around: the head keeps looking the same way
		// (only if she was already looking back; otherwise the head swings with her)
		if (this.headFacing != null && this.headFacing !== c.facing) { if (this.headTurn < 0) this.headTurn = -this.headTurn; this.glance = null; }
		this.headFacing = c.facing;

		const g = h.turn == null && h.eyes !== "closed" && h.eyes !== "happy" ? this.gazeTarget() : null;
		if (h.turn != null) goal = h.turn;
		else if (g) {
			const dx = (g.x - c.x) * c.facing, dy = g.y - (c.y - 16 * S), adx = Math.abs(dx);
			eyeUp = dy < -14 * S && -dy > adx * 0.6;
			if (front) goal = adx < 6 * S ? 0 : (adx > 26 * S && adx > -dy ? 2 : 1) * Math.sign(dx);
			else if (HEAD_FREE[name]) {
				if (dx >= 0) goal = eyeUp && adx < 14 * S ? 1 : 2;
				else goal = adx < 10 * S ? (eyeUp ? -1 : 0) : -2;
			} else goal = def; // walking, leaping...: eyes on the way ahead
			if (eyeUp && Math.abs(goal) === 2 && adx < 30 * S) goal = Math.sign(goal); // looking up turns the face a bit toward you
		} else if (h.look != null) {
			goal = lookToTurn(h.look, front);
		} else if (this.glance && this.glance.pose === name) {
			goal = this.glance.turn;
		}
		this.gazeUp = eyeUp;

		// idle glances: a look to the side, over the shoulder, or at you
		this.glanceT -= dt;
		if (this.glance && this.glanceT < 0) { this.glance = null; this.glanceT = rand(2.5, 7); }
		else if (!this.glance && this.glanceT < 0) {
			const eyesOpen = !h.eyes || h.eyes === "open";
			let turns = null;
			if (eyesOpen && h.look == null && h.turn == null) {
				if (name === "sitFront" || name === "loaf") turns = [-2, -1, 1, 2, 1, -1];
				else if (name === "stand" || name === "sit") turns = [0, 0, 1, -2, -1];
				else if ((name === "walk" || name === "trot") && chance(0.35)) turns = [0, 1, 1];
			}
			if (turns) { this.glance = { pose: name, turn: pick(turns) }; this.glanceT = name === "walk" || name === "trot" ? rand(0.5, 1.1) : rand(0.8, 2.6); }
			else this.glanceT = rand(1.5, 5);
		}

		this.headGoal = goal;
		if (!this.cfg.smoothTransitions) { this.headTurn = goal; return; }
		// one view at a time: about 0.07 s each, a little quicker when excited
		this.headStepT += dt;
		const stepT = g || name === "run" || name === "jump" ? 0.05 : 0.075;
		if (this.headTurn !== goal && this.headStepT >= stepT) {
			this.headStepT = 0;
			this.headTurn += goal > this.headTurn ? 1 : -1;
		} else if (this.headTurn === goal) this.headStepT = stepT;
	};

	// Turning around and tilting are eased instead of snapping.
	E.updateBody = function (dt) {
		const c = this.cat;
		if (!this.cfg.smoothTransitions) { this.face = c.facing; this.rotShown = c.rot + c.tilt; return; }
		// a turn takes about 0.18 s: she gets narrow, then wide the other way
		const k = dt / 0.09;
		if (this.face < c.facing) this.face = Math.min(c.facing, this.face + k);
		else if (this.face > c.facing) this.face = Math.max(c.facing, this.face - k);
		const rot = c.rot + c.tilt;
		this.rotShown = Math.abs(rot - this.rotShown) > 8 ? lerp(this.rotShown, rot, Math.min(1, dt * 16)) : rot;
	};

	E.updateTail = function (dt) {
		const m = this.tailMood || TAIL.sit;
		if (this.sleeping) {
			// asleep: the tail settles into place once and then stays still
			const ks = Math.min(1, dt * 5);
			this.twitch = 0;
			this.tail.angle = lerp(this.tail.angle, m.angle, ks);
			this.tail.curl = lerp(this.tail.curl, m.curl, ks);
			this.tail.sway = lerp(this.tail.sway, 0, ks);
			return;
		}
		// the tail's mood drifts a little, so its sway never repeats exactly
		const tv = this.tv || (this.tv = { amp: 1, freq: 1, ang: 0, ta: 1, tf: 1, tg: 0, next: 0 });
		tv.next -= dt;
		if (tv.next <= 0) { tv.next = rand(3, 9); tv.ta = rand(0.55, 1.5); tv.tf = rand(0.7, 1.35); tv.tg = rand(-0.18, 0.18); }
		const kv = Math.min(1, dt * 0.8);
		tv.amp = lerp(tv.amp, tv.ta, kv); tv.freq = lerp(tv.freq, tv.tf, kv); tv.ang = lerp(tv.ang, tv.tg, kv);
		this.tailPh = (this.tailPh || 0) + dt * m.freq * tv.freq * TAU;
		const k = Math.min(1, dt * 5);
		this.tail.angle = lerp(this.tail.angle, m.angle + tv.ang, k);
		this.tail.curl = lerp(this.tail.curl, m.curl, k);
		const flick = Math.sin(this.twitch * Math.PI * 3) * this.twitch * 1.2;
		this.tail.sway = m.amp * tv.amp * Math.sin(this.tailPh) + flick;
	};

	// ------------------------------------------------------------- render

	E.headOpts = function (h) {
		h = Object.assign({ eyes: "open" }, h || {});
		if (h.turnFix != null) { h.turn = h.turnFix; delete h.turnFix; if (!h.turn) delete h.turn; h.look = 2; return this.faceDetails(h); }
		h.turn = this.headTurn || 0;
		if (!h.turn) delete h.turn;
		if (this.gazeUp && (h.eyes === "open" || h.eyes === "wide")) h.look = 0;
		else if (h.turn) { if (h.look === 2 || h.look === -1) delete h.look; } // the head already turned that way
		else if (this.headGoal) h.look = this.headGoal > 0 ? 1 : -1; // the eyes lead, the head follows
		return this.faceDetails(h);
	};
	E.faceDetails = function (h) {
		if (this.blinkT < 0 && (h.eyes === "open" || h.eyes === "wide")) h.eyes = "closed";
		if (this.earT < 0 && !h.ears) h.ears = (this.earT > -0.09) ? "twitchL" : "twitchR";
		return h;
	};

	// 4x4 ordered-dither thresholds: the pixel-art dissolve between two frames
	const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

	// The rows and columns of a frame that hold any pixel of her (art pixels,
	// relative to the canvas), cached per frame.
	E.frameBox = function (f, px) {
		const cache = this.boxCache || (this.boxCache = new Map());
		const key = px === f.px ? f.key : null;
		if (key && cache.has(key)) return cache.get(key);
		const w = SP.GW, h = SP.GH;
		let x1 = w, x2 = -1, y1 = h, y2 = -1;
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				if (px[(y * w + x) * 4 + 3] < 8) continue;
				if (x < x1) x1 = x; if (x > x2) x2 = x;
				if (y < y1) y1 = y; if (y > y2) y2 = y;
			}
		}
		const b = x2 < 0 ? [0, 0, 0, 0] : [x1, x2 + 1, y1, y2 + 1];
		if (key) { if (cache.size > 600) cache.clear(); cache.set(key, b); }
		return b;
	};
	// That box on the screen, after flipping, squashing and rotating her
	// around her feet.
	E.screenBox = function (b, sx, sy, rot) {
		const S = this.S, c = this.cat;
		const ox = (SP.OX + 16), oy = (SP.FEET_ROW + 1);
		const a = rot / 57.2958, cs = Math.cos(a), sn = Math.sin(a);
		let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
		for (let i = 0; i < 4; i++) {
			const lx = ((i & 1 ? b[1] : b[0]) - ox) * S * sx;
			const ly = ((i & 2 ? b[3] : b[2]) - oy) * S * sy;
			const gx = c.x + lx * cs - ly * sn, gy = c.y + lx * sn + ly * cs;
			if (gx < x1) x1 = gx; if (gx > x2) x2 = gx;
			if (gy < y1) y1 = gy; if (gy > y2) y2 = gy;
		}
		return { x1: x1, x2: x2, y1: y1, y2: y2 };
	};

	E.render = function () {
		const S = this.S, c = this.cat, smooth = this.cfg.smoothTransitions;
		const pose = smooth ? this.shownPose() : this.pose;
		const opts = Object.assign({}, pose.opts);
		if (opts.head !== false) opts.head = this.headOpts(opts.head);
		if (this.carried && opts.head) opts.head.mouth = "carry";
		const gait = SP.GAITS[pose.name];
		if (gait) {
			// one frame per art pixel walked: planted paws stay put on the floor
			const k = ((Math.round(c.dist || 0) % gait.L) + gait.L) % gait.L;
			opts.phase = k / gait.L;
		}
		// frame "family" for blending: pose name, plus the raised paw when grooming
		const fam = pose.name + (pose.name === "sitFront" && opts.paw ? "." + opts.paw : "");
		// the head glides up and down a pixel at a time (grooming, chewing...)
		const hd = opts.headDy || 0;
		if (!smooth || fam !== this.shownFam) this.headDyShown = hd;
		else if (this.headDyShown !== hd) {
			this.hdT = (this.hdT || 0) + this.frameDt;
			if (this.hdT > 0.04) { this.hdT = 0; this.headDyShown += hd > this.headDyShown ? 1 : -1; }
		}
		if (this.headDyShown) opts.headDy = this.headDyShown; else delete opts.headDy;

		const tail = pose.opts.noTail ? false : this.tail;
		const f = this.painter.get(pose.name, opts, tail, makeCanvas);
		if (f.mouth) this.mouthLocal = f.mouth;
		this.headLocal = f.head;

		// start a dissolve when the pose itself changes
		if (smooth && this.shownFam && fam !== this.shownFam && this.shownPx) {
			const fast = /^(jump|land|run|trot|crouch)/.test(fam) || /^(jump|land|run|trot|crouch)/.test(this.shownFam);
			const turn = /^sit/.test(fam) && /^sit/.test(this.shownFam);
			this.dis = { from: this.shownPx === this.mixPx ? this.mixPx.slice() : this.shownPx, e: 0, d: fast || this.trans ? 0.07 : 0.13 };
			// turning toward you (or away): she gets a little narrower for a moment
			if (turn && (fam === "sitFront") !== (this.shownFam === "sitFront")) c.sx = Math.min(c.sx, 0.86);
		}
		this.shownFam = fam;

		let key = f.key, px = f.px;
		if (this.dis) {
			this.dis.e += this.frameDt;
			const lvl = Math.floor(this.dis.e / this.dis.d * 16);
			if (lvl >= 16) this.dis = null;
			else {
				key += "|dis" + lvl;
				if (key !== this.drawnKey) px = this.mix(this.dis.from, f.px, lvl);
				else px = this.mixPx;
			}
		}
		if (key !== this.drawnKey) {
			this.drawnKey = key;
			this.catCtx.putImageData(px === f.px ? f.img : this.mixImg, 0, 0);
		}
		this.shownPx = px;

		// turning: narrow in the middle of the turn, never a zero-width sliver
		const dfc = this.drawFacing();
		const fc = dfc != null ? dfc : this.face == null ? c.facing : this.face;
		const fx = (fc === 0 ? c.facing : Math.sign(fc)) * (0.3 + 0.7 * Math.abs(fc));
		const rot = this.rotShown == null ? c.rot + c.tilt : this.rotShown;
		// she never leaves the picture: if any pixel of her would stick out
		// over the screen edge (a long stretch, a leap, the claws on the wall),
		// she is drawn just far enough in
		const box = this.screenBox(this.frameBox(f, px), fx * c.sx, c.sy, rot);
		let ex = 0, ey = 0;
		if (this.offscreenOK) {
			// walking in from outside: once she is all the way in, that's it
			if (box.x1 >= 0 && box.x2 <= this.W) this.offscreenOK = false;
		} else {
			if (box.x2 - box.x1 <= this.W) ex = box.x1 < 0 ? -box.x1 : box.x2 > this.W ? this.W - box.x2 : 0;
			if (box.y1 < 0) ey = -box.y1;
		}
		this.edgeShift = [ex, ey];
		const px0 = Math.round(c.x + ex - (SP.OX + 16) * S);
		const py0 = Math.round(c.y + ey - (SP.FEET_ROW + 1) * S);
		this.catBox = { x1: box.x1 + ex, x2: box.x2 + ex, y1: box.y1 + ey, y2: box.y2 + ey };
		this.catXf = { fx: fx * c.sx, rot: rot };
		// only touch the style when something changed (asleep: never)
		const xf = "translate3d(" + px0 + "px," + py0 + "px,0) rotate(" + rot.toFixed(1) + "deg) scale(" + (fx * c.sx).toFixed(3) + "," + c.sy.toFixed(3) + ")";
		if (xf !== this.catXfStr) { this.catXfStr = xf; this.catEl.style.transform = xf; }
		if (this.nameEl) this.nameEl.style.transform = "translate3d(" + Math.round(c.x + ex) + "px," + Math.round(c.y + ey + 2 * S) + "px,0) translateX(-50%)";
		this.placeCarried();
		if (this.renderEvents) this.renderEvents();
		this.renderToys();
		this.renderTree();
		this.renderRod();
	};

	// Ordered dither between two frames (lvl 0..15): stays crisp pixel art,
	// and costs next to nothing (the sprite is 38 x 30 pixels).
	E.mix = function (a, b, lvl) {
		const W = SP.GW, H = SP.GH;
		if (!this.mixImg) {
			this.mixImg = new ImageData(W, H);
			this.mixPx = this.mixImg.data;
		}
		const out = this.mixPx;
		for (let y = 0; y < H; y++) {
			for (let x = 0; x < W; x++) {
				const i = (y * W + x) * 4;
				const src = lvl >= BAYER[(y & 3) * 4 + (x & 3)] ? b : a;
				out[i] = src[i]; out[i + 1] = src[i + 1]; out[i + 2] = src[i + 2]; out[i + 3] = src[i + 3];
			}
		}
		return out;
	};

	// ============================================================ the brain
	// Behaviors are generators: each `yield` waits one frame and returns dt.

	E.life = function* () {
		if (this.cat.x < 0 || this.cat.x > this.W) yield* this.bEnter();
		while (true) {
			const a = this.activity();
			const toy = this.interestingToy();
			const w = {
				sleep: Math.pow(1 - a, 1.6) * 7 * this.cfg.sleepiness,
				nap: (1 - a) * 1.6,
				sit: 2.2,
				groom: 1.8,
				wander: 0.6 + 3 * a,
				explore: 0.6 + 2.6 * a,
				zoomies: 3.2 * a * a * a,
				tree: this.tree ? 0.8 + 3.2 * a : 0,
				findToy: this.cfg.autoToys && !toy && this.toys.length < 2 ? 0.9 * a * a : 0,
				play: toy ? 3 + 9 * a : 0,
				carry: this.carryableToy() ? 0.8 + 2.4 * a : 0,
				roll: this.rollWeight ? this.rollWeight(a) : 0
			};
			if (this.feedingWeights) this.feedingWeights(w);
			if (this.weatherWeights) this.weatherWeights(w, a);
			if (this.furnWeights) this.furnWeights(w, a);
			if (this.forceSleep) { this.forceSleep = false; w.sleep = 1000; }
			this.wakeRequest = false;
			this.huntTarget = null;
			const choice = weighted(w);
			this.doing = choice;
			if (choice === "sleep") yield* this.bSleep();
			else if (choice === "nap") yield* this.bNap();
			else if (choice === "sit") yield* this.bSit();
			else if (choice === "groom") yield* this.bGroom();
			else if (choice === "wander") yield* this.bWander();
			else if (choice === "explore") yield* this.bExplore();
			else if (choice === "zoomies") yield* this.bZoomies();
			else if (choice === "tree") yield* this.bTree();
			else if (choice === "findToy") { this.spawnToy(pick(["ball", "mouse", "butterfly", "laser", "ball", "mouse"])); yield* this.wait(0.3, "sit", {}, "sit"); }
			else if (choice === "play") yield* this.bPlay(toy);
			else if (choice === "carry") yield* this.bCarry(this.carryableToy());
			else if (choice === "eat") yield* this.bEatBowl(false);
			else if (choice === "beg") yield* this.bBeg();
			else if (choice === "roll") yield* this.bRoll();
			else if (choice === "sunbathe") yield* this.bSunbathe();
			else if (choice.indexOf("furn:") === 0) yield* this.bFurn(choice.slice(5));
			yield;
		}
	};

	// ---------------------------------------------------------- basic moves

	E.wait = function* (sec, pose, opts, tail) {
		if (pose) this.setPose(pose, opts, tail);
		let e = 0;
		do {
			e += (yield) * this.cfg.timeScale;
			if (this.wakeRequest && pose !== "curl") return false;
		} while (e < sec);
		return true;
	};

	E.surf = function () { return this.surfaces[this.cat.surf] || this.surfaces.floor; };

	// Walk, trot or run along the current surface. The gait follows the
	// speed (art px/s): up to 18 a walk, up to 32 a trot, faster a gallop.
	// She speeds up from a standstill and slows down before she arrives;
	// the legs are driven by the distance covered (see SP.GAITS), so the
	// step rate always matches how fast she really moves.
	E.walkTo = function* (x, speed, abort, pose) {
		const c = this.cat, S = this.S;
		speed = speed || 15 * S;
		const gait = speed > 32 * S ? "run" : speed > 18 * S ? "trot" : (pose || "walk");
		const run = gait === "run";
		const acc = Math.max(45, speed / S * 3.2) * S; // px/s²: about 0.3 s to full speed
		if (!SP.GAITS[this.pose.name]) c.v = 0;
		let stuck = 0;
		while (true) {
			const s = this.surf();
			const tx = this.clampToSurf(s, x);
			const dx = tx - c.x;
			if (Math.abs(dx) < 1.5) break;
			if (abort && abort()) return false;
			if (this.cfg.smoothTransitions && c.mode === "ground" && (dx > 0 ? 1 : -1) !== c.facing && Math.abs(dx) > 4 * S) {
				// turn around on the spot first instead of moonwalking
				this.turnFast = run;
				this.setPose("stand", { head: { eyes: run ? "wide" : "open" } }, run ? "back" : "up");
				c.facing = dx > 0 ? 1 : -1;
				c.v = 0;
				let e = 0;
				do { e += yield; } while (this.trans && this.trans.turning && e < 0.5);
				this.turnFast = false;
				continue;
			}
			const dt = yield;
			c.facing = dx > 0 ? 1 : -1;
			// ease in from the current speed, ease out toward the target
			const brake = Math.sqrt(2 * acc * Math.abs(dx)) + 4 * S;
			c.v = Math.min(speed, (c.v || 0) + acc * dt, brake);
			const step = Math.min(Math.abs(dx), c.v * dt);
			c.x += c.facing * step;
			c.y = s.y;
			c.dist = ((c.dist || 0) + step / S) % 840;
			this.setPose(gait, Object.assign({ head: { eyes: run ? "wide" : "open" } }, this.walkOpts), run ? "back" : "up");
			if ((stuck += dt) > 30) return false;
		}
		c.v = 0;
		return true;
	};

	E.turn = function* (dir) {
		if (this.cat.facing === dir) return;
		if (!this.cfg.smoothTransitions) {
			this.setPose("stand", { head: { turn: -2 } }, "up");
			yield* this.wait(0.12);
			this.cat.facing = dir;
			yield* this.wait(0.12);
			return;
		}
		// head first: a glance back over her shoulder, then she turns around
		if (/^(sit|loaf|curl)/.test(this.pose.name) === false) this.setPose("stand", { head: { turn: -1 } }, "up");
		yield* this.wait(0.1);
		this.cat.facing = dir;
		let e = 0;
		do { e += yield; } while (this.trans && this.trans.turning && e < 0.6);
	};

	// Parabolic jump to (x, surface top). Surface y is re-read every frame.
	E.jumpArc = function* (toSurf, x2, opts) {
		opts = opts || {};
		const c = this.cat, S = this.S;
		const x0 = c.x, y0 = c.y;
		// land with her whole body on the screen
		const em = this.edgeMargin();
		if (this.W > 2 * em) x2 = clamp(x2, em, this.W - em);
		if (!opts.noCrouch) {
			c.facing = x2 >= x0 ? 1 : -1;
			this.setPose("crouch", { head: { eyes: "wide" } }, "back");
			c.sy = 0.9; c.sx = 1.06;
			let e = 0; while (e < (opts.crouch || 0.22)) e += yield;
		}
		c.mode = "air";
		c.rot = 0;
		const target = function (self) { const s = self.surfaces[toSurf]; return s ? s.y : (opts.y2 != null ? opts.y2 : self.floorY); };
		let y2 = target(this);
		const dist = Math.hypot(x2 - x0, y2 - y0);
		const T = opts.T || clamp(0.32 + dist / (380 * S / 4 * 3.2), 0.34, 0.95);
		const apex = Math.min(y0, y2) - (opts.apex != null ? opts.apex : (8 * S + Math.abs(x2 - x0) * 0.12));
		let e = 0, prevX = x0, prevY = y0;
		c.sy = 1.08; c.sx = 0.94;
		while (e < T) {
			const dt = yield;
			e += dt;
			const t = Math.min(1, e / T);
			y2 = target(this);
			const cy = 2 * apex - (y0 + y2) / 2;
			c.x = lerp(x0, x2, t);
			c.y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * cy + t * t * y2;
			if (Math.abs(x2 - x0) > 1) c.facing = x2 > x0 ? 1 : -1;
			const vx = (c.x - prevX) * c.facing, vy = c.y - prevY;
			prevX = c.x; prevY = c.y;
			// lean into the arc; straight-up leaps stay upright
			const lean = Math.min(1, Math.abs(x2 - x0) / (24 * S));
			c.tilt = clamp(Math.atan2(vy, Math.max(1, Math.abs(vx) + 0.5)) * 57.3 * 0.5, -28, 28) * c.facing * lean;
			if (opts.onFlight) opts.onFlight(t);
			this.setPose("jump", { phase: t < 0.5 ? "up" : "down", head: opts.head || { eyes: "wide" } }, "back");
		}
		c.mode = "ground";
		c.tilt = 0;
		if (this.surfaces[toSurf]) { c.surf = toSurf; c.y = this.surfaces[toSurf].y; }
		else { c.surf = "floor"; c.y = this.floorY; this.checkFooting(); }
		// land: squash
		c.sx = 1.12; c.sy = 0.86;
		this.setPose("land", {}, "up");
		e = 0; while (e < (opts.landT || 0.14)) e += yield;
		return true;
	};

	E.fallThen = function* () {
		const c = this.cat;
		c.mode = "fall";
		let vy = 0;
		c.rot = 0;
		while (true) {
			const dt = yield;
			vy += 2600 * dt;
			const ny = c.y + vy * dt;
			const s = this.surfaceBelow(c.x, c.y, 0);
			this.setPose("jump", { phase: "down", head: { eyes: "wide" } }, "puff");
			if (s && ny >= s.y) { c.y = s.y; c.surf = s.id; break; }
			c.y = ny;
		}
		c.mode = "ground";
		c.sx = 1.15; c.sy = 0.82;
		this.setPose("land", {}, "up");
		yield* this.wait(0.2);
		this.emote("bang");
		yield* this.wait(0.5, "sit", { head: { eyes: "wide" } }, "puff");
	};

	// Climb a vertical wall (screen edge or module side), the way real cats
	// do: not a steady glide but a series of bounds. Each bound: gather the
	// hind legs up under the body, kick off, fly up with the front paws
	// stretched out, hook the claws in (a little slip as they catch), then
	// hang for a moment while the hind legs find a hold. Now and then she
	// stops to hang on and look around.
	// side: +1 wall to her right, -1 wall to her left.
	E.climb = function* (wallX, side, toY) {
		const c = this.cat, S = this.S;
		const a = this.activity();
		const pace = 0.8 + 0.4 * a; // a bit snappier when she's lively
		c.facing = side;
		c.rot = 0;
		// size up the wall: crouch, eyes on the target, butt wiggle
		let e = 0;
		const sizeUp = rand(0.35, 0.7) / pace;
		while (e < sizeUp) {
			e += yield;
			const w = e > sizeUp * 0.35 ? Math.round(Math.sin(e * 26)) : 0;
			this.setPose("crouch", { wiggle: w, head: { eyes: "wide" } }, "back");
		}
		// first leap: the biggest one, from the floor onto the wall
		c.mode = "climb";
		const x0 = c.x, y0 = c.y;
		const firstY = Math.max(toY, c.y - rand(9, 13) * S);
		const T0 = 0.26;
		e = 0;
		while (e < T0) {
			e += yield;
			const t = Math.min(1, e / T0);
			const k = easeOut(t);
			c.x = lerp(x0, wallX, Math.min(1, t * 1.25));
			c.y = lerp(y0, firstY - 1.2 * S, k) - Math.sin(t * Math.PI) * 3 * S;
			c.rot = -90 * side * smooth(Math.min(1, t * 1.4));
			c.sx = 1.12 - 0.12 * t; c.sy = 0.94 + 0.06 * t;
			if (t < 0.35) this.setPose("jump", { phase: "up", head: { eyes: "wide" } }, "back");
			else this.setPose("climb", { stage: "reach" }, "back");
		}
		c.x = wallX;
		c.rot = -90 * side;
		yield* this.climbCatch(firstY, side);
		// bounds up the wall
		let n = 0;
		while (c.y > toY + 0.5) {
			const r = c.y - toY;
			let d = r <= 24 * S ? r : rand(15, 21) * S;
			if (r - d < 9 * S && r - d > 0) d = r / 2;
			// hang on: hind legs scrabble for a hold
			let hold = rand(0.08, 0.2) / pace;
			let look = null;
			if (n > 1 && Math.random() < 0.22) { hold = rand(0.5, 1.1); look = pick([1, 1, 0, -1]); }
			e = 0;
			while (e < hold) {
				e += yield;
				const opts = { stage: "grip", kick: Math.floor(e * 14) % 2 === 0 && e < 0.25 };
				if (look !== null && e > 0.15 && e < hold - 0.1) opts.head = { eyes: "open", look: look };
				this.setPose("climb", opts, "back");
			}
			yield* this.climbBound(c.y - d, side, pace);
			n++;
		}
		c.y = toY;
		// a last moment hooked in before pulling up
		e = 0; while (e < 0.1) { e += yield; this.setPose("climb", { stage: "grip" }, "back"); }
		return true;
	};

	// One bound up the wall, ending with the claws hooked in at y.
	E.climbBound = function* (y, side, pace) {
		const c = this.cat, S = this.S;
		const y0 = c.y, d = y0 - y;
		// gather: hind legs come up, the back arches, front paws stay put
		const Tg = rand(0.13, 0.2) / pace;
		let e = 0;
		while (e < Tg) {
			e += yield;
			const t = Math.min(1, e / Tg);
			c.sx = 1 - 0.08 * smooth(t); c.sy = 1 + 0.05 * smooth(t);
			this.setPose("climb", { stage: t < 0.3 ? "grip" : "gather" }, "back");
		}
		// kick off and fly: fast start, slowing at the top like a real leap
		const Tl = clamp(0.21 * Math.sqrt(d / (18 * S)), 0.12, 0.26) / Math.sqrt(pace);
		const over = Math.min(1.4 * S, d * 0.1);
		e = 0;
		while (e < Tl) {
			e += yield;
			const t = Math.min(1, e / Tl);
			const k = 1 - Math.pow(1 - t, 2.2);
			c.y = y0 - (d + over) * k;
			c.sx = t < 0.2 ? lerp(0.92, 1.12, t / 0.2) : lerp(1.12, 1, (t - 0.2) / 0.8);
			c.sy = t < 0.2 ? lerp(1.05, 0.94, t / 0.2) : lerp(0.94, 1, (t - 0.2) / 0.8);
			c.tilt = -5 * side * Math.sin(t * Math.PI);
			this.setPose("climb", { stage: t < 0.22 ? "push" : "reach" }, "back");
		}
		c.tilt = 0;
		yield* this.climbCatch(y, side);
	};

	// Claws hook in: a little slip down to y and a squash as she catches.
	E.climbCatch = function* (y, side) {
		const c = this.cat;
		const y0 = c.y, T = 0.09;
		let e = 0;
		while (e < T) {
			e += yield;
			const t = Math.min(1, e / T);
			c.y = lerp(y0, y, easeOut(t));
			c.sx = lerp(0.9, 1, t); c.sy = lerp(1.06, 1, t);
			this.setPose("climb", { stage: "grip", kick: t > 0.5 }, "back");
		}
		c.y = y;
	};

	// From the wall, pull up / hop onto a surface.
	E.hopFromWall = function* (toSurf, x2) {
		const c = this.cat, S = this.S;
		// front paws over the edge, then swing the body up and over
		const r0 = c.rot, y0 = c.y, x0 = c.x, dir = x2 > c.x ? 1 : -1;
		const T = 0.16;
		let e = 0;
		while (e < T) {
			e += yield;
			const t = Math.min(1, e / T);
			c.rot = r0 * (1 - smooth(t) * 0.6);
			c.y = y0 - 3 * S * easeOut(t);
			c.x = x0 + dir * 2 * S * t;
			c.sx = lerp(0.92, 1.06, t);
			this.setPose("climb", { stage: t < 0.5 ? "grip" : "gather" }, "back");
		}
		c.rot = 0;
		c.tilt = r0 * 0.4;
		yield* this.jumpArc(toSurf, x2, { noCrouch: true, T: 0.26, apex: 3 * S });
	};

	// ------------------------------------------------------------ planning

	// All moves from surface s to surface t that she can make.
	E.edges = function (s) {
		const S = this.S, J = this.J, out = [];
		for (const id in this.surfaces) {
			const t = this.surfaces[id];
			if (t === s) continue;
			const tr = this.surfRange(t);
			if (tr[0] > tr[1]) continue;
			const gap = Math.max(0, t.x1 - s.x2, s.x1 - t.x2);
			const dy = s.y - t.y; // > 0: t is higher
			if (dy <= 2 * S) {
				// down (or level): jump off an edge of s
				if (gap <= J.x) out.push({ type: "jump", to: id, cost: 60 + gap + Math.abs(dy) * 0.3 });
				continue;
			}
			// up
			if (dy <= J.up && gap <= J.x) {
				const sr = this.surfRange(s);
				const canSide = gap > 0 || sr[0] < t.left - 8 * S || sr[1] > t.right + 8 * S;
				if (canSide) out.push({ type: "jump", to: id, cost: 90 + dy + gap });
			}
			if (this.cfg.climbModules && !t.floor && t.bottom >= s.y - J.up && t.top < s.y) {
				const sr = this.surfRange(s);
				[[t.left, 1], [t.right, -1]].forEach(function (sd) {
					const stand = sd[0] - sd[1] * 12 * S;
					const landX = sd[0] + sd[1] * 12 * S;
					if (stand >= sr[0] && stand <= sr[1] && landX >= t.x1 && landX <= t.x2) {
						out.push({ type: "climb", to: id, wallX: sd[0], side: sd[1], stand: stand, landX: landX, cost: 150 + dy * 1.2 });
					}
				});
			}
			if (this.cfg.climbWalls && s.floor && !t.floor) {
				if (t.x1 <= J.x) out.push({ type: "wall", to: id, wallX: 0, side: -1, cost: 260 + dy * 1.4 + t.x1 });
				if (t.x2 >= this.W - J.x) out.push({ type: "wall", to: id, wallX: this.W, side: 1, cost: 260 + dy * 1.4 + (this.W - t.x2) });
			}
		}
		return out;
	};

	// Dijkstra over surfaces; returns a list of edges or null.
	E.plan = function (fromId, toId) {
		if (fromId === toId) return [];
		const dist = {}, prev = {}, done = {};
		for (const id in this.surfaces) dist[id] = Infinity;
		if (!(fromId in dist) || !(toId in dist)) return null;
		dist[fromId] = 0;
		while (true) {
			let u = null;
			for (const id in dist) if (!done[id] && dist[id] < Infinity && (u === null || dist[id] < dist[u])) u = id;
			if (u === null) return null;
			if (u === toId) break;
			done[u] = true;
			const es = this.edges(this.surfaces[u]);
			for (let i = 0; i < es.length; i++) {
				const e = es[i];
				const nd = dist[u] + e.cost;
				if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = { from: u, edge: e }; }
			}
		}
		const path = [];
		let v = toId;
		while (v !== fromId) { path.unshift(prev[v].edge); v = prev[v].from; }
		return path;
	};

	E.reachable = function (toId) { return this.plan(this.cat.surf, toId) !== null; };

	// Go to x on surface toId. Returns false if it could not get there.
	E.goTo = function* (toId, x, speed, abort) {
		const S = this.S;
		let path = this.plan(this.cat.surf, toId);
		if (!path) return false;
		for (let i = 0; i < path.length; i++) {
			const e = path[i];
			const s = this.surf();
			const t = this.surfaces[e.to];
			if (!t) return false;
			if (abort && abort()) return false;
			if (e.type === "jump") {
				const lp = this.launchPoints(s, t, i === path.length - 1 ? x : (t.x1 + t.x2) / 2);
				if (!lp) return false;
				if (!(yield* this.walkTo(lp[0], speed, abort))) return false;
				yield* this.turn(lp[1] > this.cat.x ? 1 : -1);
				yield* this.jumpArc(e.to, lp[1]);
			} else if (e.type === "climb") {
				if (!(yield* this.walkTo(e.stand, speed, abort))) return false;
				yield* this.climb(e.wallX, e.side, t.y + 1 * S);
				yield* this.hopFromWall(e.to, e.landX);
			} else if (e.type === "wall") {
				const stand = e.side < 0 ? 16 * S : this.W - 16 * S;
				if (!(yield* this.walkTo(stand, speed, abort))) return false;
				yield* this.climb(e.wallX, e.side, t.y - 7 * S);
				const lx = e.side < 0 ? Math.max(t.x1 + 10 * S, Math.min(t.x2 - 10 * S, t.x1 + 14 * S)) : Math.min(t.x2 - 10 * S, Math.max(t.x1 + 10 * S, t.x2 - 14 * S));
				yield* this.hopFromWall(e.to, lx);
			}
			if (this.cat.surf !== e.to) return false;
		}
		return yield* this.walkTo(x, speed, abort);
	};

	// Where to take off on s and land on t, heading for x on t.
	E.launchPoints = function (s, t, x) {
		const S = this.S;
		const sr = this.surfRange(s), tr = this.surfRange(t);
		const cx = this.cat.x;
		if (t.y > s.y + 2 * S || Math.abs(t.y - s.y) <= 2 * S) {
			// down or level
			const overlap = t.x1 < s.x2 && t.x2 > s.x1;
			if (!overlap || s.floor) {
				const lx = clamp(x, tr[0], tr[1]);
				let sx = clamp(lx, sr[0], sr[1]);
				if (lx > s.x2) sx = sr[1]; else if (lx < s.x1) sx = sr[0];
				return [sx, lx];
			}
			// jump off the edge closer to where we want to go
			const goRight = x > cx ? (x > (s.x1 + s.x2) / 2 || cx > (s.x1 + s.x2) / 2) : false;
			const edges = [[sr[1], s.x2 + 14 * S], [sr[0], s.x1 - 14 * S]];
			const order = goRight ? edges : [edges[1], edges[0]];
			for (let i = 0; i < 2; i++) {
				const lx = order[i][1];
				if (lx >= tr[0] && lx <= tr[1]) return [order[i][0], lx];
			}
			return null;
		}
		// up: take off beside t, never from under it
		const candidates = [];
		if (t.x1 > s.x1) candidates.push([clamp(t.left - 14 * S, sr[0], sr[1]), clamp(t.x1 + 12 * S, tr[0], tr[1])]);
		if (t.x2 < s.x2) candidates.push([clamp(t.right + 14 * S, sr[0], sr[1]), clamp(t.x2 - 12 * S, tr[0], tr[1])]);
		const ok = candidates.filter(function (p) { return p[0] < t.left - 2 * S || p[0] > t.right + 2 * S; });
		if (!ok.length) return null;
		ok.sort(function (a, b) { return Math.abs(a[0] - cx) - Math.abs(b[0] - cx); });
		return ok[0];
	};

	E.randomSpot = function (preferHigh) {
		const ids = Object.keys(this.surfaces).filter(function (id) { return id !== "floor"; });
		let id = "floor";
		if (ids.length && chance(preferHigh)) {
			const reach = ids.filter(this.reachable.bind(this));
			if (reach.length) id = pick(reach);
		}
		const s = this.surfaces[id], r = this.surfRange(s);
		return { surf: id, x: rand(r[0], Math.max(r[0], r[1])) };
	};

	// ------------------------------------------------------------ behaviors

	// Walk in from outside the screen (only once, at the start).
	E.bEnter = function* () {
		const c = this.cat;
		const fromLeft = c.x < this.W / 2;
		c.surf = "floor"; c.y = this.floorY; c.mode = "ground";
		this.catEl.style.visibility = "";
		this.offscreenOK = true;
		const x = fromLeft ? rand(0.12, 0.4) * this.W : rand(0.6, 0.88) * this.W;
		yield* this.walkTo(x, rand(13, 16) * this.S);
		this.offscreenOK = false;
		if (chance(0.5)) yield* this.wait(rand(1, 2.5), "stand", { head: { look: 1 } }, "up");
	};

	// Something interrupted her while she was still walking in: finish
	// walking onto the screen first, then do it.
	E.thenWalkIn = function* (next) {
		const c = this.cat;
		if (c.surf === "floor" && c.mode === "ground") {
			const r = this.surfRange(this.surfaces.floor);
			yield* this.walkTo(clamp(c.x, r[0], r[1]), 16 * this.S);
		}
		this.offscreenOK = false;
		return yield* next;
	};

	// Sitting has many small variations so it never looks like a loop.
	E.bSit = function* () {
		const ts = this.cfg.timeScale;
		const dur = rand(4, 15);
		const style = weighted({ front: 5, side: 2, loaf: 1.2 });
		const pose = style === "front" ? "sitFront" : style === "side" ? "sit" : "loaf";
		let look = style === "front" ? 2 : 1;
		const self = this;
		const set = function () { self.setPose(pose, { head: { look: look } }, "sit"); };
		set();
		let e = 0, next = rand(0.8, 3);
		while (e < dur) {
			const dt = yield; e += dt * ts;
			if (this.wakeRequest) break;
			next -= dt;
			if (next > 0) continue;
			next = rand(1, 4.5);
			const act = weighted({
				look: 5, turn: 1, slowBlink: 1.2, nothing: 2,
				chestLick: style === "front" ? 0.8 : 0,
				earScratch: style !== "loaf" ? 0.6 : 0,
				knead: style === "front" ? 0.4 : 0
			});
			if (act === "look") {
				look = pick(style === "front" ? [0, -1, 1, 2, 2] : [0, -1, 1, 1]);
				set();
			} else if (act === "turn") {
				this.cat.facing *= -1;
			} else if (act === "slowBlink") {
				yield* this.wait(rand(0.3, 0.6), pose, { head: { eyes: "half", look: look } }, "sit");
				yield* this.wait(rand(0.5, 1.4), pose, { head: { eyes: "closed", look: look } }, "sit");
				yield* this.wait(rand(0.3, 0.6), pose, { head: { eyes: "half", look: look } }, "sit");
				set();
			} else if (act === "chestLick") {
				const n = Math.floor(rand(2, 6)), sp = rand(0.12, 0.2);
				for (let i = 0; i < n; i++) {
					yield* this.wait(sp, "sitFront", { headDy: 2, head: { eyes: "closed", mouth: "tongue" } }, "sit");
					yield* this.wait(sp, "sitFront", { headDy: 1, head: { eyes: "closed" } }, "sit");
				}
				set();
			} else if (act === "earScratch") {
				yield* this.earScratch();
				set();
			} else if (act === "knead") {
				yield* this.knead(rand(1.5, 3.5));
				set();
			}
		}
		if (chance(0.25)) yield* this.yawn();
	};

	E.earScratch = function* () {
		const n = Math.floor(rand(6, 16)), sp = rand(0.05, 0.09);
		for (let i = 0; i < n; i++) yield* this.wait(sp, "earScratch", { frame: i % 2, head: { eyes: chance(0.8) ? "closed" : "half", ears: i % 2 ? "twitchL" : "up" } }, "sit");
		if (chance(0.5)) yield* this.wait(rand(0.2, 0.5), "sit", { head: { eyes: "half" } }, "sit");
	};

	// "Milchtritt": treading with the front paws, eyes happy.
	E.knead = function* (sec) {
		const sp = rand(0.22, 0.4), eyes = chance(0.6) ? "happy" : "half";
		let e = 0, i = 0;
		while (e < sec) {
			yield* this.wait(sp, "sitFront", { paw: i % 2 ? "kneadL" : "kneadR", head: { eyes: eyes } }, "up");
			e += sp; i++;
			if (i % 4 === 0 && chance(0.4)) this.emote("note");
		}
	};

	E.yawn = function* () {
		const front = chance(0.75);
		const pose = front ? "sitFront" : "sit";
		const big = chance(0.6);
		yield* this.wait(rand(0.1, 0.25), pose, { head: { eyes: "half" } }, "sit");
		yield* this.wait(rand(0.8, 1.6), pose, { headDy: big ? -1 : 0, head: { eyes: "closed", mouth: "yawn", ears: big ? "flat" : "up" } }, "sit");
		if (chance(0.15)) yield* this.wait(rand(0.4, 0.7), pose, { head: { eyes: "closed", mouth: "tongue" } }, "sit"); // little lip lick
		yield* this.wait(rand(0.2, 0.5), pose, { head: { eyes: "half" } }, "sit");
	};

	// Stretching like a real cat, e.g. after waking up. Most of the time the
	// whole routine: front stretch (bottom up, front paws sliding far forward,
	// chest down, often a big yawn and a little treading with the toes), then
	// she walks forward out of it into the hind stretch, one hind leg pushed
	// far back and trembling for a moment, sometimes the other leg too.
	// Now and then only one half of it, or the arched back instead.
	E.stretch = function* () {
		const c = this.cat, S = this.S;
		const kind = weighted({ full: 4, bow: 1.5, back: 0.6, arch: 0.8 });
		if (kind === "arch") {
			yield* this.wait(rand(0.2, 0.4), "stand", {}, "up");
			c.sy = 1.05;
			yield* this.wait(rand(0.8, 1.6), "arch", { head: { eyes: chance(0.5) ? "closed" : "half" } }, "puff");
			yield* this.wait(rand(0.2, 0.4), "stand", {}, "up");
			return;
		}
		// she walks forward out of the front stretch: face the side with room
		const r = this.surfRange(this.surf());
		const need = 20 * S;
		const room = function (f) { return f > 0 ? r[1] - c.x : c.x - r[0]; };
		if (kind !== "bow" && room(c.facing) < need && room(-c.facing) >= need) yield* this.turn(-c.facing);
		const walkOut = kind === "full" && room(c.facing) >= need;
		yield* this.wait(rand(0.2, 0.5), "stand", { head: { eyes: "half" } }, "up");

		this.manualPose = true;
		const x0 = c.x, f = c.facing;
		// moves her so the planted paws stay where they are (see SP.stretchShift)
		const place = (off) => { c.x = this.clampToSurf(this.surf(), x0 + f * off * S); };
		if (kind !== "back") {
			const yawn = chance(0.7), bowHead = { eyes: "half", ears: "flat" };
			// down into the front stretch: the front paws slide forward
			yield* this.stretchAmt("stretch", 0, 1, rand(0.9, 1.4), { head: bowHead }, function (a) { place(SP.stretchShift(a)); });
			const hold = rand(1.4, 2.6);
			let e = 0, kn = 0;
			const yawnAt = rand(0.15, 0.4) * hold, yawnEnd = yawnAt + rand(0.9, 1.4);
			const knead = chance(0.5);
			while (e < hold || (yawn && e < yawnEnd + 0.2)) {
				const yawning = yawn && e > yawnAt && e < yawnEnd;
				if (knead && !yawning) kn = Math.floor(e / 0.32) % 3; // toes spread, one paw then the other
				this.setPose("stretch", { amt: 1, knead: knead && !yawning ? kn : 0, head: yawning ? { eyes: "closed", mouth: "yawn", ears: "flat" } : { eyes: "closed", ears: "flat" } }, "up");
				const dt = yield;
				e += dt * this.cfg.timeScale;
				if (this.wakeRequest) break;
			}
			if (walkOut) {
				// walking forward over the planted front paws, back up to standing
				const reach = 14.5;
				yield* this.stretchAmt("stretch", 1, 0, rand(0.8, 1.1), { head: { eyes: "half" } }, function (a, t) {
					place(SP.stretchShift(a) + reach * (1 - a));
					return { step: t > 0.25 && t < 0.5 ? 1 : t > 0.55 && t < 0.8 ? 2 : 0 };
				});
			} else {
				yield* this.stretchAmt("stretch", 1, 0, rand(0.6, 0.9), { head: { eyes: "half" } }, function (a) { place(SP.stretchShift(a)); });
			}
		}
		if (kind === "back" || walkOut) {
			const legs = chance(0.35) ? ["near", "far"] : [pick(["near", "far"])];
			for (let i = 0; i < legs.length; i++) {
				const head = { eyes: "half", turn: 2 };
				yield* this.stretchAmt("stretchBack", 0, 1, rand(0.5, 0.8), { leg: legs[i], head: head });
				// hold it, the stretched leg trembling for a moment
				const hold = rand(0.9, 1.8), shakeEnd = rand(0.3, 0.7) * hold;
				let e = 0;
				while (e < hold) {
					const shake = e > 0.2 && e < shakeEnd ? Math.floor(e / 0.07) % 2 : 0;
					this.setPose("stretchBack", { amt: 1, leg: legs[i], shake: shake, head: { eyes: e > shakeEnd ? "closed" : "half", turn: 2 } }, "up");
					const dt = yield;
					e += dt * this.cfg.timeScale;
					if (this.wakeRequest) break;
				}
				yield* this.stretchAmt("stretchBack", 1, 0, rand(0.35, 0.55), { leg: legs[i], head: head });
			}
		}
		this.setPose("stand", { head: { eyes: "open" } }, "up");
		this.manualPose = false;
		yield* this.wait(rand(0.3, 0.7), "stand", { head: { eyes: "open" } }, "up");
	};

	// Plays a stretch pose from amt a0 to a1 over sec seconds, eased, one
	// frame per 1/12 step (a handful of cached frames). each(a, t) can move
	// her and return extra pose options.
	E.stretchAmt = function* (pose, a0, a1, sec, opts, each) {
		let e = 0;
		while (true) {
			const t = Math.min(1, e / sec);
			const a = Math.round(lerp(a0, a1, smooth(t)) * 12) / 12;
			const extra = each ? each(a, t) : null;
			this.setPose(pose, Object.assign({}, opts, extra || {}, { amt: a }), "up");
			if (t >= 1) return;
			const dt = yield;
			e += dt * this.cfg.timeScale;
			if (this.wakeRequest) e = sec;
		}
	};

	// Grooming: a random sequence of washing moves, each at its own tempo.
	E.bGroom = function* () {
		yield* this.wait(rand(0.2, 0.6), "sitFront", {}, "sit");
		const tempo = rand(0.8, 1.25);
		const rounds = Math.floor(rand(2, 6));
		for (let r = 0; r < rounds; r++) {
			if (this.wakeRequest) return;
			const move = weighted({ pawFace: 3, chest: 1.6, side: 1.4, ear: 1.1, pause: 1 });
			if (move === "pawFace") {
				const licks = Math.floor(rand(2, 7));
				for (let i = 0; i < licks; i++) {
					yield* this.wait(0.22 * tempo, "sitFront", { paw: "lick", headDy: 1, head: { eyes: "closed", mouth: "tongue" } }, "sit");
					yield* this.wait(0.2 * tempo, "sitFront", { paw: "lick", headDy: 1, head: { eyes: "closed" } }, "sit");
				}
				const wipes = Math.floor(rand(1, 5));
				for (let i = 0; i < wipes; i++) {
					yield* this.wait(0.25 * tempo, "sitFront", { paw: "lick", headDy: 0, head: { eyes: "closed", ears: chance(0.5) ? "twitchR" : "twitchL" } }, "sit");
					yield* this.wait(0.25 * tempo, "sitFront", { paw: "lick", headDy: 2, head: { eyes: "closed" } }, "sit");
				}
			} else if (move === "chest") {
				const n = Math.floor(rand(3, 7));
				for (let i = 0; i < n; i++) {
					yield* this.wait(0.16 * tempo, "sitFront", { headDy: 2, head: { eyes: "closed", mouth: "tongue" } }, "sit");
					yield* this.wait(0.16 * tempo, "sitFront", { headDy: 1, head: { eyes: "closed" } }, "sit");
				}
			} else if (move === "side") {
				const n = Math.floor(rand(2, 5));
				for (let i = 0; i < n; i++) {
					// head turned back over the shoulder to reach the flank
					yield* this.wait(0.3 * tempo, "sit", { headDy: 2, head: { turn: -2, eyes: "closed", mouth: "tongue" } }, "sit");
					yield* this.wait(0.3 * tempo, "sit", { headDy: 3, head: { turn: -2, eyes: "closed" } }, "sit");
				}
			} else if (move === "ear") {
				yield* this.earScratch();
			} else {
				yield* this.wait(rand(0.5, 1.8), "sitFront", { head: { eyes: pick(["half", "open"]), look: pick([0, 1, 2]) } }, "sit");
			}
			if (chance(0.25)) this.cat.facing *= -1;
		}
		yield* this.wait(rand(0.4, 1.5), "sitFront", { head: { eyes: "open" } }, "sit");
	};

	E.bNap = function* () {
		yield* this.wait(rand(0.2, 0.6), "sitFront", {}, "sit");
		const dur = rand(10, 45) * this.cfg.sleepiness;
		const cycle = rand(6, 12);
		let e = 0;
		while (e < dur && !this.wakeRequest) {
			const dt = yield; e += dt * this.cfg.timeScale;
			const eyes = (e % cycle) < cycle * 0.7 ? "closed" : "half";
			this.setPose("loaf", { head: { eyes: eyes } }, "sit");
		}
		this.wakeRequest = false;
		yield* this.wait(rand(0.4, 1), "loaf", { head: { eyes: "half" } }, "sit");
		if (chance(0.45)) yield* this.stretch(); // after a nap she often stretches
	};

	E.bSleep = function* (here) {
		const a = this.activity();
		if (!here) {
			const spot = this.tree && chance(0.4) ? { surf: this.tree.top, x: this.tree.X } : this.randomSpot(0.7);
			yield* this.goTo(spot.surf, spot.x, 13 * this.S);
		}
		// ritual, a little different every time
		yield* this.wait(rand(0.3, 0.8), "sitFront", { head: { eyes: "half" } }, "sit");
		if (chance(0.6)) yield* this.yawn();
		if (chance(0.4)) yield* this.knead(rand(1.5, 4));
		const turns = Math.floor(rand(1, 4));
		for (let i = 0; i < turns; i++) {
			yield* this.turn(-this.cat.facing);
			yield* this.wait(rand(0.15, 0.35), "stand", { head: { eyes: "half" } }, "up");
		}
		yield* this.wait(rand(0.8, 1.6), "loaf", { head: { eyes: "half" } }, "sit");
		yield* this.wait(rand(0.3, 0.8), "loaf", { head: { eyes: "closed" } }, "sit");

		const minutes = lerp(14, 2, a) * rand(0.5, 1.4) * this.cfg.sleepiness;
		const dur = minutes * 60;
		const pos = weighted(this.sleepPoses ? this.sleepPoses() : { curl: 3, sprawl: 1.5, loaf: 0.7 });
		// Asleep she lies perfectly still (Marc's wish): no breathing, no
		// turning over, no ear or tail twitches. Only the ZZZ float up.
		const head = { eyes: "closed", ears: "up" };
		this.setPose(pos, pos === "loaf" ? { head: head } : { breath: 0, head: head }, "sit");
		let e = 0, zz = 0;
		this.sleeping = true;
		while (e < dur) {
			const dt = yield;
			e += dt * this.cfg.timeScale; zz += dt;
			if (this.wakeRequest) break;
			if (zz > rand(2.8, 4.5)) { zz = 0; this.emote("zzz"); }
		}
		this.sleeping = false;
		this.wakeRequest = false;
		// waking up slowly, in a different order each time
		yield* this.wait(rand(0.8, 1.6), "loaf", { head: { eyes: "half" } }, "sit");
		yield* this.wait(rand(0.2, 0.6), "loaf", { head: { eyes: "open" } }, "sit");
		const wake = [];
		if (chance(0.8)) wake.push("stretch");
		if (chance(0.7)) wake.push("yawn");
		if (chance(0.4)) wake.push("groom");
		if (chance(0.5)) wake.reverse();
		for (let i = 0; i < wake.length; i++) {
			if (wake[i] === "stretch") yield* this.stretch();
			else if (wake[i] === "yawn") yield* this.yawn();
			else yield* this.bGroom();
		}
	};

	E.bWander = function* () {
		const n = Math.floor(rand(1, 5));
		for (let i = 0; i < n; i++) {
			const s = this.surf(), r = this.surfRange(s);
			const x = clamp(this.cat.x + rand(-1, 1) * this.W * 0.4, r[0], r[1]);
			const gait = weighted({ stroll: 3, walk: 3, trot: 1 });
			const speed = gait === "stroll" ? rand(9, 12) : gait === "walk" ? rand(12, 17) : rand(20, 27);
			if (!(yield* this.walkTo(x, speed * this.S))) break;
			const stop = weighted({ look: 2, sniff: 1.5, sit: 1.2, lookBack: 1, none: 1.5 });
			if (stop === "look") yield* this.wait(rand(0.6, 2.5), "stand", { head: { look: pick([0, 1, 1]) } }, "up");
			else if (stop === "sniff") yield* this.wait(rand(0.8, 2.2), "eat", { head: { eyes: "half" } }, "relaxed");
			else if (stop === "sit") yield* this.wait(rand(1.5, 4), pick(["sit", "sitFront"]), {}, "sit");
			else if (stop === "lookBack") { yield* this.wait(rand(0.3, 0.7), "stand", { head: { look: -1 } }, "up"); if (chance(0.5)) this.cat.facing *= -1; }
		}
		if (this.surf().floor === false && chance(0.3)) {
			yield* this.goTo("floor", rand(this.W * 0.2, this.W * 0.8), 15 * this.S);
		}
	};

	E.bExplore = function* () {
		const spot = this.randomSpot(0.9);
		const ok = yield* this.goTo(spot.surf, spot.x, rand(14, 20) * this.S);
		if (!ok) { yield* this.wait(1, "sit", { head: { look: 0 } }, "sit"); return; }
		// look around from up there
		yield* this.wait(rand(1, 2), "stand", { head: { look: 1 } }, "up");
		if (chance(0.5)) { yield* this.wait(rand(3, 8), "sit", { head: { look: 0 } }, "sit"); }
		else yield* this.bNap();
	};

	E.bZoomies = function* () {
		const end = this.t + rand(6, 13);
		this.emote("bang");
		while (this.t < end) {
			const spot = chance(0.6) ? { surf: this.cat.surf, x: rand(0, this.W) } : this.randomSpot(0.6);
			const ok = yield* this.goTo(spot.surf, spot.x, rand(55, 75) * this.S);
			if (!ok) yield* this.walkTo(rand(0, this.W), 60 * this.S);
			yield;
			if (chance(0.25)) { this.cat.facing *= -1; yield* this.wait(0.25, "crouch", { wiggle: 1, head: { eyes: "wide", ears: "flat" } }, "zoom"); }
		}
		yield* this.wait(rand(1, 2), "sit", { head: { eyes: "wide" } }, "puff");
		if (chance(0.6)) yield* this.bGroom();
	};

	// Playing and romping on the cat tree.
	E.bTree = function* () {
		const t = this.tree, S = this.S;
		if (!t) return;
		const n = Math.floor(rand(2, 6));
		for (let i = 0; i < n && this.tree; i++) {
			const a = this.activity();
			const act = weighted({ scratch: 3, climb: 2.5, pompom: t.pompom ? 0.6 + 2.6 * a : 0, romp: 0.2 + 2.4 * a * a, lounge: 0.4 + 1.4 * (1 - a) });
			this.doing = "tree " + act;
			if (act === "scratch") yield* this.scratchPost();
			else if (act === "climb") {
				const p = pick(t.plats);
				if (yield* this.goTo(p.id, rand(p.x1 + 10 * S, p.x2 - 10 * S), rand(14, 22) * S)) {
					yield* this.wait(rand(1, 4), pick(["stand", "sit", "sitFront"]), { head: { look: pick([0, 1, -1]) } }, "up");
				}
			} else if (act === "pompom") {
				t.pompom.maxTime = rand(6, 15);
				this.emote("bang");
				yield* this.hunt(t.pompom);
			} else if (act === "romp") {
				const hops = Math.floor(rand(4, 9));
				for (let h = 0; h < hops; h++) {
					const ids = t.plats.map(function (p) { return p.id; }).concat(["floor"]);
					let id = pick(ids);
					if (id === this.cat.surf) id = pick(ids);
					const s = this.surfaces[id];
					const x = id === "floor" ? t.X + rand(-30, 30) * S : rand(s.x1 + 9 * S, s.x2 - 9 * S);
					yield* this.goTo(id, x, rand(40, 60) * S);
					if (chance(0.3)) yield* this.wait(rand(0.2, 0.6), "crouch", { wiggle: 1, head: { eyes: "wide", ears: "flat" } }, "zoom");
					if (t.pompom && chance(0.2) && this.cat.surf === t.low) { t.pompom.maxTime = rand(2, 4); yield* this.hunt(t.pompom); }
				}
				yield* this.wait(rand(0.6, 1.5), "sitFront", { head: { eyes: "wide" } }, "puff");
			} else {
				if (yield* this.goTo(t.top, t.X + rand(-4, 4) * S, 15 * S)) {
					if (chance(0.5)) yield* this.bNap();
					else yield* this.wait(rand(4, 10), "loaf", { head: { eyes: "half" } }, "sit");
				}
			}
		}
	};

	E.scratchPost = function* () {
		const t = this.tree, S = this.S;
		const side = this.cat.x < t.X ? -1 : 1;
		const standX = t.X + side * 10 * S;
		if (!(yield* this.goTo("floor", standX, 15 * S))) return;
		this.cat.x = standX;
		this.cat.facing = -side;
		const dur = rand(1.5, 4.5), sp = rand(0.1, 0.18);
		let e = 0, i = 0;
		while (e < dur) {
			yield* this.wait(sp, "scratch", { frame: i % 2, head: { eyes: chance(0.85) ? "half" : "closed" } }, "relaxed");
			e += sp; i++;
			if (chance(0.06)) yield* this.wait(rand(0.3, 0.8), "scratch", { frame: i % 2, head: { eyes: "open", look: -1 } }, "relaxed");
		}
		yield* this.wait(rand(0.3, 0.7), "stand", {}, "up");
	};

	E.bPetted = function* () {
		this.emote("heart");
		yield* this.wait(0.15, "sitFront", { head: { eyes: "happy" } }, "up");
		for (let i = 0; i < 4; i++) {
			if (i % 2 === 0) this.emote(i === 0 ? "note" : "heart");
			yield* this.wait(0.6, "sitFront", { head: { eyes: "happy", ears: i % 2 ? "twitchL" : "up" } }, "up");
		}
		if (chance(0.5)) yield* this.wait(1.2, "sitFront", { head: { eyes: "half" } }, "sit");
	};

	// -------------------------------------------------------------- hunting

	E.interestingToy = function () {
		let best = null, bd = Infinity;
		for (let i = 0; i < this.toys.length; i++) {
			const t = this.toys[i];
			if (t.dead || t.boring > 0) continue;
			const d = Math.hypot(t.x - this.cat.x, t.y - this.cat.y);
			if (d < bd) { bd = d; best = t; }
		}
		return best;
	};

	E.bPlay = function* (toy) {
		this.emote("bang");
		yield* this.wait(0.35, "crouch", { head: { eyes: "wide" } }, "low");
		yield* this.hunt(toy);
		if (this.canCarry(toy) && (toy.spent || toy.wantCarry || chance(0.35))) { yield* this.bCarry(toy); return; }
		if (chance(0.4)) yield* this.bGroom();
	};

	// Chase a target {x, y, dead, kind}. Generic for every toy and the rod.
	E.hunt = function* (target) {
		const S = this.S, c = this.cat, J = this.J;
		this.huntTarget = target; // her eyes (and head) follow it
		let giveUp = 0;
		const until = this.t + (target.maxTime || (target.kind === "lure" ? 9999 : rand(25, 60)));
		let bats = 0;
		while (!target.dead && this.t < until && !target.spent && !target.wantCarry) {
			yield; // every round costs at least one frame
			const s = this.surf();
			const ts = this.surfaceBelow(target.x, target.y, 4 * S);
			const above = s.y - target.y; // how high the target is above her feet
			if (ts.id !== s.id) {
				// target is somewhere else: go there if possible
				if (this.reachable(ts.id)) {
					const tsId = ts.id;
					const self = this;
					yield* this.goTo(tsId, target.x, 48 * S, function () { return target.dead || self.surfaceBelow(target.x, target.y, 4 * S).id !== tsId; });
					giveUp = 0;
				} else {
					// can't get there: watch it, tail twitching
					c.facing = target.x > c.x ? 1 : -1;
					this.setPose("sit", { head: { eyes: "wide", look: target.y < c.y - 30 * S ? 0 : 1 } }, "low");
					giveUp += yield;
					if (giveUp > 8 && target.kind !== "lure") return;
				}
				continue;
			}
			const dx = target.x - c.x;
			const adx = Math.abs(dx);
			if (above > 26 * S) {
				// flying or dangling: get under it and leap
				if (adx > 10 * S) {
					yield* this.walkTo(target.x - Math.sign(dx) * 6 * S, 52 * S, function () { return target.dead || Math.abs(target.x - c.x) < 8 * S; });
					if (adx > 10 * S) { const t0 = this.t; while (this.t - t0 < 0.05) yield; }
					continue;
				}
				if (above > J.up * 1.05) {
					c.facing = dx >= 0 ? 1 : -1;
					this.setPose("sit", { head: { eyes: "wide", look: 0 } }, "low");
					yield* this.wait(0.15);
					continue;
				}
				yield* this.wait(rand(0.15, 0.5), "crouch", { wiggle: 1, head: { eyes: "wide" } }, "low");
				yield* this.leap(target, above);
				continue;
			}
			if (adx > 34 * S) {
				const self = this;
				yield* this.walkTo(target.x, adx > 90 * S ? 50 * S : 34 * S, function () { return target.dead || Math.abs(target.x - c.x) < 30 * S || self.surfaceBelow(target.x, target.y, 4 * S).id !== s.id; });
				continue;
			}
			if (adx > 12 * S && target.kind !== "laser") {
				// stalk & pounce
				c.facing = dx >= 0 ? 1 : -1;
				const wig = rand(0.4, 1.1);
				let e = 0;
				while (e < wig) {
					e += yield;
					this.setPose("crouch", { wiggle: Math.floor(e / 0.09) % 2, head: { eyes: "wide" } }, "low");
					if (target.dead) return;
				}
				const lx = this.clampToSurf(s, target.x + Math.sign(dx) * 2 * S);
				yield* this.jumpArc(s.id, lx, { noCrouch: true, T: 0.32, apex: 9 * S });
				this.tryCatch(target);
				yield* this.wait(0.2, "crouch", { head: { eyes: "wide" } }, "low");
				continue;
			}
			// close: bat it
			c.facing = dx >= 0 ? 1 : -1;
			if (target.kind === "laser") {
				yield* this.jumpArc(s.id, this.clampToSurf(s, target.x), { noCrouch: true, T: 0.26, apex: 6 * S });
				this.tryCatch(target);
				continue;
			}
			// a ball lying still right in front of her: sometimes she just takes it
			if (target.kind === "ball" && ++bats > 1 && target.surf && Math.abs(target.vx) < 8 * S && chance(0.35)) { target.wantCarry = true; break; }
			yield* this.wait(0.12, "sit", { paw: "high", head: { eyes: "wide" } }, "low");
			this.tryCatch(target);
			yield* this.wait(0.18, "sit", { paw: "lick", head: { eyes: "wide" } }, "low");
			yield* this.wait(0.15, "sit", { head: { eyes: "wide" } }, "low");
		}
		if (target.kind === "laser") { this.emote("what"); yield* this.wait(rand(1.5, 3), "sit", { head: { look: 0 } }, "sit"); }
	};

	// Straight-up leap with a swat at the top.
	E.leap = function* (target, above) {
		const c = this.cat, S = this.S;
		const s = this.surf();
		const h = Math.min(above - 6 * S, this.J.up);
		let caught = false;
		const self = this;
		yield* this.jumpArc(s.id, this.clampToSurf(s, target.x), {
			noCrouch: true, T: clamp(0.45 + h / (900 * S / 4), 0.45, 0.9), apex: h,
			head: { eyes: "wide" },
			onFlight: function (t) {
				if (!caught && t > 0.35 && t < 0.65) caught = self.tryCatch(target);
			}
		});
	};

	E.tryCatch = function (target) {
		const S = this.S, c = this.cat;
		const hx = c.x + c.facing * 10 * S, hy = c.y - 10 * S; // her paws/face
		const d = Math.hypot(target.x - hx, target.y - hy);
		const reach = (target.kind === "lure" || target.kind === "butterfly" || target.kind === "pompom") ? 16 * S : 14 * S;
		if (d > reach && Math.abs(target.x - c.x) > 12 * S) return false;
		if (d > reach * 1.6) return false;
		if (target.onCatch) target.onCatch(this);
		return true;
	};


	// ============================================================ carrying
	// She picks a toy up in her mouth and takes it somewhere: onto a module,
	// into a corner or to her favorite hiding spot, and drops it there.

	E.canCarry = function (t) {
		return !!t && !t.dead && !t.carried && (t.kind === "ball" || t.kind === "mouse");
	};

	// A toy lying still that she could pick up and take away.
	E.carryableToy = function () {
		let best = null, bd = Infinity;
		for (let i = 0; i < this.toys.length; i++) {
			const t = this.toys[i];
			if (!this.canCarry(t) || !t.surf || t.age < 2 || t.life < 15 || t.stashed > this.t) continue;
			if (t.kind === "mouse" && !t.spent) continue;
			if (Math.abs(t.vx || 0) > 10 * this.S || !this.reachable(t.surf)) continue;
			const d = Math.hypot(t.x - this.cat.x, t.y - this.cat.y);
			if (d < bd) { bd = d; best = t; }
		}
		return best;
	};

	// Where the toy should go.
	E.carryTarget = function (toy) {
		const S = this.S, c = this.cat;
		// her favorite hiding spot, picked once (it moves if its module goes away)
		if (!this.stash || !this.surfaces[this.stash.surf]) {
			const sp = this.randomSpot(0.5);
			const fl = this.surfaces.floor, r = this.surfRange(fl);
			if (sp.surf === "floor") sp.x = chance(0.5) ? r[0] + 10 * S : r[1] - 10 * S;
			this.stash = sp;
		}
		for (let k = 0; k < 6; k++) {
			let sp;
			const roll = Math.random();
			if (roll < 0.4) sp = { surf: this.stash.surf, x: this.stash.x + rand(-6, 6) * S };
			else if (roll < 0.75) sp = this.randomSpot(1);
			else {
				// a corner of the floor
				const r = this.surfRange(this.surfaces.floor);
				sp = { surf: "floor", x: chance(0.5) ? r[0] + rand(4, 14) * S : r[1] - rand(4, 14) * S };
			}
			const s = this.surfaces[sp.surf];
			if (!s || !this.reachable(sp.surf)) continue;
			sp.x = this.clampToSurf(s, sp.x);
			if (sp.surf === c.surf && Math.abs(sp.x - toy.x) < 70 * S) continue;
			return sp;
		}
		return null;
	};

	E.bCarry = function* (toy) {
		if (!this.canCarry(toy)) return;
		const S = this.S, c = this.cat, self = this;
		const gone = function () { return toy.dead || toy.carried && self.carried !== toy; };
		// 1. go to the toy (she grabs it with her head down, mouth ~12 px in front)
		for (let tries = 0; tries < 3; tries++) {
			if (gone() || !toy.surf) return;
			const side = toy.x >= c.x ? -1 : 1;
			const s = this.surfaces[toy.surf];
			if (!s) return;
			const sx = this.clampToSurf(s, toy.x + side * 12 * S);
			const tid = toy.surf, tx = toy.x;
			const ok = yield* this.goTo(toy.surf, sx, Math.abs(sx - c.x) > 120 * S ? 34 * S : 18 * S, function () { return gone() || toy.surf !== tid || Math.abs(toy.x - tx) > 8 * S; });
			if (ok && c.surf === toy.surf && Math.abs(toy.x - c.x) < 20 * S) break;
			if (tries === 2) return;
			yield;
		}
		if (gone()) return;
		c.facing = toy.x >= c.x ? 1 : -1;
		// 2. sniff, then grab
		yield* this.wait(0.18, "stand", { head: { eyes: "open", look: 1 } }, "up");
		yield* this.wait(0.3, "eat", { head: { eyes: "open" } }, "up");
		if (gone() || !toy.surf || Math.abs(toy.x - c.x) > 22 * S) return;
		this.grabToy(toy);
		yield* this.wait(0.16, "eat", { dip: 1, head: { eyes: "happy" } }, "up");
		yield* this.wait(0.22, "stand", { head: { eyes: "open" } }, "up");
		// 3. carry it, tail up, proud trot
		const dest = this.carryTarget(toy);
		if (dest && this.carried === toy) {
			this.doing = "carry " + toy.kind + " → " + dest.surf;
			yield* this.goTo(dest.surf, dest.x, rand(19, 24) * S, function () { return self.carried !== toy; });
		}
		if (this.carried !== toy) return;
		// 4. put it down
		yield* this.wait(0.15, "stand", {}, "up");
		yield* this.wait(0.25, "eat", { head: { eyes: "open" } }, "up");
		this.releaseCarried(false);
		toy.stashed = this.t + rand(40, 90);
		toy.boring = rand(20, 45);
		toy.life = Math.max(toy.life, 60);
		yield* this.wait(0.3, "stand", { head: { eyes: "open" } }, "up");
		// 5. a proud look at you
		if (chance(0.5)) this.emote("heart");
		yield* this.wait(rand(1.4, 3), "sitFront", { head: { look: 2, eyes: chance(0.5) ? "happy" : "open" } }, "sit");
		if (chance(0.3)) yield* this.bGroom();
	};

	E.grabToy = function (toy) {
		this.releaseCarried(true);
		this.carried = toy;
		toy.carried = true;
		toy.surf = null;
		toy.vx = toy.vy = 0;
		toy.stun = 0;
		toy.grabK = 0;
		toy.gx0 = toy.x; toy.gy0 = toy.y;
		toy.swing = 0; toy.swingV = 0;
		this._carryPX = this._carryPY = null;
		this.mouthShown = null;
		toy.carryRot = 0;
		toy.carryFlip = this.cat.facing;
		// hold the mouse by its back, the ball near its top
		toy.grip = (toy.kind === "mouse" ? 1 : 0.5) * this.S;
		if (toy.el) toy.el.style.transformOrigin = "50% " + toy.grip + "px";
	};

	// Let go of what she carries. drop = true: knocked loose (she got
	// distracted), it tumbles away a little.
	E.releaseCarried = function (drop) {
		const t = this.carried;
		if (!t) return;
		this.carried = null;
		t.carried = false;
		if (t.el) t.el.style.transformOrigin = "";
		if (t.dead) return;
		t.surf = null;
		t.vx = drop ? this.cat.facing * rand(40, 110) * this.S / 4 : this.cat.facing * 8 * this.S / 4;
		t.vy = drop ? -rand(60, 140) * this.S / 4 : 0;
		if (t.kind === "mouse") t.dir = this.cat.facing;
	};

	// Glue the carried toy to her mouth, through her rotation, flip and squash.
	E.placeCarried = function () {
		const t = this.carried;
		if (!t || !this.mouthLocal) return;
		const S = this.S, c = this.cat, dt = this.brainDt || 0.016;
		const xf = this.catXf || { fx: c.facing * c.sx, rot: c.rot + c.tilt };
		// the mouth glides between poses instead of jumping a few pixels
		const ms = this.mouthShown || (this.mouthShown = this.mouthLocal.slice());
		const mk = Math.min(1, dt * 22);
		ms[0] = lerp(ms[0], this.mouthLocal[0], mk); ms[1] = lerp(ms[1], this.mouthLocal[1], mk);
		const lx = (ms[0] - 16) * S * xf.fx;
		const ly = (ms[1] - 24) * S * c.sy;
		const rot = xf.rot, a = rot / 57.2958;
		const cs = Math.cos(a), sn = Math.sin(a);
		const es = this.edgeShift || [0, 0];
		const gx = c.x + es[0] + lx * cs - ly * sn;
		const gy = c.y + es[1] + lx * sn + ly * cs;
		// the mouse dangles: a little spring driven by her movement
		if (t.kind === "mouse") {
			const vx = (c.x - (this._carryPX == null ? c.x : this._carryPX)) / Math.max(dt, 0.001);
			const vy = (c.y - (this._carryPY == null ? c.y : this._carryPY)) / Math.max(dt, 0.001);
			const target = clamp(-vx * 0.05 + (c.mode === "air" ? -vy * 0.02 * c.facing : 0), -35, 35);
			t.swingV += ((target - t.swing) * 60 - t.swingV * 9) * dt;
			t.swing += t.swingV * dt;
		}
		this._carryPX = c.x; this._carryPY = c.y;
		t.carryFlip = xf.fx < 0 ? -1 : 1;
		t.carryRot = rot + (t.kind === "mouse" ? t.swing + 12 * c.facing : 0);
		// toy coordinates are bottom-center; the grip point sits in her mouth
		const bx = gx, by = gy - t.grip + t.h;
		if (t.grabK < 1) {
			t.grabK = Math.min(1, t.grabK + dt / 0.18);
			const k = 1 - Math.pow(1 - t.grabK, 3);
			t.x = lerp(t.gx0, bx, k); t.y = lerp(t.gy0, by, k);
			t.carryRot *= k;
		} else { t.x = bx; t.y = by; }
	};

	// ================================================================ toys

	E.spawnToy = function (type, fromUser) {
		if (this.toys.filter(function (t) { return !t.dead; }).length >= 4) {
			const old = this.toys.find(function (t) { return !t.dead; });
			if (old) this.removeToy(old);
		}
		const S = this.S, self = this;
		let toy;
		const above = function () { return { x: clamp(self.cat.x + rand(-1, 1) * self.W * 0.35, 30 * S, self.W - 30 * S), y: -20 * S }; };
		if (type === "ball") {
			const p = above();
			toy = { kind: "ball", x: p.x, y: p.y, vx: rand(-60, 60) * S / 4, vy: 0, r: 4 * S, life: 90, bounce: 0.55, art: [ART.ball] };
			toy.onCatch = function (cat) {
				toy.vx = cat.cat.facing * rand(260, 520) * S / 4;
				toy.vy = -rand(150, 420) * S / 4;
				toy.surf = null;
			};
		} else if (type === "mouse") {
			const fromLeft = chance(0.5);
			toy = { kind: "mouse", x: fromLeft ? -10 * S : this.W + 10 * S, y: this.floorY, vx: 0, vy: 0, dir: fromLeft ? 1 : -1, r: 3 * S, life: 80, caught: 0, art: [ART.mouse0, ART.mouse1], surf: "floor", walker: true };
			toy.onCatch = function (cat) {
				toy.caught++;
				cat.emote(toy.caught >= 3 ? "heart" : "note");
				toy.vx = cat.cat.facing * rand(200, 380) * S / 4;
				toy.vy = -rand(200, 380) * S / 4;
				toy.surf = null;
				toy.stun = 0.8;
				if (toy.caught >= 3 && !toy.spent && chance(0.75)) { toy.spent = true; toy.vx *= 0.4; toy.life = Math.max(toy.life, 60); }
				else if (toy.caught >= 5) toy.life = Math.min(toy.life, 4);
			};
		} else if (type === "treat") {
			const p = above();
			toy = { kind: "treat", x: p.x, y: p.y, vx: 0, vy: 0, r: 4 * S, life: 120, bounce: 0.2, art: [ART.fish] };
			toy.onCatch = function (cat) {
				if (toy.eating) return;
				toy.eating = true;
				cat.interrupt(cat.bEat(toy), "eat");
			};
		} else if (type === "laser") {
			const sp = this.randomSurfacePoint();
			toy = { kind: "laser", x: sp.x, y: sp.y, tx: sp.x, ty: sp.y, life: rand(18, 30), retarget: 0.5, el: null };
			toy.onCatch = function () { toy.retarget = 0; toy.flee = true; };
		} else if (type === "butterfly") {
			const fromLeft = chance(0.5);
			toy = { kind: "butterfly", x: fromLeft ? -10 * S : this.W + 10 * S, y: rand(this.H * 0.3, this.H * 0.75), vx: 0, vy: 0, life: rand(25, 40), art: [ART.fly0, ART.fly1], t0: Math.random() * 10, rest: 0, hx: rand(0.2, 0.8) * this.W, hy: rand(0.4, 0.85) * this.H };
			toy.onCatch = function (cat) { toy.flee = 2.5; cat.emote("bang"); };
		} else return;
		toy.boring = 0;
		toy.age = 0;
		if (toy.art) {
			toy.frames = toy.art.map(function (a) { return pixelArt(a, TOY_PAL, S); });
			toy.el = document.createElement("div");
			toy.el.className = "hildegard-sprite";
			toy.frames.forEach(function (f, i) { f.style.display = i ? "none" : ""; toy.el.appendChild(f); });
			toy.w = toy.frames[0].width; toy.h = toy.frames[0].height;
		} else {
			toy.el = document.createElement("div");
			toy.el.className = "hildegard-laser";
		}
		this.root.appendChild(toy.el);
		this.toys.push(toy);
		// user-dropped toys get her attention right away (unless deeply asleep)
		if (fromUser && (!this.sleeping || type === "treat" || chance(0.6))) {
			this.wakeRequest = true;
			this.interrupt(this.bPlay(toy), "play " + type);
		}
		return toy;
	};

	// Toys tossed in at random times, if enabled in the config.
	E.updateRandomToys = function (ldt) {
		const cfg = this.cfg;
		if (!cfg.randomToys) return;
		const iv = cfg.randomToyInterval || [5, 20];
		if (this.nextToyIn == null) this.nextToyIn = rand(iv[0], iv[1]) * 60 * 0.5; // the first one comes a bit sooner
		this.nextToyIn -= ldt;
		if (this.nextToyIn > 0) return;
		this.nextToyIn = rand(iv[0], iv[1]) * 60;
		const types = (cfg.randomToyTypes && cfg.randomToyTypes.length) ? cfg.randomToyTypes : ["ball"];
		const toy = this.spawnToy(pick(types));
		// whether she cares right now depends on the time of day
		if (toy && !this.sleeping && chance(0.35 + 0.6 * this.activity())) this.interrupt(this.bPlay(toy), "play " + toy.kind);
	};

	E.removeToy = function (t) {
		t.dead = true;
		if (this.carried === t) this.carried = null;
		if (t.el && t.el.parentNode) t.el.parentNode.removeChild(t.el);
	};

	E.randomSurfacePoint = function (near) {
		const ids = Object.keys(this.surfaces);
		const id = chance(0.55) ? "floor" : pick(ids);
		const s = this.surfaces[id];
		let x = rand(s.x1 + 5 * this.S, s.x2 - 5 * this.S);
		if (near != null && chance(0.6)) x = clamp(near + rand(-1, 1) * 120 * this.S / 4, s.x1 + 4 * this.S, s.x2 - 4 * this.S);
		return { x: x, y: s.y - 1 * this.S, surf: id };
	};

	E.bEat = function* (toy) {
		const c = this.cat;
		c.facing = toy.x > c.x ? 1 : -1;
		for (let i = 0; i < 8; i++) {
			yield* this.wait(0.25, "eat", { dip: i % 2, head: { eyes: "closed", mouth: i % 2 ? "chew" : "closed" } }, "up");
			if (i === 3) this.emote("heart");
		}
		this.removeToy(toy);
		if (this.hunger != null) this.hunger = Math.max(0, this.hunger - 0.06);
		yield* this.wait(0.4, "sit", { head: { eyes: "happy", mouth: "tongue" } }, "up");
		yield* this.wait(0.8, "sit", { head: { eyes: "happy" } }, "up");
		this.emote("heart");
		yield* this.bGroom();
	};

	E.updateToys = function (dt) {
		const S = this.S, g = 1800 * S / 4;
		for (let i = this.toys.length - 1; i >= 0; i--) {
			const t = this.toys[i];
			if (t.dead) { this.toys.splice(i, 1); continue; }
			t.age += dt;
			t.life -= dt;
			if (t.boring > 0) t.boring -= dt;
			if (t.carried) { t.life = Math.max(t.life, 5); continue; }
			if (t.life <= 0) {
				if (t.kind === "butterfly" || (t.kind === "mouse" && !t.spent)) { t.leaving = true; if (t.x < -40 * S || t.x > this.W + 40 * S || t.y < -40 * S) this.removeToy(t); }
				else { this.removeToy(t); continue; }
			}
			if (t.kind === "laser") this.updateLaser(t, dt);
			else if (t.kind === "butterfly") this.updateButterfly(t, dt);
			else this.updatePhysicsToy(t, dt, g);
		}
	};

	E.updatePhysicsToy = function (t, dt, g) {
		const S = this.S;
		if (t.stun > 0) t.stun -= dt;
		if (t.surf && !this.surfaces[t.surf]) t.surf = null;
		if (t.surf) {
			const s = this.surfaces[t.surf];
			t.y = s.y;
			if (t.walker && !(t.stun > 0) && !t.spent) {
				// wind-up mouse: scurries, faster when she is close
				const d = Math.abs(this.cat.x - t.x);
				const sp = (d < 50 * S ? 70 : 32) * S * (t.leaving ? 2 : 1);
				if (d < 50 * S && !t.leaving) t.dir = this.cat.x < t.x ? 1 : -1;
				if (chance(dt * 0.4)) t.dir *= -1;
				t.vx = lerp(t.vx, t.dir * sp, Math.min(1, dt * 6));
			} else {
				t.vx *= Math.max(0, 1 - dt * (t.kind === "ball" || t.roll ? 0.9 : 6));
			}
			t.x += t.vx * dt;
			if (t.x < s.x1 || t.x > s.x2) {
				if (s.floor) {
					if (t.leaving) { /* runs off screen */ }
					else if (t.walker && t.age < 3) { /* entering the screen */ }
					else { t.x = clamp(t.x, s.x1 + 1, s.x2 - 1); t.vx = -t.vx * 0.6; if (t.walker) t.dir *= -1; }
				} else if (t.walker && chance(0.6)) { t.dir *= -1; t.x = clamp(t.x, s.x1, s.x2); }
				else t.surf = null; // falls off
			}
			if (t.kind === "ball" || t.roll) t.spin = (t.spin || 0) + t.vx * dt / (4 * S);
		} else {
			t.vy += g * dt;
			const ny = t.y + t.vy * dt;
			t.x += (t.vx || 0) * dt;
			if (t.x < 4 * S) { t.x = 4 * S; t.vx = Math.abs(t.vx) * 0.6; }
			if (t.x > this.W - 4 * S) { t.x = this.W - 4 * S; t.vx = -Math.abs(t.vx) * 0.6; }
			if (t.vy > 0) {
				const s = this.surfaceBelow(t.x, t.y, 0);
				if (ny >= s.y) {
					t.y = s.y;
					if (t.vy > 140 * S / 4 && t.bounce) t.vy = -t.vy * t.bounce;
					else { t.vy = 0; t.surf = s.id; }
					return;
				}
			}
			t.y = ny;
		}
		// lost toy below everything / off screen
		if (t.y > this.H + 50 * S) this.removeToy(t);
	};

	E.updateLaser = function (t, dt) {
		const S = this.S;
		t.retarget -= dt;
		if (t.retarget <= 0) {
			const far = t.flee || chance(0.25);
			const p = this.randomSurfacePoint(far ? null : t.x);
			t.tx = p.x; t.ty = p.y;
			t.retarget = rand(0.5, 2.2);
			t.speed = far ? rand(5, 9) : rand(2, 5);
			t.flee = false;
		}
		const k = Math.min(1, dt * (t.speed || 3));
		t.x = lerp(t.x, t.tx, k) + Math.sin(this.t * 31) * 0.6;
		t.y = lerp(t.y, t.ty, k) + Math.cos(this.t * 27) * 0.6;
	};

	E.updateButterfly = function (t, dt) {
		const S = this.S;
		t.t0 += dt;
		if (t.leaving || t.flee > 0) {
			if (t.flee > 0) t.flee -= dt;
			t.hx = t.x + (t.x < this.W / 2 ? -1 : 1) * 200 * S; t.hy = t.leaving ? -100 * S : this.H * 0.25;
		} else if (chance(dt * 0.35)) {
			// new destination: sometimes rest on a module
			if (chance(0.3)) { const p = this.randomSurfacePoint(); t.hx = p.x; t.hy = p.y - 2 * S; t.rest = rand(2, 5); }
			else { t.hx = rand(0.1, 0.9) * this.W; t.hy = rand(0.35, 0.92) * this.H; t.rest = 0; }
		}
		const dx = t.hx - t.x, dy = t.hy - t.y;
		const d = Math.hypot(dx, dy);
		const sp = (t.flee > 0 || t.leaving ? 70 : 28) * S;
		const resting = t.rest > 0 && d < 3 * S;
		if (resting) { t.rest -= dt; }
		else if (d > 1) {
			t.x += dx / d * Math.min(d, sp * dt) + Math.sin(t.t0 * 3.1) * 0.8 * S * dt * 10;
			t.y += dy / d * Math.min(d, sp * dt) + Math.sin(t.t0 * 7.3) * 1.2 * S * dt * 10;
		}
		t.frame = resting ? (Math.floor(t.t0 * 1.5) % 2) : (Math.floor(t.t0 * 10) % 2);
		if (t.leaving && (t.y < -30 * S || t.x < -30 * S || t.x > this.W + 30 * S)) this.removeToy(t);
	};

	E.renderToys = function () {
		for (let i = 0; i < this.toys.length; i++) {
			const t = this.toys[i];
			if (t.dead || !t.el) continue;
			if (t.kind === "laser") {
				t.el.style.transform = "translate3d(" + Math.round(t.x) + "px," + Math.round(t.y) + "px,0)";
				t.el.style.opacity = t.life < 1 ? Math.max(0, t.life) : 1;
				continue;
			}
			let fr = 0;
			if (t.kind === "mouse") fr = t.surf && Math.abs(t.vx) > 5 ? Math.floor(this.t * 12) % 2 : 0;
			if (t.kind === "butterfly") fr = t.frame || 0;
			if (t.frames.length > 1 && t.shown !== fr) { t.frames[t.shown || 0].style.display = "none"; t.frames[fr].style.display = ""; t.shown = fr; }
			let flip = (t.kind === "mouse" && (t.vx < 0 || (t.vx === 0 && t.dir < 0))) ? -1 : 1;
			let rot = t.kind === "ball" || t.roll ? Math.round((t.spin || 0) * 57.3 / 90) * 90 : 0;
			if (t.carried) { flip = t.carryFlip; rot = t.carryRot; }
			const yOff = t.kind === "butterfly" ? t.h / 2 : t.h;
			t.el.style.transform = "translate3d(" + Math.round(t.x - t.w / 2) + "px," + Math.round(t.y - yOff) + "px,0) rotate(" + (t.carried ? rot.toFixed(1) : rot) + "deg) scaleX(" + flip + ")";
			t.el.style.opacity = t.life < 1 && (t.kind !== "mouse" || t.spent) && t.kind !== "butterfly" ? Math.max(0, t.life) : 1;
		}
	};

	// =========================================================== fishing rod

	E.bindInput = function () {
		const self = this;
		this._down = function (ev) { self.onDown(ev); };
		this._move = function (ev) { self.onMove(ev); };
		this._up = function (ev) { self.onUp(ev); };
		window.addEventListener("pointerdown", this._down, { capture: true, passive: true });
		window.addEventListener("pointermove", this._move, { capture: true, passive: true });
		window.addEventListener("pointerup", this._up, { capture: true, passive: true });
		window.addEventListener("pointercancel", this._up, { capture: true, passive: true });
		// let a finger drag the rod instead of panning or selecting text
		if (this.cfg.rod) document.documentElement.classList.add("hildegard-touch");
	};
	E.unbindInput = function () {
		window.removeEventListener("pointerdown", this._down, true);
		window.removeEventListener("pointermove", this._move, true);
		window.removeEventListener("pointerup", this._up, true);
		window.removeEventListener("pointercancel", this._up, true);
	};

	E.onDown = function (ev) {
		if (ev.target && ev.target.closest && ev.target.closest(".hildegard-toybox, .hildegard-shop")) return;
		if (this.shopOpen) return; // this tap only closes the Meow Prime shop (shop.js)
		if (ev.button != null && ev.button > 0) return;
		this.press = { x: ev.clientX, y: ev.clientY, t: performance.now(), moved: 0, id: ev.pointerId };
		// tap on a toy kicks it
	};
	E.onMove = function (ev) {
		const p = this.press;
		if (!p || p.id !== ev.pointerId) return;
		p.moved = Math.max(p.moved, Math.hypot(ev.clientX - p.x, ev.clientY - p.y));
		if (this.cfg.rod && p.moved > 12) {
			if (!this.rod || this.rod.retracting) {
				this.startRod(p.x, p.y);
				if (window.getSelection) window.getSelection().removeAllRanges();
			}
			this.rod.tipX = ev.clientX; this.rod.tipY = ev.clientY;
			this.rod.held = true;
		}
	};
	E.onUp = function (ev) {
		const p = this.press;
		if (!p || p.id !== ev.pointerId) return;
		this.press = null;
		if (this.rod && this.rod.held) { this.rod.held = false; this.rod.releasedAt = this.t; return; }
		if (p.moved > 12) return;
		// a tap
		const S = this.S, c = this.cat;
		if (this.tapBowl && this.tapBowl(p.x, p.y)) return;
		if (this.tapXmas && this.tapXmas(p.x, p.y)) return;
		if (this.cfg.petting && Math.abs(p.x - c.x) < 14 * S && p.y < c.y + 3 * S && p.y > c.y - 22 * S) { this.pet(); return; }
		for (let i = 0; i < this.toys.length; i++) {
			const t = this.toys[i];
			if (t.dead || t.carried || t.kind === "laser" || t.kind === "butterfly") continue;
			if (Math.hypot(t.x - p.x, t.y - 3 * S - p.y) < 10 * S) {
				t.vx = (t.x - p.x) * 8 + rand(-1, 1) * 150; t.vy = -rand(300, 600) * S / 4; t.surf = null;
				return;
			}
		}
		// tap on empty space with the rod enabled: dangle the rod there for a moment
		if (this.cfg.rod) {
			if (!this.rod || this.rod.retracting) this.startRod(p.x, p.y);
			this.rod.tipX = p.x; this.rod.tipY = p.y; this.rod.held = false; this.rod.releasedAt = this.t;
		}
	};

	E.pet = function () {
		if (this.cat.mode !== "ground") return;
		if (this.sleeping) {
			this.emote("heart");
			this.earT = -0.01;
			if (chance(0.3)) this.wakeRequest = true;
			return;
		}
		// busy eating: she enjoys it but keeps her head in the bowl
		if (this.doing === "eat bowl" && this.pose.name === "eat") { this.emote("heart"); return; }
		this.interrupt(this.bPetted(), "petted");
	};

	E.startRod = function (x, y) {
		const n = 10;
		const L = this.cfg.rodLength * this.S / 4;
		const pts = [];
		for (let i = 0; i < n; i++) pts.push({ x: x, y: y + L * i / (n - 1), px: x, py: y + L * i / (n - 1) });
		this.rod = { tipX: x, tipY: y, pts: pts, seg: L / (n - 1), held: true, releasedAt: null, retracting: false, ry: 0 };
		const lure = this.lure = { kind: "lure", x: x, y: y + L, dead: false };
		const self = this;
		lure.onCatch = function (cat) {
			if (!self.rod) return;
			const last = self.rod.pts[self.rod.pts.length - 1];
			last.px = last.x - cat.cat.facing * rand(10, 22);
			last.py = last.y + rand(8, 20);
			if (chance(0.3)) cat.emote("heart");
		};
		this.rodSvg.style.display = "";
		this.lureEl.style.display = "";
		// she wakes up for this (if not sound asleep) and hunts
		this.rodSince = this.t;
		if (!this.sleeping) { this.wakeRequest = true; this.interrupt(this.huntLure(), "rod"); }
	};

	E.huntLure = function* () {
		const lure = this.lure;
		this.emote("bang");
		yield* this.wait(0.3, "crouch", { head: { eyes: "wide" } }, "low");
		yield* this.hunt(lure);
		this.doing = "rod over";
		yield* this.wait(rand(1, 2.5), "sit", { head: { look: 0 } }, "sit");
		if (chance(0.5)) yield* this.bGroom();
	};

	E.updateRod = function (dt) {
		const r = this.rod;
		if (!r) return;
		const S = this.S;
		if (!r.held && r.releasedAt != null && this.t - r.releasedAt > this.cfg.rodLinger && !r.retracting) r.retracting = true;
		if (r.retracting) {
			r.tipY -= 900 * dt * S / 4;
			if (r.pts[r.pts.length - 1].y < -40) {
				this.rod = null;
				this.lure.dead = true;
				this.rodSvg.style.display = "none";
				this.lureEl.style.display = "none";
				return;
			}
		}
		// a sleeping cat wakes up if the lure keeps dancing near her
		if (this.sleeping && this.lure) {
			const d = Math.hypot(this.lure.x - this.cat.x, this.lure.y - this.cat.y);
			if (d < 60 * S || this.t - this.rodSince > 4) { this.wakeRequest = true; this.interrupt(this.huntLure(), "rod"); this.sleeping = false; }
		}
		// verlet rope
		const pts = r.pts;
		pts[0].x = r.tipX; pts[0].y = r.tipY;
		const g = 1400 * S / 4 * dt * dt;
		for (let i = 1; i < pts.length; i++) {
			const p = pts[i];
			const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
			p.px = p.x; p.py = p.y;
			p.x += vx; p.y += vy + g;
		}
		for (let k = 0; k < 8; k++) {
			for (let i = 1; i < pts.length; i++) {
				const a = pts[i - 1], b = pts[i];
				const dx = b.x - a.x, dy = b.y - a.y;
				const d = Math.hypot(dx, dy) || 0.001;
				const diff = (d - r.seg) / d;
				if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
				else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
			}
			pts[0].x = r.tipX; pts[0].y = r.tipY;
		}
		// the lure rests on surfaces instead of passing through them
		const last = pts[pts.length - 1];
		const s = this.surfaceBelow(last.px, last.py, 0);
		if (last.y > s.y - 1 * S) { last.y = s.y - 1 * S; last.py = last.y + (last.py - last.y) * 0.3; last.px = lerp(last.px, last.x, 0.4); }
		this.lure.x = last.x; this.lure.y = last.y;
	};

	E.renderRod = function () {
		const r = this.rod;
		if (!r) return;
		const S = this.S;
		this.rodLine.setAttribute("points", r.pts.map(function (p) { return Math.round(p.x) + "," + Math.round(p.y); }).join(" "));
		// no stick: the string hangs straight from the fingertip
		const lw = this.lureEl.width, lh = this.lureEl.height;
		const last = r.pts[r.pts.length - 1], prev = r.pts[r.pts.length - 2];
		const ang = Math.atan2(last.x - prev.x, prev.y - last.y) * 57.3 + 180;
		this.lureEl.style.transform = "translate3d(" + Math.round(last.x - lw / 2) + "px," + Math.round(last.y - lh + 2 * S) + "px,0) rotate(" + Math.round(ang) + "deg)";
		this.lureEl.style.transformOrigin = "50% 0";
	};

	// ============================================================== emotes

	E.emote = function (kind) {
		const S = this.S;
		if (this.emotes.length > 5) return;
		const el = pixelArt(ART[kind], TOY_PAL, Math.max(2, S - 1));
		this.addEmote(el, kind === "zzz" ? 2.6 : 1.4, kind, rand(-3, 3) * S);
	};

	// a new emote is placed at her head and made invisible BEFORE it goes
	// into the page: otherwise it would show for one frame at 0,0 (top left)
	// until the next updateEmotes gives it a position
	E.addEmote = function (el, dur, kind, dx) {
		el.className = "hildegard-emote";
		el.style.opacity = 0;
		const m = { el: el, t: 0, dur: dur, kind: kind, dx: dx };
		this.placeEmote(m);
		this.root.appendChild(el);
		this.emotes.push(m);
	};

	E.placeEmote = function (m) {
		const S = this.S, c = this.cat, k = m.t / m.dur;
		const es = this.edgeShift || [0, 0];
		const zzz = m.kind === "zzz";
		const headX = c.x + es[0] + c.facing * (zzz ? 8 : 9) * S;
		let x = headX + m.dx + (zzz ? Math.sin(m.t * 3) * 3 * S + k * 8 * S * c.facing : 0);
		// gentle ease-out rise, a small pop for the rest
		const rise = 1 - (1 - k) * (1 - k);
		const y = c.y + es[1] - (zzz ? 16 : 24) * S - rise * (zzz ? 14 : 12) * S;
		const kin = Math.min(1, m.t / (zzz ? 0.45 : 0.3));
		const ein = 1 - (1 - kin) * (1 - kin) * (1 - kin);
		const sc = zzz ? 0.55 + k * 0.6 : 0.5 + 0.5 * ein + (kin < 1 ? Math.sin(kin * Math.PI) * 0.12 : 0);
		const w = m.el.width || 0;
		x = Math.max(0, Math.min((this.W || window.innerWidth) - w, x - w / 2));
		const op = Math.min(ein, k > 0.7 ? (1 - k) / 0.3 : 1);
		m.el.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(Math.max(0, y)) + "px,0) scale(" + sc.toFixed(2) + ")";
		m.el.style.opacity = op.toFixed(2);
	};

	E.updateEmotes = function (dt) {
		for (let i = this.emotes.length - 1; i >= 0; i--) {
			const m = this.emotes[i];
			m.t += dt;
			if (m.t >= m.dur) { m.el.parentNode && m.el.parentNode.removeChild(m.el); this.emotes.splice(i, 1); continue; }
			this.placeEmote(m);
		}
	};

	HildegardEngine.DEFAULTS = DEFAULTS;
	// shared with events.js
	HildegardEngine.ART = ART;
	HildegardEngine.TOY_PAL = TOY_PAL;
	HildegardEngine.TAIL = TAIL;
	HildegardEngine.pixelArt = pixelArt;
	HildegardEngine.weighted = weighted;
	HildegardEngine.HEAD_DEFAULT = HEAD_DEFAULT; // new poses add their natural head view here
	root.HildegardEngine = HildegardEngine;
})(window);

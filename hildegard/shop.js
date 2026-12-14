/* The Meow Prime shop window. Instead of a column of little furniture
 * buttons, one parcel button folds up above the cat button; a tap opens a
 * joke online-shop page with every piece of cat furniture: a big picture,
 * the name, a short funny text, stars, the price (always 0,00 €) and a big
 * order button. Ordering closes the window so you can watch Meow Prime
 * deliver it.
 *
 * Also draws the Meow Prime logo (HE.meowPrimeLogo): our own pixel-art
 * wordmark, a playful nod to a well-known parcel service. "meow" in white,
 * "prime" in blue, a smile underneath that curls up into a cat tail, and
 * two cat ears on the "m". The cartons of the events print it too.
 *
 * Loaded after furniture.js. Only transform and opacity animate (cheap on a
 * Raspberry Pi 4); the window is built once and only shown / hidden.
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE) return;
	const E = HE.prototype;

	Object.assign(HE.DEFAULTS, {
		furnitureShop: true,           // Meow Prime shop window instead of the furniture column
		furnitureShopAutoClose: 20000  // ms without a touch until the window closes (0 = never)
	});

	// ------------------------------------------------------------ the logo

	// Chunky pixel letters, 2 px strokes. x-height 6, "i" has a dot above,
	// "p" a descender.
	const GLYPHS = {
		m: ["##########", "##########", "##..##..##", "##..##..##", "##..##..##", "##..##..##"],
		e: [".#####.", "##...##", "#######", "##.....", "##...##", ".#####."],
		o: [".####.", "######", "##..##", "##..##", "######", ".####."],
		w: ["##..##..##", "##..##..##", "##..##..##", "##..##..##", "##########", ".###..###."],
		p: ["#####.", "######", "##..##", "##..##", "######", "#####.", "##....", "##...."],
		r: ["##.###", "######", "###...", "##....", "##....", "##...."],
		i: ["##", "..", "##", "##", "##", "##", "##", "##"]
	};
	const LOGO_PAL = {
		W: "#ffffff", w: "#c9d3e6",   // "meow": white, shaded bottom row
		B: "#33b4f0", b: "#1c86cc",   // "prime": blue, shaded bottom row
		A: "#33b4f0", a: "#1c86cc",   // the smile / tail
		K: "#141414", P: "#ff8fb0"    // ear outline / inside of the ears
	};

	const wordW = function (word) { return word.split("").reduce(function (n, ch, j) { return n + (j ? 1 : 0) + GLYPHS[ch][0].length; }, 0); };

	// Builds the rows of the logo. Wide: "meow prime" on one line (87 x 17).
	// stacked: "meow" over "prime", for small cartons (48 x 23).
	function logoRows(stacked) {
		const mw = wordW("meow"), pw = wordW("prime");
		let w, H, mx, mtop, px, ptop, x0, x1, ys, yc;
		if (stacked) {
			w = Math.max(mw, pw) + 12; mx = 1; mtop = 1; px = 1; ptop = 10; H = 23;
			x0 = 7; x1 = px + pw + 3; ys = ptop + 9; yc = ptop + 14;
		} else {
			w = 1 + mw + 4 + pw + 11; mx = 1; mtop = 1; px = mx + mw + 4; ptop = 1; H = 17;
			x0 = 3; x1 = px + pw + 3; ys = ptop + 9; yc = ptop + 17;
		}
		const g = [];
		for (let y = 0; y < H; y++) g.push(new Array(w).fill("."));
		const set = function (x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < H) g[y][x] = c; };
		const write = function (word, x, top, c, shade) {
			word.split("").forEach(function (ch, j) {
				if (j) x += 1;
				const gl = GLYPHS[ch];
				// the x-height starts at top + 2; the "i" has its dot above
				const y0 = top + 2 - (ch === "i" ? 2 : 0);
				gl.forEach(function (row, yy) {
					for (let xx = 0; xx < row.length; xx++) if (row[xx] === "#") set(x + xx, y0 + yy, y0 + yy === top + 7 ? shade : c);
				});
				x += gl[0].length;
			});
		};
		write("meow", mx, mtop, "W", "w");
		write("prime", px, ptop, "B", "b");
		// cat ears on the "m" of meow
		[[mx, 1], [mx + 9, -1]].forEach(function (e) {
			const ex = e[0], d = e[1];
			set(ex, mtop - 1, "W");
			set(ex, mtop, "W"); set(ex + d, mtop, "W");
			set(ex, mtop + 1, "W"); set(ex + d, mtop + 1, "P"); set(ex + 2 * d, mtop + 1, "W");
		});
		// the smile: a curve under the words, deepest a bit left of the
		// middle, thicker towards the right ...
		for (let k = 0; k <= 200; k++) {
			const t = k / 200;
			const qx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + x1) * 0.45 + t * t * x1;
			const qy = (1 - t) * (1 - t) * ys + 2 * (1 - t) * t * yc + t * t * ys;
			set(qx, qy, "A");
			if (t > 0.15) set(qx, qy + 1, "a");
		}
		// ... and at the end it curls up into a cat tail with a little hook
		const TAIL = [
			"....AAA.",
			"...AA.AA",
			"...Aa..a",
			"...Aa...",
			"...Aa...",
			"..AAa...",
			"..Aa....",
			".AAa....",
			"AAa....."
		];
		TAIL.forEach(function (row, yy) {
			for (let xx = 0; xx < row.length; xx++) if (row[xx] !== ".") set(x1 - 1 + xx, ys - 8 + yy, row[xx]);
		});
		return g.map(function (r) { return r.join(""); });
	}
	const LOGO = { wide: logoRows(false), stacked: logoRows(true) };
	// printed on cardboard: dark ink instead of white and light blue
	const PRINT_PAL = { W: "#1f3266", w: "#16244a", B: "#1478c0", b: "#0e5a92", A: "#1478c0", a: "#0e5a92", P: "#e0558a" };
	HE.MEOW_PRIME_LOGO = LOGO;
	// o: stacked (true = two lines), print (true = dark ink for cartons)
	HE.meowPrimeLogo = function (scale, o) {
		o = o || {};
		return HE.pixelArt(o.stacked ? LOGO.stacked : LOGO.wide, o.print ? Object.assign({}, LOGO_PAL, PRINT_PAL) : LOGO_PAL, scale || 3);
	};

	// The shop button: a parcel with the blue smile on it.
	const PARCEL_ICON = [
		"..cccccccccccccc..",
		".cCCCCCCnnCCCCCCc.",
		"cCCCCCCCnnCCCCCCCc",
		"cccccccccccccccccc",
		"cCCCCCCCnnCCCCCCCc",
		"cCCCCCCCnnCCCCCCCc",
		"cCCCCCCCnnCCCCCCCc",
		"cCCCCCCCCCCCCCCCCc",
		"cCCACCCCCCCCCCACCc",
		"cCCCAACCCCCCAACACc",
		"cCCCCCAAAAAACCACCc",
		"cCCCCCCCCCCCCCCCCc",
		"cccccccccccccccccc"
	];
	const ICON_PAL = { c: "#8a6436", C: "#c99a5b", n: "#e8d7b0", A: "#33b4f0" };

	// ------------------------------------------------------------ the texts

	const TEXTS = {
		bed: { t: "Plüsch-Donut für 16 bis 20 Stunden Schlaf am Tag. Für Menschen ausdrücklich nicht geeignet.", n: "12.874", s: 5 },
		bowl: { t: "Gefüllt mit Nassfutter, Geschmack Thunfisch. Hält erfahrungsgemäß 40 Sekunden.", n: "98.112", s: 5 },
		fountain: { t: "Fließendes Wasser, weil stehendes Wasser unter ihrer Würde ist. Blubbert auch nachts.", n: "4.207", s: 4 },
		post: { t: "Echter Sisal mit Pompon. Rettet das Sofa. Vielleicht. Wahrscheinlich nicht.", n: "7.351", s: 4 },
		tunnel: { t: "Raschelt laut. Rein, raus, nochmal rein. Ohne erkennbaren Grund, aber mit Begeisterung.", n: "3.033", s: 5 },
		grass: { t: "Frisch und knackig. Kommt garantiert irgendwann auf dem Teppich wieder raus.", n: "1.999", s: 3 }
	};
	const FOOTER = [
		"Kunden, die Katzengras kauften, kauften auch: Teppichreiniger.",
		"Kunden, die den Tunnel kauften, schliefen trotzdem im Karton.",
		"Kunden, die das Katzenbett kauften, schliefen lieber auf der Tastatur.",
		"Kunden, die den Kratzbaum kauften, kratzten trotzdem am Sofa."
	];

	// ------------------------------------------------------------ the menu

	const buildColumn = E.buildFurnMenu;
	E.buildFurnMenu = function (box, keepOpen, collapsible) {
		const cfg = this.cfg, self = this;
		if (cfg.furnitureShop === false || !HE.FURNITURE_ICONS) return buildColumn.call(this, box, keepOpen, collapsible);
		if (!cfg.furniture) return;
		const kinds = (cfg.furnitureItems || []).filter(function (k) { return HE.FURNITURE[k]; });
		if (!kinds.length) return;
		this.furnBtns = {};
		const tray = this.furnTray = document.createElement("div");
		tray.className = "hildegard-furn-tray";
		const b = this.shopBtn = document.createElement("button");
		b.className = "hildegard-toy-btn hildegard-furn-item hildegard-shop-btn";
		b.setAttribute("aria-label", "Meow Prime");
		b.style.setProperty("--n", 1);
		b.style.setProperty("--rn", 1);
		b.appendChild(HE.pixelArt(PARCEL_ICON, ICON_PAL, 2));
		b.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); });
		b.addEventListener("click", function (ev) {
			ev.stopPropagation();
			if (collapsible && !box.classList.contains("open")) return;
			self.openShop(b);
		});
		tray.appendChild(b);
		if (/top/.test(String(cfg.toyBoxPosition))) box.classList.add("furn-down");
		box.appendChild(tray);
		this.buildShop(kinds, box);
	};

	E.buildShop = function (kinds, box) {
		const self = this, cfg = this.cfg;
		const pos = String(cfg.toyBoxPosition);
		const shop = this.shopEl = document.createElement("div");
		shop.className = "hildegard-shop" + (/left/.test(pos) ? " at-left" : "") + (/top/.test(pos) ? " at-top" : "") + (/center/.test(pos) ? " at-center" : "");
		shop.setAttribute("role", "dialog");
		shop.setAttribute("aria-label", "Meow Prime");
		shop.setAttribute("aria-hidden", "true");

		const head = document.createElement("div");
		head.className = "hildegard-shop-head";
		const logo = HE.meowPrimeLogo(3);
		logo.className = "hildegard-shop-logo";
		head.appendChild(logo);
		const tag = document.createElement("div");
		tag.className = "hildegard-shop-tag";
		tag.innerHTML = "Gratis-Lieferung für Hildegard.<br><b>Immer. Sofort. Per UFO.</b>";
		head.appendChild(tag);
		const x = document.createElement("button");
		x.className = "hildegard-shop-close";
		x.setAttribute("aria-label", "Schließen");
		x.textContent = "×";
		x.addEventListener("click", function (ev) { ev.stopPropagation(); self.closeShop(); });
		head.appendChild(x);
		shop.appendChild(head);

		const search = document.createElement("div");
		search.className = "hildegard-shop-search";
		search.innerHTML = "<span>Suche: Leckerli, Kartons, noch mehr Leckerli …</span><i></i>";
		shop.appendChild(search);

		const gridEl = document.createElement("div");
		gridEl.className = "hildegard-shop-grid";
		this.shopCards = {};
		kinds.forEach(function (k, i) {
			const d = HE.FURNITURE[k], tx = TEXTS[k] || { t: "", n: "42", s: 5 };
			const card = document.createElement("div");
			card.className = "hildegard-shop-card";
			card.style.setProperty("--i", i);
			const pic = document.createElement("div");
			pic.className = "hildegard-shop-pic";
			const rows = HE.FURNITURE_ICONS[k];
			const sc = Math.max(2, Math.min(5, Math.floor(Math.min(120 / rows[0].length, 84 / rows.length))));
			pic.appendChild(HE.furnArt(rows, sc));
			card.appendChild(pic);
			const name = document.createElement("div");
			name.className = "hildegard-shop-name";
			name.textContent = d.title;
			card.appendChild(name);
			const stars = document.createElement("div");
			stars.className = "hildegard-shop-stars";
			stars.innerHTML = "★★★★★".slice(0, tx.s) + "<s>" + "★★★★★".slice(tx.s) + "</s> <span>" + tx.n + "</span>";
			card.appendChild(stars);
			const txt = document.createElement("div");
			txt.className = "hildegard-shop-text";
			txt.textContent = tx.t;
			card.appendChild(txt);
			const price = document.createElement("div");
			price.className = "hildegard-shop-price";
			price.innerHTML = "<b>0,00 €</b><span class=\"hildegard-shop-badge\">✓ <i>prime</i></span>";
			card.appendChild(price);
			const buy = document.createElement("button");
			buy.className = "hildegard-shop-buy";
			buy.textContent = "Jetzt bestellen";
			buy.addEventListener("click", function (ev) {
				ev.stopPropagation();
				self.shopTouch();
				const wasHere = card.classList.contains("here");
				if (!self.orderFurniture(k)) return;
				card.classList.add("ordered");
				buy.textContent = wasHere ? "Verlängert!" : "Bestellt! Unterwegs …";
				// close so she (and you) can watch the delivery
				clearTimeout(self._shopOrderT);
				self._shopOrderT = setTimeout(function () { self.closeShop(); }, wasHere ? 900 : 1100);
			});
			card.appendChild(buy);
			card._buy = buy;
			self.shopCards[k] = card;
			gridEl.appendChild(card);
		});
		shop.appendChild(gridEl);

		const foot = this.shopFoot = document.createElement("div");
		foot.className = "hildegard-shop-foot";
		shop.appendChild(foot);

		shop.addEventListener("pointerdown", function (ev) { ev.stopPropagation(); self.shopTouch(); });
		shop.addEventListener("scroll", function () { self.shopTouch(); }, true);
		this.root.appendChild(shop);

		// a tap anywhere outside closes the window (and is used up by that)
		this._shopOutside = function (ev) {
			if (!self.shopOpen || shop.contains(ev.target)) return;
			ev.stopPropagation();
			ev.preventDefault();
			self.closeShop();
		};
		window.addEventListener("pointerdown", this._shopOutside, true);
		this._shopClick = function (ev) {
			// swallow the click that belongs to the closing tap
			if (self._shopSwallow && !shop.contains(ev.target)) { ev.stopPropagation(); ev.preventDefault(); }
			self._shopSwallow = false;
		};
		window.addEventListener("click", this._shopClick, true);
	};

	const stop = E.stop;
	E.stop = function () {
		clearTimeout(this._shopT);
		clearTimeout(this._shopOrderT);
		if (this._shopOutside) window.removeEventListener("pointerdown", this._shopOutside, true);
		if (this._shopClick) window.removeEventListener("click", this._shopClick, true);
		return stop.apply(this, arguments);
	};

	E.shopTouch = function () {
		clearTimeout(this._shopT);
		const ms = this.cfg.furnitureShopAutoClose;
		const self = this;
		if (ms && this.shopOpen) this._shopT = setTimeout(function () { self.closeShop(); }, ms);
	};

	E.refreshShop = function () {
		if (!this.shopCards) return;
		const live = (this.furn || []).filter(function (f) { return f.state !== "gone"; });
		const queue = this.furnQueue || [];
		const self = this;
		Object.keys(this.shopCards).forEach(function (k) {
			const card = self.shopCards[k];
			const here = live.some(function (f) { return f.kind === k; });
			const coming = queue.indexOf(k) >= 0 || live.some(function (f) { return f.kind === k && f.state === "coming"; });
			card.classList.toggle("here", here && !coming);
			card.classList.toggle("coming", coming);
			card.classList.remove("ordered");
			card._buy.textContent = coming ? "Unterwegs …" : here ? "Ist da · länger behalten" : "Jetzt bestellen";
		});
		if (this.shopBtn) this.shopBtn.classList.toggle("here", live.length > 0);
	};

	E.openShop = function (fromBtn) {
		const shop = this.shopEl;
		if (!shop || this.shopOpen) return;
		this.refreshShop();
		const foot = FOOTER[Math.floor(Math.random() * FOOTER.length)];
		this.shopFoot.textContent = foot;
		// grow out of the parcel button
		const r = shop.getBoundingClientRect(), b = (fromBtn || this.shopBtn).getBoundingClientRect();
		if (r.width) {
			shop.style.setProperty("--ox", Math.round((b.left + b.width / 2) - (r.left + r.width / 2)) + "px");
			shop.style.setProperty("--oy", Math.round((b.top + b.height / 2) - (r.top + r.height / 2)) + "px");
		}
		this.shopOpen = true;
		shop.setAttribute("aria-hidden", "false");
		void shop.offsetWidth;
		shop.classList.add("open");
		const grid = shop.querySelector(".hildegard-shop-grid");
		if (grid) grid.scrollTop = 0;
		if (this.closeToyBox) this.closeToyBox();
		this.shopTouch();
	};

	E.closeShop = function () {
		if (!this.shopEl || !this.shopOpen) return;
		this.shopOpen = false;
		this._shopSwallow = true;
		clearTimeout(this._shopT);
		clearTimeout(this._shopOrderT);
		this.shopEl.classList.remove("open");
		this.shopEl.setAttribute("aria-hidden", "true");
		const self = this;
		setTimeout(function () { self._shopSwallow = false; }, 600);
	};

	// keep the window and the green dot up to date
	const mark = E.markFurnBtn;
	E.markFurnBtn = function (kind, on) {
		if (mark) mark.call(this, kind, on);
		if (this.shopEl) this.refreshShop();
	};
})(typeof window !== "undefined" ? window : globalThis);

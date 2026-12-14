/* Hildegard and the weather outside.
 *
 * Listens to MMM-OpenWeatherMapForecast (its OPENWEATHER_ONE_CALL_FORECAST_
 * WEATHER_UPDATE broadcast, which carries the whole One Call answer; as a
 * fallback it reads the module's data directly) and turns it into a few
 * plain flags: rain, snow, thunder, sunny, windy, cold, hot, fog.
 *
 * Those flags
 *  - go into the event context (ctx.rain, ctx.snow, ctx.sunny, ...),
 *  - make the weather events likelier when they fit (umbrella and weather
 *    complaint in rain, thunderstorm, snowman and snowflakes when it snows,
 *    window seat in sunshine, ice cream in the heat, leaves in the wind)
 *    and rarer when they don't,
 *  - and shape her everyday behavior: on sunny days she looks for a warm
 *    patch of sunlight on the floor and lies in it, when it is cold she
 *    sleeps more and curls up tight, in the heat she sprawls out and plays
 *    less, rainy days are for naps, thunder makes her less playful.
 *
 * Load after events.js and the event files (getScripts does).
 */
(function (root) {
	"use strict";

	const HE = root.HildegardEngine;
	if (!HE || !HE.addEvent) return;
	const E = HE.prototype;
	const rand = function (a, b) { return a + Math.random() * (b - a); };
	const chance = function (p) { return Math.random() < p; };
	const clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
	const lerp = function (a, b, t) { return a + (b - a) * t; };

	Object.assign(HE.DEFAULTS, {
		weather: true,        // react to the weather (MMM-OpenWeatherMapForecast)
		weatherUnits: null,   // units of that module ("metric", "imperial", ""), null = read its config
		cold: 3,              // °C (feels like) from which she finds it cold
		hot: 26               // °C from which she finds it hot
	});

	const OWM = "MMM-OpenWeatherMapForecast";
	const FRESH = 3 * 3600000; // older data is ignored

	// ------------------------------------------------------------ the data

	E.weatherNotify = function (name, payload) {
		if (name === "OPENWEATHER_ONE_CALL_FORECAST_WEATHER_UPDATE" && payload) this.setWeather(payload);
	};

	function owmModule() {
		try {
			if (typeof MM === "undefined" || !MM.getModules) return null;
			const mods = MM.getModules().withClass(OWM);
			for (let i = 0; i < mods.length; i++) if (mods[i].weatherData) return mods[i];
			return mods[0] || null;
		} catch (e) { return null; }
	}

	E.weatherUnits = function () {
		if (this.cfg.weatherUnits != null) return this.cfg.weatherUnits;
		const m = owmModule();
		if (m && m.config && m.config.units != null) return m.config.units;
		if (typeof config !== "undefined" && config && config.units != null) return config.units;
		return "metric";
	};

	// One Call answer -> { kind, rain, snow, thunder, sunny, windy, cold, hot, fog, temp, feels, wind, ... }
	E.setWeather = function (data) {
		const cur = data && data.current;
		if (!cur) return;
		const wx = (cur.weather && cur.weather[0]) || {};
		const id = Number(wx.id) || 800;
		const units = this.weatherUnits();
		const toC = function (t) {
			t = Number(t);
			if (isNaN(t)) return 12;
			if (units === "imperial") return (t - 32) * 5 / 9;
			if (units === "" || units === "standard" || t > 150) return t - 273.15;
			return t;
		};
		const ms = function (v) { v = Number(v) || 0; return units === "imperial" ? v * 0.44704 : v; };
		const temp = toC(cur.temp), feels = cur.feels_like != null ? toC(cur.feels_like) : temp;
		const wind = ms(cur.wind_speed), gust = Math.max(wind, ms(cur.wind_gust));
		const nowS = (cur.dt || Date.now() / 1000);
		const day = wx.icon ? String(wx.icon).slice(-1) === "d" : (cur.sunrise ? nowS >= cur.sunrise && nowS < cur.sunset : true);
		const thunder = id >= 200 && id < 300;
		const snow = id >= 600 && id < 700;
		const rain = thunder || (id >= 300 && id < 600) || (id >= 611 && id <= 616);
		const kind = thunder ? "thunder" : snow ? "snow" : rain ? "rain" : id >= 700 && id < 800 ? "fog" : id <= 802 ? "clear" : "clouds";
		const w = {
			id: id, kind: kind, desc: wx.description || wx.main || kind, day: day,
			temp: temp, feels: feels, wind: wind, gust: gust, clouds: cur.clouds,
			rain: rain, snow: snow, thunder: thunder,
			fog: kind === "fog",
			overcast: id === 804 || (id === 803 && !(cur.clouds < 75)),
			sunny: day && (id === 800 || id === 801),
			windy: wind >= 8 || gust >= 13 || id === 771 || id === 781,
			storm: wind >= 14 || gust >= 20 || id === 781,
			cold: feels <= this.cfg.cold,
			freezing: feels <= this.cfg.cold - 6,
			hot: temp >= this.cfg.hot,
			at: Date.now()
		};
		this.weather = w;
		if (this.evCtx) this._ctxT = 0; // let the event context catch up now
	};

	// The current weather, or null when there is none (or it is stale).
	E.weatherNow = function () {
		if (this.cfg.weather === false) return null;
		const now = Date.now();
		if ((!this.weather || now - this.weather.at > FRESH) && (!this._wxPoll || now - this._wxPoll > 60000)) {
			// the broadcast may have come before she was there: ask the module
			this._wxPoll = now;
			const m = owmModule();
			if (m && m.weatherData && m.weatherData !== this._wxSeen) {
				this._wxSeen = m.weatherData;
				this.setWeather(m.weatherData);
			}
		}
		const w = this.weather;
		return w && now - w.at <= FRESH ? w : null;
	};

	// ------------------------------------------------------- event context

	const isRaining = E.isRaining;
	E.isRaining = function () {
		if (this.cfg.debugRain) return true;
		const w = this.weatherNow();
		if (w) return w.rain;
		return isRaining.call(this);
	};

	const eventCtx = E.eventCtx;
	E.eventCtx = function () {
		boostEvents();
		const ctx = eventCtx.call(this);
		const w = this.weatherNow();
		ctx.weather = w;
		if (w) {
			ctx.rain = w.rain || !!this.cfg.debugRain;
			ctx.snow = w.snow; ctx.thunder = w.thunder; ctx.sunny = w.sunny;
			ctx.windy = w.windy; ctx.storm = w.storm; ctx.fog = w.fog;
			ctx.cold = w.cold; ctx.hot = w.hot; ctx.temp = w.temp;
		}
		return ctx;
	};

	// The weather events get likelier when the weather fits, rarer when not.
	// Wrapped lazily, so events from files loaded later are covered too.
	const BOOST = {
		sonne: function (b, ctx, w) {
			if (w.sunny) return Math.max(b, ctx.hour >= 8 && ctx.hour < 19 ? 1 : 0) * 3;
			return w.rain || w.snow || w.fog || w.overcast || !w.day ? b * 0.15 : b;
		},
		wetter: function (b, ctx, w) {
			return (w.thunder || w.storm) && this.findModule(/weather|wetter/i) ? Math.max(b, 4) : b;
		},
		gewitter: function (b, ctx, w) { return w.thunder ? b * 6 : w.sunny ? b * 0.3 : b; },
		schneemann: snowy,
		schneeflocke: snowy,
		eis: function (b, ctx, w) { return w.hot ? b * 3 : w.cold ? b * 0.2 : b; },
		laubhaufen: function (b, ctx, w) { return w.windy ? b * 2.5 : b; },
		sandburg: function (b, ctx, w) { return w.hot || w.sunny ? b * 1.6 : w.rain ? b * 0.2 : b; }
	};
	function snowy(b, ctx, w) {
		if (w.snow) return Math.max(b, 1.5) * 4;
		return b && w.temp > 6 ? b * 0.3 : b;
	}
	let boosted = false;
	function boostEvents() {
		if (boosted) return;
		boosted = true;
		Object.keys(BOOST).forEach(function (id) {
			const d = HE.findEvent(id);
			if (!d) return;
			const base = d.weight, fn = BOOST[id];
			d.weight = function (ctx) {
				const b = base ? base.call(this, ctx) : 1;
				return ctx && ctx.weather ? fn.call(this, b, ctx, ctx.weather) : b;
			};
		});
	}

	// Words for her weather complaint (event 16).
	E.weatherGripe = function () {
		const w = this.weatherNow();
		if (w && w.thunder) return ["Gewitter?!", "Donnerwetter!", "Grrr ... Donner."];
		if (w && w.storm) return ["Sturm?!", "Pfff. Wind.", "Zu windig."];
		if (w && w.snow) return ["Schnee?!", "Kalt. Nass. Nein."];
		return ["Regen?!", "Schon wieder Regen.", "Pfff."];
	};

	// ------------------------------------------------------ everyday life

	// Called by life() with the behavior weights; a = activity 0..1.
	E.weatherWeights = function (w, a) {
		const x = this.weatherNow();
		if (!x) return;
		if (x.cold) {
			w.sleep *= x.freezing ? 1.6 : 1.35; w.nap *= 1.3;
			w.zoomies *= 0.6; w.wander *= 0.85;
		}
		if (x.hot) {
			w.sleep *= 1.2; w.nap *= 1.5; w.zoomies *= 0.35;
			w.wander *= 0.7; w.explore *= 0.8; w.play *= 0.8;
			if (w.roll) w.roll *= 1.5; // belly up, it's warm
		}
		if (x.rain || x.snow || x.fog || x.overcast) { w.nap *= 1.25; w.sleep *= 1.15; }
		if (x.thunder) { w.zoomies *= 0.4; w.nap *= 0.7; w.sleep *= 0.8; }
		if (x.sunny) {
			const h = this.now().getHours();
			if (h >= 8 && h < 19) w.sunbathe = (0.6 + 1.6 * (1 - a)) * (x.hot ? 0.3 : x.cold ? 1.6 : 1);
		}
	};

	// How she lies down to sleep: tight curl in the cold, sprawled in the heat.
	E.sleepPoses = function () {
		const x = this.weatherNow();
		if (x && x.cold) return { curl: 6, sprawl: 0.2, loaf: 1 };
		if (x && x.hot) return { curl: 0.4, sprawl: 5, loaf: 0.4 };
		return { curl: 3, sprawl: 1.5, loaf: 0.7 };
	};

	// A warm patch of sunlight on the floor: she walks over, kneads a
	// little and stretches out in it with happy eyes.
	E.bSunbathe = function* () {
		const S = this.S, c = this.cat, H = this.H, self = this;
		const fr = this.surfRange(this.surfaces.floor);
		if (fr[1] - fr[0] < 40 * S) return;
		const x0 = rand(fr[0] + 16 * S, fr[1] - 16 * S);
		const tilt = chance(0.5) ? 1 : -1;
		const gen = this.brain;
		// the beam from the window and the bright spot where it lands
		const pw = Math.round(46 * S), ph = Math.round(9 * S);
		const spot = document.createElement("div");
		spot.className = "hildegard-beam";
		spot.style.width = pw + "px"; spot.style.height = ph + "px";
		spot.style.background = "radial-gradient(ellipse at center, rgba(255,226,150,0.34) 0%, rgba(255,226,150,0.18) 45%, rgba(255,226,150,0) 72%)";
		const sp = this.prop(spot, { x: x0, y: this.floorY + 4 * S, w: pw, h: ph, ax: pw / 2, ay: ph * 0.75, layer: "under", fadeIn: 3 });
		const bw = Math.round(24 * S), bh = Math.round(H * 0.9);
		const ray = document.createElement("div");
		ray.className = "hildegard-beam";
		ray.style.width = bw + "px"; ray.style.height = bh + "px";
		ray.style.background = "linear-gradient(to bottom, rgba(255,233,168,0) 0%, rgba(255,233,168,0.05) 45%, rgba(255,226,150,0.15) 100%)";
		ray.style.borderRadius = "0 0 50% 50% / 0 0 6% 6%";
		const rp = this.prop(ray, { x: x0, y: this.floorY + 3 * S, w: bw, h: bh, ax: bw / 2, ay: bh, layer: "under", fadeIn: 3 });
		rp.rot = -tilt * 16;
		// the sun moves on slowly; if she is interrupted it fades away
		const drift = tilt * rand(6, 12) * S / 240;
		const follow = function (p, dt) {
			p.x += drift * dt * this.cfg.timeScale;
			p.op = 0.85 + 0.15 * Math.sin(p.t * 0.4);
			if (!p.dying && (this.brain !== gen || this.pending)) this.killProp(p, 2);
		};
		sp.update = follow; rp.update = follow;
		const done = function () { self.killProp(sp, 3); self.killProp(rp, 3); };

		const ok = yield* this.goTo("floor", clamp(x0, fr[0], fr[1]), 11 * S);
		if (ok === false || c.surf !== "floor") { done(); return; }
		c.facing = chance(0.5) ? 1 : -1;
		yield* this.wait(rand(0.6, 1.2), "sitFront", { head: { eyes: "half" } }, "sit");
		if (chance(0.5)) yield* this.knead(rand(1.2, 2.5));
		yield* this.wait(rand(0.8, 1.4), "loaf", { head: { eyes: "half" } }, "sit");
		const lie = chance(0.75) ? "sprawl" : "loaf";
		const dur = rand(60, 180) * this.cfg.sleepiness;
		let e = 0, blink = rand(5, 10);
		while (e < dur && !this.wakeRequest) {
			const dt = yield;
			e += dt * this.cfg.timeScale;
			const eyes = (e % blink) < blink * 0.8 ? "happy" : "half";
			this.setPose(lie, { head: { eyes: lie === "sprawl" ? eyes : "half" } }, "relaxed");
			if (Math.abs(c.x - sp.x) > 16 * S) break; // the sun moved away
		}
		this.wakeRequest = false;
		done();
		yield* this.wait(rand(1, 2), "loaf", { head: { eyes: "half" } }, "sit");
		if (chance(0.6)) yield* this.stretch();
	};
})(window);

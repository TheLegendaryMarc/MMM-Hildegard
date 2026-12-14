/* MagicMirror² module: MMM-Hildegard
 * A pixel-art tuxedo cat that lives on your mirror.
 * MIT licensed.
 */
/* global Module, HildegardEngine */
Module.register("MMM-Hildegard", {
	defaults: {
		scale: 4,
		fps: 60,
		zIndex: 1000,
		colors: {},
		sleepiness: 1,
		energy: 1,
		timeScale: 1,
		debugHour: null,
		toyBox: true,
		toyBoxPosition: "bottom_right",
		toyBoxCollapsed: true,
		toyBoxAutoClose: 8000,
		autoToys: true,
		randomToys: true,
		randomToyInterval: [5, 20],
		randomToyTypes: ["ball", "mouse", "laser", "butterfly", "treat"],
		catTree: false,
		rod: true,
		rodLength: 110,
		rodLinger: 5,
		petting: true,
		climbModules: true,
		climbWalls: true,
		jumpHeight: null,
		jumpDistance: null,
		floorOffset: 0,
		ignoreModules: [],
		minPlatformWidth: null,
		showName: false,
		name: "Hildegard",
		smoothTransitions: true,
		feeding: false,
		bowlPosition: null,
		mealTimes: [7, 18],
		hungerHours: 8,
		rememberHunger: true,
		events: true,
		eventInterval: [120, 240],
		eventButton: true,
		eventList: null,
		eventsOff: [],
		seasonal: true,
		xmasTree: ["12-14", "01-06"],
		birthday: null,
		debugDate: null,
		furniture: true,
		furnitureItems: ["bed", "bowl", "fountain", "post", "tunnel", "grass"],
		furnitureMinutes: 5,
		furnitureMax: 3,
		furnitureShop: true,
		furnitureShopAutoClose: 20000,
		randomFurniture: true,
		randomFurnitureInterval: [30, 60],
		debug: false
	},

	getScripts: function () {
		return [this.file("hildegard/sprites.js"), this.file("hildegard/engine.js"), this.file("hildegard/feeding.js"), this.file("hildegard/roll.js"),
			this.file("hildegard/events.js"), this.file("hildegard/delivery.js"), this.file("hildegard/events-1.js"), this.file("hildegard/events-2.js"),
			this.file("hildegard/events-3.js"), this.file("hildegard/events-4.js"), this.file("hildegard/events-5.js"),
			this.file("hildegard/events-6.js"), this.file("hildegard/weather.js"), this.file("hildegard/dance.js"), this.file("hildegard/fart.js"),
			this.file("hildegard/furniture.js"), this.file("hildegard/shop.js")];
	},

	getStyles: function () {
		return [this.file("MMM-Hildegard.css")];
	},

	start: function () {
		this.engine = null;
	},

	// The cat lives in her own full-screen layer; the module box stays empty.
	getDom: function () {
		const wrapper = document.createElement("div");
		wrapper.className = "hildegard-anchor";
		return wrapper;
	},

	notificationReceived: function (notification, payload) {
		if (notification === "DOM_OBJECTS_CREATED" && !this.engine) {
			this.engine = new HildegardEngine(this.config, { selfId: this.identifier });
			this.engine.start();
			return;
		}
		if (this.engine) this.engine.notify(notification, payload);
	},

	suspend: function () {
		if (this.engine) this.engine.setVisible(false);
	},

	resume: function () {
		if (this.engine) this.engine.setVisible(true);
	}
});

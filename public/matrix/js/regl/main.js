import { makeFullScreenQuad, makePipeline } from "./utils.js";

import makeRain from "./rainPass.js";
import makeBloomPass from "./bloomPass.js";
import makePalettePass from "./palettePass.js";
import makeStripePass from "./stripePass.js";

const effects = {
	none: null,
	plain: makePalettePass,
	palette: makePalettePass,
	customStripes: makeStripePass,
	stripes: makeStripePass,
	pride: makeStripePass,
	transPride: makeStripePass,
	trans: makeStripePass,
};

const dimensions = { width: 1, height: 1 };

const loadJS = (src) =>
	new Promise((resolve, reject) => {
		const tag = document.createElement("script");
		tag.onload = resolve;
		tag.onerror = reject;
		tag.src = src;
		document.body.appendChild(tag);
	});

export default async (canvas, config) => {
	const scriptsToLoad = [loadJS("lib/regl.min.js")];
	if (config.volumetric) {
		scriptsToLoad.push(loadJS("lib/gl-matrix.js"));
	}
	await Promise.all(scriptsToLoad);

	const resize = () => {
		const devicePixelRatio = Math.min(window.devicePixelRatio ?? 1, 1.5);
		canvas.width = Math.ceil(canvas.clientWidth * devicePixelRatio * config.resolution);
		canvas.height = Math.ceil(canvas.clientHeight * devicePixelRatio * config.resolution);
	};
	window.onresize = resize;
	if (document.fullscreenEnabled || document.webkitFullscreenEnabled) {
		window.ondblclick = () => {
			if (document.fullscreenElement == null) {
				if (canvas.webkitRequestFullscreen != null) {
					canvas.webkitRequestFullscreen();
				} else {
					canvas.requestFullscreen();
				}
			} else {
				document.exitFullscreen();
			}
		};
	}
	resize();

	const extensions = ["OES_texture_half_float", "OES_texture_half_float_linear"];
	// These extensions are also needed, but Safari misreports that they are missing
	const optionalExtensions = ["EXT_color_buffer_half_float", "WEBGL_color_buffer_float", "OES_standard_derivatives"];

	switch (config.testFix) {
		case "fwidth_10_1_2022_A":
			extensions.push("OES_standard_derivatives");
			break;
		case "fwidth_10_1_2022_B":
			optionalExtensions.forEach((ext) => extensions.push(ext));
			extensions.length = 0;
			break;
	}

	const regl = createREGL({ canvas, pixelRatio: 1, extensions, optionalExtensions });

	// All this takes place in a full screen quad.
	const fullScreenQuad = makeFullScreenQuad(regl);
	const effectName = config.effect in effects ? config.effect : "palette";
	const context = { regl, config };
	const pipeline = makePipeline(context, [makeRain, makeBloomPass, effects[effectName]]);
	const screenUniforms = { tex: pipeline[pipeline.length - 1].outputs.primary };
	const drawToScreen = regl({ uniforms: screenUniforms });
	await Promise.all(pipeline.map((step) => step.ready));

	const targetFrameTimeMilliseconds = 1000 / config.fps;
	const startPaused = new URLSearchParams(window.location.search).get("paused") === "true";
	let isPaused = startPaused;
	let warmupFrames = 0;
	let last = NaN;

	window.addEventListener("message", (event) => {
		if (!event.data || typeof event.data !== "object") return;
		if (event.data.type === "matrix:resume") {
			isPaused = false;
			last = NaN;
		} else if (event.data.type === "matrix:pause") {
			isPaused = true;
		}
	});

	const tick = regl.frame(({ viewportWidth, viewportHeight }) => {
		if (document.hidden) {
			last = NaN;
			return;
		}

		// When preloaded behind the smoke intro, paint 3 frames so the green rain is
		// 100% ready and visible, then sleep at 0% CPU/GPU until resumed.
		if (isPaused && warmupFrames >= 3) {
			last = NaN;
			return;
		}

		if (config.once) {
			tick.cancel();
		}

		const now = regl.now() * 1000;

		if (isNaN(last)) {
			last = now - targetFrameTimeMilliseconds;
		}

		const shouldRender =
			warmupFrames < 3 ||
			config.fps >= 60 ||
			now - last >= targetFrameTimeMilliseconds ||
			config.once == true;

		if (!shouldRender) {
			return;
		}

		if (config.fps < 60) {
			last = now - ((now - last) % targetFrameTimeMilliseconds);
		} else {
			last = now;
		}

		if (dimensions.width !== viewportWidth || dimensions.height !== viewportHeight) {
			dimensions.width = viewportWidth;
			dimensions.height = viewportHeight;
			for (const step of pipeline) {
				step.setSize(viewportWidth, viewportHeight);
			}
		}
		fullScreenQuad(() => {
			for (const step of pipeline) {
				step.execute(true);
			}
			drawToScreen();
		});
		if (warmupFrames < 3) warmupFrames += 1;
	});
};

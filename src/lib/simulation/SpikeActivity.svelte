<script lang="ts">
	import type { SpikeSample } from '$lib/simulation/api.js';

	import { mode } from 'mode-watcher';

	interface Props {
		neuronPotentials?: null | number[];
		simulationTimeMs?: number;
		spikeSamples?: SpikeSample[];
	}

	let { neuronPotentials = null, simulationTimeMs = 0, spikeSamples = [] }: Props = $props();

	const SPIKE_WINDOW_MS = 1000;
	const SPIKE_ACTIVITY_BIN_MS = 5;
	const SPIKE_ACTIVITY_BIN_COUNT = Math.ceil(SPIKE_WINDOW_MS / SPIKE_ACTIVITY_BIN_MS); // 200
	const DEFAULT_NEURON_COUNT = 16;
	const MIN_HEIGHT = 160;
	const MAX_HEIGHT = 320;
	const VERTICAL_PADDING = 40;

	let canvasEl: HTMLCanvasElement | undefined = $state();
	let containerEl: HTMLDivElement | undefined = $state();
	let canvasHeight = $state(MIN_HEIGHT);

	let isDark = $derived(mode.current === 'dark');

	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	let spikeBins = new Map<number, Uint8Array>();
	let lastSpikeTimeMs: null | number = null;
	let latestSpikeBin: null | number = null;
	let spikeActivityNeuronCount = DEFAULT_NEURON_COUNT;
	let canvasWidth = 400;
	let dirty = true;
	let rafId: number | undefined;

	let bitmapCanvas: HTMLCanvasElement | null = null;
	let bitmapCtx: CanvasRenderingContext2D | null = null;
	let bitmapImgData: ImageData | null = null;

	function bufferSpikes(samples: SpikeSample[], timeMs: number, potentials: null | number[]) {
		if (!Number.isFinite(timeMs)) return;

		if (lastSpikeTimeMs !== null && timeMs < lastSpikeTimeMs - 50) {
			resetSpikeHistory(false);
		}

		const potentialsCount = Array.isArray(potentials) ? potentials.length : 0;
		let highestFiredIndex = -1;
		for (const sample of samples) {
			if (sample?.neuronIndices) {
				for (const idx of sample.neuronIndices) {
					if (Number.isInteger(idx) && idx >= 0) {
						highestFiredIndex = Math.max(highestFiredIndex, idx);
					}
				}
			}
		}

		const nextNeuronCount =
			potentialsCount > 0
				? potentialsCount
				: Math.max(spikeActivityNeuronCount, highestFiredIndex + 1, DEFAULT_NEURON_COUNT);

		if (nextNeuronCount !== spikeActivityNeuronCount) {
			spikeActivityNeuronCount = nextNeuronCount;
			spikeBins.clear();
			updateHeight();
		}

		const latestBinId = Math.floor(timeMs / SPIKE_ACTIVITY_BIN_MS);
		if (latestSpikeBin !== null && latestBinId < latestSpikeBin - 10) {
			resetSpikeHistory(false);
		}

		const oldestVisibleBin = latestBinId - SPIKE_ACTIVITY_BIN_COUNT + 1;

		for (const sample of samples) {
			const sampleTimeMs = Number(sample?.simulationTimeMs);
			const neuronIndices = sample?.neuronIndices;
			if (!Number.isFinite(sampleTimeMs) || !neuronIndices || neuronIndices.length === 0) continue;

			const binId = Math.floor(sampleTimeMs / SPIKE_ACTIVITY_BIN_MS);
			if (binId < oldestVisibleBin || binId > latestBinId) continue;

			let occupied = spikeBins.get(binId);
			if (!occupied) {
				occupied = new Uint8Array(spikeActivityNeuronCount);
				spikeBins.set(binId, occupied);
			}

			for (const idx of neuronIndices) {
				if (Number.isInteger(idx) && idx >= 0 && idx < spikeActivityNeuronCount) {
					occupied[idx] = 1;
				}
			}
		}

		lastSpikeTimeMs = timeMs;
		latestSpikeBin = latestBinId;

		for (const existingBin of spikeBins.keys()) {
			if (existingBin < oldestVisibleBin) {
				spikeBins.delete(existingBin);
			}
		}

		dirty = true;
	}

	function draw() {
		if (!canvasEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;

		const width = canvasWidth;
		const height = canvasHeight;
		canvasEl.width = width;
		canvasEl.height = height;

		const plot = {
			bottom: height - 24,
			left: 42,
			right: width - 8,
			top: 8
		};
		const plotWidth = Math.max(10, plot.right - plot.left);
		const plotHeight = Math.max(10, plot.bottom - plot.top);

		ctx.clearRect(0, 0, width, height);
		ctx.fillStyle = isDark ? '#171717' : '#ffffff';
		ctx.fillRect(0, 0, width, height);
		ctx.font = '9px "JetBrains Mono Variable", monospace';
		ctx.lineWidth = 1;

		ctx.textAlign = 'center';
		ctx.textBaseline = 'top';
		for (let tick = 0; tick <= 4; tick++) {
			const x = plot.left + (tick / 4) * plotWidth;
			const ageMs = SPIKE_WINDOW_MS - (tick / 4) * SPIKE_WINDOW_MS;

			ctx.strokeStyle = isDark
				? tick === 4
					? 'rgba(255, 255, 255, 0.25)'
					: 'rgba(255, 255, 255, 0.05)'
				: tick === 4
					? 'rgba(0, 0, 0, 0.25)'
					: 'rgba(0, 0, 0, 0.05)';
			ctx.beginPath();
			ctx.moveTo(Math.round(x) + 0.5, plot.top);
			ctx.lineTo(Math.round(x) + 0.5, plot.bottom);
			ctx.stroke();

			ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
			ctx.fillText(ageMs === 0 ? '0' : `-${Math.round(ageMs)}`, x, plot.bottom + 4);
		}

		const labelStep = Math.max(1, Math.ceil(spikeActivityNeuronCount / 5));
		ctx.textAlign = 'right';
		ctx.textBaseline = 'middle';
		for (let index = 0; index < spikeActivityNeuronCount; index += labelStep) {
			const y = neuronY(index, plot.top, plotHeight);
			ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)';
			ctx.beginPath();
			ctx.moveTo(plot.left, Math.round(y) + 0.5);
			ctx.lineTo(plot.right, Math.round(y) + 0.5);
			ctx.stroke();

			ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
			ctx.fillText(`N${index}`, plot.left - 4, y);
		}

		const lastIndex = spikeActivityNeuronCount - 1;
		if (lastIndex >= 0 && lastIndex % labelStep !== 0) {
			const y = neuronY(lastIndex, plot.top, plotHeight);
			ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
			ctx.fillText(`N${lastIndex}`, plot.left - 4, y);
		}

		ctx.save();
		ctx.translate(8, plot.top + plotHeight / 2);
		ctx.rotate(-Math.PI / 2);
		ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'top';
		ctx.fillText('NEURON', 0, 0);
		ctx.restore();

		ctx.save();
		ctx.beginPath();
		ctx.rect(plot.left, plot.top, plotWidth, plotHeight);
		ctx.clip();
		drawBitmap(plot.left, plot.top, plotWidth, plotHeight, ctx);
		ctx.restore();

		ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
		ctx.textAlign = 'right';
		ctx.textBaseline = 'bottom';
		ctx.fillText('TIME [ms]', plot.right, height - 2);
	}

	function drawBitmap(
		x: number,
		y: number,
		width: number,
		height: number,
		ctx: CanvasRenderingContext2D
	) {
		const bitmapHeight = Math.max(1, spikeActivityNeuronCount);

		if (
			!bitmapCanvas ||
			bitmapCanvas.width !== SPIKE_ACTIVITY_BIN_COUNT ||
			bitmapCanvas.height !== bitmapHeight ||
			!bitmapImgData
		) {
			bitmapCanvas = document.createElement('canvas');
			bitmapCanvas.width = SPIKE_ACTIVITY_BIN_COUNT;
			bitmapCanvas.height = bitmapHeight;
			bitmapCtx = bitmapCanvas.getContext('2d');
			bitmapImgData = bitmapCtx
				? bitmapCtx.createImageData(SPIKE_ACTIVITY_BIN_COUNT, bitmapHeight)
				: null;
		}

		if (!bitmapImgData || !bitmapCtx) return;

		const pixels = bitmapImgData.data;
		pixels.fill(0);

		const r = isDark ? 16 : 5;
		const g = isDark ? 185 : 150;
		const b = isDark ? 129 : 105;

		if (latestSpikeBin !== null) {
			for (const [binId, occupiedNeurons] of spikeBins) {
				const ageInBins = latestSpikeBin - binId;
				const column = SPIKE_ACTIVITY_BIN_COUNT - 1 - ageInBins;
				if (column < 0 || column >= SPIKE_ACTIVITY_BIN_COUNT) continue;

				const maxN = Math.min(occupiedNeurons.length, bitmapHeight);
				for (let neuronIndex = 0; neuronIndex < maxN; neuronIndex++) {
					if (occupiedNeurons[neuronIndex] === 0) continue;

					const pixelIndex = (neuronIndex * SPIKE_ACTIVITY_BIN_COUNT + column) * 4;
					pixels[pixelIndex] = r;
					pixels[pixelIndex + 1] = g;
					pixels[pixelIndex + 2] = b;
					pixels[pixelIndex + 3] = 255;
				}
			}
		}

		bitmapCtx.putImageData(bitmapImgData, 0, 0);
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(bitmapCanvas, x, y, width, height);
	}

	function loop() {
		if (dirty) {
			dirty = false;
			draw();
		}
		rafId = requestAnimationFrame(loop);
	}

	function neuronY(index: number, plotTop: number, plotHeight: number): number {
		return plotTop + ((index + 0.5) / Math.max(1, spikeActivityNeuronCount)) * plotHeight;
	}

	function resetSpikeHistory(resetNeuronCount: boolean) {
		spikeBins.clear();
		lastSpikeTimeMs = null;
		latestSpikeBin = null;
		dirty = true;
		if (resetNeuronCount) {
			spikeActivityNeuronCount = DEFAULT_NEURON_COUNT;
			updateHeight();
		}
	}

	function updateHeight() {
		const desired = VERTICAL_PADDING + spikeActivityNeuronCount * 2.2;
		const h = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(desired)));
		if (h !== canvasHeight) {
			canvasHeight = h;
		}
	}

	$effect(() => {
		rafId = requestAnimationFrame(loop);
		return () => {
			if (rafId !== undefined) cancelAnimationFrame(rafId);
		};
	});

	$effect(() => {
		const samples = spikeSamples;
		const time = simulationTimeMs;
		const potentials = neuronPotentials;
		void isDark;
		bufferSpikes(samples, time, potentials);
	});

	$effect(() => {
		if (!containerEl) return;

		const observer = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const cr = entry.contentRect;
				if (cr.width > 0) {
					canvasWidth = Math.round(cr.width);
					dirty = true;
				}
			}
		});

		observer.observe(containerEl);
		return () => observer.disconnect();
	});
</script>

<div
	bind:this={containerEl}
	class="w-full overflow-hidden rounded-none border border-border bg-card"
>
	<canvas bind:this={canvasEl} style="height: {canvasHeight}px;" class="block w-full"></canvas>
</div>

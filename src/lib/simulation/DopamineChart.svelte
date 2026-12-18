<script lang="ts">
	import { mode } from 'mode-watcher';

	let {
		dopamineBaseLevel = 0,
		dopamineLevel = 0,
		simulationTimeMs = 0
	}: {
		dopamineBaseLevel: number;
		dopamineLevel: number;
		simulationTimeMs?: number;
	} = $props();

	const BUFFER_SIZE = 200;
	const PADDING_FACTOR = 0.15;

	let canvas: HTMLCanvasElement | undefined = $state();
	let containerDiv: HTMLDivElement | undefined = $state();

	let isDark = $derived(mode.current === 'dark');

	const buffer: number[] = [];
	let w = 300;
	let h = 120;

	function draw() {
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const dpr = window.devicePixelRatio || 1;
		canvas.width = w * dpr;
		canvas.height = h * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

		ctx.fillStyle = isDark ? '#171717' : '#ffffff';
		ctx.fillRect(0, 0, w, h);

		const baseline = dopamineBaseLevel;

		let minVal = baseline;
		let maxVal = baseline;

		for (const v of buffer) {
			if (v < minVal) minVal = v;
			if (v > maxVal) maxVal = v;
		}

		const range = maxVal - minVal || 1;
		const padding = range * PADDING_FACTOR;
		const yMin = minVal - padding;
		const yMax = maxVal + padding;
		const yRange = yMax - yMin || 1;

		const marginLeft = 38;
		const marginRight = 8;
		const marginTop = 8;
		const marginBottom = 20;
		const chartW = Math.max(10, w - marginLeft - marginRight);
		const chartH = Math.max(10, h - marginTop - marginBottom);

		const toX = (i: number) => marginLeft + (i / Math.max(1, BUFFER_SIZE - 1)) * chartW;
		const toY = (v: number) => marginTop + chartH - ((v - yMin) / yRange) * chartH;

		ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
		ctx.lineWidth = 1;

		const gridRows = 3;
		for (let i = 0; i <= gridRows; i++) {
			const y = marginTop + (i / gridRows) * chartH;
			ctx.beginPath();
			ctx.moveTo(marginLeft, y);
			ctx.lineTo(w - marginRight, y);
			ctx.stroke();
		}

		const gridCols = 6;
		for (let i = 0; i <= gridCols; i++) {
			const x = marginLeft + (i / gridCols) * chartW;
			ctx.beginPath();
			ctx.moveTo(x, marginTop);
			ctx.lineTo(x, marginTop + chartH);
			ctx.stroke();
		}

		const baselineY = toY(baseline);
		if (baselineY >= marginTop && baselineY <= marginTop + chartH) {
			ctx.strokeStyle = isDark ? 'rgba(248, 113, 113, 0.55)' : 'rgba(220, 38, 38, 0.45)';
			ctx.lineWidth = 1;
			ctx.setLineDash([4, 3]);
			ctx.beginPath();
			ctx.moveTo(marginLeft, baselineY);
			ctx.lineTo(w - marginRight, baselineY);
			ctx.stroke();
			ctx.setLineDash([]);

			ctx.fillStyle = isDark ? '#f87171' : '#dc2626';
			ctx.font = '9px "JetBrains Mono Variable", monospace';
			ctx.textAlign = 'left';
			ctx.textBaseline = 'bottom';
			ctx.fillText('BASE', marginLeft + 2, baselineY - 2);
		}

		if (buffer.length > 1) {
			const offset = BUFFER_SIZE - buffer.length;

			ctx.strokeStyle = isDark ? '#10b981' : '#059669';
			ctx.lineWidth = 1.5;
			ctx.lineJoin = 'round';
			ctx.lineCap = 'round';
			ctx.beginPath();
			ctx.moveTo(toX(offset), toY(buffer[0]));
			for (let i = 1; i < buffer.length; i++) {
				ctx.lineTo(toX(offset + i), toY(buffer[i]));
			}
			ctx.stroke();
		}

		ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
		ctx.font = '9px "JetBrains Mono Variable", monospace';
		ctx.textAlign = 'right';
		ctx.textBaseline = 'middle';

		for (let i = 0; i <= gridRows; i++) {
			const y = marginTop + (i / gridRows) * chartH;
			const val = yMax - (i / gridRows) * yRange;
			ctx.fillText(val.toFixed(2), marginLeft - 4, y);
		}

		ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
		ctx.font = '9px "JetBrains Mono Variable", monospace';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'bottom';
		ctx.fillText('DOPAMINE LEVEL', w / 2, h - 2);

		if (buffer.length > 0) {
			const current = buffer[buffer.length - 1];
			ctx.fillStyle = isDark ? '#10b981' : '#059669';
			ctx.font = 'bold 10px "JetBrains Mono Variable", monospace';
			ctx.textAlign = 'right';
			ctx.textBaseline = 'top';
			ctx.fillText(current.toFixed(4), w - marginRight, marginTop);
		}
	}

	$effect(() => {
		const val = dopamineLevel;
		void dopamineBaseLevel;
		void isDark;
		void simulationTimeMs;
		buffer.push(val);
		if (buffer.length > BUFFER_SIZE) {
			buffer.splice(0, buffer.length - BUFFER_SIZE);
		}
		draw();
	});

	$effect(() => {
		if (!containerDiv) return;

		const observer = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const rect = entry.contentRect;
				if (rect.width > 0 && rect.height > 0) {
					w = rect.width;
					h = rect.height;
					draw();
				}
			}
		});

		observer.observe(containerDiv);
		return () => observer.disconnect();
	});
</script>

<div
	bind:this={containerDiv}
	class="h-30 w-full overflow-hidden rounded-none border border-border bg-card"
>
	<canvas bind:this={canvas} style="width: 100%; height: 100%; display: block;"></canvas>
</div>

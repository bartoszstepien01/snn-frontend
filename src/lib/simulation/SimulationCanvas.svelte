<script lang="ts">
	import type { SimulationObjectState, SimulationState } from '$lib/simulation/api.js';

	import { mode } from 'mode-watcher';

	const DEFAULT_WORLD_W = 1000;
	const DEFAULT_WORLD_H = 800;

	let { simulationState }: { simulationState: null | SimulationState } = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let container: HTMLDivElement | undefined = $state();

	let isDark = $derived(mode.current === 'dark');

	$effect(() => {
		if (!container || !canvas) return;

		const ro = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const { height, width } = entry.contentRect;
				if (width > 0 && height > 0) {
					const dpr = window.devicePixelRatio || 1;
					canvas!.width = Math.round(width * dpr);
					canvas!.height = Math.round(height * dpr);
					draw();
				}
			}
		});
		ro.observe(container);

		return () => ro.disconnect();
	});

	$effect(() => {
		void simulationState;
		void isDark;
		draw();
	});

	function draw() {
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const cw = canvas.width;
		const ch = canvas.height;
		if (cw === 0 || ch === 0) return;

		ctx.clearRect(0, 0, cw, ch);

		ctx.fillStyle = isDark ? '#0c0c0c' : '#f5f5f5';
		ctx.fillRect(0, 0, cw, ch);

		const worldW = simulationState?.worldWidth ?? DEFAULT_WORLD_W;
		const worldH = simulationState?.worldHeight ?? DEFAULT_WORLD_H;

		const scale = Math.min(cw / worldW, ch / worldH);
		const viewW = worldW * scale;
		const viewH = worldH * scale;
		const offsetX = (cw - viewW) / 2;
		const offsetY = (ch - viewH) / 2;

		ctx.save();
		ctx.fillStyle = isDark ? '#171717' : '#ffffff';
		ctx.fillRect(offsetX, offsetY, viewW, viewH);

		ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)';
		ctx.lineWidth = 1;
		const gridStep = 50 * scale;
		for (let x = offsetX + gridStep; x < offsetX + viewW; x += gridStep) {
			ctx.beginPath();
			ctx.moveTo(x, offsetY);
			ctx.lineTo(x, offsetY + viewH);
			ctx.stroke();
		}
		for (let y = offsetY + gridStep; y < offsetY + viewH; y += gridStep) {
			ctx.beginPath();
			ctx.moveTo(offsetX, y);
			ctx.lineTo(offsetX + viewW, y);
			ctx.stroke();
		}

		ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.10)';
		ctx.lineWidth = 1;
		ctx.strokeRect(offsetX, offsetY, viewW, viewH);
		ctx.restore();

		if (!simulationState) {
			ctx.fillStyle = isDark ? '#737373' : '#a3a3a3';
			ctx.font = '12px "JetBrains Mono Variable", monospace';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText('WAITING FOR SIMULATION STREAM…', cw / 2, ch / 2);
			return;
		}

		ctx.save();
		ctx.beginPath();
		ctx.rect(offsetX, offsetY, viewW, viewH);
		ctx.clip();

		const objects = simulationState.objects ?? [];
		for (const obj of objects) {
			if (obj.kind === 'CONTAINER') continue;
			forToroidalCopies(obj.x, obj.y, worldW, worldH, offsetX, offsetY, scale, (px, py) => {
				drawObject(ctx, obj, px, py, scale);
			});
		}
		for (const obj of objects) {
			if (obj.kind !== 'CONTAINER') continue;
			forToroidalCopies(obj.x, obj.y, worldW, worldH, offsetX, offsetY, scale, (px, py) => {
				drawObject(ctx, obj, px, py, scale);
			});
		}

		if (simulationState.agent) {
			const a = simulationState.agent;
			forToroidalCopies(a.x, a.y, worldW, worldH, offsetX, offsetY, scale, (px, py) => {
				drawAgent(ctx, px, py, a.angle, scale);
			});
		}

		ctx.restore();
	}

	function drawAgent(
		ctx: CanvasRenderingContext2D,
		px: number,
		py: number,
		angle: number,
		scale: number
	) {
		ctx.save();
		ctx.translate(px, py);
		ctx.rotate(angle);
		ctx.scale(scale, scale);

		const visionRadius = 250;
		const fov = 120 * (Math.PI / 180);

		ctx.save();
		ctx.beginPath();
		ctx.moveTo(14, 0);
		ctx.arc(14, 0, visionRadius, -fov / 2, fov / 2);
		ctx.closePath();

		const gradient = ctx.createRadialGradient(14, 0, 0, 14, 0, visionRadius);
		if (isDark) {
			gradient.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
			gradient.addColorStop(0.5, 'rgba(245, 158, 11, 0.04)');
			gradient.addColorStop(1, 'rgba(245, 158, 11, 0)');
		} else {
			gradient.addColorStop(0, 'rgba(217, 119, 6, 0.12)');
			gradient.addColorStop(0.5, 'rgba(217, 119, 6, 0.03)');
			gradient.addColorStop(1, 'rgba(217, 119, 6, 0)');
		}
		ctx.fillStyle = gradient;
		ctx.fill();
		ctx.restore();

		ctx.save();
		ctx.fillStyle = isDark ? '#262626' : '#ffffff';
		ctx.strokeStyle = isDark ? '#d4d4d4' : '#171717';
		ctx.lineWidth = 1.5;

		ctx.save();
		ctx.translate(4, -9.5);
		ctx.rotate(-0.35);
		ctx.beginPath();
		ctx.ellipse(0, 0, 3.5, 4.5, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
		ctx.restore();

		ctx.save();
		ctx.translate(4, 9.5);
		ctx.rotate(0.35);
		ctx.beginPath();
		ctx.ellipse(0, 0, 3.5, 4.5, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
		ctx.restore();
		ctx.restore();

		ctx.save();
		ctx.beginPath();
		ctx.moveTo(16, 0); // nose apex
		ctx.bezierCurveTo(11, -7, 0, -9, -11, -7);
		ctx.bezierCurveTo(-15, -4, -15, 4, -11, 7);
		ctx.bezierCurveTo(0, 9, 11, 7, 16, 0);
		ctx.closePath();

		ctx.fillStyle = isDark ? '#262626' : '#ffffff';
		ctx.fill();
		ctx.strokeStyle = isDark ? '#d4d4d4' : '#171717';
		ctx.lineWidth = 1.5;
		ctx.stroke();

		ctx.fillStyle = isDark ? '#d4d4d4' : '#171717';
		ctx.beginPath();
		ctx.arc(9, -3.5, 1.25, 0, Math.PI * 2);
		ctx.arc(9, 3.5, 1.25, 0, Math.PI * 2);
		ctx.fill();

		ctx.fillStyle = isDark ? '#10b981' : '#059669';
		ctx.beginPath();
		ctx.arc(-1, 0, 2, 0, Math.PI * 2);
		ctx.fill();

		ctx.restore();
		ctx.restore();
	}

	function drawCircleShell(
		ctx: CanvasRenderingContext2D,
		px: number,
		py: number,
		r: number,
		scale: number,
		fillStyle: string,
		strokeStyle: string,
		dashed: boolean
	) {
		ctx.fillStyle = fillStyle;
		ctx.beginPath();
		ctx.arc(px, py, r, 0, Math.PI * 2);
		ctx.fill();

		ctx.strokeStyle = strokeStyle;
		ctx.lineWidth = Math.max(1, 1.5 * scale);
		ctx.setLineDash(dashed ? [3 * scale, 3 * scale] : []);
		ctx.beginPath();
		ctx.arc(px, py, r, 0, Math.PI * 2);
		ctx.stroke();
		ctx.setLineDash([]);
	}

	function drawContainer(
		ctx: CanvasRenderingContext2D,
		px: number,
		py: number,
		r: number,
		scale: number,
		hidden: boolean
	) {
		ctx.fillStyle = isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.07)';
		ctx.beginPath();
		ctx.arc(px, py, r, 0, Math.PI * 2);
		ctx.fill();

		ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.75)' : 'rgba(2, 132, 199, 0.75)';
		ctx.lineWidth = Math.max(1.25, 1.75 * scale);
		ctx.setLineDash([6 * scale, 4 * scale]);
		ctx.beginPath();
		ctx.arc(px, py, r, 0, Math.PI * 2);
		ctx.stroke();
		ctx.setLineDash([]);

		if (!hidden) {
			ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(2, 132, 199, 0.25)';
			ctx.lineWidth = Math.max(0.75, 1 * scale);
			ctx.beginPath();
			ctx.arc(px, py, Math.max(1, r - 3 * scale), 0, Math.PI * 2);
			ctx.stroke();
		}
	}

	function drawFood(
		ctx: CanvasRenderingContext2D,
		px: number,
		py: number,
		r: number,
		scale: number,
		hidden: boolean
	) {
		drawCircleShell(
			ctx,
			px,
			py,
			r,
			scale,
			isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(5, 150, 105, 0.15)',
			isDark ? 'rgba(16, 185, 129, 0.7)' : 'rgba(5, 150, 105, 0.7)',
			hidden
		);

		ctx.fillStyle = isDark ? '#10b981' : '#059669';
		ctx.beginPath();
		ctx.arc(px, py, Math.max(2.5, Math.min(r * 0.26, 5.5 * scale)), 0, Math.PI * 2);
		ctx.fill();
	}

	function drawObject(
		ctx: CanvasRenderingContext2D,
		obj: SimulationObjectState,
		px: number,
		py: number,
		scale: number
	) {
		const r = Math.max(3, (obj.radius > 0 ? obj.radius : 15) * scale);
		const hidden = obj.visible === false;
		ctx.save();
		if (hidden) {
			ctx.globalAlpha = 0.45;
		}
		if (obj.kind === 'FOOD') {
			drawFood(ctx, px, py, r, scale, hidden);
		} else if (obj.kind === 'POISON') {
			drawPoison(ctx, px, py, r, scale, hidden);
		} else if (obj.kind === 'CONTAINER') {
			drawContainer(ctx, px, py, r, scale, hidden);
		} else {
			drawUnknownObject(ctx, px, py, r, scale);
		}
		ctx.restore();
	}

	function drawPoison(
		ctx: CanvasRenderingContext2D,
		px: number,
		py: number,
		r: number,
		scale: number,
		hidden: boolean
	) {
		drawCircleShell(
			ctx,
			px,
			py,
			r,
			scale,
			isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(220, 38, 38, 0.14)',
			isDark ? 'rgba(248, 113, 113, 0.75)' : 'rgba(220, 38, 38, 0.75)',
			hidden
		);

		const arm = Math.max(3, Math.min(r * 0.25, 5.5 * scale));
		ctx.strokeStyle = isDark ? '#f87171' : '#dc2626';
		ctx.lineWidth = Math.max(1.25, 1.75 * scale);
		ctx.lineCap = 'round';
		ctx.beginPath();
		ctx.moveTo(px - arm, py - arm);
		ctx.lineTo(px + arm, py + arm);
		ctx.moveTo(px + arm, py - arm);
		ctx.lineTo(px - arm, py + arm);
		ctx.stroke();
	}

	function drawUnknownObject(
		ctx: CanvasRenderingContext2D,
		px: number,
		py: number,
		r: number,
		scale: number
	) {
		drawCircleShell(
			ctx,
			px,
			py,
			r,
			scale,
			isDark ? 'rgba(168, 85, 247, 0.16)' : 'rgba(147, 51, 234, 0.14)',
			isDark ? 'rgba(192, 132, 252, 0.75)' : 'rgba(147, 51, 234, 0.75)',
			true
		);
	}

	function forToroidalCopies(
		wx: number,
		wy: number,
		worldW: number,
		worldH: number,
		offsetX: number,
		offsetY: number,
		scale: number,
		fn: (px: number, py: number) => void
	) {
		const offsets = [-1, 0, 1];
		for (const dx of offsets) {
			for (const dy of offsets) {
				const px = offsetX + (wx + dx * worldW) * scale;
				const py = offsetY + (wy + dy * worldH) * scale;
				const margin = 260 * scale;
				if (
					px >= offsetX - margin &&
					px <= offsetX + worldW * scale + margin &&
					py >= offsetY - margin &&
					py <= offsetY + worldH * scale + margin
				) {
					fn(px, py);
				}
			}
		}
	}
</script>

<div bind:this={container} class="relative h-full w-full overflow-hidden">
	<canvas bind:this={canvas} class="block h-full w-full"></canvas>
	<div
		class="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-3 border border-border bg-background/85 px-2.5 py-1.5 text-[10px] text-muted-foreground backdrop-blur-sm"
	>
		<span class="flex items-center gap-1.5">
			<span
				class="inline-flex size-3 items-center justify-center rounded-full border border-emerald-500/80 bg-emerald-500/20"
			>
				<span class="size-1.5 rounded-full bg-emerald-500"></span>
			</span>
			Food
		</span>
		<span class="flex items-center gap-1.5">
			<span
				class="inline-flex size-3 items-center justify-center rounded-full border border-red-500/80 bg-red-500/20 text-[8px] leading-none font-bold text-red-500"
			>
				×
			</span>
			Poison
		</span>
		<span class="flex items-center gap-1.5">
			<span
				class="inline-block size-3 rounded-full border border-dashed border-sky-400/90 bg-sky-400/10"
			></span>
			Container
		</span>
		<span class="flex items-center gap-1.5 opacity-60">
			<span
				class="inline-block size-3 rounded-full border border-dashed border-emerald-500/70 bg-emerald-500/15"
			></span>
			Hidden
		</span>
	</div>
</div>

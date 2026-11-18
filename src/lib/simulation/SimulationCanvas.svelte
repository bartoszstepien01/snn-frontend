<script lang="ts">
	import type { SimulationState } from '$lib/simulation/api.js';

	import { mode } from 'mode-watcher';

	const WORLD_W = 1000;
	const WORLD_H = 800;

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

		const scale = Math.min(cw / WORLD_W, ch / WORLD_H);
		const viewW = WORLD_W * scale;
		const viewH = WORLD_H * scale;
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

		if (simulationState.food) {
			for (const food of simulationState.food) {
				forToroidalCopies(food.x, food.y, offsetX, offsetY, scale, (px, py) => {
					drawFood(ctx, px, py, scale);
				});
			}
		}

		if (simulationState.agent) {
			const a = simulationState.agent;
			forToroidalCopies(a.x, a.y, offsetX, offsetY, scale, (px, py) => {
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

	function drawFood(ctx: CanvasRenderingContext2D, px: number, py: number, scale: number) {
		const r = Math.max(2.5, 5 * scale);
		ctx.save();
		ctx.fillStyle = isDark ? '#10b981' : '#059669';
		ctx.beginPath();
		ctx.arc(px, py, r, 0, Math.PI * 2);
		ctx.fill();

		ctx.strokeStyle = isDark ? 'rgba(16, 185, 129, 0.3)' : 'rgba(5, 150, 105, 0.25)';
		ctx.lineWidth = 1.5 * scale;
		ctx.beginPath();
		ctx.arc(px, py, r + 2 * scale, 0, Math.PI * 2);
		ctx.stroke();
		ctx.restore();
	}

	function forToroidalCopies(
		wx: number,
		wy: number,
		offsetX: number,
		offsetY: number,
		scale: number,
		fn: (px: number, py: number) => void
	) {
		const offsets = [-1, 0, 1];
		for (const dx of offsets) {
			for (const dy of offsets) {
				const px = offsetX + (wx + dx * WORLD_W) * scale;
				const py = offsetY + (wy + dy * WORLD_H) * scale;
				const margin = 260 * scale;
				if (
					px >= offsetX - margin &&
					px <= offsetX + WORLD_W * scale + margin &&
					py >= offsetY - margin &&
					py <= offsetY + WORLD_H * scale + margin
				) {
					fn(px, py);
				}
			}
		}
	}
</script>

<div bind:this={container} class="relative h-full w-full overflow-hidden">
	<canvas bind:this={canvas} class="block h-full w-full"></canvas>
</div>

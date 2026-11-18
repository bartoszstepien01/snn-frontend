<script lang="ts">
	import { resolve } from '$app/paths';
	import * as ButtonGroup from '$lib/components/ui/button-group/index.js';
	import { Button, buttonVariants } from '$lib/components/ui/button/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import * as Resizable from '$lib/components/ui/resizable/index.js';
	import { Slider } from '$lib/components/ui/slider/index.js';
	import {
		type AgentState,
		type FoodState,
		reloadSimulation,
		setSpeed,
		type SimulationState,
		startSimulation,
		stopSimulation,
		subscribeToStream
	} from '$lib/simulation/api.js';
	import DopamineChart from '$lib/simulation/DopamineChart.svelte';
	import SimulationCanvas from '$lib/simulation/SimulationCanvas.svelte';
	import SpikeActivity from '$lib/simulation/SpikeActivity.svelte';
	import { cn } from '$lib/utils.js';
	import Activity from '@lucide/svelte/icons/activity';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Brain from '@lucide/svelte/icons/brain';
	import Clock from '@lucide/svelte/icons/clock';
	import Compass from '@lucide/svelte/icons/compass';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import SunIcon from '@lucide/svelte/icons/sun';
	import Utensils from '@lucide/svelte/icons/utensils';
	import Zap from '@lucide/svelte/icons/zap';
	import { mode, toggleMode } from 'mode-watcher';
	import { onDestroy } from 'svelte';
	import { toast } from 'svelte-sonner';

	let isRunning = $state(false);
	let isConnecting = $state(false);
	let speed = $state(1.0);
	let latestState = $state<null | SimulationState>(null);
	let foodEatenCount = $state(0);
	let connectionError = $state<null | string>(null);

	let lastSimTime = 0;
	let prevFoods: FoodState[] = [];
	let prevAgent: AgentState | null = null;
	let unsubscribeStream: (() => void) | null = null;

	function handleNewState(state: SimulationState) {
		connectionError = null;
		isConnecting = false;

		if (state.simulationTimeMs < lastSimTime - 50) {
			foodEatenCount = 0;
			prevFoods = [];
			prevAgent = null;
		}
		lastSimTime = state.simulationTimeMs;

		const backendFoodEaten = (state as unknown as { foodEatenCount?: number }).foodEatenCount;
		if (typeof backendFoodEaten === 'number') {
			foodEatenCount = backendFoodEaten;
		} else if (prevFoods.length > 0 && prevAgent) {
			const EAT_RADIUS = 30.0;
			for (const pf of prevFoods) {
				const dx = wrapDelta(pf.x - prevAgent.x, 1000);
				const dy = wrapDelta(pf.y - prevAgent.y, 800);
				if (dx * dx + dy * dy <= EAT_RADIUS * EAT_RADIUS) {
					const stillExists = state.food.some(
						(cf) => Math.abs(cf.x - pf.x) < 0.1 && Math.abs(cf.y - pf.y) < 0.1
					);
					if (!stillExists) {
						foodEatenCount++;
					}
				}
			}
		}

		prevFoods = state.food ? [...state.food] : [];
		prevAgent = state.agent ? { ...state.agent } : null;
		latestState = state;
	}

	async function handleReset() {
		try {
			await reloadSimulation();
			foodEatenCount = 0;
			lastSimTime = 0;
			prevFoods = [];
			prevAgent = null;
			latestState = null;
			toast.success('Simulation reloaded');
		} catch (err) {
			console.error('Failed to reload simulation:', err);
			toast.error('Failed to reload simulation');
		}
	}

	function handleSpeedChange(newSpeed: number) {
		speed = newSpeed;
		setSpeed(newSpeed).catch((err) => {
			console.error('Failed to set speed:', err);
		});
	}

	async function handleStart() {
		try {
			isConnecting = true;
			connectionError = null;
			await startSimulation();
			isRunning = true;

			if (unsubscribeStream) unsubscribeStream();
			unsubscribeStream = subscribeToStream(
				(state) => {
					handleNewState(state);
				},
				(err) => {
					console.error('SSE Stream error:', err);
					connectionError = 'Stream connection interrupted';
				}
			);
			toast.success('Simulation started');
		} catch (err) {
			isConnecting = false;
			isRunning = false;
			connectionError = 'Backend unavailable (:8080)';
			toast.error(connectionError);
			console.error(err);
		}
	}

	async function handleStop() {
		try {
			await stopSimulation();
		} catch (err) {
			console.error('Failed to stop simulation:', err);
		} finally {
			if (unsubscribeStream) {
				unsubscribeStream();
				unsubscribeStream = null;
			}
			isRunning = false;
			isConnecting = false;
			toast.info('Simulation paused');
		}
	}

	async function togglePlay() {
		if (isRunning) {
			await handleStop();
		} else {
			await handleStart();
		}
	}

	function wrapDelta(delta: number, size: number): number {
		if (size <= 0) return delta;
		const half = size * 0.5;
		let rem = (delta + half) % size;
		if (rem < 0) rem += size;
		return rem - half;
	}

	onDestroy(() => {
		if (unsubscribeStream) {
			unsubscribeStream();
			unsubscribeStream = null;
		}
	});
</script>

<svelte:head>
	<title>Simulation — SynapStudio</title>
</svelte:head>

<div
	class="flex h-screen w-screen flex-col overflow-hidden bg-background font-mono text-foreground"
>
	<header
		class="flex h-10 shrink-0 items-center justify-between border-b border-border bg-card/60 px-3"
	>
		<div class="flex items-center gap-3">
			<a
				class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
				href={resolve('/')}
			>
				<ArrowLeft class="size-3.5" />
				<span>Editor</span>
			</a>
			<span class="text-border">/</span>
			<div class="flex items-center gap-1.5 text-xs font-semibold">
				<Brain class="size-3.5 text-muted-foreground" />
				<span>SNN Simulation</span>
			</div>
		</div>

		<div class="flex items-center gap-2">
			<Button
				class="text-muted-foreground hover:text-foreground"
				onclick={toggleMode}
				size="icon-xs"
				title="Toggle theme mode"
				variant="ghost"
			>
				{#if mode.current === 'dark'}
					<SunIcon class="size-3.5" />
				{:else}
					<MoonIcon class="size-3.5" />
				{/if}
			</Button>

			<div class="h-4 w-px bg-border"></div>

			<div class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
				{#if connectionError}
					<span class="size-1.5 bg-destructive"></span>
					<span class="font-medium text-destructive">{connectionError}</span>
				{:else if isConnecting}
					<span class="size-1.5 animate-ping bg-amber-500"></span>
					<span>Connecting…</span>
				{:else if isRunning}
					<span class="size-1.5 animate-pulse bg-emerald-500"></span>
					<span class="font-medium text-foreground">Running</span>
				{:else}
					<span class="size-1.5 bg-muted-foreground/60"></span>
					<span>Paused</span>
				{/if}
			</div>
		</div>
	</header>

	<div class="flex-1 overflow-hidden">
		<Resizable.PaneGroup direction="horizontal">
			<Resizable.Pane
				class="h-full border-r border-border"
				defaultSize={30}
				maxSize={45}
				minSize={22}
			>
				<div class="flex h-full flex-col space-y-3 overflow-y-auto bg-background p-3.5 text-xs">
					<div class="flex items-center justify-between border-b border-border pb-1.5">
						<span class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
							Telemetry & Diagnostics
						</span>
						{#if latestState}
							<span class="text-[10px] text-muted-foreground">
								{(latestState.simulationTimeMs / 1000).toFixed(2)}s
							</span>
						{/if}
					</div>

					<div class="grid grid-cols-2 gap-2">
						<div class="rounded-none border border-border bg-card p-2.5">
							<div class="flex items-center justify-between text-muted-foreground">
								<span class="text-[10px] tracking-wider uppercase">Food Eaten</span>
								<Utensils class="size-3" />
							</div>
							<div class="mt-1 flex items-baseline gap-1.5">
								<span class="text-xl font-bold text-foreground">
									{foodEatenCount}
								</span>
								<span class="text-[10px] text-muted-foreground">
									/ {latestState?.food?.length ?? 20} on arena
								</span>
							</div>
						</div>

						<div class="rounded-none border border-border bg-card p-2.5">
							<div class="flex items-center justify-between text-muted-foreground">
								<span class="text-[10px] tracking-wider uppercase">Sim Time</span>
								<Clock class="size-3" />
							</div>
							<div class="mt-1 flex items-baseline gap-1">
								<span class="text-xl font-bold text-foreground">
									{latestState ? (latestState.simulationTimeMs / 1000).toFixed(1) : '0.0'}
								</span>
								<span class="text-[10px] text-muted-foreground">sec</span>
							</div>
						</div>

						<div class="rounded-none border border-border bg-card p-2.5">
							<div class="flex items-center justify-between text-muted-foreground">
								<span class="text-[10px] tracking-wider uppercase">Position</span>
								<Compass class="size-3" />
							</div>
							<div
								class="mt-1 flex items-center justify-between text-[11px] font-medium text-foreground"
							>
								<span>X: {latestState?.agent ? Math.round(latestState.agent.x) : '—'}</span>
								<span>Y: {latestState?.agent ? Math.round(latestState.agent.y) : '—'}</span>
							</div>
							<div class="mt-0.5 text-[10px] text-muted-foreground">
								Angle: {latestState?.agent
									? (((latestState.agent.angle * 180) / Math.PI) % 360).toFixed(0) + '°'
									: '—'}
							</div>
						</div>

						<div class="rounded-none border border-border bg-card p-2.5">
							<div class="flex items-center justify-between text-muted-foreground">
								<span class="text-[10px] tracking-wider uppercase">Firing Rate</span>
								<Zap class="size-3" />
							</div>
							<div class="mt-1 flex items-baseline gap-1">
								<span class="text-xl font-bold text-foreground">
									{latestState?.snnDiagnostics?.meanFiringRateHz?.toFixed(1) ?? '0.0'}
								</span>
								<span class="text-[10px] text-muted-foreground">Hz</span>
							</div>
						</div>
					</div>

					<div class="space-y-1.5 pt-1">
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-1.5 text-muted-foreground">
								<Activity class="size-3" />
								<span class="text-[10px] font-semibold tracking-wider uppercase">
									Dopamine Monitor
								</span>
							</div>
							<div class="flex items-center gap-2 text-[10px]">
								<span class="text-foreground">
									Level: {latestState?.snnDiagnostics?.dopamineLevel?.toFixed(4) ?? '0.0000'}
								</span>
								<span class="text-muted-foreground">
									Base: {latestState?.snnDiagnostics?.dopamineBaseLevel?.toFixed(4) ?? '0.0000'}
								</span>
							</div>
						</div>
						<DopamineChart
							dopamineBaseLevel={latestState?.snnDiagnostics?.dopamineBaseLevel ?? 0}
							dopamineLevel={latestState?.snnDiagnostics?.dopamineLevel ?? 0}
						/>
					</div>

					<div class="space-y-1.5 pt-1">
						<div class="flex items-center justify-between">
							<div class="flex items-center gap-1.5 text-muted-foreground">
								<Brain class="size-3" />
								<span class="text-[10px] font-semibold tracking-wider uppercase">
									Spike Activity (1000ms)
								</span>
							</div>
							<span class="text-[10px] text-muted-foreground">
								Recent: {latestState?.snnDiagnostics?.totalSpikesSinceLastSnapshot ?? 0} spikes
							</span>
						</div>
						<SpikeActivity
							neuronPotentials={latestState?.snnDiagnostics?.neuronPotentials}
							simulationTimeMs={latestState?.simulationTimeMs ?? 0}
							spikeSamples={latestState?.snnDiagnostics?.spikeSamples ?? []}
						/>
					</div>

					<div class="space-y-1.5 rounded-none border border-border bg-card p-2.5 text-[11px]">
						<div class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
							Synaptic Weights
						</div>
						<div class="flex items-center justify-between">
							<span class="text-muted-foreground">Average:</span>
							<span class="font-medium text-foreground">
								{latestState?.snnDiagnostics?.averageWeight?.toFixed(3) ?? '0.000'}
							</span>
						</div>
						<div class="flex items-center justify-between">
							<span class="text-muted-foreground">Min / Max Range:</span>
							<span class="font-medium text-foreground">
								{latestState?.snnDiagnostics?.minWeight?.toFixed(2) ?? '0.00'} /
								{latestState?.snnDiagnostics?.maxWeight?.toFixed(2) ?? '0.00'}
							</span>
						</div>
					</div>
				</div>
			</Resizable.Pane>

			<Resizable.Handle withHandle />

			<Resizable.Pane class="relative h-full w-full" defaultSize={70}>
				<SimulationCanvas simulationState={latestState} />

				<div class="absolute bottom-6 left-1/2 z-20 -translate-x-1/2">
					<ButtonGroup.Root
						class="rounded-none border border-border bg-background/95 shadow-md backdrop-blur-md"
					>
						<Button
							class="rounded-none"
							onclick={togglePlay}
							size="icon-lg"
							title={isRunning ? 'Pause Simulation' : 'Start Simulation'}
							variant={isRunning ? 'secondary' : 'default'}
						>
							{#if isRunning}
								<Pause class="size-4" />
							{:else}
								<Play class="size-4 fill-current" />
							{/if}
						</Button>

						<Button
							class="rounded-none"
							onclick={handleReset}
							size="icon-lg"
							title="Reload Simulation"
							variant="outline"
						>
							<RotateCcw class="size-4" />
						</Button>

						<div
							class={cn(
								buttonVariants({ size: 'icon-lg', variant: 'outline' }),
								'rounded-none hover:bg-background hover:text-foreground active:translate-y-0!',
								'mx-auto grid w-36 gap-1 px-3 py-1'
							)}
						>
							<div class="flex w-30 items-center justify-between gap-2">
								<Label class="font-mono text-[10px] font-medium text-muted-foreground uppercase"
									>Speed</Label
								>
								<span class="font-mono text-[11px] font-semibold text-foreground"
									>{speed.toFixed(1)}x</span
								>
							</div>
							<Slider
								max={1.0}
								min={0.1}
								onValueChange={(val: number) => {
									speed = val;
								}}
								onValueCommit={handleSpeedChange}
								step={0.1}
								type="single"
								value={speed}
							/>
						</div>
					</ButtonGroup.Root>
				</div>
			</Resizable.Pane>
		</Resizable.PaneGroup>
	</div>
</div>

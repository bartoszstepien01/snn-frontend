<script lang="ts">
	import type { InputData, ParamFieldDef, ParamValue } from '$lib/snn/types';

	import { Button } from '$lib/components/ui/button/index';
	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import { readNameInput } from '$lib/snn/names';
	import { allParamKeys, paramSwitchPatch } from '$lib/snn/params';
	import { listNeuronTypes } from '$lib/snn/settings.svelte';
	import {
		inputStrategyDef,
		listInputStrategies,
		loadStrategies,
		strategiesState
	} from '$lib/snn/strategies.svelte';
	import Eye from '@lucide/svelte/icons/eye';

	import ParamsGrid from './ParamsGrid.svelte';

	let {
		data,
		id,
		onpatch
	}: {
		data?: Record<string, unknown>;
		id: string;
		onpatch: (id: string, patch: Record<string, unknown>) => void;
	} = $props();

	const d = $derived((data ?? {}) as InputData);
	const strategies = $derived(listInputStrategies());
	const selectItems = $derived(strategies.map((s) => ({ label: s.name, value: s.id })));
	const activeType = $derived(d.inputType ?? '');
	const activeDef = $derived(inputStrategyDef(activeType));
	const paramDefs = $derived(activeDef?.params ?? []);
	const typeError = $derived.by(() => {
		if (!strategiesState.loaded) return null;
		if (!activeType) return 'Input type is required.';
		if (!activeDef) return `Unknown input type "${activeType}".`;
		return null;
	});

	function onParamChange(param: ParamFieldDef, value: ParamValue | undefined) {
		patch({ [param.key]: value } as Partial<InputData>);
	}

	function patch(next: Partial<InputData>) {
		onpatch(id, next as Record<string, unknown>);
	}

	function switchType(next: string) {
		const nextDef = inputStrategyDef(next);
		patch({
			...paramSwitchPatch(nextDef?.params ?? [], allParamKeys(strategies)),
			inputType: next
		} as Partial<InputData>);
	}
</script>

<div class="flex items-center gap-3">
	<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
		<Eye size={32} />
	</div>
	<div>
		<p class="text-muted-foreground">Properties</p>
		<p class="text-lg font-semibold">Input</p>
	</div>
</div>
<Field.Group class="mt-4">
	<Field.Set>
		<Field.Field>
			<Field.Label for="name">Name</Field.Label>
			<Input
				id="name"
				oninput={(evt) => patch({ name: readNameInput(evt) })}
				pattern="[A-Za-z0-9_-]+"
				placeholder="e.g., VisionFront"
				title="Only letters, digits, _ and - are allowed"
				type="text"
				value={d.name}
			/>
			<Field.Description>
				A unique label to identify this input. Only letters, digits, <code>_</code> and
				<code>-</code>
				are allowed.
			</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<div class="grid grid-cols-2 gap-4">
			<Field.Field data-invalid={Boolean(typeError)}>
				<Field.Label for="type">Input type</Field.Label>
				<Select.Root
					name="type"
					disabled={strategiesState.loading && strategies.length === 0}
					items={selectItems}
					onValueChange={(val) => {
						if (val) switchType(val);
					}}
					type="single"
					value={activeType}
				>
					<Select.Trigger id="type" class="w-full" aria-invalid={Boolean(typeError)}>
						<Select.Value
							placeholder={strategiesState.loading ? 'Loading types…' : 'Select input type…'}
						/>
					</Select.Trigger>
					<Select.Content>
						{#each strategies as strategy (strategy.id)}
							<Select.Item label={strategy.name} value={strategy.id}>{strategy.name}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>Determines the input behaviour and its parameters.</Field.Description>
				<Field.Error errors={typeError ? [{ message: typeError }] : undefined} />
			</Field.Field>

			<Field.Field>
				<Field.Label for="target-type">Target type</Field.Label>
				<Select.Root
					name="target-type"
					onValueChange={(val) => {
						if (val) patch({ targetType: val });
					}}
					type="single"
					value={d.targetType ?? 'all'}
				>
					<Select.Trigger id="target-type" class="w-full">
						<Select.Value placeholder="Receiving neuron type..." />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="all">all</Select.Item>
						{#each listNeuronTypes() as t (t)}
							<Select.Item value={t}>{t}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>
					Neuron types in the target group that receive the input. The target group itself is the
					group the edge points to.
				</Field.Description>
			</Field.Field>
		</div>
	</Field.Set>

	<Field.Separator />

	<Field.Title>Params</Field.Title>

	{#if strategiesState.error && !strategiesState.loaded}
		<div class="space-y-2 border border-destructive/50 bg-destructive/5 p-3 text-xs">
			<p class="text-destructive">Failed to load input strategy schemas: {strategiesState.error}</p>
			<Button onclick={() => loadStrategies(true)} size="sm" variant="outline">Retry</Button>
		</div>
	{:else if strategiesState.loading && !strategiesState.loaded}
		<p class="text-sm text-muted-foreground">Loading parameters…</p>
	{:else if paramDefs.length > 0}
		<ParamsGrid
			defs={paramDefs}
			idPrefix={`input-${id}`}
			onchange={onParamChange}
			values={d as Record<string, unknown>}
		/>
	{:else}
		<p class="text-sm text-muted-foreground">No params for this input type.</p>
	{/if}
</Field.Group>

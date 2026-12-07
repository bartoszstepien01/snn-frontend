<script lang="ts">
	import type { OutputData, ParamFieldDef, ParamValue } from '$lib/snn/types';

	import { Button } from '$lib/components/ui/button/index';
	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import { readNameInput } from '$lib/snn/names';
	import { allParamKeys, paramSwitchPatch } from '$lib/snn/params';
	import { listNeuronTypes } from '$lib/snn/settings.svelte';
	import {
		listOutputStrategies,
		loadStrategies,
		outputStrategyDef,
		strategiesState
	} from '$lib/snn/strategies.svelte';
	import Cog from '@lucide/svelte/icons/cog';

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

	const d = $derived((data ?? {}) as OutputData);
	const strategies = $derived(listOutputStrategies());
	const selectItems = $derived(strategies.map((s) => ({ label: s.name, value: s.id })));
	const activeType = $derived(d.outputType ?? '');
	const activeDef = $derived(outputStrategyDef(activeType));
	const paramDefs = $derived(activeDef?.params ?? []);
	const typeError = $derived.by(() => {
		if (!strategiesState.loaded) return null;
		if (!activeType) return 'Output type is required.';
		if (!activeDef) return `Unknown output type "${activeType}".`;
		return null;
	});

	function onParamChange(param: ParamFieldDef, value: ParamValue | undefined) {
		patch({ [param.key]: value } as Partial<OutputData>);
	}

	function patch(next: Partial<OutputData>) {
		onpatch(id, next as Record<string, unknown>);
	}

	function switchType(next: string) {
		const nextDef = outputStrategyDef(next);
		patch({
			...paramSwitchPatch(nextDef?.params ?? [], allParamKeys(strategies)),
			outputType: next
		} as Partial<OutputData>);
	}
</script>

<div class="flex items-center gap-3">
	<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
		<Cog size={32} />
	</div>
	<div>
		<p class="text-muted-foreground">Properties</p>
		<p class="text-lg font-semibold">Output</p>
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
				placeholder="e.g., MotorControl"
				title="Only letters, digits, _ and - are allowed"
				type="text"
				value={d.name}
			/>
			<Field.Description>
				A unique label to identify this output. Only letters, digits, <code>_</code> and
				<code>-</code>
				are allowed.
			</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<div class="grid grid-cols-2 gap-4">
			<Field.Field data-invalid={Boolean(typeError)}>
				<Field.Label for="type">Output type</Field.Label>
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
							placeholder={strategiesState.loading ? 'Loading types…' : 'Select output type…'}
						/>
					</Select.Trigger>
					<Select.Content>
						{#each strategies as strategy (strategy.id)}
							<Select.Item label={strategy.name} value={strategy.id}>{strategy.name}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>Determines how source-neuron spikes are interpreted.</Field.Description>
				<Field.Error errors={typeError ? [{ message: typeError }] : undefined} />
			</Field.Field>

			<Field.Field>
				<Field.Label for="source-type">Source type</Field.Label>
				<Select.Root
					name="source-type"
					onValueChange={(val) => {
						if (val) patch({ sourceType: val });
					}}
					type="single"
					value={d.sourceType ?? 'all'}
				>
					<Select.Trigger id="source-type" class="w-full">
						<Select.Value placeholder="Observed neuron type..." />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="all">all</Select.Item>
						{#each listNeuronTypes() as t (t)}
							<Select.Item value={t}>{t}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>
					Neuron types observed in the source group. The source group itself is the group the edge
					comes from.
				</Field.Description>
			</Field.Field>
		</div>
	</Field.Set>

	<Field.Separator />

	<Field.Title>Params</Field.Title>

	{#if strategiesState.error && !strategiesState.loaded}
		<div class="space-y-2 border border-destructive/50 bg-destructive/5 p-3 text-xs">
			<p class="text-destructive">
				Failed to load output strategy schemas: {strategiesState.error}
			</p>
			<Button onclick={() => loadStrategies(true)} size="sm" variant="outline">Retry</Button>
		</div>
	{:else if strategiesState.loading && !strategiesState.loaded}
		<p class="text-sm text-muted-foreground">Loading parameters…</p>
	{:else if paramDefs.length > 0}
		<ParamsGrid
			defs={paramDefs}
			idPrefix={`output-${id}`}
			onchange={onParamChange}
			values={d as Record<string, unknown>}
		/>
	{:else}
		<p class="text-sm text-muted-foreground">No params for this output type.</p>
	{/if}
</Field.Group>

<script lang="ts">
	import type { OutputData, OutputType } from '$lib/model/types';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import { listNeuronTypes } from '$lib/model/neuron-types.svelte';
	import {
		OUTPUT_PARAM_KEYS,
		OUTPUT_TYPE_DEFS,
		outputTypeDef,
		paramSwitchPatch
	} from '$lib/model/schema';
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
	const activeType = $derived(d.outputType ?? OUTPUT_TYPE_DEFS[0].id);
	const paramDefs = $derived(outputTypeDef(activeType).params);

	function onParamChange(param: { key: string }, value: number | undefined) {
		patch({ [param.key]: value } as Partial<OutputData>);
	}

	function patch(next: Partial<OutputData>) {
		onpatch(id, next as Record<string, unknown>);
	}

	function switchType(next: OutputType) {
		patch({
			...paramSwitchPatch(outputTypeDef(next), OUTPUT_PARAM_KEYS),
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
				oninput={(evt) => {
					patch({ name: evt.currentTarget.value });
				}}
				placeholder="e.g., MotorControl"
				type="text"
				value={d.name}
			/>
			<Field.Description>A unique label to identify this output.</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<div class="grid grid-cols-2 gap-4">
			<Field.Field>
				<Field.Label for="type">Output type</Field.Label>
				<Select.Root
					name="type"
					onValueChange={(val) => {
						if (val) switchType(val as OutputType);
					}}
					type="single"
					value={activeType}
				>
					<Select.Trigger id="type">
						<Select.Value placeholder="Select output type..." />
					</Select.Trigger>
					<Select.Content>
						{#each OUTPUT_TYPE_DEFS as typeDef (typeDef.id)}
							<Select.Item value={typeDef.id}>{typeDef.id}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>Determines how source-neuron spikes are interpreted.</Field.Description>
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
					<Select.Trigger id="source-type">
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

	{#if paramDefs.length > 0}
		<ParamsGrid
			defs={paramDefs}
			idPrefix="output"
			onchange={onParamChange}
			values={d as Record<string, unknown>}
		/>
	{:else}
		<p class="text-sm text-muted-foreground">No params for this output type.</p>
	{/if}
</Field.Group>

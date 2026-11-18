<script lang="ts">
	import type { InputData, InputType } from '$lib/model/types';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import { listNeuronTypes } from '$lib/model/neuron-types.svelte';
	import {
		INPUT_PARAM_KEYS,
		INPUT_TYPE_DEFS,
		inputTypeDef,
		paramSwitchPatch
	} from '$lib/model/schema';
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
	const activeType = $derived(d.inputType ?? INPUT_TYPE_DEFS[0].id);
	const paramDefs = $derived(inputTypeDef(activeType).params);

	function onParamChange(param: { key: string }, value: number | undefined) {
		patch({ [param.key]: value } as Partial<InputData>);
	}

	function patch(next: Partial<InputData>) {
		onpatch(id, next as Record<string, unknown>);
	}

	function switchType(next: InputType) {
		patch({
			...paramSwitchPatch(inputTypeDef(next), INPUT_PARAM_KEYS),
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
				oninput={(evt) => {
					patch({ name: evt.currentTarget.value });
				}}
				placeholder="e.g., VisionFront"
				type="text"
				value={d.name}
			/>
			<Field.Description>A unique label to identify this input.</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<div class="grid grid-cols-2 gap-4">
			<Field.Field>
				<Field.Label for="type">Input type</Field.Label>
				<Select.Root
					name="type"
					onValueChange={(val) => {
						if (val) switchType(val as InputType);
					}}
					type="single"
					value={activeType}
				>
					<Select.Trigger id="type">
						<Select.Value placeholder="Select input type..." />
					</Select.Trigger>
					<Select.Content>
						{#each INPUT_TYPE_DEFS as typeDef (typeDef.id)}
							<Select.Item value={typeDef.id}>{typeDef.id}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>Determines the input behaviour and its parameters.</Field.Description>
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
					<Select.Trigger id="target-type">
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

	{#if paramDefs.length > 0}
		<ParamsGrid
			defs={paramDefs}
			idPrefix="input"
			onchange={onParamChange}
			values={d as Record<string, unknown>}
		/>
	{:else}
		<p class="text-sm text-muted-foreground">No params for this input type.</p>
	{/if}
</Field.Group>

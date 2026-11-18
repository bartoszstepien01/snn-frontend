<script lang="ts">
	import type { NeuronTypeParams } from '$lib/model/types';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import { listNeuronTypes, neuronTypes } from '$lib/model/neuron-types.svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import X from '@lucide/svelte/icons/x';

	import Modal from './Modal.svelte';

	let {
		onadd,
		onclose,
		ondelete,
		onrename
	}: {
		onadd: (name: string) => boolean;
		onclose: () => void;
		ondelete: (name: string) => void;
		onrename: (oldName: string, newName: string) => void;
	} = $props();

	const PARAM_FIELDS: { key: keyof NeuronTypeParams; label: string }[] = [
		{ key: 'a', label: 'a' },
		{ key: 'b', label: 'b' },
		{ key: 'c', label: 'c' },
		{ key: 'd', label: 'd' },
		{ key: 'v0', label: 'v0' },
		{ key: 'u0', label: 'u0' }
	];

	let newTypeName = $state('');
	let editingName = $state<null | string>(null);
	let editingValue = $state('');

	function addType() {
		const name = newTypeName.trim();
		if (!name) return;
		if (onadd(name)) newTypeName = '';
	}

	function commitRename() {
		if (editingName === null) return;
		const next = editingValue.trim();
		if (next && next !== editingName) onrename(editingName, next);
		editingName = null;
		editingValue = '';
	}

	function patchParam(name: string, key: keyof NeuronTypeParams, raw: string) {
		const n = Number(raw);
		if (raw !== '' && Number.isFinite(n)) neuronTypes[name][key] = n;
	}

	function startRename(name: string) {
		editingName = name;
		editingValue = name;
	}
</script>

<Modal
	description="The `neuron_types` section: Izhikevich parameters shared by the whole model. Renames and deletions cascade through groups, connections, inputs and outputs."
	{onclose}
	title="Neuron types"
	width="max-w-2xl"
>
	<div class="max-h-[55vh] space-y-4 overflow-y-auto">
		{#each listNeuronTypes() as name (name)}
			{@const params = neuronTypes[name]}
			<div class="rounded-none border p-3">
				<div class="mb-3 flex items-center gap-2">
					{#if editingName === name}
						<Input
							onblur={commitRename}
							oninput={(e) => (editingValue = e.currentTarget.value)}
							onkeydown={(e) => {
								if (e.key === 'Enter') commitRename();
							}}
							type="text"
							value={editingValue}
						/>
					{:else}
						<button
							class="flex items-center gap-1.5 hover:text-primary"
							onclick={() => startRename(name)}
							title="Rename"
							type="button"
						>
							<p class="font-semibold">{name}</p>
							<Pencil class="size-3.5" />
						</button>
					{/if}
					<span class="flex-1" aria-hidden="true"></span>
					<button
						class="text-muted-foreground hover:text-destructive"
						aria-label={`Delete ${name}`}
						onclick={() => ondelete(name)}
						type="button"
					>
						<X />
					</button>
				</div>
				<div class="grid grid-cols-3 gap-3 sm:grid-cols-6">
					{#each PARAM_FIELDS as field (field.key)}
						<Field.Field>
							<Field.Label for={`param-${name}-${String(field.key)}`}>{field.label}</Field.Label>
							<Input
								id={`param-${name}-${String(field.key)}`}
								oninput={(e) => patchParam(name, field.key, e.currentTarget.value)}
								step="any"
								type="number"
								value={params[field.key]}
							/>
						</Field.Field>
					{/each}
				</div>
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">No neuron types defined.</p>
		{/each}
	</div>

	<div class="mt-4 flex items-end gap-2">
		<Field.Field class="flex-1">
			<Field.Label for="new-type-name">New type name</Field.Label>
			<Input
				id="new-type-name"
				onkeydown={(e) => {
					if (e.key === 'Enter') addType();
				}}
				placeholder="e.g., TC"
				type="text"
				bind:value={newTypeName}
			/>
		</Field.Field>
		<button
			class="rounded-none border bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90"
			onclick={addType}
			type="button"
		>
			Add type
		</button>
	</div>

	<div class="mt-6 flex justify-end">
		<button
			class="rounded-none border bg-secondary px-4 py-2 text-sm text-secondary-foreground hover:bg-secondary/90"
			onclick={onclose}
			type="button"
		>
			Done
		</button>
	</div>
</Modal>

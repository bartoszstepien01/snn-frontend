<script lang="ts">
	import type { NeuronTypeParams } from '$lib/snn/types';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import { graph } from '$lib/graph/graph-store.svelte';
	import { readNameInput, sanitizeName } from '$lib/snn/names';
	import { addNeuronType, listNeuronTypes, neuronTypes } from '$lib/snn/settings.svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';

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
		const name = sanitizeName(newTypeName);
		if (!name) return;
		if (addNeuronType(name)) newTypeName = '';
		else toast.error(`Type "${name}" already exists.`);
	}

	function commitRename() {
		if (editingName === null) return;
		const next = sanitizeName(editingValue);
		if (next && next !== editingName) graph.cascadeRenameType(editingName, next);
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

<section>
	<h3 class="text-sm font-semibold">Neuron types</h3>
	<p class="mb-3 text-xs text-muted-foreground">
		The <code>neuron_types</code> section: Izhikevich parameters shared by the whole model.
	</p>

	<div class="space-y-3">
		{#each listNeuronTypes() as name (name)}
			{@const params = neuronTypes[name]}
			<div class="border p-2.5">
				<div class="mb-2 flex items-center gap-2">
					{#if editingName === name}
						<Input
							onblur={commitRename}
							oninput={(e) => (editingValue = readNameInput(e))}
							onkeydown={(e) => {
								if (e.key === 'Enter') commitRename();
							}}
							pattern="[A-Za-z0-9_-]+"
							type="text"
							value={editingValue}
						/>
					{:else}
						<button
							class="flex items-center gap-1.5 text-xs hover:text-primary"
							onclick={() => startRename(name)}
							title="Rename"
							type="button"
						>
							<span class="font-semibold">{name}</span>
							<Pencil class="size-3" />
						</button>
					{/if}
					<span class="flex-1" aria-hidden="true"></span>
					<button
						class="text-muted-foreground hover:text-destructive"
						aria-label={`Delete ${name}`}
						onclick={() => graph.cascadeDeleteType(name)}
						type="button"
					>
						<X class="size-3.5" />
					</button>
				</div>
				<div class="grid grid-cols-3 gap-2">
					{#each PARAM_FIELDS as field (field.key)}
						<Field.Field>
							<Field.Label class="text-[11px]" for={`param-${name}-${String(field.key)}`}>
								{field.label}
							</Field.Label>
							<Input
								id={`param-${name}-${String(field.key)}`}
								class="h-7 text-xs"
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
			<p class="text-xs text-muted-foreground">No neuron types defined.</p>
		{/each}
	</div>

	<div class="mt-3 flex items-end gap-2">
		<Field.Field class="flex-1">
			<Field.Label class="text-[11px]" for="new-type-name">New type name</Field.Label>
			<Input
				id="new-type-name"
				class="h-7 text-xs"
				oninput={(e) => (newTypeName = readNameInput(e))}
				onkeydown={(e) => {
					if (e.key === 'Enter') addType();
				}}
				pattern="[A-Za-z0-9_-]+"
				placeholder="e.g., TC"
				type="text"
				value={newTypeName}
			/>
		</Field.Field>
		<button
			class="h-7 shrink-0 border bg-primary px-2.5 text-xs text-primary-foreground hover:bg-primary/90"
			onclick={addType}
			type="button"
		>
			Add
		</button>
	</div>
</section>

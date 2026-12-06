<script lang="ts">
	import type { NeuronsData } from '$lib/snn/types';

	import { Button } from '$lib/components/ui/button/index';
	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import { readNameInput } from '$lib/snn/names';
	import { listNeuronTypes } from '$lib/snn/settings.svelte';
	import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';

	let {
		data,
		id,
		onpatch
	}: {
		data?: Record<string, unknown>;
		id: string;
		onpatch: (id: string, patch: Record<string, unknown>) => void;
	} = $props();

	const d = $derived((data ?? {}) as NeuronsData);

	function addEntry() {
		const used = new Set((d.neurons ?? []).map((e) => e.type));
		const candidate = listNeuronTypes().find((t) => !used.has(t)) ?? listNeuronTypes()[0] ?? 'RS';
		patch({ neurons: [...(d.neurons ?? []), { count: 1, type: candidate }] });
	}

	function intOrNull(raw: string): number | undefined {
		const n = Number(raw);
		return raw !== '' && Number.isInteger(n) && n >= 0 ? n : undefined;
	}

	function patch(next: Partial<NeuronsData>) {
		onpatch(id, next as Record<string, unknown>);
	}

	function patchEntry(index: number, next: Partial<NeuronsData['neurons'][number]>) {
		const neurons = [...(d.neurons ?? [])];
		neurons[index] = { ...neurons[index], ...next };
		patch({ neurons });
	}

	function removeEntry(index: number) {
		patch({ neurons: (d.neurons ?? []).filter((_, i) => i !== index) });
	}
</script>

<div class="flex items-center gap-3">
	<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
		<BrainCircuit size={32} />
	</div>
	<div>
		<p class="text-muted-foreground">Properties</p>
		<p class="text-lg font-semibold">Neurons</p>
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
				placeholder="e.g., Cortical_Excitatory_L23"
				title="Only letters, digits, _ and - are allowed"
				type="text"
				value={d.name}
			/>
			<Field.Description>
				A unique label to identify this population within the network topology. Only letters,
				digits, <code>_</code> and <code>-</code> are allowed.
			</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<div class="flex items-center justify-between">
			<Field.Title>Neurons in this group</Field.Title>
			<Button class="size-7 rounded-none" onclick={addEntry} variant="outline">
				<Plus />
			</Button>
		</div>
		<Field.Description>
			A leaf group lists one or more neuron populations; each entry becomes a `type / count` pair in
			the group's `neurons` YAML list.
		</Field.Description>

		{#each d.neurons ?? [] as entry, index (index)}
			<div class="flex items-end gap-2">
				<Field.Field class="flex-1">
					<Field.Label for={`neuron-type-${index}`}>Type</Field.Label>
					<Select.Root
						name={`neuron-type-${index}`}
						onValueChange={(val) => {
							if (val) patchEntry(index, { type: val });
						}}
						type="single"
						value={entry.type}
					>
						<Select.Trigger id={`neuron-type-${index}`}>
							<Select.Value placeholder="Select type..." />
						</Select.Trigger>
						<Select.Content>
							{#each listNeuronTypes() as t (t)}
								<Select.Item value={t}>{t}</Select.Item>
							{:else}
								<Select.Item value="RS">RS (no types defined)</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				</Field.Field>

				<Field.Field class="w-24">
					<Field.Label for={`neuron-count-${index}`}>Count</Field.Label>
					<Input
						id={`neuron-count-${index}`}
						min="0"
						oninput={(e) =>
							intOrNull(e.currentTarget.value) !== undefined &&
							patchEntry(index, { count: intOrNull(e.currentTarget.value)! })}
						placeholder="e.g., 1000"
						step="1"
						type="number"
						value={entry.count}
					/>
				</Field.Field>

				<Button
					class="size-7 shrink-0 rounded-none"
					onclick={() => removeEntry(index)}
					variant="outline"
				>
					<Trash2 />
				</Button>
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">No neuron entries yet — add one above.</p>
		{/each}
	</Field.Set>
</Field.Group>

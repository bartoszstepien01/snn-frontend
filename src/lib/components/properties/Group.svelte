<script lang="ts">
	import type { GroupData } from '$lib/snn/types';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import { readNameInput } from '$lib/snn/names';
	import Component from '@lucide/svelte/icons/component';

	let {
		data,
		id,
		onpatch
	}: {
		data?: Record<string, unknown>;
		id: string;
		onpatch: (id: string, patch: Record<string, unknown>) => void;
	} = $props();

	const d = $derived((data ?? {}) as GroupData);
</script>

<div class="flex items-center gap-3">
	<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
		<Component size={32} />
	</div>
	<div>
		<p class="text-muted-foreground">Properties</p>
		<p class="text-lg font-semibold">Group</p>
	</div>
</div>
<Field.Group class="mt-4">
	<Field.Set>
		<Field.Field>
			<Field.Label for="name">Name</Field.Label>
			<Input
				id="name"
				oninput={(evt) => onpatch(id, { name: readNameInput(evt) })}
				pattern="[A-Za-z0-9_-]+"
				placeholder="e.g., Cortical_Excitatory_L23"
				title="Only letters, digits, _ and - are allowed"
				type="text"
				value={d.name}
			/>
			<Field.Description>
				A unique label to identify this neuron group. Only letters, digits, <code>_</code> and
				<code>-</code> are allowed.
			</Field.Description>
		</Field.Field>
	</Field.Set>
</Field.Group>

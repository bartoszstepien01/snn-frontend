<script lang="ts">
	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import Component from '@lucide/svelte/icons/component';
	import { type NodeProps, useSvelteFlow } from '@xyflow/svelte';

	let { data, id }: NodeProps = $props();

	let { updateNodeData } = useSvelteFlow();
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
				oninput={(evt) => {
					updateNodeData(id, { ...data, name: evt.currentTarget.value });
				}}
				placeholder="e.g., Cortical_Excitatory_L23"
				type="text"
				value={data.name}
			/>
			<Field.Description>A unique label to identify this neuron group.</Field.Description>
		</Field.Field>
	</Field.Set>
</Field.Group>

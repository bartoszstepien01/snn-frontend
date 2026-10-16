<script lang="ts">
	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import BrainCircuit from '@lucide/svelte/icons/brain-circuit';
	import { type NodeProps, useSvelteFlow } from '@xyflow/svelte';

	let { data, id }: NodeProps = $props();

	let { updateNodeData } = useSvelteFlow();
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
				oninput={(evt) => {
					updateNodeData(id, { ...data, name: evt.currentTarget.value });
				}}
				placeholder="e.g., Cortical_Excitatory_L23"
				type="text"
				value={data.name}
			/>
			<Field.Description>
				A unique label to identify this population within the network topology.
			</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<div class="grid grid-cols-2 gap-4">
		<Field.Field>
			<Field.Label for="count">Neuron Count</Field.Label>
			<Input
				id="count"
				min="1"
				oninput={(evt) => {
					updateNodeData(id, { ...data, count: Number(evt.currentTarget.value) });
				}}
				placeholder="e.g., 1000"
				step="1"
				type="number"
				value={data.count}
			/>
			<Field.Description>
				Total number of parallel neurons instantiated in this group.
			</Field.Description>
		</Field.Field>

		<Field.Field>
			<Field.Label for="type">Electrophysiological Type</Field.Label>
			<Select.Root
				name="type"
				onValueChange={(val) => {
					if (val) updateNodeData(id, { ...data, type: val });
				}}
				type="single"
				value={data.type}
			>
				<Select.Trigger>
					<Select.Value placeholder="Select firing pattern..." />
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="RS">RS — Regular Spiking (Excitatory)</Select.Item>
					<Select.Item value="FS">FS — Fast Spiking (Inhibitory)</Select.Item>
				</Select.Content>
			</Select.Root>
			<Field.Description>
				Determines the membrane dynamics and spike-frequency adaptation mode.
			</Field.Description>
		</Field.Field>
	</div>
</Field.Group>

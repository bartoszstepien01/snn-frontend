<script lang="ts">
	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import Cog from '@lucide/svelte/icons/cog';
	import { type NodeProps, useSvelteFlow } from '@xyflow/svelte';

	let { data, id }: NodeProps = $props();

	let { updateNodeData } = useSvelteFlow();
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
					updateNodeData(id, { ...data, name: evt.currentTarget.value });
				}}
				placeholder="e.g., Cortical_Excitatory_L23"
				type="text"
				value={data.name}
			/>
			<Field.Description>A unique label to identify this output.</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<Field.Field>
			<Field.Label for="type">Output Type</Field.Label>
			<Select.Root
				name="type"
				onValueChange={(val) => {
					if (val) updateNodeData(id, { ...data, type: val });
				}}
				type="single"
				value={data.type}
			>
				<Select.Trigger>
					<Select.Value placeholder="Select output type..." />
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="DASTDP_MOTOR_DRIVE">DA STDP Motor Drive</Select.Item>
				</Select.Content>
			</Select.Root>
			<Field.Description>Determines the type of output.</Field.Description>
		</Field.Field>
	</Field.Set>
</Field.Group>

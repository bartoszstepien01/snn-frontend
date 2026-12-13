<script lang="ts">
	import * as Field from '$lib/components/ui/field/index';
	import { network, SEED_PARAM } from '$lib/snn/settings.svelte';
	import Brain from '@lucide/svelte/icons/brain';

	import ModelNeuronTypes from './ModelNeuronTypes.svelte';
	import ModelPlasticity from './ModelPlasticity.svelte';
	import ParamsGrid from './ParamsGrid.svelte';
</script>

<div class="space-y-6">
	<div class="flex items-center gap-3">
		<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
			<Brain size={32} />
		</div>
		<div>
			<p class="text-muted-foreground">Properties</p>
			<p class="text-lg font-semibold">Model</p>
		</div>
	</div>
	<ParamsGrid
		columns={1}
		defs={[SEED_PARAM]}
		idPrefix="network"
		onchange={(_, value) => (network.seed = typeof value === 'number' ? value : undefined)}
		values={network}
	/>
	<Field.Separator />
	<ModelPlasticity />
	<Field.Separator />
	<br />
	<ModelNeuronTypes />
</div>

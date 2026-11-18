<script lang="ts">
	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select';
	import { plasticity, reactions } from '$lib/model/config-sections.svelte';
	import X from '@lucide/svelte/icons/x';

	import Modal from './Modal.svelte';

	let { onclose }: { onclose: () => void } = $props();
	const stdpFields = [
		['tau_plus_ms', 'Presynaptic trace (ms)'],
		['tau_minus_ms', 'Postsynaptic trace (ms)'],
		['a_plus', 'Potentiation amplitude'],
		['a_minus', 'Depression amplitude'],
		['tau_eligibility_ms', 'Eligibility trace (ms)'],
		['max_weight', 'Maximum weight']
	] as const;
	const dopamineFields = [
		['tau_ms', 'Dopamine decay (ms)'],
		['tau_baseline_ms', 'Baseline decay (ms)'],
		['initial_baseline', 'Initial baseline']
	] as const;
	const reactionTypes = $derived([
		...new Set(['FOOD_REWARD', ...reactions.map((reaction) => reaction.reaction_type)])
	]);

	function addReaction() {
		const base = 'FoodReward';
		let name = base;
		let suffix = 2;
		while (reactions.some((reaction) => reaction.name === name)) name = `${base}${suffix++}`;
		reactions.push({ name, params: { amount: 5 }, reaction_type: 'FOOD_REWARD' });
	}

	function setParam(index: number, key: string, value: number) {
		reactions[index].params[key] = value;
	}
</script>

<Modal
	description="Edit dopamine modulated STDP settings and agent reactions included in YAML exports."
	{onclose}
	title="Model settings"
	width="max-w-3xl"
>
	<div class="max-h-[65vh] space-y-6 overflow-y-auto pr-1">
		<section>
			<h3 class="mb-3 font-semibold">Plasticity · STDP</h3>
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
				{#each stdpFields as [key, label] (key)}
					<Field.Field>
						<Field.Label for={`plasticity-${key}`}>{label}</Field.Label>
						<Input
							id={`plasticity-${key}`}
							step="any"
							type="number"
							bind:value={plasticity.stdp[key]}
						/>
					</Field.Field>
				{/each}
			</div>
		</section>
		<section>
			<h3 class="mb-3 font-semibold">Plasticity · Dopamine</h3>
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
				{#each dopamineFields as [key, label] (key)}
					<Field.Field>
						<Field.Label for={`dopamine-${key}`}>{label}</Field.Label>
						<Input
							id={`dopamine-${key}`}
							step="any"
							type="number"
							bind:value={plasticity.dopamine[key]}
						/>
					</Field.Field>
				{/each}
			</div>
		</section>
		<section>
			<div class="mb-3 flex items-center justify-between">
				<h3 class="font-semibold">Reactions</h3>
				<button
					class="rounded-none border px-3 py-1.5 text-sm hover:bg-muted"
					onclick={addReaction}
					type="button">Add FOOD_REWARD</button
				>
			</div>
			<div class="space-y-3">
				{#each reactions as reaction, index (index)}
					<div
						class="grid grid-cols-1 items-end gap-3 rounded-none border p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
					>
						<Field.Field>
							<Field.Label for={`reaction-name-${index}`}>Name</Field.Label>
							<Input id={`reaction-name-${index}`} bind:value={reaction.name} />
						</Field.Field>
						<Field.Field>
							<Field.Label for={`reaction-type-${index}`}>Type</Field.Label>
							<Select.Root
								onValueChange={(value) => {
									if (value) reaction.reaction_type = value;
								}}
								type="single"
								value={reaction.reaction_type}
							>
								<Select.Trigger id={`reaction-type-${index}`} class="w-full"
									><Select.Value placeholder="Select reaction type" /></Select.Trigger
								>
								<Select.Content>
									{#each reactionTypes as type (type)}<Select.Item value={type}>{type}</Select.Item
										>{/each}
								</Select.Content>
							</Select.Root>
						</Field.Field>
						{#each Object.entries(reaction.params) as [key, value] (key)}
							<Field.Field>
								<Field.Label for={`reaction-${index}-${key}`}>{key}</Field.Label>
								<Input
									id={`reaction-${index}-${key}`}
									oninput={(event) => setParam(index, key, Number(event.currentTarget.value))}
									step="any"
									type="number"
									{value}
								/>
							</Field.Field>
						{/each}
						<button
							class="mb-1 text-muted-foreground hover:text-destructive"
							aria-label={`Remove ${reaction.name}`}
							onclick={() => reactions.splice(index, 1)}
							type="button"><X class="size-4" /></button
						>
					</div>
				{:else}
					<p class="text-sm text-muted-foreground">No reactions configured.</p>
				{/each}
			</div>
			<p class="mt-2 text-xs text-muted-foreground">
				The backend currently documents FOOD_REWARD with a numeric amount parameter. Existing
				reaction types and numeric parameters are retained.
			</p>
		</section>
	</div>
	<div class="mt-5 flex justify-end">
		<button
			class="rounded-none border bg-secondary px-4 py-2 text-sm text-secondary-foreground"
			onclick={onclose}
			type="button">Done</button
		>
	</div>
</Modal>

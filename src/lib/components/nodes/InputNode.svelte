<script lang="ts">
	import type { InputData } from '$lib/snn/types';

	import * as Card from '$lib/components/ui/card/index.js';
	import { inputStrategyDef } from '$lib/snn/strategies.svelte';
	import { validateInputData } from '$lib/snn/validation';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import Eye from '@lucide/svelte/icons/eye';
	import { Handle, type NodeProps, Position } from '@xyflow/svelte';

	let { data, selected }: NodeProps = $props();

	const d = $derived(data as Partial<InputData>);
	const strategy = $derived(inputStrategyDef(d.inputType));
	const errors = $derived(validateInputData(d));
	const hasErrors = $derived(errors.length > 0);
	const errorTooltip = $derived(errors.map((err) => err.message).join('\n'));
</script>

<div>
	<Card.Root
		class="relative w-48 border bg-card/80 backdrop-blur-sm transition-all duration-200 {selected
			? hasErrors
				? 'border-destructive shadow-lg ring-2 ring-destructive/20'
				: 'border-primary shadow-lg ring-2 ring-primary/20'
			: hasErrors
				? 'border-destructive'
				: 'border-muted-foreground/40'}"
	>
		{#if hasErrors}
			<span
				class="absolute top-2 right-2 text-destructive"
				aria-label={errorTooltip}
				role="img"
				title={errorTooltip}
			>
				<AlertCircle class="size-4" />
			</span>
		{/if}
		<Card.Content class="flex gap-3">
			<div class="flex size-9 shrink-0 items-center justify-center bg-muted text-muted-foreground">
				<Eye />
			</div>
			<div class="min-w-0 pr-4">
				<Card.Description>Input</Card.Description>
				<Card.Title class="truncate">{d.name || 'Unnamed'}</Card.Title>
				<Card.Description class="truncate">
					{strategy?.name ?? d.inputType ?? 'No input type'}
				</Card.Description>
			</div>
		</Card.Content>
	</Card.Root>
	<Handle class="rounded-none!" position={Position.Right} type="source" />
</div>

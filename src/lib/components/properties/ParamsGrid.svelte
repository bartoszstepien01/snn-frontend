<script lang="ts">
	import type { ParamDef } from '$lib/model/schema';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';

	let {
		defs,
		idPrefix,
		onchange,
		values
	}: {
		defs: ParamDef[];
		idPrefix: string;
		onchange: (param: ParamDef, value: number | undefined) => void;
		values: Record<string, unknown>;
	} = $props();

	function onInput(param: ParamDef, raw: string) {
		if (raw === '') {
			if (param.default === null) onchange(param, undefined);
			return;
		}
		const n = Number(raw);
		if (Number.isFinite(n)) onchange(param, n);
	}
</script>

<div class="grid grid-cols-2 gap-4">
	{#each defs as param (param.key)}
		<Field.Field>
			<Field.Label for={`${idPrefix}-param-${param.key}`}>{param.label}</Field.Label>
			<Input
				id={`${idPrefix}-param-${param.key}`}
				max={param.max}
				min={param.min}
				oninput={(e) => onInput(param, e.currentTarget.value)}
				placeholder={param.default !== null && param.default !== undefined
					? String(param.default)
					: 'unset'}
				step={param.step ?? 'any'}
				type="number"
				value={values[param.key] ?? ''}
			/>
			{#if param.description}
				<Field.Description>{param.description}</Field.Description>
			{/if}
		</Field.Field>
	{/each}
</div>

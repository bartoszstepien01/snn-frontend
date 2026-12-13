<script lang="ts">
	import type { ParamFieldDef, ParamValue } from '$lib/snn/types';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select/index';
	import { enumOption, validateParamValue } from '$lib/snn/params';

	let {
		columns = 2,
		defs,
		idPrefix,
		onchange,
		values
	}: {
		columns?: 1 | 2;
		defs: ParamFieldDef[];
		idPrefix: string;
		onchange: (param: ParamFieldDef, value: ParamValue | undefined) => void;
		values: Record<string, unknown>;
	} = $props();

	let badInputs = $state<Record<string, boolean>>({});

	$effect(() => {
		void defs;
		void idPrefix;
		badInputs = {};
	});

	function displayValue(key: string): number | string {
		const value = values[key];
		if (typeof value === 'number') {
			return Number.isFinite(value) ? value : '';
		}
		return '';
	}

	function errorFor(param: ParamFieldDef): null | string {
		if (badInputs[param.key]) return `${param.label} must be a valid number.`;
		return validateParamValue(param, values[param.key]);
	}

	function onBlur(param: ParamFieldDef, e: FocusEvent & { currentTarget: HTMLInputElement }) {
		if (e.currentTarget.validity.badInput) {
			badInputs = { ...badInputs, [param.key]: true };
			onchange(param, Number.NaN);
		}
	}

	function onNumberInput(param: ParamFieldDef, e: Event & { currentTarget: HTMLInputElement }) {
		const input = e.currentTarget;
		if (input.validity.badInput) {
			badInputs = { ...badInputs, [param.key]: true };
			return;
		}
		if (badInputs[param.key]) {
			const next = { ...badInputs };
			delete next[param.key];
			badInputs = next;
		}
		if (input.value === '') {
			onchange(param, undefined);
			return;
		}
		const n = Number(input.value);
		if (Number.isFinite(n)) onchange(param, n);
	}
</script>

<div class={['grid gap-4', columns === 2 && 'grid-cols-2']}>
	{#each defs as param (param.key)}
		{@const error = errorFor(param)}
		{#if param.type === 'BOOLEAN'}
			<Field.Field class="col-span-2" data-invalid={Boolean(error)}>
				<div class="flex items-center gap-2">
					<input
						id={`${idPrefix}-param-${param.key}`}
						checked={Boolean(values[param.key] ?? param.defaultValue ?? false)}
						onchange={(e) => onchange(param, e.currentTarget.checked)}
						type="checkbox"
					/>
					<Field.Label for={`${idPrefix}-param-${param.key}`}>
						{param.label}
						{#if param.required}<span class="text-destructive">*</span>{/if}
					</Field.Label>
				</div>
				{#if param.description}
					<Field.Description>{param.description}</Field.Description>
				{/if}
				<Field.Error errors={error ? [{ message: error }] : undefined} />
			</Field.Field>
		{:else if param.type === 'ENUM'}
			{@const enumOptions = param.enumValues ?? []}
			{@const enumItems = enumOptions.map((option) => ({ label: option, value: option }))}
			{@const currentValue = enumOption(param, values[param.key]) ?? ''}
			<Field.Field data-invalid={Boolean(error)}>
				<Field.Label for={`${idPrefix}-param-${param.key}`}>
					{param.label}
					{#if param.required}<span class="text-destructive">*</span>{/if}
				</Field.Label>
				<Select.Root
					disabled={enumOptions.length === 0}
					items={enumItems}
					onValueChange={(val) => {
						if (val) onchange(param, val.toLowerCase());
					}}
					type="single"
					value={currentValue}
				>
					<Select.Trigger
						id={`${idPrefix}-param-${param.key}`}
						class="w-full"
						aria-invalid={Boolean(error)}
					>
						<Select.Value
							placeholder={typeof param.defaultValue === 'string'
								? param.defaultValue
								: 'Select option…'}
						/>
					</Select.Trigger>
					<Select.Content>
						{#each enumOptions as option (option)}
							<Select.Item label={option} value={option}>{option}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				{#if param.description}
					<Field.Description>{param.description}</Field.Description>
				{/if}
				<Field.Error errors={error ? [{ message: error }] : undefined} />
			</Field.Field>
		{:else}
			<Field.Field data-invalid={Boolean(error)}>
				<Field.Label for={`${idPrefix}-param-${param.key}`}>
					{param.label}
					{#if param.required}<span class="text-destructive">*</span>{/if}
				</Field.Label>
				<Input
					id={`${idPrefix}-param-${param.key}`}
					aria-invalid={Boolean(error)}
					max={param.range?.max}
					min={param.range?.min}
					onblur={(e) => onBlur(param, e)}
					oninput={(e) => onNumberInput(param, e)}
					placeholder={param.defaultValue !== null && param.defaultValue !== undefined
						? String(param.defaultValue)
						: 'unset'}
					step={param.step ?? 'any'}
					type="number"
					value={displayValue(param.key)}
				/>
				{#if param.description}
					<Field.Description>{param.description}</Field.Description>
				{/if}
				<Field.Error errors={error ? [{ message: error }] : undefined} />
			</Field.Field>
		{/if}
	{/each}
</div>

<script lang="ts">
	import type { ParamFieldDef, ParamValue } from '$lib/snn/types';

	import * as Field from '$lib/components/ui/field/index';
	import { Input } from '$lib/components/ui/input/index';
	import * as Select from '$lib/components/ui/select';
	import {
		allParamKeys,
		enumOption,
		paramDefaults,
		paramSwitchPatch,
		validateParamValue
	} from '$lib/snn/params';
	import { plasticity, reactions } from '$lib/snn/settings.svelte';
	import {
		defaultReactionType,
		listPlasticityRules,
		listReactionStrategies,
		plasticityRuleDef,
		reactionStrategyDef,
		strategiesState
	} from '$lib/snn/strategies.svelte';
	import { validatePlasticity } from '$lib/snn/validation';
	import X from '@lucide/svelte/icons/x';

	import ParamsGrid from './ParamsGrid.svelte';

	const plasticityRules = $derived(listPlasticityRules());
	const ruleSelectItems = $derived(
		plasticityRules.map((rule) => ({ label: rule.name, value: rule.id }))
	);
	const ruleParamDefs = $derived(
		plasticityRuleDef(plasticity.rule)?.params ?? paramDefsFromValues(plasticity.params)
	);
	const ruleError = $derived(
		validatePlasticity(plasticity).find((err) => err.key === 'rule')?.message ?? null
	);

	function onRuleParamChange(param: ParamFieldDef, value: ParamValue | undefined) {
		if (value === undefined) delete plasticity.params[param.key];
		else plasticity.params[param.key] = value;
	}

	function switchRule(nextRule: string) {
		const def = plasticityRuleDef(nextRule);
		if (!def) {
			plasticity.rule = nextRule;
			return;
		}
		const keys = new Set(def.params.map((param) => param.key));
		const kept = Object.fromEntries(
			Object.entries(plasticity.params).filter(([key]) => keys.has(key))
		);
		plasticity.params = { ...paramDefaults(def.params), ...kept };
		plasticity.rule = nextRule;
	}

	const reactionStrategies = $derived(listReactionStrategies());
	const reactionSelectItems = $derived(
		reactionStrategies.map((strategy) => ({ label: strategy.name, value: strategy.id }))
	);

	let badReactionInputs = $state<Record<string, boolean>>({});

	function addReaction() {
		const reactionType = defaultReactionType();
		const def = reactionStrategyDef(reactionType);
		const base = def?.name.replaceAll(/\s+/g, '') || 'Reaction';
		let name = base;
		let suffix = 2;
		while (reactions.some((reaction) => reaction.name === name)) name = `${base}${suffix++}`;
		reactions.push({
			name,
			params: def ? paramDefaults(def.params) : {},
			reaction_type: reactionType
		});
	}

	function badKey(index: number, key: string): string {
		return `${index}:${key}`;
	}

	function fallbackParams(index: number): ParamFieldDef[] {
		const reaction = reactions[index];
		const def = reactionStrategyDef(reaction.reaction_type);
		if (def) return def.params;
		return paramDefsFromValues(reaction.params);
	}

	function onReactionBlur(
		index: number,
		param: ParamFieldDef,
		e: FocusEvent & { currentTarget: HTMLInputElement }
	) {
		const key = badKey(index, param.key);
		if (e.currentTarget.validity.badInput) {
			badReactionInputs = { ...badReactionInputs, [key]: true };
			reactions[index].params[param.key] = Number.NaN;
		}
	}

	function onReactionNumberInput(
		index: number,
		param: ParamFieldDef,
		e: Event & { currentTarget: HTMLInputElement }
	) {
		const key = badKey(index, param.key);
		const input = e.currentTarget;
		if (input.validity.badInput) {
			badReactionInputs = { ...badReactionInputs, [key]: true };
			return;
		}
		if (badReactionInputs[key]) {
			const next = { ...badReactionInputs };
			delete next[key];
			badReactionInputs = next;
		}
		if (input.value === '') {
			delete reactions[index].params[param.key];
			return;
		}
		const n = Number(input.value);
		if (Number.isFinite(n)) reactions[index].params[param.key] = n;
	}

	function paramDefsFromValues(params: Record<string, ParamValue>): ParamFieldDef[] {
		return Object.entries(params).map(([key, val]) => ({
			key,
			label: key,
			required: false,
			type: typeof val === 'boolean' ? 'BOOLEAN' : typeof val === 'string' ? 'ENUM' : 'NUMBER'
		}));
	}

	function reactionParamError(index: number, param: ParamFieldDef): null | string {
		if (badReactionInputs[badKey(index, param.key)]) {
			return `${param.label} must be a valid number.`;
		}
		return validateParamValue(param, reactions[index].params[param.key]);
	}

	function reactionTypeError(reactionType: string): null | string {
		if (!strategiesState.loaded) return null;
		if (!reactionType) return 'Reaction type is required.';
		if (!reactionStrategyDef(reactionType)) return `Unknown reaction type "${reactionType}".`;
		return null;
	}

	function switchReactionType(index: number, nextType: string) {
		const nextDef = reactionStrategyDef(nextType);
		const patch = paramSwitchPatch(nextDef?.params ?? [], allParamKeys(reactionStrategies));
		const nextParams: Record<string, ParamValue> = {};
		for (const [k, v] of Object.entries(patch)) {
			if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') {
				nextParams[k] = v;
			}
		}
		reactions[index].reaction_type = nextType;
		reactions[index].params = nextParams;
	}
</script>

<section>
	<h3 class="text-sm font-semibold">Plasticity</h3>
	<div class="mt-3 space-y-3">
		<Field.Field data-invalid={Boolean(ruleError)}>
			<Field.Label class="text-[11px]" for="plasticity-rule">Rule</Field.Label>
			<Select.Root
				items={ruleSelectItems}
				onValueChange={(value) => {
					if (value) switchRule(value);
				}}
				type="single"
				value={plasticity.rule}
			>
				<Select.Trigger
					id="plasticity-rule"
					class="h-7 w-full text-xs"
					aria-invalid={Boolean(ruleError)}
				>
					<Select.Value placeholder="Select plasticity rule" />
				</Select.Trigger>
				<Select.Content>
					{#each plasticityRules as rule (rule.id)}
						<Select.Item label={rule.name} value={rule.id}>{rule.name}</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>
			<Field.Error errors={ruleError ? [{ message: ruleError }] : undefined} />
		</Field.Field>
		<ParamsGrid
			defs={ruleParamDefs}
			idPrefix="plasticity"
			onchange={onRuleParamChange}
			values={plasticity.params}
		/>
	</div>
</section>

<section>
	<div class="flex items-center justify-between gap-2">
		<h3 class="text-sm font-semibold">Reactions</h3>
		<button
			class="border px-2 py-1 text-xs hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
			disabled={!strategiesState.loaded || reactionStrategies.length === 0}
			onclick={addReaction}
			type="button"
		>
			Add reaction
		</button>
	</div>
	<div class="mt-3 space-y-3">
		{#each reactions as reaction, index (index)}
			{@const paramDefs = fallbackParams(index)}
			{@const typeErr = reactionTypeError(reaction.reaction_type)}
			<div class="space-y-2 border p-2.5">
				<div class="flex items-start gap-2">
					<Field.Field class="flex-1">
						<Field.Label class="text-[11px]" for={`reaction-name-${index}`}>Name</Field.Label>
						<Input id={`reaction-name-${index}`} class="h-7 text-xs" bind:value={reaction.name} />
					</Field.Field>
					<button
						class="mt-5 text-muted-foreground hover:text-destructive"
						aria-label={`Remove ${reaction.name}`}
						onclick={() => reactions.splice(index, 1)}
						type="button"
					>
						<X class="size-4" />
					</button>
				</div>
				<Field.Field data-invalid={Boolean(typeErr)}>
					<Field.Label class="text-[11px]" for={`reaction-type-${index}`}>Type</Field.Label>
					<Select.Root
						items={reactionSelectItems}
						onValueChange={(value) => {
							if (value) switchReactionType(index, value);
						}}
						type="single"
						value={reaction.reaction_type}
					>
						<Select.Trigger
							id={`reaction-type-${index}`}
							class="h-7 w-full text-xs"
							aria-invalid={Boolean(typeErr)}
						>
							<Select.Value placeholder="Select reaction type" />
						</Select.Trigger>
						<Select.Content>
							{#each reactionStrategies as strategy (strategy.id)}
								<Select.Item label={strategy.name} value={strategy.id}>
									{strategy.name}
								</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
					<Field.Error errors={typeErr ? [{ message: typeErr }] : undefined} />
				</Field.Field>
				{#each paramDefs as param (param.key)}
					{@const paramErr = reactionParamError(index, param)}
					{@const currentVal = reaction.params[param.key]}
					<Field.Field data-invalid={Boolean(paramErr)}>
						{#if param.type === 'BOOLEAN'}
							<div class="flex items-center gap-2">
								<input
									id={`reaction-${index}-${param.key}`}
									checked={Boolean(currentVal ?? param.defaultValue ?? false)}
									onchange={(e) => {
										reaction.params[param.key] = e.currentTarget.checked;
									}}
									type="checkbox"
								/>
								<Field.Label class="text-[11px]" for={`reaction-${index}-${param.key}`}>
									{param.label}
									{#if param.required}<span class="text-destructive">*</span>{/if}
								</Field.Label>
							</div>
						{:else if param.type === 'ENUM'}
							{@const enumOptions = param.enumValues ?? []}
							{@const enumItems = enumOptions.map((option) => ({ label: option, value: option }))}
							<Field.Label class="text-[11px]" for={`reaction-${index}-${param.key}`}>
								{param.label}
								{#if param.required}<span class="text-destructive">*</span>{/if}
							</Field.Label>
							<Select.Root
								disabled={enumOptions.length === 0}
								items={enumItems}
								onValueChange={(value) => {
									if (value) reaction.params[param.key] = value.toLowerCase();
								}}
								type="single"
								value={enumOption(param, currentVal) ?? ''}
							>
								<Select.Trigger
									id={`reaction-${index}-${param.key}`}
									class="h-7 w-full text-xs"
									aria-invalid={Boolean(paramErr)}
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
						{:else}
							<Field.Label class="text-[11px]" for={`reaction-${index}-${param.key}`}>
								{param.label}
								{#if param.required}<span class="text-destructive">*</span>{/if}
							</Field.Label>
							<Input
								id={`reaction-${index}-${param.key}`}
								class="h-7 text-xs"
								aria-invalid={Boolean(paramErr)}
								max={param.range?.max}
								min={param.range?.min}
								onblur={(e) => onReactionBlur(index, param, e)}
								oninput={(e) => onReactionNumberInput(index, param, e)}
								placeholder={param.defaultValue !== null && param.defaultValue !== undefined
									? String(param.defaultValue)
									: 'unset'}
								step={param.step ?? 'any'}
								type="number"
								value={typeof currentVal === 'number' && Number.isFinite(currentVal)
									? currentVal
									: ''}
							/>
						{/if}
						{#if param.description}
							<Field.Description class="text-[10px]">{param.description}</Field.Description>
						{/if}
						<Field.Error errors={paramErr ? [{ message: paramErr }] : undefined} />
					</Field.Field>
				{/each}
			</div>
		{:else}
			<p class="text-xs text-muted-foreground">No reactions configured.</p>
		{/each}
	</div>
	{#if strategiesState.error && !strategiesState.loaded}
		<p class="mt-2 text-xs text-destructive">
			Could not load reaction schemas: {strategiesState.error}
		</p>
	{/if}
</section>

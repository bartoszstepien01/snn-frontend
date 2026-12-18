<script lang="ts">
	import type {
		ConnectionData,
		ParamFieldDef,
		ParamValue,
		RuleKind,
		WeightConfig
	} from '$lib/snn/types';

	import * as Field from '$lib/components/ui/field/index';
	import * as Select from '$lib/components/ui/select/index';
	import { weightConfigFor } from '$lib/graph/defaults';
	import {
		RULE_KIND_DEFS,
		RULE_PARAM_KEYS,
		ruleDef,
		WEIGHT_KIND_DEFS,
		weightDef
	} from '$lib/snn/connections';
	import { paramSwitchPatch } from '$lib/snn/params';
	import { listNeuronTypes } from '$lib/snn/settings.svelte';
	import Unplug from '@lucide/svelte/icons/unplug';

	import ParamsGrid from './ParamsGrid.svelte';

	let {
		data,
		id,
		onpatch
	}: {
		data?: Record<string, unknown>;
		id: string;
		onpatch: (id: string, patch: Record<string, unknown>) => void;
	} = $props();

	const d = $derived((data ?? {}) as ConnectionData);
	const activeRuleKind = $derived(d.rule?.kind ?? RULE_KIND_DEFS[0].id);
	const activeWeightKind = $derived(d.weight?.kind ?? WEIGHT_KIND_DEFS[0].id);
	const weightParams = $derived(weightDef(activeWeightKind).params);
	const ruleParams = $derived(ruleDef(activeRuleKind).params);
	const weightSelectItems = WEIGHT_KIND_DEFS.map((def) => ({ label: def.label, value: def.id }));
	const ruleSelectItems = RULE_KIND_DEFS.map((def) => ({ label: def.label, value: def.id }));

	function patch(next: Partial<ConnectionData>) {
		onpatch(id, next as Record<string, unknown>);
	}

	function patchRule(next: Partial<ConnectionData['rule']>) {
		patch({ rule: { ...d.rule, ...next } as ConnectionData['rule'] });
	}

	function patchWeight(weight: WeightConfig) {
		patch({ weight });
	}

	function patchWeightParam(param: ParamFieldDef, value: ParamValue | undefined) {
		const weight = d.weight ?? weightConfigFor(activeWeightKind as WeightConfig['kind']);
		patchWeight({
			...weight,
			kind: weight.kind,
			[param.key]: typeof value === 'number' ? value : undefined
		} as WeightConfig);
	}

	function switchRule(kind: RuleKind) {
		patchRule({
			...paramSwitchPatch(ruleDef(kind).params, RULE_PARAM_KEYS),
			kind
		} as Partial<ConnectionData['rule']>);
	}

	function switchWeight(kind: WeightConfig['kind']) {
		patchWeight(weightConfigFor(kind));
	}
</script>

<div class="flex items-center gap-3">
	<div class="flex size-16 shrink-0 items-center justify-center bg-muted text-muted-foreground">
		<Unplug size={32} />
	</div>
	<div>
		<p class="text-muted-foreground">Properties</p>
		<p class="text-lg font-semibold">Connection</p>
	</div>
</div>

<Field.Group class="mt-4">
	<Field.Set>
		<div class="grid grid-cols-2 gap-4">
			<Field.Field>
				<Field.Label for="from-type">From type</Field.Label>
				<Select.Root
					name="from-type"
					onValueChange={(val) => {
						if (val) patch({ fromType: val });
					}}
					type="single"
					value={d.fromType ?? 'all'}
				>
					<Select.Trigger id="from-type">
						<Select.Value placeholder="Source neuron type..." />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="all">all</Select.Item>
						{#each listNeuronTypes() as t (t)}
							<Select.Item value={t}>{t}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>
					Neuron types in the source group that project this connection.
				</Field.Description>
			</Field.Field>

			<Field.Field>
				<Field.Label for="to-type">To type</Field.Label>
				<Select.Root
					name="to-type"
					onValueChange={(val) => {
						if (val) patch({ toType: val });
					}}
					type="single"
					value={d.toType ?? 'all'}
				>
					<Select.Trigger id="to-type">
						<Select.Value placeholder="Target neuron type..." />
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="all">all</Select.Item>
						{#each listNeuronTypes() as t (t)}
							<Select.Item value={t}>{t}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
				<Field.Description>
					Neuron types in the target group that receive this connection.
				</Field.Description>
			</Field.Field>
		</div>

		<Field.Field>
			<div class="flex items-center gap-2">
				<input
					id="exclude-self"
					checked={d.excludeSelf ?? false}
					onchange={(e) => patch({ excludeSelf: e.currentTarget.checked })}
					type="checkbox"
				/>
				<Field.Label for="exclude-self">Exclude self</Field.Label>
			</div>
			<Field.Description>
				Prevents a group from connecting to itself. (YAML default: false)
			</Field.Description>
		</Field.Field>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<Field.Field>
			<Field.Label for="weight-kind">Weight</Field.Label>
			<Select.Root
				name="weight-kind"
				items={weightSelectItems}
				onValueChange={(val) => {
					if (val) switchWeight(val as WeightConfig['kind']);
				}}
				type="single"
				value={activeWeightKind}
			>
				<Select.Trigger id="weight-kind">
					<Select.Value placeholder="Weight distribution..." />
				</Select.Trigger>
				<Select.Content>
					{#each WEIGHT_KIND_DEFS as weightDef_ (weightDef_.id)}
						<Select.Item label={weightDef_.label} value={weightDef_.id}>
							{weightDef_.label}
						</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>
			<Field.Description>Exactly one weight strategy is emitted into the YAML.</Field.Description>
		</Field.Field>

		<ParamsGrid
			defs={weightParams}
			idPrefix={`weight-${id}`}
			onchange={patchWeightParam}
			values={(d.weight ?? {}) as Record<string, unknown>}
		/>
	</Field.Set>

	<Field.Separator />

	<Field.Set>
		<Field.Field>
			<Field.Label for="rule-kind">Topology rule</Field.Label>
			<Select.Root
				name="rule-kind"
				items={ruleSelectItems}
				onValueChange={(val) => {
					if (val) switchRule(val as RuleKind);
				}}
				type="single"
				value={activeRuleKind}
			>
				<Select.Trigger id="rule-kind">
					<Select.Value placeholder="Topology rule..." />
				</Select.Trigger>
				<Select.Content>
					{#each RULE_KIND_DEFS as ruleDef_ (ruleDef_.id)}
						<Select.Item label={ruleDef_.label} value={ruleDef_.id}>{ruleDef_.label}</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>
			<Field.Description>Connection pattern between source and target neurons.</Field.Description>
		</Field.Field>

		{#if ruleParams.length > 0}
			<ParamsGrid
				defs={ruleParams}
				idPrefix={`rule-${id}`}
				onchange={(param, value) => {
					patchRule({
						[param.key]: typeof value === 'number' ? value : undefined
					} as Partial<ConnectionData['rule']>);
				}}
				values={(d.rule ?? {}) as Record<string, unknown>}
			/>
		{/if}

		<Field.Field>
			<div class="flex items-center gap-2">
				<input
					id="allow-autapses"
					checked={d.rule?.allowAutapses ?? false}
					onchange={(e) => patchRule({ allowAutapses: e.currentTarget.checked })}
					type="checkbox"
				/>
				<Field.Label for="allow-autapses">Allow autapses</Field.Label>
			</div>
			<Field.Description
				>Allow a neuron to connect to itself. (YAML default: false)</Field.Description
			>
		</Field.Field>
	</Field.Set>
</Field.Group>

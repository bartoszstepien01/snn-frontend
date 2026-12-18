import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
	DEFAULT_RULE_KIND,
	DEFAULT_WEIGHT_KIND,
	RULE_KIND_DEFS,
	RULE_PARAM_KEYS,
	WEIGHT_KIND_DEFS,
	ruleDef,
	weightDef
} from '../../src/lib/snn/connections.ts';
import type { RuleKind, WeightConfig } from '../../src/lib/snn/types.ts';

test('default connection kinds are the first registered definitions', () => {
	assert.equal(DEFAULT_RULE_KIND, 'all_to_all');
	assert.equal(DEFAULT_WEIGHT_KIND, 'fixed');
	assert.equal(RULE_KIND_DEFS[0].id, DEFAULT_RULE_KIND);
	assert.equal(WEIGHT_KIND_DEFS[0].id, DEFAULT_WEIGHT_KIND);
});

test('ruleDef exposes the editable parameters of each rule', () => {
	assert.deepEqual(ruleDef('all_to_all').params, []);
	assert.deepEqual(ruleDef('one_to_one').params, []);

	const probabilistic = ruleDef('probabilistic').params[0];
	assert.equal(probabilistic.key, 'probability');
	assert.equal(probabilistic.defaultValue, 0.5);
	assert.equal(probabilistic.required, true);
	assert.deepEqual(probabilistic.range, {
		max: 1,
		maxInclusive: true,
		min: 0,
		minInclusive: true
	});

	for (const kind of ['fixed_in_degree', 'fixed_out_degree'] as const) {
		const count = ruleDef(kind).params[0];
		assert.equal(count.key, 'count');
		assert.equal(count.step, 1);
		assert.deepEqual(count.range, { min: 0, minInclusive: true });
	}
});

test('weightDef exposes the editable parameters of each weight kind', () => {
	assert.deepEqual(weightDef('fixed').params.map((p) => [p.key, p.defaultValue]), [
		['value', 1]
	]);
	assert.deepEqual(weightDef('uniform').params.map((p) => [p.key, p.defaultValue]), [
		['min', 0],
		['max', 1]
	]);

	const normal = weightDef('normal').params;
	assert.deepEqual(normal.map((p) => [p.key, p.defaultValue]), [
		['mean', 1],
		['std', 0.2]
	]);
	assert.deepEqual(normal[1].range, { min: 0, minInclusive: true });
});

test('unknown kinds fall back to an empty definition using the kind as label', () => {
	assert.deepEqual(ruleDef('unknown-rule' as RuleKind), {
		id: 'unknown-rule',
		label: 'unknown-rule',
		params: []
	});
	assert.deepEqual(weightDef('unknown-weight' as WeightConfig['kind']), {
		id: 'unknown-weight',
		label: 'unknown-weight',
		params: []
	});
});

test('RULE_PARAM_KEYS lists each rule parameter once', () => {
	assert.deepEqual(RULE_PARAM_KEYS, ['probability', 'count']);
	assert.equal(new Set(RULE_PARAM_KEYS).size, RULE_PARAM_KEYS.length);
});

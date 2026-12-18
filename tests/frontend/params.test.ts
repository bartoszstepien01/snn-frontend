import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
	allParamKeys,
	collectSetParams,
	paramDefaults,
	paramSwitchPatch,
	validateParamList,
	validateParamValue
} from '../../src/lib/snn/params.ts';
import type { ParamFieldDef } from '../../src/lib/snn/types.ts';

function numberParam(overrides: Partial<ParamFieldDef> = {}): ParamFieldDef {
	return {
		key: 'rate',
		label: 'Rate',
		required: true,
		type: 'NUMBER',
		...overrides
	};
}

test('allParamKeys returns every key once in first-seen order', () => {
	assert.deepEqual(
		allParamKeys([
			{ params: [{ key: 'a', label: 'A', type: 'NUMBER' }, { key: 'b', label: 'B', type: 'NUMBER' }] },
			{ params: [{ key: 'b', label: 'B', type: 'NUMBER' }, { key: 'c', label: 'C', type: 'NUMBER' }] }
		]),
		['a', 'b', 'c']
	);
	assert.deepEqual(allParamKeys([]), []);
});

test('collectSetParams keeps only values matching the declared type', () => {
	const params: ParamFieldDef[] = [
		numberParam({ key: 'count' }),
		{ key: 'enabled', label: 'Enabled', type: 'BOOLEAN' },
		{ enumValues: ['FAST', 'SLOW'], key: 'mode', label: 'Mode', type: 'ENUM' }
	];

	assert.deepEqual(
		collectSetParams(params, { count: 3, enabled: false, mode: 'FAST' }),
		{ count: 3, enabled: false, mode: 'FAST' }
	);
	assert.deepEqual(
		collectSetParams(params, {
			count: Number.NaN,
			enabled: 'true',
			mode: ''
		}),
		{}
	);
	assert.deepEqual(collectSetParams(params, { count: '3', enabled: true, mode: 7 }), {
		enabled: true
	});
});

test('paramDefaults skips missing, empty, and null defaults', () => {
	const params: ParamFieldDef[] = [
		numberParam({ defaultValue: 0.5, key: 'ratio' }),
		numberParam({ defaultValue: 0, key: 'zero' }),
		numberParam({ defaultValue: '', key: 'empty' }),
		numberParam({ defaultValue: null, key: 'null' }),
		numberParam({ key: 'unset' })
	];

	assert.deepEqual(paramDefaults(params), { ratio: 0.5, zero: 0 });
});

test('paramSwitchPatch clears removed keys and resets the new params', () => {
	const patch = paramSwitchPatch(
		[
			numberParam({ defaultValue: 2, key: 'b' }),
			numberParam({ key: 'c' })
		],
		['a', 'b', 'c']
	);

	assert.deepEqual(Object.keys(patch).sort(), ['a', 'b', 'c']);
	assert.equal('a' in patch, true);
	assert.equal(patch.a, undefined);
	assert.equal(patch.b, 2);
	assert.equal('c' in patch, true);
	assert.equal(patch.c, undefined);
});

test('validateParamValue enforces required values and types', () => {
	assert.equal(validateParamValue(numberParam(), undefined), 'Rate is required.');
	assert.equal(validateParamValue(numberParam(), ''), 'Rate is required.');
	assert.equal(validateParamValue(numberParam({ required: false }), null), null);
	assert.equal(validateParamValue(numberParam(), '1'), 'Rate must be a valid number.');
	assert.equal(validateParamValue(numberParam(), Number.POSITIVE_INFINITY), 'Rate must be a valid number.');
	assert.equal(validateParamValue(numberParam(), 1), null);

	const flag: ParamFieldDef = { key: 'flag', label: 'Flag', type: 'BOOLEAN' };
	assert.equal(validateParamValue(flag, true), null);
	assert.equal(validateParamValue(flag, 'true'), 'Flag must be true or false.');
});

test('validateParamValue checks enum membership', () => {
	const mode: ParamFieldDef = {
		enumValues: ['FAST', 'SLOW'],
		key: 'mode',
		label: 'Mode',
		type: 'ENUM'
	};

	assert.equal(validateParamValue(mode, 'FAST'), null);
	assert.equal(validateParamValue(mode, 'fast'), 'Mode must be one of: FAST, SLOW.');
	assert.equal(validateParamValue(mode, 1), 'Mode must be a valid option.');
	assert.equal(
		validateParamValue({ key: 'mode', label: 'Mode', type: 'ENUM' }, 'ANTHING'),
		null
	);
});

test('validateParamValue enforces integer steps and ranges', () => {
	const integer = numberParam({ step: 1 });
	assert.equal(validateParamValue(integer, 1.5), 'Rate must be an integer.');
	assert.equal(validateParamValue(integer, 2), null);

	const exclusiveMin = numberParam({ range: { min: 0, minInclusive: false } });
	assert.equal(validateParamValue(exclusiveMin, 0), 'Rate must be > 0.');
	assert.equal(validateParamValue(exclusiveMin, 0.1), null);

	const inclusiveMin = numberParam({ range: { min: 0, minInclusive: true } });
	assert.equal(validateParamValue(inclusiveMin, 0), null);
	assert.equal(validateParamValue(inclusiveMin, -1), 'Rate must be ≥ 0.');

	const exclusiveMax = numberParam({ range: { max: 1, maxInclusive: false } });
	assert.equal(validateParamValue(exclusiveMax, 1), 'Rate must be < 1.');
	assert.equal(validateParamValue(exclusiveMax, 0.99), null);

	const inclusiveMax = numberParam({ range: { max: 1, maxInclusive: true } });
	assert.equal(validateParamValue(inclusiveMax, 1), null);
	assert.equal(validateParamValue(inclusiveMax, 2), 'Rate must be ≤ 1.');
});

test('validateParamList reports every invalid parameter', () => {
	const params: ParamFieldDef[] = [
		numberParam({ key: 'count', label: 'Count', range: { min: 1 } }),
		{ key: 'mode', label: 'Mode', type: 'ENUM', enumValues: ['A', 'B'] }
	];

	assert.deepEqual(validateParamList(params, { count: 0, mode: 'C' }), [
		{ key: 'count', message: 'Count must be ≥ 1.' },
		{ key: 'mode', message: 'Mode must be one of: A, B.' }
	]);
	assert.deepEqual(validateParamList(params, { count: 2, mode: 'A' }), []);
});

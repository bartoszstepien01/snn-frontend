import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
	isValidConfigName,
	readNameInput,
	sanitizeName
} from '../../src/lib/snn/names.ts';

test('isValidConfigName accepts simple names and folders', () => {
	for (const name of [
		'a',
		'Mouse',
		'mouse-2',
		'mouse_2',
		'examples/Mouse',
		'a/b/c',
		'a'.repeat(64),
		`${'a'.repeat(64)}/${'b'.repeat(64)}`
	]) {
		assert.equal(isValidConfigName(name), true, name);
	}
});

test('isValidConfigName rejects unsafe or malformed names', () => {
	for (const name of [
		'',
		'Mouse v1',
		'Mouse.v1',
		'Mouse!',
		'/Mouse',
		'Mouse/',
		'a//b',
		'a/b/',
		'a'.repeat(65),
		`a/${'b'.repeat(65)}`,
		'../Mouse',
		'Mouse\\v1'
	]) {
		assert.equal(isValidConfigName(name), false, name);
	}
});

test('sanitizeName drops characters that are not name-safe', () => {
	assert.equal(sanitizeName('My Mouse! 1'), 'MyMouse1');
	assert.equal(sanitizeName('examples/My-Mouse_1'), 'examplesMy-Mouse_1');
	assert.equal(sanitizeName('zażółć'), 'za');
	assert.equal(sanitizeName(''), '');
});

test('readNameInput sanitizes the value and writes it back to the input', () => {
	const input = { value: ' My Mouse! ' };

	const result = readNameInput({ currentTarget: input } as unknown as Event);

	assert.equal(result, 'MyMouse');
	assert.equal(input.value, 'MyMouse');
});

test('readNameInput leaves an already safe value untouched', () => {
	const input = { value: 'Mouse-1' };

	assert.equal(readNameInput({ currentTarget: input } as unknown as Event), 'Mouse-1');
	assert.equal(input.value, 'Mouse-1');
});

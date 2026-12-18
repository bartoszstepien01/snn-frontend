import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
	hasWildcard,
	matchGroupPairs,
	type TreeNode
} from '../../src/lib/yaml/wildcards.ts';

function leaf(name: string, path: string): TreeNode {
	return {
		children: [],
		entries: [{ count: 1, type: 'RS' }],
		id: `id-${path}`,
		isLeaf: true,
		name,
		path
	};
}

function group(name: string, path: string, children: TreeNode[]): TreeNode {
	return {
		children,
		entries: [],
		id: `id-${path}`,
		isLeaf: false,
		name,
		path
	};
}

const tree = group('', '', [
	group('input', 'input', [leaf('left', 'input.left'), leaf('right', 'input.right')]),
	group('output', 'output', [
		leaf('left', 'output.left'),
		leaf('right', 'output.right')
	])
]);

test('hasWildcard recognises numeric wildcard segments only', () => {
	assert.equal(hasWildcard('[0]'), true);
	assert.equal(hasWildcard('input.[0]'), true);
	assert.equal(hasWildcard('input.[0].output'), true);
	assert.equal(hasWildcard('input.left'), false);
	assert.equal(hasWildcard('input.[x]'), false);
	assert.equal(hasWildcard(''), false);
});

test('matchGroupPairs resolves exact paths', () => {
	assert.deepEqual(matchGroupPairs(tree, 'input.left', 'output.right', false), [
		['input.left', 'output.right']
	]);
	assert.deepEqual(matchGroupPairs(tree, 'input.left', 'missing', false), []);
});

test('matchGroupPairs pairs wildcard groups by binding', () => {
	assert.deepEqual(matchGroupPairs(tree, 'input.[0]', 'output.[0]', false), [
		['input.left', 'output.left'],
		['input.right', 'output.right']
	]);
});

test('matchGroupPairs supports the same wildcard used in both patterns', () => {
	const wildcardTree = group('', '', [
		group('A', 'A', [leaf('x', 'A.x'), leaf('y', 'A.y')]),
		group('B', 'B', [leaf('x', 'B.x'), leaf('z', 'B.z')])
	]);

	assert.deepEqual(matchGroupPairs(wildcardTree, '[0].[1]', 'B.[1]', false), [
		['A.x', 'B.x'],
		['B.x', 'B.x'],
		['B.z', 'B.z']
	]);
});

test('matchGroupPairs excludes a group connected to itself', () => {
	const selfTree = group('', '', [
		group('G1', 'G1', [leaf('n', 'G1.n')]),
		group('G2', 'G2', [leaf('n', 'G2.n')])
	]);

	assert.deepEqual(matchGroupPairs(selfTree, '[0].[1]', '[0].[1]', false), [
		['G1.n', 'G1.n'],
		['G2.n', 'G2.n']
	]);
	assert.deepEqual(matchGroupPairs(selfTree, '[0].[1]', '[0].[1]', true), []);
});

test('matchGroupPairs returns an empty list for unbound wildcards', () => {
	assert.deepEqual(matchGroupPairs(tree, '[0]', 'output.[0]', false), []);
});

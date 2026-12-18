import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Node } from '@xyflow/svelte';

import { computeSize, placeTree } from '../../src/lib/yaml/layout.ts';
import type { TreeNode } from '../../src/lib/yaml/wildcards.ts';

function leaf(name: string, path: string): TreeNode {
	return {
		children: [],
		entries: [{ count: 2, type: 'RS' }],
		id: `id-${path}`,
		isLeaf: true,
		name,
		path
	};
}

function group(name: string, path: string, children: TreeNode[], id = `id-${path}`): TreeNode {
	return {
		children,
		entries: [],
		id,
		isLeaf: false,
		name,
		path
	};
}

test('computeSize uses fixed row dimensions for leaf groups', () => {
	assert.deepEqual(computeSize(leaf('A', 'A')), { height: 96, width: 190 });
});

test('computeSize stacks child groups with headers and gaps', () => {
	const parent = group('P', 'P', [leaf('A', 'P.A'), leaf('B', 'P.B')]);
	// 96 + 40 + 96 + 40 inner height, plus the 60px header.
	assert.deepEqual(computeSize(parent), { height: 332, width: 240 });
});

test('placeTree lays out root children left to right', () => {
	const root = group('', '', [leaf('A', 'A'), group('B', 'B', [leaf('C', 'B.C')])], '__root__');
	const nodes: Node[] = [];
	const pathToId = new Map<string, string>();

	placeTree(root, 0, 0, null, nodes, pathToId);

	const a = nodes.find((n) => n.id === 'id-A');
	const b = nodes.find((n) => n.id === 'id-B');
	assert.ok(a);
	assert.ok(b);
	assert.equal(a.type, 'neuronGroup');
	assert.equal(a.parentId, undefined);
	assert.deepEqual(a.position, { x: 0, y: 0 });
	assert.deepEqual(a.data, { name: 'A', neurons: [{ count: 2, type: 'RS' }] });

	assert.equal(b.type, 'neuronGroupParent');
	assert.deepEqual(b.position, { x: 270, y: 0 });
	assert.equal(b.width, 240);
	assert.equal(b.height, 196);
	assert.equal(pathToId.get('A'), 'id-A');
	assert.equal(pathToId.get('B'), 'id-B');
});

test('placeTree nests children under their group with relative positions', () => {
	const root = group('', '', [group('B', 'B', [leaf('C', 'B.C'), leaf('D', 'B.D')])], '__root__');
	const nodes: Node[] = [];
	const pathToId = new Map<string, string>();

	placeTree(root, 10, 20, null, nodes, pathToId);

	const parent = nodes.find((n) => n.id === 'id-B');
	const c = nodes.find((n) => n.id === 'id-B.C');
	const d = nodes.find((n) => n.id === 'id-B.D');
	assert.ok(parent);
	assert.ok(c);
	assert.ok(d);

	assert.equal(parent.parentId, undefined);
	assert.deepEqual(parent.position, { x: 10, y: 20 });

	assert.equal(c.parentId, parent.id);
	assert.equal(c.extent, 'parent');
	assert.deepEqual(c.position, { x: 30, y: 80 });
	assert.equal(d.parentId, parent.id);
	assert.deepEqual(d.position, { x: 30, y: 216 });

	assert.equal(pathToId.get('B'), 'id-B');
	assert.equal(pathToId.get('B.C'), 'id-B.C');
	assert.equal(pathToId.get('B.D'), 'id-B.D');
});

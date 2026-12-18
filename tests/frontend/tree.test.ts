import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Node } from '@xyflow/svelte';

import {
	descendantIdsOf,
	dotPathOf,
	isGroupNode,
	nameOf
} from '../../src/lib/graph/tree.ts';

function node(id: string, type?: string, name?: string, parentId?: string): Node {
	return {
		data: name === undefined ? {} : { name },
		id,
		position: { x: 0, y: 0 },
		...(parentId ? { parentId } : {}),
		...(type ? { type } : {})
	} as Node;
}

test('isGroupNode recognises both group node types', () => {
	assert.equal(isGroupNode(node('a', 'neuronGroup')), true);
	assert.equal(isGroupNode(node('b', 'neuronGroupParent')), true);
	assert.equal(isGroupNode(node('c', 'inputNode')), false);
	assert.equal(isGroupNode(node('d', 'outputNode')), false);
	assert.equal(isGroupNode(node('e')), false);
});

test('nameOf prefers the node name and falls back to the id', () => {
	assert.equal(nameOf(node('a', 'neuronGroup', 'Cortex')), 'Cortex');
	assert.equal(nameOf(node('a', 'neuronGroup', '')), '');
	assert.equal(nameOf(node('a', 'neuronGroup')), 'a');
});

test('dotPathOf builds the full path from ancestors', () => {
	const nodes = [
		node('root', 'neuronGroupParent', 'Cortex'),
		node('mid', 'neuronGroupParent', 'Layer', 'root'),
		node('leaf', 'neuronGroup', 'Neurons', 'mid'),
		node('unrelated', 'neuronGroup', 'Other')
	];

	assert.equal(dotPathOf(nodes[0], nodes), 'Cortex');
	assert.equal(dotPathOf(nodes[1], nodes), 'Cortex.Layer');
	assert.equal(dotPathOf(nodes[2], nodes), 'Cortex.Layer.Neurons');
	assert.equal(dotPathOf(nodes[3], nodes), 'Other');
});

test('descendantIdsOf includes the node and all nested children', () => {
	const nodes = [
		node('a', 'neuronGroupParent', 'A'),
		node('b', 'neuronGroupParent', 'B', 'a'),
		node('c', 'neuronGroup', 'C', 'b'),
		node('d', 'neuronGroup', 'D'),
		node('e', 'neuronGroup', 'E', 'd')
	];

	assert.deepEqual([...descendantIdsOf('a', nodes)].sort(), ['a', 'b', 'c']);
	assert.deepEqual([...descendantIdsOf('d', nodes)].sort(), ['d', 'e']);
	assert.deepEqual([...descendantIdsOf('c', nodes)], ['c']);
	assert.deepEqual([...descendantIdsOf('missing', nodes)], ['missing']);
});

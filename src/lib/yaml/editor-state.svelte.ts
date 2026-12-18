import { graph } from '$lib/graph/graph-store.svelte';
import { neuronTypes } from '$lib/snn/settings.svelte';

import { exportYamlConfig } from './export';
import { parseYamlConfig } from './import';

/**
 * Shared YAML document backing the text editor tab. The graph is the primary
 * source of truth: opening the tab pulls the current graph unless the buffer
 * has unsaved edits, and edits are parsed back into the graph when valid.
 */
class YamlEditorState {
	/** Canonical YAML of the graph at the moment of the last sync. */
	appliedGraphYaml = $state<null | string>(null);
	error = $state<null | string>(null);
	/** Text that was last successfully applied to (or pulled from) the graph. */
	syncedText = $state<null | string>(null);
	text = $state('');

	isDirty = $derived(this.syncedText !== this.text);

	/** Parse editor text into the graph. Returns false and keeps the error on failure. */
	apply(text = this.text): boolean {
		const result = parseYamlConfig(text);
		if (!result.ok) {
			this.error = result.error;
			return false;
		}
		graph.nodes = result.nodes;
		graph.edges = result.edges;
		graph.clearSelection();
		this.text = text;
		this.syncedText = text;
		this.appliedGraphYaml = this.exportText();
		this.error = null;
		return true;
	}

	exportText(): string {
		return exportYamlConfig(graph.nodes, graph.edges, neuronTypes).text;
	}

	/** Load YAML from the graph, keeping unsaved editor edits unless forced. */
	pullFromGraph(force = false): void {
		const current = this.exportText();
		if (!force && this.syncedText !== null && this.text !== this.syncedText) return;
		if (!force && this.appliedGraphYaml === current) return;
		this.showText(current);
	}

	/** Replace the editor buffer with a specific YAML snapshot (e.g. a failed save payload). */
	showText(text: string): void {
		this.text = text;
		this.syncedText = text;
		this.appliedGraphYaml = text;
		this.error = null;
	}
}

export const yamlEditor = new YamlEditorState();

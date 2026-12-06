<script lang="ts">
	import type { EditorDiagnostic } from '$lib/yaml/diagnostics';

	import {
		autocompletion,
		type CompletionContext,
		type CompletionResult
	} from '@codemirror/autocomplete';
	import { yaml } from '@codemirror/lang-yaml';
	import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
	import { type Diagnostic, forceLinting, linter, lintGutter } from '@codemirror/lint';
	import { EditorState } from '@codemirror/state';
	import { EditorView } from '@codemirror/view';
	import { tags } from '@lezer/highlight';
	import { onMount } from 'svelte';
	import { parse } from 'yaml';

	let {
		onchange,
		readonly = false,
		serverErrors = [],
		value = ''
	}: {
		onchange?: (value: string) => void;
		readonly?: boolean;
		serverErrors?: EditorDiagnostic[];
		value?: string;
	} = $props();

	let container: HTMLDivElement;
	let view: EditorView | null = null;
	let lastEmitted = '';
	let suppressChanges = false;

	const completionKeys = [
		'allow_autapses',
		'connections',
		'count',
		'dopamine',
		'exclude_self',
		'fixed',
		'from',
		'from_type',
		'groups',
		'inputs',
		'input_type',
		'max',
		'mean',
		'min',
		'name',
		'neuron_types',
		'neurons',
		'normal',
		'outputs',
		'output_type',
		'params',
		'plasticity',
		'probability',
		'reaction_type',
		'reactions',
		'rule',
		'source_group',
		'source_type',
		'std',
		'stdp',
		'subgroups',
		'target_group',
		'target_type',
		'to',
		'to_type',
		'tau_ms',
		'type',
		'uniform',
		'weight'
	];

	/** Syntax colors resolve against the app theme's CSS variables. */
	function theme() {
		return EditorView.theme({
			'&': {
				backgroundColor: 'var(--background)',
				color: 'var(--foreground)',
				fontSize: '12px',
				height: '100%'
			},
			'&.cm-focused': { outline: 'none' },
			'.cm-activeLine': { backgroundColor: 'var(--muted)' },
			'.cm-activeLineGutter': { backgroundColor: 'var(--muted)' },
			'.cm-content': { caretColor: 'var(--foreground)', padding: '12px 0' },
			'.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--foreground)' },
			'.cm-gutters': {
				backgroundColor: 'var(--background)',
				borderRight: '1px solid var(--border)',
				color: 'var(--muted-foreground)'
			},
			'.cm-scroller': { fontFamily: 'var(--font-mono)', overflow: 'auto' },
			'.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
				backgroundColor: 'var(--muted)'
			},
			'.cm-tooltip': {
				backgroundColor: 'var(--popover)',
				border: '1px solid var(--border)',
				color: 'var(--popover-foreground)'
			},
			'.cm-tooltip-autocomplete ul li[aria-selected]': {
				backgroundColor: 'var(--accent)',
				color: 'var(--accent-foreground)'
			}
		});
	}

	function yamlCompletions(context: CompletionContext): CompletionResult | null {
		const word = context.matchBefore(/[\w-]*/);
		if (!word || (word.from === word.to && !context.explicit)) return null;
		return {
			from: word.from,
			options: completionKeys.map((label) => ({ label, type: 'property' }))
		};
	}

	function yamlDiagnostics(editor: EditorView): Diagnostic[] {
		const text = editor.state.doc.toString();
		if (!text.trim()) return [];
		try {
			parse(text);
		} catch (err) {
			const pos = (err as { linePos?: { col: number; line: number }[] }).linePos?.[0];
			const message = err instanceof Error ? err.message : 'Invalid YAML';
			if (pos) {
				const line = editor.state.doc.line(Math.min(Math.max(pos.line, 1), editor.state.doc.lines));
				const from = Math.min(line.from + Math.max(pos.col - 1, 0), line.to);
				return [
					{
						from,
						message,
						severity: 'error',
						to: Math.min(from + 1, editor.state.doc.length)
					}
				];
			}
			return [{ from: 0, message, severity: 'error', to: editor.state.doc.length }];
		}

		if (serverErrors.length === 0) return [];
		const doc = editor.state.doc;
		return serverErrors.map((error): Diagnostic => {
			if (error.line === undefined) {
				return { from: 0, message: error.message, severity: 'error', to: doc.length };
			}
			const line = doc.line(Math.min(Math.max(error.line, 1), doc.lines));
			const from = Math.min(line.from + Math.max((error.column ?? 1) - 1, 0), line.to);
			return {
				from,
				message: error.message,
				severity: 'error',
				to: Math.min(from + 1, doc.length)
			};
		});
	}

	const highlight = HighlightStyle.define([
		{ color: 'var(--code-key)', tag: tags.propertyName },
		{ color: 'var(--code-string)', tag: tags.string },
		{ color: 'var(--code-number)', tag: [tags.number, tags.bool, tags.atom] },
		{ color: 'var(--code-comment)', fontStyle: 'italic', tag: tags.lineComment },
		{ color: 'var(--muted-foreground)', tag: tags.separator }
	]);

	onMount(() => {
		view = new EditorView({
			parent: container,
			state: EditorState.create({
				doc: value,
				extensions: [
					yaml(),
					theme(),
					syntaxHighlighting(highlight),
					autocompletion({ override: [yamlCompletions] }),
					lintGutter(),
					linter(yamlDiagnostics, { delay: 250 }),
					EditorView.editable.of(!readonly),
					EditorView.lineWrapping,
					EditorView.updateListener.of((update) => {
						if (!update.docChanged) return;
						const doc = update.state.doc.toString();
						lastEmitted = doc;
						if (!suppressChanges) onchange?.(doc);
					})
				]
			})
		});

		return () => {
			view?.destroy();
			view = null;
		};
	});

	// Re-run linting when a save attempt reports new backend errors.
	$effect(() => {
		void serverErrors;
		if (view) forceLinting(view);
	});

	// Reflect external buffer changes (formatting, reload from graph) in the editor.
	$effect(() => {
		const next = value;
		if (!view || next === lastEmitted || next === view.state.doc.toString()) return;
		suppressChanges = true;
		view.dispatch({
			changes: { from: 0, insert: next, to: view.state.doc.length }
		});
		suppressChanges = false;
	});
</script>

<div bind:this={container} class="h-full min-h-0 overflow-hidden"></div>

<script lang="ts">
	import type { EditorDiagnostic } from '$lib/yaml/diagnostics';

	import {
		autocompletion,
		type CompletionContext,
		type CompletionResult
	} from '@codemirror/autocomplete';
	import { defaultKeymap, indentWithTab } from '@codemirror/commands';
	import { yaml } from '@codemirror/lang-yaml';
	import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
	import { type Diagnostic, linter, lintGutter, setDiagnostics } from '@codemirror/lint';
	import { EditorState } from '@codemirror/state';
	import { EditorView, keymap, lineNumbers } from '@codemirror/view';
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
	let lastScrolledErrors: EditorDiagnostic[] = [];

	const completionKeys = [
		'allow_autapses',
		'connections',
		'count',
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
		'subgroups',
		'target_group',
		'target_type',
		'to',
		'to_type',
		'type',
		'uniform',
		'weight'
	];

	function collectDiagnostics(text: string): EditorDiagnostic[] {
		if (!text.trim()) return [];
		try {
			parse(text);
		} catch (err) {
			const pos = (err as { linePos?: { col: number; line: number }[] }).linePos?.[0];
			const rawMessage = err instanceof Error ? err.message : 'Invalid YAML';
			const message = rawMessage.split('\n')[0]?.trim() || rawMessage;
			if (pos) {
				return [{ column: pos.col, line: pos.line, message }];
			}
			return [{ message }];
		}
		return serverErrors;
	}

	function findTokenEnd(lineText: string, startCol: number): number {
		let idx = startCol;
		while (idx < lineText.length && !/[\s,:]/.test(lineText[idx])) {
			idx += 1;
		}
		return idx > startCol ? idx : startCol + 1;
	}

	function refreshDiagnostics(editorView: EditorView, scrollToFirst = false) {
		const doc = editorView.state.doc;
		const errors = collectDiagnostics(doc.toString());
		editorView.dispatch(setDiagnostics(editorView.state, toLintDiagnostics(doc, errors)));
		if (scrollToFirst) {
			const firstLineNum = errors.find((err) => err.line !== undefined)?.line;
			if (firstLineNum !== undefined) {
				const line = doc.line(Math.min(Math.max(firstLineNum, 1), doc.lines));
				editorView.dispatch({ effects: EditorView.scrollIntoView(line.from, { y: 'center' }) });
			}
		}
	}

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

	function toLintDiagnostics(doc: EditorState['doc'], errors: EditorDiagnostic[]): Diagnostic[] {
		return errors.map((error): Diagnostic => {
			if (error.line === undefined) {
				return { from: 0, message: error.message, severity: 'error', to: doc.length };
			}
			const line = doc.line(Math.min(Math.max(error.line, 1), doc.lines));
			const from = Math.min(line.from + Math.max((error.column ?? 1) - 1, 0), line.to);
			const tokenEnd =
				from < line.to ? line.from + findTokenEnd(line.text, from - line.from) : from;
			const to = from < tokenEnd ? Math.min(tokenEnd, doc.length) : Math.min(from + 1, doc.length);
			return {
				from,
				message: error.message,
				severity: 'error',
				to
			};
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
		return toLintDiagnostics(editor.state.doc, collectDiagnostics(editor.state.doc.toString()));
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
					indentUnit.of('  '),
					keymap.of([...defaultKeymap, indentWithTab]),
					theme(),
					syntaxHighlighting(highlight),
					autocompletion({ override: [yamlCompletions] }),
					lineNumbers(),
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

		if (serverErrors.length > 0) {
			lastScrolledErrors = serverErrors;
			refreshDiagnostics(view, true);
		}

		return () => {
			view?.destroy();
			view = null;
		};
	});

	// Refresh diagnostics when a save attempt reports or clears backend errors.
	$effect(() => {
		const nextErrors = serverErrors;
		if (!view) return;
		const shouldScroll = nextErrors.length > 0 && nextErrors !== lastScrolledErrors;
		if (shouldScroll) lastScrolledErrors = nextErrors;
		if (nextErrors.length === 0) lastScrolledErrors = [];
		refreshDiagnostics(view, shouldScroll);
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

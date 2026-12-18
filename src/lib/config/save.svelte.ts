import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { ApiError, saveConfig } from '$lib/simulation/api';
import { isValidConfigName } from '$lib/snn/names';
import { yamlEditor } from '$lib/yaml/editor-state.svelte';
import { toast } from 'svelte-sonner';

import { activeBrain } from './active-brain.svelte';

/**
 * Shared save flow: saves into the opened brain with PUT, or asks for a name
 * first (and creates the brain with POST) when nothing is open yet.
 */
class SaveState {
	busy = $state(false);
	name = $state('');
	canSubmit = $derived(isValidConfigName(this.name) && !this.busy);
	dialogOpen = $state(false);

	/** Last save error, surfaced by editors (e.g. text editor diagnostics). */
	error = $state<null | string>(null);

	/** Path where the current save error belongs; it is cleared on navigation elsewhere. */
	errorPath = $state<null | string>(null);

	#pending: null | { exit: boolean; redirectToTextOnError: boolean; yaml: string } = null;

	cancelDialog(): void {
		this.dialogOpen = false;
		this.#pending = null;
		this.error = null;
		this.errorPath = null;
	}

	clearError(): void {
		this.error = null;
		this.errorPath = null;
	}

	async save(
		yaml: string,
		options: { exit?: boolean; redirectToTextOnError?: boolean } = {}
	): Promise<void> {
		const name = activeBrain.name;
		const exit = options.exit ?? false;
		const redirectToTextOnError = options.redirectToTextOnError ?? false;
		if (!name) {
			this.#pending = { exit, redirectToTextOnError, yaml };
			this.name = '';
			this.dialogOpen = true;
			return;
		}
		await this.#commit(name, yaml, true, exit, redirectToTextOnError);
	}

	async submitDialog(): Promise<void> {
		if (!this.#pending || !this.canSubmit) return;
		const { exit, redirectToTextOnError, yaml } = this.#pending;
		await this.#commit(this.name, yaml, false, exit, redirectToTextOnError);
	}

	async #commit(
		name: string,
		yaml: string,
		overwrite: boolean,
		exit: boolean,
		redirectToTextOnError: boolean
	): Promise<void> {
		this.busy = true;
		try {
			await saveConfig(name, yaml, overwrite);
			this.error = null;
			this.errorPath = null;
			activeBrain.name = name;
			this.dialogOpen = false;
			this.#pending = null;
			if (exit) await goto(resolve('/start'));
			else toast.success(`Saved "${name}"`);
		} catch (error) {
			this.error = error instanceof Error ? error.message : 'Could not save configuration';
			this.errorPath = redirectToTextOnError ? '/text' : page.url.pathname;
			toast.error(this.error);
			if (redirectToTextOnError && !(error instanceof ApiError && error.status === 409)) {
				this.dialogOpen = false;
				this.#pending = null;
				yamlEditor.showText(yaml);
				await goto(resolve('/text'));
			}
		} finally {
			this.busy = false;
		}
	}
}

export const saveState = new SaveState();

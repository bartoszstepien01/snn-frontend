import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { saveConfig } from '$lib/simulation/api';
import { isValidConfigName } from '$lib/snn/names';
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

	#pending: null | { exit: boolean; yaml: string } = null;

	cancelDialog(): void {
		this.dialogOpen = false;
		this.#pending = null;
		this.error = null;
	}

	clearError(): void {
		this.error = null;
	}

	async save(yaml: string, options: { exit?: boolean } = {}): Promise<void> {
		this.error = null;
		const name = activeBrain.name;
		if (!name) {
			this.#pending = { exit: options.exit ?? false, yaml };
			this.name = '';
			this.dialogOpen = true;
			return;
		}
		await this.#commit(name, yaml, true, options.exit ?? false);
	}

	async submitDialog(): Promise<void> {
		if (!this.#pending || !this.canSubmit) return;
		const { exit, yaml } = this.#pending;
		await this.#commit(this.name, yaml, false, exit);
	}

	async #commit(name: string, yaml: string, overwrite: boolean, exit: boolean): Promise<void> {
		this.busy = true;
		this.error = null;
		try {
			await saveConfig(name, yaml, overwrite);
			activeBrain.name = name;
			this.dialogOpen = false;
			this.#pending = null;
			if (exit) await goto(resolve('/start'));
			else toast.success(`Saved "${name}"`);
		} catch (error) {
			this.error = error instanceof Error ? error.message : 'Could not save configuration';
			toast.error(this.error);
		} finally {
			this.busy = false;
		}
	}
}

export const saveState = new SaveState();

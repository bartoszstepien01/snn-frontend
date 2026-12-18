/** Names are used as YAML keys and group paths, so keep them to a safe charset. */

/** Config names may contain folders: name parts separated by "/". */
const CONFIG_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}(\/[A-Za-z0-9_-]{1,64})*$/;

/** Node names (groups, inputs, outputs) must be non-empty safe identifiers. */
const NODE_NAME_PATTERN = /^[A-Za-z0-9_-]+$/;

export function isValidConfigName(value: string): boolean {
	return CONFIG_NAME_PATTERN.test(value);
}

/** Sanitize a name input both in the DOM and in the returned value. */
export function readNameInput(event: Event): string {
	const input = event.currentTarget as HTMLInputElement;
	const next = sanitizeName(input.value);
	if (input.value !== next) input.value = next;
	return next;
}

/** Drop every character that is not a letter, digit, underscore or hyphen. */
export function sanitizeName(value: string): string {
	return value.replace(/[^A-Za-z0-9_-]/g, '');
}

/** Return an error message when a node name is empty or contains illegal characters. */
export function validateNodeName(value: unknown): null | string {
	if (typeof value !== 'string' || value.trim().length === 0) {
		return 'Name is required.';
	}
	if (!NODE_NAME_PATTERN.test(value)) {
		return 'Name may only contain letters, digits, _ and -.';
	}
	return null;
}

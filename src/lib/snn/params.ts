import type { ParamFieldDef, ParamValidationError, ParamValue } from './types';

export function allParamKeys(defs: { params: ParamFieldDef[] }[]): string[] {
	return [...new Set(defs.flatMap((def) => def.params.map((p) => p.key)))];
}

export function collectSetParams(
	params: ParamFieldDef[],
	data: Record<string, unknown>
): Record<string, ParamValue> {
	const result: Record<string, ParamValue> = {};
	for (const param of params) {
		const value = data[param.key];
		if (param.type === 'BOOLEAN') {
			if (typeof value === 'boolean') result[param.key] = value;
		} else if (param.type === 'ENUM') {
			if (typeof value === 'string' && value.length > 0) result[param.key] = value;
		} else if (typeof value === 'number' && Number.isFinite(value)) {
			result[param.key] = value;
		}
	}
	return result;
}

export function enumOption(param: ParamFieldDef, value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	return param.enumValues?.find((option) => option.toLowerCase() === value.toLowerCase());
}

export function paramDefaults(params: ParamFieldDef[]): Record<string, ParamValue> {
	const out: Record<string, ParamValue> = {};
	for (const param of params) {
		if (
			param.defaultValue !== undefined &&
			param.defaultValue !== null &&
			param.defaultValue !== ''
		) {
			out[param.key] = param.defaultValue;
		}
	}
	return out;
}

export function paramSwitchPatch(
	nextParams: ParamFieldDef[],
	allKeys: readonly string[]
): Record<string, unknown> {
	const keep = new Set(nextParams.map((p) => p.key));
	const patch: Record<string, unknown> = {};
	for (const key of allKeys) {
		if (!keep.has(key)) patch[key] = undefined;
	}
	for (const param of nextParams) {
		patch[param.key] =
			param.defaultValue !== undefined && param.defaultValue !== null
				? param.defaultValue
				: undefined;
	}
	return patch;
}

export function validateParamList(
	params: ParamFieldDef[],
	data: Record<string, unknown>
): ParamValidationError[] {
	const errors: ParamValidationError[] = [];
	for (const param of params) {
		const message = validateParamValue(param, data[param.key]);
		if (message) errors.push({ key: param.key, message });
	}
	return errors;
}

export function validateParamValue(param: ParamFieldDef, value: unknown): null | string {
	if (value === undefined || value === null || value === '') {
		return param.required ? `${param.label} is required.` : null;
	}

	if (param.type === 'BOOLEAN') {
		return typeof value === 'boolean' ? null : `${param.label} must be true or false.`;
	}

	if (param.type === 'ENUM') {
		if (typeof value !== 'string') {
			return `${param.label} must be a valid option.`;
		}
		if (param.enumValues && param.enumValues.length > 0 && !enumOption(param, value)) {
			return `${param.label} must be one of: ${param.enumValues.join(', ')}.`;
		}
		return null;
	}

	if (typeof value !== 'number' || !Number.isFinite(value)) {
		return `${param.label} must be a valid number.`;
	}

	if (param.step === 1 && !Number.isInteger(value)) {
		return `${param.label} must be an integer.`;
	}

	const range = param.range;
	if (range?.min !== undefined) {
		const inclusive = range.minInclusive ?? true;
		if (inclusive ? value < range.min : value <= range.min) {
			return `${param.label} must be ${inclusive ? '≥' : '>'} ${range.min}.`;
		}
	}
	if (range?.max !== undefined) {
		const inclusive = range.maxInclusive ?? true;
		if (inclusive ? value > range.max : value >= range.max) {
			return `${param.label} must be ${inclusive ? '≤' : '<'} ${range.max}.`;
		}
	}

	return null;
}

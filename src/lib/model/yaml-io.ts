import { parse, stringify } from 'yaml';

import type { SnnConfig } from './types';

export function configToYamlText(config: SnnConfig): string {
	return stringify(config, { aliasDuplicateObjects: false });
}

export function yamlTextToConfig(text: string): null | SnnConfig {
	try {
		const doc = parse(text);
		if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return null;
		return doc as SnnConfig;
	} catch {
		return null;
	}
}

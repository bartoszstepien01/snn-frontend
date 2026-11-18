import type { PlasticityConfig, YamlReaction } from './types';

export const DEFAULT_PLASTICITY: PlasticityConfig = {
	dopamine: { initial_baseline: -0.0004, tau_baseline_ms: 7000, tau_ms: 50 },
	stdp: {
		a_minus: 0.15,
		a_plus: 0.1,
		max_weight: 50,
		tau_eligibility_ms: 476,
		tau_minus_ms: 20,
		tau_plus_ms: 20
	}
};

export const plasticity = $state<PlasticityConfig>(structuredClone(DEFAULT_PLASTICITY));
export const reactions = $state<YamlReaction[]>([]);

export function setConfigSections(nextPlasticity: PlasticityConfig, nextReactions: YamlReaction[]) {
	Object.assign(plasticity.stdp, nextPlasticity.stdp);
	Object.assign(plasticity.dopamine, nextPlasticity.dopamine);
	reactions.splice(0, reactions.length, ...nextReactions);
}

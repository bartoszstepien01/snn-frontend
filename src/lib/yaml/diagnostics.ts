export interface EditorDiagnostic {
	column?: number;
	line?: number;
	message: string;
}

/**
 * Build an editor diagnostic from a backend error, using the line/column hint
 * when the message carries one (e.g. SnakeYAML's "line 5, column 3").
 */
export function serverDiagnostic(message: string): EditorDiagnostic {
	const match = /line\s+(\d+)(?:\s*,?\s*column\s+(\d+))?/i.exec(message);
	return {
		column: match?.[2] ? Number(match[2]) : undefined,
		line: match?.[1] ? Number(match[1]) : undefined,
		message
	};
}

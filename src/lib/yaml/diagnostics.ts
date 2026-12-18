export interface EditorDiagnostic {
	column?: number;
	line?: number;
	message: string;
}

const LINE_COL_PREFIX = /^line\s+(\d+)(?:\s*,?\s*column\s+(\d+))?\s*:\s*(.+)$/i;
const LINE_COL_ANY = /line\s+(\d+)(?:\s*,?\s*column\s+(\d+))?/i;

/**
 * Parse backend error text into structured editor diagnostics, extracting
 * line/column hints for every matching line (e.g. "Line 5, column 3: ...").
 */
export function serverDiagnostics(message: string): EditorDiagnostic[] {
	const lines = message
		.split('\n')
		.map((line) => line.trim())
		.filter(Boolean);
	const parsed: EditorDiagnostic[] = [];

	for (const line of lines) {
		const prefixMatch = LINE_COL_PREFIX.exec(line);
		if (prefixMatch) {
			parsed.push({
				column: prefixMatch[2] ? Number(prefixMatch[2]) : undefined,
				line: Number(prefixMatch[1]),
				message: prefixMatch[3].trim()
			});
			continue;
		}
		const anyMatch = LINE_COL_ANY.exec(line);
		if (anyMatch) {
			parsed.push({
				column: anyMatch[2] ? Number(anyMatch[2]) : undefined,
				line: Number(anyMatch[1]),
				message: line
			});
		}
	}

	if (parsed.length > 0) return parsed;
	const trimmed = message.trim();
	return trimmed ? [{ message: trimmed }] : [];
}

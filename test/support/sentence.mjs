import assert from "node:assert/strict";

export function assertSentence(text, ...patterns) {
	const sentences = text.split(/(?<=\.)\s+/);
	const found = sentences.find((sentence) =>
		patterns.every((pattern) => pattern.test(sentence)),
	);
	assert.ok(found, `no sentence matches all of ${patterns.join(", ")}`);
	return found;
}

// Copies synchronously inside Pi's callback because Pi keeps mutating streamed objects after delivery; this single traversal is the unavoidable capture cost.
export function snapshot(value: unknown, bound: number) {
	let bytes = 0;
	const ancestors = new Set<object>();
	function copy(value: unknown): unknown {
		if (bytes > bound) return undefined;
		if (typeof value === "string") {
			bytes += 2 * value.length;
			return value;
		}
		if (
			value === undefined ||
			typeof value === "function" ||
			typeof value === "symbol"
		) {
			return undefined;
		}
		bytes += 8;
		if (value === null || typeof value !== "object") {
			if (typeof value === "bigint") {
				throw new TypeError("a BigInt cannot be recorded");
			}
			return typeof value === "number" && !Number.isFinite(value)
				? null
				: value;
		}
		const json = (value as { toJSON?: () => unknown }).toJSON;
		if (typeof json === "function") return copy(json.call(value));
		if (ancestors.has(value)) {
			throw new TypeError("a circular structure cannot be recorded");
		}
		ancestors.add(value);
		bytes += 8;
		let copied: unknown;
		if (Array.isArray(value)) {
			const items: unknown[] = [];
			for (let index = 0; index < value.length && bytes <= bound; index++) {
				bytes += 8;
				const kept = copy(value[index]);
				items.push(kept === undefined ? null : kept);
			}
			copied = items;
		} else {
			const fields: Record<string, unknown> = {};
			for (const key in value) {
				if (bytes > bound) break;
				if (!Object.hasOwn(value, key)) continue;
				bytes += 2 * key.length + 8;
				const kept = copy((value as Record<string, unknown>)[key]);
				if (kept !== undefined) fields[key] = kept;
			}
			copied = fields;
		}
		ancestors.delete(value);
		return copied;
	}
	const copied = copy(value);
	return { value: copied, bytes };
}

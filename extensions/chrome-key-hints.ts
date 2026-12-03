import { getKeybindings } from "@earendil-works/pi-tui";

export function displayKey(key: string) {
	if (key === "↑↓") return "↑/↓";
	return key
		.split("/")
		.map((alternative) =>
			alternative
				.split("+")
				.map((part) =>
					/^escape$/i.test(part)
						? "Esc"
						: part.charAt(0).toUpperCase() + part.slice(1),
				)
				.join("+"),
		)
		.join("/");
}

export function settingsKeyHints() {
	const keys = getKeybindings();
	return {
		change: displayKey(
			[...keys.getKeys("tui.select.confirm"), "space"].join("/"),
		),
		cancel: displayKey(keys.getKeys("tui.select.cancel").join("/")),
	};
}

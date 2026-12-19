import {
	type ExtensionAPI,
	SettingsManager,
} from "@earendil-works/pi-coding-agent";

type SessionSettings = Pick<ExtensionAPI, "getSettings">;

export function settings(pi: SessionSettings) {
	return SettingsManager.inMemory(pi.getSettings());
}

export function shellOptions(pi: SessionSettings) {
	const user = settings(pi);
	return {
		commandPrefix: user.getShellCommandPrefix(),
		shellPath: user.getShellPath(),
	};
}

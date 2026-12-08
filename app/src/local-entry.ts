import "./ui-locale-default";
import { api } from "./api";
import { isAppleSettledProfileEntry, isMacOSSettledProfileResponse } from "./native-local-transport";
import { errorUiText, message, setUiText, UiError } from "./ui-locale";

async function showSettledProfile(): Promise<void> {
    const app = document.getElementById("app")!;
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    setUiText(status, message("shell.appleProfileChecking"));
    app.replaceChildren(status);
    try {
        if (!isMacOSSettledProfileResponse(await api("/api/bootstrap")))
            throw new UiError(message("error.invalidResponse"));
        setUiText(status, message("shell.appleProfileVerified"));
        status.dataset.weftextMacosProfileStatus = "verified";
    } catch (error) {
        setUiText(status, errorUiText(error));
        status.dataset.weftextMacosProfileStatus = "failed";
    }
}

if (isAppleSettledProfileEntry()) void showSettledProfile();
else void import("./main");

import "./ui-locale-default";
import { api } from "./api";
import { isAppleSettledProfileEntry, isAppleSettledProfileResponse } from "./native-local-transport";
import { errorUiText, message, setUiText, UiError } from "./ui-locale";

async function showSettledProfile(): Promise<void> {
    const app = document.getElementById("app")!;
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    setUiText(status, message("shell.appleProfileChecking"));
    app.replaceChildren(status);
    try {
        const response = await api("/api/bootstrap");
        if (!isAppleSettledProfileResponse(response))
            throw new UiError(message("error.invalidResponse"));
        setUiText(status, message("shell.appleProfileVerified"));
        status.dataset.weftextAppleProfilePlatform = response.platform;
        status.dataset.weftextAppleProfileStatus = "verified";
    } catch (error) {
        setUiText(status, errorUiText(error));
        status.dataset.weftextAppleProfileStatus = "failed";
    }
}

if (isAppleSettledProfileEntry()) void showSettledProfile();
else void import("./main");

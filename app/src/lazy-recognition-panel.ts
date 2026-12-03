import { ProposalCloseGuard } from "./proposal-close-guard";
import type { RecognitionPanel, RecognitionPanelHost } from "./recognition-panel";

/** The shell keeps close and audience ownership even before the panel is loaded. */
export class LazyRecognitionPanel {
    private panel?: RecognitionPanel;
    private generation = 0;
    private readonly closeGuard = new ProposalCloseGuard();

    constructor(private readonly host: RecognitionPanelHost, private readonly load = () => import("./recognition-panel")) {}

    async open(): Promise<void> {
        const end = this.closeGuard.begin();
        try {
            const generation = ++this.generation;
            if (!this.panel) {
                const identity = this.host.identity();
                const current = () => generation === this.generation && identity === this.host.identity();
                const loaded = await this.load().catch(error => {
                    if (current()) throw error;
                    return undefined;
                });
                if (!loaded || !current()) return;
                this.panel = new loaded.RecognitionPanel(this.host);
            }
            await this.panel.open();
        } finally {
            end();
        }
    }

    revoke(): void {
        this.generation++;
        this.panel?.revoke();
    }

    retireDisplay(preserveLocator: boolean): void {
        this.generation++;
        this.panel?.retireDisplay(preserveLocator);
    }

    assertCloseReady(): void {
        this.closeGuard.assertReady(false);
        this.panel?.assertCloseReady();
    }

    freezeForClose(): boolean {
        if (!this.closeGuard.freeze(false)) return false;
        if (!this.panel || this.panel.freezeForClose()) return true;
        this.closeGuard.thaw();
        return false;
    }

    thawAfterClose(): void {
        this.closeGuard.thaw();
        this.panel?.thawAfterClose();
    }
}

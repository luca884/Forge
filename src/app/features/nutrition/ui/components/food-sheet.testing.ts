// jsdom exposes HTMLDialogElement but does not implement its modal methods.
export function installDialogTestMethods(): void {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function (): void { this.open = true; };
    HTMLDialogElement.prototype.close = function (): void { this.open = false; };
  }
}

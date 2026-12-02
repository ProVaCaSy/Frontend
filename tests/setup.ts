// Gilt für alle Tests (siehe setupFiles in vitest.config.ts).

// jsdom kennt showModal() und close() von <dialog> noch nicht. Einfacher Ersatz, der nur das "open"-Attribut setzt.
// Tests, die ohne jsdom laufen (// @vitest-environment node), haben kein HTMLDialogElement und brauchen keinen Ersatz.
if (typeof HTMLDialogElement !== 'undefined') {
  if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
  }
  if (typeof HTMLDialogElement.prototype.close !== 'function') {
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  }
}

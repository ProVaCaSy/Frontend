// Gilt für alle Tests (siehe setupFiles in vitest.config.ts).

// jsdom kennt showModal() und close() von <dialog> noch nicht. Einfacher Ersatz, der nur das "open"-Attribut setzt.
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

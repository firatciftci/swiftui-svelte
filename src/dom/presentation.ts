function isPresentation(node: Node): node is HTMLDialogElement {
  return (
    node instanceof HTMLDialogElement &&
    (node.hasAttribute("presentation") ||
      node.getAttribute("role") === "alertdialog")
  );
}

function present(dialog: HTMLDialogElement): void {
  if (
    !dialog.isConnected ||
    !dialog.hasAttribute("open") ||
    dialog.matches(":modal")
  )
    return;
  dialog.removeAttribute("open");
  dialog.showModal();
}

function visit(node: Node): void {
  if (!(node instanceof Element)) return;
  const dialogs = [node, ...node.querySelectorAll("dialog")].filter(
    isPresentation,
  );
  for (const dialog of dialogs) present(dialog);
}

function absorbStaleClose(event: Event): void {
  if (event.target instanceof HTMLDialogElement && event.target.open)
    event.stopImmediatePropagation();
}

export function presentDialogs(): void {
  document.addEventListener("close", absorbStaleClose, { capture: true });
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes" && isPresentation(record.target))
        present(record.target);
      for (const node of record.addedNodes) visit(node);
    }
  });
  observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["open"],
  });
  visit(document.body);
}

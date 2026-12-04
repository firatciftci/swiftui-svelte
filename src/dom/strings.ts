export const strings = {
  back: "Back",
  backTo: "Back to ",
  search: "Search",
  cancel: "Cancel",
  showSidebar: "Show Sidebar",
  hideSidebar: "Hide Sidebar",
  noResults: "No results",
  noResultsFor: (query: string) =>
    `No results for “${query}”. Check the spelling or try a new search.`,
  share: "Share",
  copyLink: "Copy Link",
  copy: "Copy",
  copied: "Copied",
  checkSpelling: "Check the spelling or try a new search.",
  edit: "Edit",
  done: "Done",
  delete: "Delete",
  deleteRow: (row: string) => (row === "" ? "Delete" : `Delete ${row}`),
  reorderRow: (row: string) => (row === "" ? "Reorder" : `Reorder ${row}`),
  movedTo: (position: number, total: number) =>
    `Moved to row ${String(position)} of ${String(total)}`,
};

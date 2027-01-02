/** Saves `text` as a file on this device (a calendar, a backup...). */
export function downloadText(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a); // Firefox only clicks links that are on the page
  a.click();
  a.remove();
  // Free the memory a moment later: revoking right away can cancel the
  // download in Safari before it has read the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

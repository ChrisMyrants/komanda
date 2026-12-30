/**
 * How long the file stays available. The browser gives no sign when it has finished, and
 * an iPhone first asks people whether they want to download it.
 */
const KEEP_FILE_MS = 5 * 60 * 1000;

/** Gives a file to the browser, which saves it where the downloads of the phone are. */
export function downloadFile(file: File) {
  // This address exists only in this page, so it works in any folder and offline.
  const address = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = address;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Otherwise the file would stay in memory for as long as the page is open.
  setTimeout(() => URL.revokeObjectURL(address), KEEP_FILE_MS);
}

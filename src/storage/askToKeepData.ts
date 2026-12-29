/**
 * Asks the browser not to delete the saved games when the device runs out of space.
 * This is only a help: over plain http it does not exist, and the browser can
 * refuse. The app then works the same.
 */
export async function askToKeepData(): Promise<void> {
  // TypeScript believes that it always exists.
  const storage = navigator.storage as Partial<StorageManager> | undefined;
  try {
    await storage?.persist?.();
  } catch {
    // Refused. There is nothing to do, and nothing worth saying.
  }
}

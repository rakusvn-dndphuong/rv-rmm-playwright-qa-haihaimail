import type { Page } from '@playwright/test';

/**
 * Runs `trigger` and saves the file it produces.
 *
 * The wait has to be armed *before* the click, otherwise the download event can fire while the
 * click promise is still settling and never be seen. Returns the saved path plus the filename
 * the server suggested, which is often worth asserting on its own.
 */
export async function captureDownload(
  page: Page,
  trigger: () => Promise<void>,
  savePath: string,
): Promise<{ path: string; suggestedFilename: string }> {
  const downloadPromise = page.waitForEvent('download');
  await trigger();
  const download = await downloadPromise;

  await download.saveAs(savePath);

  return { path: savePath, suggestedFilename: download.suggestedFilename() };
}

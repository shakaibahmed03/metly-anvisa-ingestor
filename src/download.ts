import { existsSync } from "node:fs";
import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const USER_AGENT = "brazil-register-ingestor/1.0";
const PAUSE_MS = 2_000; // wait before each download
const TIMEOUT_MS = 10 * 60_000; // give up after 10 minutes

/**
 * Makes sure the file is on disk and returns when it was downloaded.
 * A saved copy is reused, unless refresh is true.
 */
export async function getFile(url: string, path: string, refresh: boolean): Promise<Date> {
  if (refresh || !existsSync(path)) await download(url, path);
  return (await stat(path)).mtime;
}

async function download(url: string, path: string): Promise<void> {
  await wait(PAUSE_MS);
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok || response.body === null) {
    throw new Error(`Download failed: ${url} answered ${response.status}`);
  }
  if (response.headers.get("content-type")?.includes("text/html")) {
    throw new Error(`Download failed: ${url} sent a web page, not a CSV`);
  }

  // Save under a temporary name first, so a broken download never replaces a good file.
  const temporary = `${path}.part`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(temporary, response.body);
  await rename(temporary, path);
}

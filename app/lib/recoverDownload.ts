import { parseWorkflowDownloadUrl } from "./downloadUrls";
import type { ExportFormat } from "./exportFormats";

// Only a missing or expired artifact warrants creating a replacement.
export async function readSavedDownload(
  url: string, format: ExportFormat, rebuild: () => Promise<string | undefined>,
  request: typeof fetch = fetch,
) {
  async function read(link: string) {
    const parsed = parseWorkflowDownloadUrl(link);
    if (!parsed.ok || parsed.format !== format) throw new Error("Invalid download link");
    const response = await request(parsed.url, { cache: "no-store", redirect: "error" });
    return { response, filename: parsed.filename };
  }
  let file = await read(url);
  if ([404, 410].includes(file.response.status)) {
    const replacement = await rebuild();
    if (!replacement) return null;
    file = await read(replacement);
  }
  if (!file.response.ok || !file.response.headers.get("content-disposition")?.startsWith("attachment")) {
    throw new Error("Could not download export");
  }
  const blob = await file.response.blob();
  if (!blob.size) throw new Error("Empty download");
  return { blob, filename: file.filename };
}

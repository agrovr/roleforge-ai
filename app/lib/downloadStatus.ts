import type { ExportFormat } from "./exportFormats";

export type CheckedDownloadState = "ready" | "expired" | "unavailable";

export function readyDownloadStatus(format: ExportFormat) {
  return {
    state: "ready" as CheckedDownloadState,
    message: `${format.toUpperCase()} download is ready`,
  };
}

export function downloadStatusFromHead(format: ExportFormat, status: number) {
  const label = format.toUpperCase();

  if (status >= 200 && status < 300) {
    return readyDownloadStatus(format);
  }

  if (status === 402) {
    return {
      state: "unavailable" as CheckedDownloadState,
      message: `${label} download requires an active Premium plan. Switch to PDF or reopen Premium to use this file.`,
    };
  }

  if (status === 401) {
    return {
      state: "unavailable" as CheckedDownloadState,
      message: `Sign in again to download this ${label} export.`,
    };
  }

  if (status === 403) {
    return {
      state: "unavailable" as CheckedDownloadState,
      message: `This ${label} export is not available for this account.`,
    };
  }

  if (status === 400) {
    return {
      state: "unavailable" as CheckedDownloadState,
      message: `This ${label} download link is invalid. Create a fresh export.`,
    };
  }

  if (status === 503) {
    return {
      state: "unavailable" as CheckedDownloadState,
      message: `${label} downloads are temporarily unavailable. Try again in a moment.`,
    };
  }

  if (status === 404 || status === 410) {
    return {
      state: "expired" as CheckedDownloadState,
      message: `Your previous ${label} link expired. You can create a fresh file from this draft.`,
    };
  }

  return {
    state: "unavailable" as CheckedDownloadState,
    message: `We couldn’t check your ${label} link. Try again in a moment.`,
  };
}

"use client";

import { SessionBoundary } from "../components/SessionBoundary";
import { EditReview, ReadingCopy, ReviewLandscape, ReviewTools, useStudioReview } from "./ReviewDesk";
import { Reader } from "./Reader";
import { FitGuide, KeywordMap, exampleResume, exampleTarget } from "./StudioDetails";
import { clearReview } from "../lib/reviewJournal";
import { ProofDialog } from "./ProofDialog";
import { checkWithWakeRetry } from "../lib/wakeRetry";
import { StudioSky } from "../components/StudioSky";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserHistory } from "../lib/browserHistory";
import { AccountAvatar } from "../components/AccountAvatar";
import { AccountReferenceCopyButton } from "../components/AccountReferenceCopyButton";
import { SiteHeader } from "../components/SiteHeader";
import { RoleForgeIcon, type RoleForgeIconName } from "../components/RoleForgeIcons";
import type { FormatViewer } from "../components/FormatDialog";
import { FirstRunWelcome, PasteResumeInput, StudioFirstRunGuide } from "../components/StudioFirstRun";
import { StudioGatewayFooter, StudioGatewayHeader } from "../components/StudioGatewayChrome";
import { loadAccountStatus } from "../lib/accountStatusClient";
import { writeClipboardText } from "../lib/clipboard";
import { APPLICATION_STATUS_OPTIONS, applicationStatusCopy, type ApplicationStatus } from "../lib/applicationStatus";
import { downloadStatusFromHead, readyDownloadStatus } from "../lib/downloadStatus";
import { readSavedDownload } from "../lib/recoverDownload";
import { normalizeWorkflowDownloadUrl, workflowDownloadUrl } from "../lib/downloadUrls";
import { FREE_ENTITLEMENT, type AccountEntitlement } from "../lib/entitlements";
import {
  customerExportFormats,
  exportDownloadReadyForSelection,
  exportFormatAllowed,
  selectedExportStatusMessage,
  type ExportCapability,
  type ExportFormat,
} from "../lib/exportFormats";
import { buildWorkflowExportPayload } from "../lib/exportPayload";
import { formatInterviewPrepForClipboard, practiceQuestions, wordCount } from "../lib/generatedAssets";
import {
  derivePreviewPanelState,
  previewStatusTone,
  type PreviewMode,
} from "../lib/previewPanel";
import {
  RESUME_TEMPLATE_STORAGE_KEY,
  getResumeTemplate,
  isResumeTemplateSlug,
  readResumeTemplateCookie,
  resolveResumeTemplatePreference,
  resumeTemplateCookieAssignment,
  type ResumeTemplateSlug,
} from "../lib/resumeTemplates";
import { savedRunHistoryHref } from "../lib/savedRunLinks";
import { formatUploadSize, validateResumeUpload } from "../lib/resumeUpload";
import { supportRequestHref } from "../lib/supportRequests";
import {
  buildReviewSuggestionCards,
  reviewSuggestionWorkspaceKey,
  type ReviewSuggestionCard,
} from "../lib/reviewSuggestions";
import { normalizePublicUrlInput, parseTargetUrl } from "../lib/targetLabel";
import { activeTargetPayload, deriveTargetInputState, type TargetInputMode } from "../lib/targetInput";
import {
  formatHistoryTimestamp,
  groupHistoryItems,
  historyGroupKey,
  hasRestorableSnapshot,
  historyDownloadEntries,
  historyDownloads,
  historyGeneratedAssetCounts,
  historyGeneratedAssetSummary,
  historyGroupSummary,
  historyGroupStatus,
  historyProjectTitle,
  postingHeading,
  historyRunActionCopy,
  historyRunStatus,
  historyStatusLabel,
  historyStorageLabel,
  historyVersionLabel,
  isAccountHistoryItem,
  mergeHistory,
  primaryHistoryDownload,
  restoredHistoryDownloadSelection,
  syncableLocalHistoryItems,
  type HistoryDownloads,
  type HistoryItem as BaseHistoryItem,
} from "../lib/history";
import {
  buildPlainResumePreview,
  buildPlainResumeComparison,
  buildResumeEntries,
  cleanBulletLine,
  isSourcePreviewSample,
  isBulletLine,
  isStructuredResumeSection,
  type PlainResumeDiffLine,
  parseResumeText,
  type ParsedResumeSection,
  type PlainResumeLine,
} from "../lib/previewResume";
import { deleteSavedProject, loadSavedRuns, renameSavedProject, saveCompletedRun, updateSavedProjectStatus } from "../lib/supabase/savedProjectClient";
import { tailorActionState } from "../lib/tailorAction";
import { accountUsageSummary, monthlyRunAllowanceSentence, runWord } from "../lib/usage";
import {
  DEFAULT_MAX_JOB_DESCRIPTION_CHARS,
  DEFAULT_MAX_UPLOAD_BYTES,
  DEFAULT_UPLOAD_FORMATS,
  normalizeWorkflowCapabilities,
  type UploadFormat,
  type WorkflowCapabilities,
} from "../lib/workflowCapabilities";
import { readApiError, workflowErrorFromCaught, type WorkflowErrorState } from "../lib/workflowErrors";
import {
  normalizeWorkflowReadiness,
  type WorkflowAvailability,
} from "../lib/workflowReadiness";

type AtsIssue = { severity: string; issue: string; fix: string };
type AtsReport = { issues: AtsIssue[] };

type FitScore = {
  score: number;
  top_keywords: string[];
  present: string[];
  missing: string[];
  coverage_ratio?: number;
  heading_bonus?: number;
  note?: string;
};

type StudioNextAction = {
  label: string;
  href: string;
  detail: string;
  recheckWorkflow?: boolean;
};

type TailoringMode = "conservative" | "balanced" | "aggressive";
type GapAnalysis = {
  matched_requirements: string[];
  partial_matches: string[];
  missing_requirements: string[];
  evidence_to_add: string[];
  cautions: string[];
};
type InterviewItem = { question: string; answer_bullets: string[] };
type ScoreSummary = {
  fit_before: number;
  fit_after: number;
  fit_delta: number;
  ats_before: number;
  ats_after: number;
  ats_delta: number;
  issues_before: number;
  issues_after: number;
  issues_resolved: number;
  added_keywords: string[];
  remaining_missing_keywords: string[];
};
type TailorResult = {
  job_title?: string | null;
  run_id?: string;
  generated_at?: string;
  tailoring_mode?: TailoringMode;
  tailored_text: string;
  change_log: string[];
  suggestions: string[];
  gap_analysis?: GapAnalysis;
  cover_letter?: string;
  interview_prep?: InterviewItem[];
  recruiter_summary?: string;
  ats_before: AtsReport;
  ats_after: AtsReport;
  fit_score?: FitScore;
  fit_score_after?: FitScore;
  score_summary?: ScoreSummary;
  warnings?: string[];
  request_id?: string;
};

type UploadResponse = {
  resume_id: string;
  filename: string;
  format?: UploadFormat;
  character_count?: number;
  text_preview?: string;
  text_preview_truncated?: boolean;
};
type ExportResponse = { saved_to: string; download_filename: string };
type Stage = "idle" | "uploading" | "tailoring" | "exporting" | "ready" | "error";
type InputMode = TargetInputMode;
type HistoryFilter = "all" | "account" | "local";
type PreviewUploadState = "idle" | "reading" | "ready" | "error";
type DownloadState = import("../lib/exportFormats").ExportDownloadState;
type DownloadVerification = "fresh" | "verify";
type ReviewTab = "score" | "gap" | "ats" | "resume" | "cover" | "interview" | "changes" | "history";
type SavedRunSnapshot = {
  result: TailorResult;
  sourcePreviewText?: string;
  uploadMeta?: UploadResponse | null;
  jdText?: string;
  jdUrl?: string;
  companyUrl?: string;
  inputMode?: InputMode;
  tailoringMode?: TailoringMode;
  downloadUrl?: string;
  downloadFormat?: ExportFormat;
  downloads?: HistoryDownloads;
  templateSlug?: ResumeTemplateSlug;
  templateName?: string;
};
type HistoryItem = BaseHistoryItem<SavedRunSnapshot>;
type AccountUser = { reference?: string; historyScope?: string; email?: string; name?: string; imageUrl?: string };
type AccountUsage = {
  currentPeriodStart: string;
  currentPeriodEnd: string;
  monthlyRuns: number;
  monthlyRunLimit: number | null;
  remainingRuns: number | null;
  runLimited: boolean;
};
type AccountStatus = {
  configured: boolean;
  enabled: boolean;
  provider: "supabase";
  user: AccountUser | null;
  entitlement?: AccountEntitlement;
  usage?: AccountUsage | null;
  accountSummary?: {
    savedProjectCount?: number | null;
    supportRequestCount?: number | null;
  } | null;
  billing?: {
    checkoutReady: boolean;
    portalReady: boolean;
  };
  next: string;
};
type ExportNotice = { format: ExportFormat; label: string };
type ReviewDecision = "reviewed" | "edit";
type WorkflowAccessToken = { accessToken: string; expiresAt: number };

function StudioMetric({
  label,
  value,
  unit,
  detail,
  progress,
}: {
  label: string;
  value: string;
  unit?: string;
  detail: string;
  progress?: number | null;
}) {
  return (
    <article className="rf-studio-stat">
      <div className="rf-studio-stat-label">{label}</div>
      <div className="rf-studio-stat-row">
        <span>{value}</span>
        {unit ? <small>{unit}</small> : null}
      </div>
      <div className="rf-studio-stat-track" aria-hidden="true" style={progress == null ? { visibility: "hidden" } : undefined}>
        {progress != null && <div className="rf-studio-stat-fill" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />}
      </div>
      <p>{detail}</p>
    </article>
  );
}

function fileUploadKey(file: File | null) {
  return file ? `${file.name}:${file.size}:${file.lastModified}` : "";
}

function savedSnapshotTarget(snapshot?: SavedRunSnapshot | null) {
  if (!snapshot) return "";
  if (snapshot.inputMode === "url") return snapshot.jdUrl?.trim() ?? "";
  return snapshot.jdText?.trim() || snapshot.jdUrl?.trim() || "";
}

function saveResumeTemplatePreference(slug: ResumeTemplateSlug) {
  try { window.localStorage.setItem(RESUME_TEMPLATE_STORAGE_KEY, slug); } catch { /* Cookie fallback. */ }
  document.cookie = resumeTemplateCookieAssignment(slug);
}

function countReadableWords(text?: string) {
  return (text ?? "").trim().split(/\s+/).filter(Boolean).length;
}

function PlainResumeDocument({
  text,
  keywords,
  mode,
  filename,
  uploadFormat,
  characterCount,
  sourcePreviewTruncated,
}: {
  text?: string;
  keywords: string[];
  mode: PreviewMode;
  filename?: string;
  uploadFormat?: UploadFormat;
  characterCount?: number;
  sourcePreviewTruncated?: boolean;
}) {
  const preview = buildPlainResumePreview(text);
  const lines = preview.lines;
  const documentName = filename ? filename.replace(/\.(docx|pdf|txt)$/i, "") : mode === "original" ? "Original resume" : "Generated draft";
  const sourceSample = mode === "original" && isSourcePreviewSample(text, characterCount, sourcePreviewTruncated);
  const cappedDetail = preview.capped
    ? `Showing the first ${lines.length} preview lines from ${preview.renderedLineCount.toLocaleString()} readable lines.`
    : "";
  const meta = [
    uploadFormat
      ? `${uploadFormat.toUpperCase()} ${sourceSample ? "source sample" : "source"}`
      : mode === "original"
        ? sourceSample
          ? "Source sample"
          : "Source preview"
        : "Generated resume",
    characterCount ? `${characterCount.toLocaleString()} characters processed` : "",
  ].filter(Boolean).join(" · ");

  return (
    <div className="rf-resume-paper rf-resume-paper-plain">
      <div className="rf-resume-head">
        <h3>{documentName}</h3>
        <p>{mode === "original" ? "Before tailoring" : "Role-targeted draft"}</p>
        {meta ? <span>{meta}</span> : null}
      </div>
      <section>
        <h4>{mode === "original" ? (sourceSample ? "Source sample" : "Source text") : "Generated content"}</h4>
        {lines.length ? (
          <div className="rf-resume-plain-lines">
            {lines.map((line, index) => {
              if (line.kind === "heading") {
                return <h5 key={`plain-${index}`}>{line.text}</h5>;
              }
              if (line.kind === "bullet") {
                return (
                  <p className="plain-bullet" key={`plain-${index}`}>
                    <HighlightedText text={line.text} keywords={mode === "original" ? [] : keywords} />
                  </p>
                );
              }
              return (
                <p key={`plain-${index}`}>
                  <HighlightedText text={line.text} keywords={mode === "original" ? [] : keywords} />
                </p>
              );
            })}
          </div>
        ) : (
          <p>{mode === "original" ? "Upload a resume to preview extracted source text." : "Run the workflow to render the generated draft here."}</p>
        )}
        {cappedDetail ? <p className="rf-preview-crop-note">{cappedDetail}</p> : null}
      </section>
    </div>
  );
}

function PreviewLineList({
  lines,
  keywords,
  empty,
  cappedDetail,
}: {
  lines: Array<PlainResumeLine | PlainResumeDiffLine>;
  keywords: string[];
  empty: string;
  cappedDetail?: string;
}) {
  if (!lines.length) return <p className="rf-diff-empty">{empty}</p>;

  return (
    <>
      <div className="rf-diff-lines">
        {lines.map((line, index) => {
          const status = "status" in line ? line.status : "same";
          const className = status === "same" ? undefined : `diff-line diff-${status}`;
          if (line.kind === "heading") return <h5 className={className} key={`diff-line-${index}`}>{line.text}</h5>;
          if (line.kind === "bullet") {
            return (
              <p className={`plain-bullet${className ? ` ${className}` : ""}`} key={`diff-line-${index}`}>
                <HighlightedText text={line.text} keywords={keywords} />
              </p>
            );
          }
          return (
            <p className={className} key={`diff-line-${index}`}>
              <HighlightedText text={line.text} keywords={keywords} />
            </p>
          );
        })}
      </div>
      {cappedDetail ? <p className="rf-preview-crop-note">{cappedDetail}</p> : null}
    </>
  );
}

function DiffResumeDocument({
  sourceText,
  tailoredText,
  keywords,
  changeLog,
  filename,
  stage,
  characterCount,
  sourcePreviewTruncated,
}: {
  sourceText?: string;
  tailoredText?: string;
  keywords: string[];
  changeLog?: string[];
  filename?: string;
  stage: Stage;
  characterCount?: number;
  sourcePreviewTruncated?: boolean;
}) {
  const comparison = buildPlainResumeComparison(sourceText, tailoredText);
  const { beforePreview, afterPreview, beforeLines, afterLines, changedLineCount } = comparison;
  const documentName = filename ? filename.replace(/\.(docx|pdf|txt)$/i, "") : "Resume";
  const hasBefore = Boolean(sourceText?.trim());
  const hasAfter = Boolean(tailoredText?.trim());
  const missingSavedSource = hasAfter && !hasBefore;
  const sourceSample = hasBefore && isSourcePreviewSample(sourceText, characterCount, sourcePreviewTruncated);
  const isGenerating = stage === "tailoring" && !hasAfter;
  const comparisonStatus = hasBefore && hasAfter
    ? "Ready to compare"
    : isGenerating
      ? "Draft generating"
      : hasBefore
      ? "Waiting for tailored draft"
      : missingSavedSource
        ? "Original source not saved"
        : "Waiting for both sides";
  const comparisonHelp = hasBefore && hasAfter
    ? "Review what changed before exporting the finished draft."
    : isGenerating
      ? "The original side is ready while the tailored draft and change notes are generating."
      : hasBefore
      ? "Run Tailor to generate the after side for this comparison."
      : hasAfter
        ? "The tailored draft is ready, but this run does not include saved source text for the before side."
        : "Upload a resume and complete a tailor run to compare the original with the finished draft.";

  return (
    <div className="rf-resume-paper rf-resume-paper-diff">
      <div className="rf-resume-head">
        <h3>Change review</h3>
        <p>{documentName}</p>
        <span>{comparisonHelp}</span>
      </div>
      {(!hasBefore || !hasAfter || sourceSample) && <div className="rf-diff-readiness" aria-label="Comparison readiness">
        <span className={hasBefore ? "" : "waiting"}>
          <strong>Original</strong>
          {hasBefore ? (sourceSample ? "Sample" : "Ready") : missingSavedSource ? "Not saved" : "Waiting"}
        </span>
        <span className={hasAfter ? "" : "waiting"}>
          <strong>Tailored</strong>
          {hasAfter ? "Ready" : isGenerating ? "Generating" : "Waiting"}
        </span>
        <span className={hasBefore && hasAfter ? "" : "waiting"}>
          <strong>Compare</strong>
          {hasBefore && hasAfter && changedLineCount ? `${changedLineCount} changed lines` : comparisonStatus}
        </span>
      </div>}
      <details className="change-notes">
        <summary>{changeLog?.length ?? 0} change {changeLog?.length === 1 ? "note" : "notes"}{changedLineCount ? ` · ${changedLineCount} changed line${changedLineCount === 1 ? "" : "s"}` : ""}</summary>
        {changeLog?.length ? (
          <ul className="rf-resume-change-list">
            {changeLog.map((change, index) => (
              <li key={`preview-change-${index}`}>{change}</li>
            ))}
          </ul>
        ) : (
          <p>{isGenerating ? "Change notes are generating with the tailored draft." : "Change notes appear here after a completed tailoring run."}</p>
        )}
      </details>
      <div className="rf-diff-grid" aria-label="Original and tailored resume comparison">
        <article className="rf-diff-column before">
          <div className="rf-diff-kicker">Original</div>
          <PreviewLineList
            lines={beforeLines}
            keywords={[]}
            empty={missingSavedSource ? "Original source text was not saved for this run." : "Upload a resume, or restore a run with saved source text, to show the before state."}
            cappedDetail={
              beforePreview.capped
                ? `Showing the first ${beforeLines.length} preview lines from ${beforePreview.renderedLineCount.toLocaleString()} readable lines.`
                : undefined
            }
          />
        </article>
        <article className="rf-diff-column after">
          <div className="rf-diff-kicker">Tailored</div>
          <PreviewLineList
            lines={afterLines}
            keywords={keywords}
            empty="Run Tailor, or restore a restorable saved run, to show the after state."
            cappedDetail={
              afterPreview.capped
                ? `Showing the first ${afterLines.length} preview lines from ${afterPreview.renderedLineCount.toLocaleString()} readable lines.`
                : undefined
            }
          />
        </article>
      </div>
    </div>
  );
}

function PreviewEmptyDocument({
  mode,
  filename,
  uploadFormat,
  characterCount,
  hasSourceText,
  sourcePreviewUnavailable,
  hasTarget,
  stage,
  restored,
}: {
  mode: PreviewMode;
  filename?: string;
  uploadFormat?: UploadFormat;
  characterCount?: number;
  hasSourceText: boolean;
  sourcePreviewUnavailable: boolean;
  hasTarget: boolean;
  stage: Stage;
  restored: boolean;
}) {
  const documentName =
    filename?.replace(/\.(docx|pdf|txt)$/i, "") ||
    (mode === "tailored" ? "Tailored draft" : "Original resume");
  const isWorking = stage === "uploading" || stage === "tailoring" || stage === "exporting";
  const statusLine = characterCount
    ? `${characterCount.toLocaleString()} characters processed`
    : uploadFormat
      ? `${uploadFormat.toUpperCase()} upload`
      : "Resume preview";
  const title = mode === "tailored" ? "Tailored preview" : "Original preview";
  const description =
    mode === "tailored"
      ? isWorking
        ? "The tailored draft is being generated now. This view will update as soon as the run completes."
        : hasSourceText
          ? "The original resume is ready. Run Tailor to generate the AI-edited draft for this tab."
          : restored
            ? "This saved run can be restored, but it does not include enough tailored text for a studio preview."
            : "Upload a resume and add a job target, then run Tailor to preview the edited draft."
      : stage === "uploading"
        ? "The source document is being read now. The original preview will appear here when extraction finishes."
        : sourcePreviewUnavailable
          ? "The resume uploaded, but the original text preview was not returned. You can still run Tailor and review the generated draft after completion."
        : restored
          ? "This restored run did not save source preview text, so only the tailored draft can be reviewed."
          : "Upload a resume to show the source text extracted from the document.";
  const steps =
    mode === "tailored"
      ? [
          { label: "Resume", value: hasSourceText || filename ? "Ready" : "Waiting" },
          { label: "Job target", value: hasTarget ? "Ready" : "Waiting" },
          { label: "Tailor run", value: isWorking ? "Running" : "Needed" },
        ]
      : [
          { label: "Source file", value: filename ? "Selected" : "Waiting" },
          { label: "Extraction", value: stage === "uploading" ? "Reading" : hasSourceText ? "Ready" : sourcePreviewUnavailable ? "Unavailable" : "Needed" },
          { label: "AI edits", value: "Not applied" },
        ];

  return (
    <div className="rf-resume-paper rf-resume-paper-empty">
      <div className="rf-resume-head">
        <h3>{documentName}</h3>
        <p>{statusLine}</p>
        <span>{title}</span>
      </div>
      <section>
        <h4>{title}</h4>
        <p>{description}</p>
        <div className="rf-preview-empty-steps" aria-label={`${title} readiness`}>
          {steps.map((step) => (
            <span className={/waiting|needed|unavailable/i.test(step.value) ? "waiting" : ""} key={`${step.label}-${step.value}`}>
              <strong>{step.label}</strong>
              {step.value}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedText({ text, keywords }: { text: string; keywords: string[] }) {
  const terms = Array.from(
    new Set(keywords.map((keyword) => keyword.trim()).filter((keyword) => keyword.length >= 3)),
  ).slice(0, 18);
  if (!terms.length) return <>{text}</>;

  const matcher = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
  const parts = text.split(matcher);

  return (
    <>
      {parts.map((part, index) => {
        const isMatch = terms.some((term) => term.toLowerCase() === part.toLowerCase());
        return isMatch ? (
          <mark key={`${part}-${index}`} className="good">
            {part}
          </mark>
        ) : (
          <React.Fragment key={`${part}-${index}`}>{part}</React.Fragment>
        );
      })}
    </>
  );
}

function ResumeSection({ section, keywords }: { section: ParsedResumeSection; keywords: string[] }) {
  const isSkills = /skills/i.test(section.title);
  const structuredEntries = isStructuredResumeSection(section.title) ? buildResumeEntries(section.lines) : [];
  const skills = section.lines
    .flatMap((line) => line.split(/[,;|]/))
    .map((skill) => cleanBulletLine(skill).trim())
    .filter(Boolean);
  const bulletLines = section.lines.filter(isBulletLine);
  const paragraphLines = section.lines.filter((line) => !isBulletLine(line));

  return (
    <section>
      <h4>{section.title}</h4>
      {isSkills && skills.length > 1 ? (
        <div className="rf-resume-keywords">
          {skills.slice(0, 12).map((skill) => (
            <span key={`${section.title}-${skill}`}>{skill}</span>
          ))}
        </div>
      ) : structuredEntries.length ? (
        <div className="rf-resume-entries">
          {structuredEntries.map((entry, entryIndex) => (
            <div className="rf-resume-entry" key={`${section.title}-entry-${entryIndex}`}>
              <div className="rf-resume-role">
                <div>
                  <strong>
                    <HighlightedText text={entry.title} keywords={keywords} />
                  </strong>
                  {entry.meta ? (
                    <em>
                      <HighlightedText text={entry.meta} keywords={keywords} />
                    </em>
                  ) : null}
                </div>
                {entry.date ? <span>{entry.date}</span> : null}
              </div>
              {entry.details.map((line, index) => (
                <p className="rf-resume-detail" key={`${section.title}-entry-${entryIndex}-detail-${index}`}>
                  <HighlightedText text={line} keywords={keywords} />
                </p>
              ))}
              {entry.bullets.length ? (
                <ul>
                  {entry.bullets.map((line, index) => (
                    <li key={`${section.title}-entry-${entryIndex}-li-${index}`}>
                      <HighlightedText text={line} keywords={keywords} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <>
          {paragraphLines.map((line, index) => (
            <p key={`${section.title}-p-${index}`}>
              <HighlightedText text={line} keywords={keywords} />
            </p>
          ))}
          {bulletLines.length ? (
            <ul>
              {bulletLines.map((line, index) => (
                <li key={`${section.title}-li-${index}`}>
                  <HighlightedText text={cleanBulletLine(line)} keywords={keywords} />
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
}

function MiniResumeDocument({
  text,
  sourceText,
  keywords,
  mode,
  filename,
  uploadFormat,
  characterCount,
  sourcePreviewTruncated,
  changeLog,
  hasTarget,
  sourcePreviewUnavailable,
  stage,
  restored,
}: {
  text?: string;
  sourceText?: string;
  keywords: string[];
  mode: PreviewMode;
  filename?: string;
  uploadFormat?: UploadFormat;
  characterCount?: number;
  sourcePreviewTruncated?: boolean;
  changeLog?: string[];
  hasTarget: boolean;
  sourcePreviewUnavailable: boolean;
  stage: Stage;
  restored: boolean;
}) {
  const hasText = Boolean(text?.trim());
  const hasSourceText = Boolean(sourceText?.trim());

  if (mode === "original" && hasText) {
    return (
      <PlainResumeDocument
        text={text}
        keywords={[]}
        mode={mode}
        filename={filename}
        uploadFormat={uploadFormat}
        characterCount={characterCount}
        sourcePreviewTruncated={sourcePreviewTruncated}
      />
    );
  }

  if (mode === "diff") {
    return (
      <DiffResumeDocument
        sourceText={sourceText}
        tailoredText={text}
        keywords={keywords}
        changeLog={changeLog}
        filename={filename}
        stage={stage}
        characterCount={characterCount}
        sourcePreviewTruncated={sourcePreviewTruncated}
      />
    );
  }

  const parsed = parseResumeText(text);

  if (!hasText) {
    return (
      <PreviewEmptyDocument
        mode={mode}
        filename={filename}
        uploadFormat={uploadFormat}
        characterCount={characterCount}
        hasSourceText={hasSourceText}
        sourcePreviewUnavailable={sourcePreviewUnavailable}
        hasTarget={hasTarget}
        stage={stage}
        restored={restored}
      />
    );
  }

  if (parsed) {
    return (
      <div className="rf-resume-paper">
        <div className="rf-resume-head">
          <h3>{parsed.name}</h3>
          <p>{parsed.role}</p>
          {parsed.contact ? <span>{parsed.contact}</span> : null}
        </div>
        {parsed.sections.map((section) => (
          <ResumeSection key={section.title} section={section} keywords={keywords} />
        ))}
      </div>
    );
  }

  return <PlainResumeDocument text={text} keywords={keywords} mode={mode} filename={filename} uploadFormat={uploadFormat} characterCount={characterCount} sourcePreviewTruncated={sourcePreviewTruncated} />;
}

function numberDetail(details: Record<string, unknown> | null | undefined, key: string): number | null {
  const value = details?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function stringDetail(details: Record<string, unknown> | null | undefined, key: string): string {
  const value = details?.[key];
  return typeof value === "string" ? value : "";
}

function formatResetDate(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function scrollDocumentTo(top: number, behavior: ScrollBehavior) {
  const nextTop = Math.max(0, top);
  const fallback = () => {
    if (document.scrollingElement) document.scrollingElement.scrollTop = nextTop;
    document.documentElement.scrollTop = nextTop;
    document.body.scrollTop = nextTop;
  };

  if (document.scrollingElement && typeof document.scrollingElement.scrollTo === "function") {
    document.scrollingElement.scrollTo({ top: nextTop, behavior });
  } else if (typeof window.scrollTo === "function") {
    window.scrollTo({ top: nextTop, behavior });
  } else {
    fallback();
  }

  if (behavior !== "auto") {
    window.setTimeout(() => {
      if (Math.abs(window.scrollY - nextTop) > 48) fallback();
    }, 180);
  }
}

function formatDelta(value: number | undefined) {
  if (!value) return "0";
  return value > 0 ? `+${value}` : `${value}`;
}

function compactLabel(value: string, maxLength = 46) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}...`;
}

function accountInitials(user: AccountUser | null) {
  const label = user?.name || user?.email || "RF";
  const parts = label
    .replace(/@.*/, "")
    .split(/[\s._-]+/)
    .filter(Boolean);

  return (parts[0]?.[0] ?? "R").toUpperCase() + (parts[1]?.[0] ?? "F").toUpperCase();
}

function accountNoticeLabel(value: string, detail = "") {
  const safeDetail = detail.replace(/\+/g, " ").trim();

  switch (value) {
    case "check-email":
      return "Check your email for the secure sign-in link.";
    case "connected":
      return "You are signed in. Saved project sync is active.";
    case "signed-out":
      return "You are signed out.";
    case "account-not-configured":
      return "Sign-in is temporarily unavailable.";
    case "signin-error":
      if (safeDetail) return `Sign-in could not finish: ${safeDetail}`;
      return "Sign-in could not start. Check the email and try again.";
    default:
      return "";
  }
}

function StudioAccountGate({ state }: { state: "loading" | "required" }) {
  if (state === "loading") {
    return (
      <main className="login-shell studio-auth-shell">
        <StudioGatewayHeader />
        <div className="studio-opening" role="status">
          <StudioSky />
          <div className="proof-label">RoleForge Studio</div>
          <h1 className="display">Opening your workspace.</h1>
          <div className="studio-auth-progress" aria-hidden="true" />
        </div>
      </main>
    );
  }

  return (
    <main className="login-shell studio-auth-shell">
      <StudioGatewayHeader />

      <section id="top" className="login-panel studio-auth-panel" aria-labelledby="studio-auth-title">
        <div className="login-copy studio-auth-copy">
          <div className="proof-label">Protected studio</div>
          <h1 id="studio-auth-title" className="display">Sign in to open RoleForge AI.</h1>
          <p>Sign in to access your saved projects and exports.</p>
        </div>

        <div className="login-card studio-auth-card">
          <h2>Continue to Studio</h2>
          <div className="studio-auth-actions">
            <Link className="primary-button studio-account-submit" href="/login?next=%2Fapp&account=signin-required">
              Sign in <RoleForgeIcon name="arrow" size={16} />
            </Link>
            <Link className="ghost-button" href="/">
              Back home
            </Link>
          </div>
        </div>
      </section>
      <StudioGatewayFooter />
    </main>
  );
}

export default function Page() {
  const baseUrl = useMemo(() => {
    const value = process.env.NEXT_PUBLIC_BACKEND_URL;
    return value && value.trim() ? value.trim() : "";
  }, []);

  const [file, setFile] = useState<File | null>(null);
  const [fileInputVersion, setFileInputVersion] = useState(0);
  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [tailoringMode, setTailoringMode] = useState<TailoringMode>("balanced");
  const [jdUrl, setJdUrl] = useState("");
  const [jdText, setJdText] = useState("");
  const [companyUrl, setCompanyUrl] = useState("");
  const [widePreview, setWidePreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [dragActive, setDragActive] = useState(false);
  const [activeTab, setActiveTab] = useState<ReviewTab>("score");
  const [hideReviewed, setHideReviewed] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("tailored");
  const [accountPanelOpen, setAccountPanelOpen] = useState(false);
  const [accountStatus, setAccountStatus] = useState<AccountStatus | null>(null);
  const [accountNotice, setAccountNotice] = useState("");
  const [copyState, setCopyState] = useState("");
  const [assetCopyState, setAssetCopyState] = useState("");
  const [error, setError] = useState("");
  const [workflowError, setWorkflowError] = useState<WorkflowErrorState | null>(null);
  const [exportNotice, setExportNotice] = useState<ExportNotice | null>(null);

  const [resumeId, setResumeId] = useState<string | null>(null);
  const [uploadMeta, setUploadMeta] = useState<UploadResponse | null>(null);
  const [uploadFileKey, setUploadFileKey] = useState("");
  const [previewUploadState, setPreviewUploadState] = useState<PreviewUploadState>("idle");
  const [previewUploadError, setPreviewUploadError] = useState("");
  const [sourcePreviewText, setSourcePreviewText] = useState("");
  const [result, storeResult] = useState<TailorResult | null>(null);
  // Rehearsals stay in memory. Never serialize them into history or send them to a provider.
  const [manualPrep, setManualPrep] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [reviewDecisions, setReviewDecisions] = useState<Record<string, ReviewDecision>>({});
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadFormat, setDownloadFormat] = useState<ExportFormat>("pdf");
  const [selectedExportFormat, setSelectedExportFormat] = useState<ExportFormat>("pdf");
  const [selectedTemplateSlug, setSelectedTemplateSlug] = useState<ResumeTemplateSlug>("classic");
  const [downloadState, setDownloadState] = useState<DownloadState>("idle");
  const [downloadMessage, setDownloadMessage] = useState("");
  const [downloadVerification, setDownloadVerification] = useState<DownloadVerification>("verify");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historySyncState, setHistorySyncState] = useState<"local" | "loading" | "synced" | "saving" | "error">("local");
  const [historySyncMessage, setHistorySyncMessage] = useState("Local browser history");
  const [syncedHistoryIds, setSyncedHistoryIds] = useState<string[]>([]);
  const [restoredHistoryId, setRestoredHistoryId] = useState<string | null>(null);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [historyScrollRequest, setHistoryScrollRequest] = useState(0);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [historyExportRequest, setHistoryExportRequest] = useState<{ id: string; format: ExportFormat } | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectTitle, setEditingProjectTitle] = useState("");
  const [expandedHistoryGroupKey, setExpandedHistoryGroupKey] = useState<string | null>(null);
  const [projectActionId, setProjectActionId] = useState<string | null>(null);
  const [projectActionMessage, setProjectActionMessage] = useState("");
  const [confirmingClearHistory, setConfirmingClearHistory] = useState(false);
  const [confirmingDeleteProjectId, setConfirmingDeleteProjectId] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<WorkflowCapabilities | null>(null);
  const [workflowAvailability, setWorkflowAvailability] = useState<WorkflowAvailability>(
    baseUrl ? "checking" : "unavailable",
  );
  const uploadFormats = useMemo(
    () => capabilities?.upload_formats?.length ? capabilities.upload_formats : DEFAULT_UPLOAD_FORMATS,
    [capabilities],
  );
  const enabledUploadFormats = useMemo(
    () => uploadFormats.filter((format) => format.enabled),
    [uploadFormats],
  );
  const allowedUploadFormats = useMemo(
    () => enabledUploadFormats.map((format) => format.format),
    [enabledUploadFormats],
  );
  const maxUploadBytes = capabilities?.max_upload_bytes ?? DEFAULT_MAX_UPLOAD_BYTES;
  const maxJobDescriptionChars = capabilities?.max_job_description_chars ?? DEFAULT_MAX_JOB_DESCRIPTION_CHARS;
  const formatViewer = useRef<FormatViewer>(null);
  const editorSectionRef = useRef<HTMLElement | null>(null);
  const historySectionRef = useRef<HTMLElement | null>(null);
  const historyDetailRef = useRef<HTMLElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const handledHistoryRunRef = useRef("");
  const workflowAccessTokenRef = useRef<WorkflowAccessToken | null>(null);
  const workflowTokenRequestRef = useRef<Promise<WorkflowAccessToken> | null>(null);
  const workflowTokenGenerationRef = useRef(0);
  const workflowReadinessControllerRef = useRef<AbortController | null>(null);
  const workflowReadinessGenerationRef = useRef(0);

  const accountUser = accountStatus?.user ?? null;
  const accountReady = Boolean(accountStatus?.configured && accountStatus.enabled);
  const signedIn = Boolean(accountUser);
  const historyScope = accountStatus?.configured === false ? "offline" : accountUser?.historyScope;
  const [runTarget, setRunTarget] = useState("");
  const [reviewId, setReviewId] = useState<string>();
  const review = useStudioReview(sourcePreviewText, result?.tailored_text ?? "", Boolean(uploadMeta?.text_preview_truncated), historyScope, reviewId);
  const resetReview = review.reset;
  const showPaper = review.showPaper;
  const setResult = useCallback((next: TailorResult | null) => {
    storeResult(next);
    setAnswers([]);
    setManualPrep("");
    resetReview();
  }, [resetReview]);
  const { loadHistory, saveHistory, loadSyncedHistoryIds, saveSyncedHistoryIds, forMerge, recoverLocal } =
    useMemo(() => browserHistory<SavedRunSnapshot>(historyScope), [historyScope]);
  const openedScope = useRef<string | undefined>(undefined);
  const accountSessionKey = `${accountUser?.reference ?? ""}|${accountUser?.email ?? ""}`;
  const usageLimited = Boolean(accountStatus?.usage?.runLimited);
  const limitError = workflowError?.code === "plan_limit_reached";
  const limitReached = usageLimited || limitError;
  const usage = accountStatus?.usage ?? null;
  const errorLimit = numberDetail(workflowError?.details, "monthly_limit");
  const errorRuns = numberDetail(workflowError?.details, "monthly_runs");
  const usageSummary = accountUsageSummary({
    usage,
    entitlement: accountStatus?.entitlement ?? FREE_ENTITLEMENT,
    limitError,
    errorMonthlyRuns: errorRuns,
    errorMonthlyLimit: errorLimit,
  });
  const monthlyRunLimit = usageSummary.monthlyRunLimit;
  const resetAt = usage?.currentPeriodEnd || stringDetail(workflowError?.details, "reset_at");
  const resetLabel = formatResetDate(resetAt);
  const usageLabel = usageSummary.label;

  const loadWorkflowAccessToken = useCallback(async () => {
    const cached = workflowAccessTokenRef.current;
    const refreshBufferMs = 60_000;
    if (cached?.accessToken && cached.expiresAt * 1000 - refreshBufferMs > Date.now()) return cached;
    if (workflowTokenRequestRef.current) return workflowTokenRequestRef.current;

    const generation = workflowTokenGenerationRef.current;
    const request: Promise<WorkflowAccessToken> = fetch("/api/auth/workflow-token", {
      headers: openedScope.current ? { "X-RoleForge-History": openedScope.current } : {},
      cache: "no-store",
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("We could not confirm your session. Refresh or sign in again, then retry.");
        const payload = (await response.json()) as Partial<WorkflowAccessToken>;
        if (!payload.accessToken) throw new Error("Sign in to use the resume workflow.");
        const token = {
          accessToken: payload.accessToken,
          expiresAt: typeof payload.expiresAt === "number" ? payload.expiresAt : 0,
        };
        if (generation !== workflowTokenGenerationRef.current) {
          throw new Error("Your account session changed. Try the workflow again.");
        }
        workflowAccessTokenRef.current = token;
        return token;
      })
      .finally(() => {
        if (workflowTokenRequestRef.current === request) workflowTokenRequestRef.current = null;
      });

    workflowTokenRequestRef.current = request;
    return request;
  }, []);

  const workflowHeaders = useCallback(async (extra: Record<string, string> = {}) => {
    const token = await loadWorkflowAccessToken();
    return { ...extra, Authorization: `Bearer ${token.accessToken}` };
  }, [loadWorkflowAccessToken]);

  const refreshAccountStatus = useCallback(async (signal?: AbortSignal, force = false) => {
    const data = await loadAccountStatus<AccountStatus>({ force });
    if (signal?.aborted) throw new DOMException("Account status request was cancelled.", "AbortError");
    if (openedScope.current && openedScope.current !== data.user?.historyScope) {
      window.location.reload();
      throw new DOMException("Account changed", "AbortError");
    }
    openedScope.current = data.user?.historyScope;
    setAccountStatus(data);
    return data;
  }, []);

  useEffect(() => {
    setHistory(loadHistory());
    setSyncedHistoryIds(loadSyncedHistoryIds());
  }, [loadHistory, loadSyncedHistoryIds]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTemplate = params.get("template");
    const cookieTemplate = readResumeTemplateCookie(document.cookie);
    let storedTemplate: string | null = null;
    try { storedTemplate = window.localStorage.getItem(RESUME_TEMPLATE_STORAGE_KEY); } catch { /* Cookie fallback. */ }
    const nextTemplate = resolveResumeTemplatePreference({
      requested: requestedTemplate,
      cookie: cookieTemplate,
      stored: storedTemplate,
    });
    saveResumeTemplatePreference(nextTemplate);

    const frame = window.requestAnimationFrame(() => setSelectedTemplateSlug(nextTemplate));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!accountPanelOpen) return;

    const menu = accountMenuRef.current;
    menu?.querySelector<HTMLButtonElement>("#studio-account-popover button")?.focus({ preventScroll: true });
    const closeFromOutside = (event: PointerEvent) => {
      if (accountMenuRef.current?.contains(event.target as Node)) return;
      setAccountPanelOpen(false);
    };
    const closeFromKeyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountPanelOpen(false);
        if (menu?.contains(document.activeElement)) menu.querySelector<HTMLButtonElement>(".studio-account-button")?.focus();
      }
    };

    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("keydown", closeFromKeyboard);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("keydown", closeFromKeyboard);
    };
  }, [accountPanelOpen]);

  const refreshSavedRuns = useCallback(async (options: { quiet?: boolean } = {}) => {
    if (!signedIn) {
      setHistorySyncState("local");
      setHistorySyncMessage("Sign in to sync completed runs");
      return;
    }

    if (!accountReady) {
      setHistorySyncState("error");
      setHistorySyncMessage("Saved projects are reconnecting. Browser history still works.");
      return;
    }

    setHistorySyncState("loading");
    if (!options.quiet) setHistorySyncMessage("Loading saved projects...");

    try {
      const requestedRunId = new URLSearchParams(window.location.search).get("historyRun") ?? undefined;
      const savedRuns = await loadSavedRuns(requestedRunId, historyScope);
      const savedHistory = savedRuns.map((run) => ({
        ...run,
        source: "account" as const,
        snapshot: run.snapshot as SavedRunSnapshot | undefined,
      }));

      setHistory((current) => {
        const merged = mergeHistory(forMerge(current, savedHistory), savedHistory, requestedRunId);
        saveHistory(merged);
        return merged;
      });

      const savedIds = savedRuns.flatMap((run) => [run.id, run.accountRunId].filter(Boolean) as string[]);
      setSyncedHistoryIds(savedIds);
      saveSyncedHistoryIds(savedIds);
      setHistorySyncState("synced");
      setHistorySyncMessage(
        savedRuns.length
          ? `${savedRuns.length} saved project${savedRuns.length === 1 ? "" : "s"} ready to restore`
          : "Signed in. Completed runs will save here.",
      );
    } catch (caught) {
      setHistorySyncState("error");
      setHistorySyncMessage(
        caught instanceof Error && /sign in/i.test(caught.message)
          ? "Sign in again to load saved projects."
          : "Saved projects are taking a moment to load. Browser history still works.",
      );
    }
  }, [accountReady, signedIn, historyScope, forMerge, saveHistory, saveSyncedHistoryIds]);

  useEffect(() => {
    void refreshSavedRuns();
  }, [refreshSavedRuns]);

  const scrollToHistoryPanel = useCallback((behavior: ScrollBehavior = "smooth") => {
    let attempts = 0;
    const scrollWhenReady = () => {
      const target = historySectionRef.current;
      if (target) {
        const marginTop = window.matchMedia("(max-width: 1180px)").matches ? 24 : 128;
        const targetTop = target.getBoundingClientRect().top + window.scrollY - marginTop;
        scrollDocumentTo(targetTop, attempts === 0 ? behavior : "auto");
      }

      attempts += 1;
      if (attempts <= 8) {
        window.setTimeout(scrollWhenReady, 80);
      }
    };

    window.setTimeout(scrollWhenReady, 30);
  }, []);

  const scrollToHistoryDetails = useCallback((behavior: ScrollBehavior = "smooth") => {
    let attempts = 0;
    const scrollWhenReady = () => {
      const target = historyDetailRef.current;
      if (target) {
        const compact = window.matchMedia("(max-width: 900px)").matches;
        const viewportOffset = compact ? 24 : Math.max(96, (window.innerHeight - target.offsetHeight) / 2);
        const targetTop = target.getBoundingClientRect().top + window.scrollY - viewportOffset;
        scrollDocumentTo(targetTop, attempts === 0 ? behavior : "auto");
        target.focus({ preventScroll: true });
      }

      attempts += 1;
      if (attempts <= 6) {
        window.setTimeout(scrollWhenReady, 70);
      }
    };

    window.setTimeout(scrollWhenReady, 30);
  }, []);

  const openHistoryPanel = useCallback(() => {
    setActiveTab("history");
    setAccountPanelOpen(false);
    setHistoryScrollRequest((request) => request + 1);
    window.setTimeout(() => scrollToHistoryPanel("auto"), 0);
  }, [scrollToHistoryPanel]);

  useEffect(() => {
    if (activeTab !== "history" || historyScrollRequest === 0) return;
    scrollToHistoryPanel("auto");
  }, [activeTab, historyScrollRequest, scrollToHistoryPanel]);

  function openHistoryDetails(entry: HistoryItem) {
    setSelectedHistoryId(entry.id);
    setAccountPanelOpen(false);
    setProjectActionMessage("");
    scrollToHistoryDetails();
  }

  function closeHistoryDetails() {
    setSelectedHistoryId(null);
    setProjectActionMessage("");
  }

  function startNewResume() {
    setFile(null);
    setFileInputVersion((version) => version + 1);
    setResumeId(null);
    setUploadMeta(null);
    setUploadFileKey("");
    setPreviewUploadState("idle");
    setPreviewUploadError("");
    setSourcePreviewText("");
    setResult(null);
    setDownloadUrl(null);
    setDownloadFormat("pdf");
    setSelectedExportFormat("pdf");
    setDownloadState("idle");
    setDownloadMessage("");
    setDownloadVerification("verify");
    setJdUrl("");
    setJdText("");
    setCompanyUrl("");
    setInputMode("text");
    setTailoringMode("balanced");
    setStage("idle");
    setError("");
    setWorkflowError(null);
    setExportNotice(null);
    setCopyState("New resume ready");
    setAssetCopyState("");
    setRestoredHistoryId(null);
    setSelectedHistoryId(null);
    setHistoryExportRequest(null);
    setAccountPanelOpen(false);
    setPreviewMode("original");
    setActiveTab("score");

    window.setTimeout(() => {
      document.getElementById("input")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 30);
  }

  const openGeneratedAsset = useCallback((asset: "cover" | "interview", options: { behavior?: ScrollBehavior; updateHash?: boolean } = {}) => {
    const targetId = asset === "cover" ? "cover-letter" : "interview-prep";
    const nextHash = `#${targetId}`;
    setActiveTab(asset);
    setWidePreview(false);
    showPaper(false);

    if (options.updateHash !== false && window.location.hash !== nextHash) {
      window.history.pushState(null, "", `${window.location.pathname}${window.location.search}${nextHash}`);
    }

    let attempts = 0;
    const scrollWhenReady = () => {
      document.getElementById(targetId)?.scrollIntoView({
        behavior: attempts === 0 ? options.behavior ?? "smooth" : "auto",
        block: "start",
      });

      attempts += 1;
      if (attempts <= 8) {
        window.setTimeout(scrollWhenReady, 80);
      }
    };

    window.setTimeout(scrollWhenReady, 30);
  }, [showPaper]);

  const openPreviewMode = useCallback((mode: PreviewMode, options: { behavior?: ScrollBehavior; updateHash?: boolean } = {}) => {
    const nextHash =
      mode === "original"
        ? "#preview-original"
        : mode === "diff"
          ? "#preview-changes"
          : "#preview-tailored";
    setPreviewMode(mode);
    if (mode !== "tailored") showPaper(true);
    setActiveTab(mode === "diff" ? "changes" : "resume");

    if (options.updateHash !== false && window.location.hash !== nextHash) {
      window.history.pushState(null, "", `${window.location.pathname}${window.location.search}${nextHash}`);
    }

    let attempts = 0;
    const scrollWhenReady = () => {
      document.getElementById("preview")?.scrollIntoView({
        behavior: attempts === 0 ? options.behavior ?? "smooth" : "auto",
        block: "start",
      });

      attempts += 1;
      if (attempts <= 8) {
        window.setTimeout(scrollWhenReady, 80);
      }
    };

    window.setTimeout(scrollWhenReady, 30);
  }, [showPaper]);

  const movePreviewTab = useCallback((mode: PreviewMode) => {
    openPreviewMode(mode, { behavior: "auto" });
    window.setTimeout(() => {
      document.getElementById(`preview-tab-${mode}`)?.focus({ preventScroll: true });
    }, 40);
  }, [openPreviewMode]);

  const markReviewDecision = useCallback((suggestionId: string, decision: ReviewDecision) => {
    setReviewDecisions((current) => {
      const next = { ...current };
      if (next[suggestionId] === decision) {
        delete next[suggestionId];
      } else {
        next[suggestionId] = decision;
      }
      return next;
    });
  }, []);

  const openAccountSummaryLink = useCallback((event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setAccountPanelOpen(false);

    if (href !== "/app#history") return;

    event.preventDefault();
    if (window.location.hash !== "#history") {
      window.history.pushState(null, "", `${window.location.pathname}${window.location.search}#history`);
    }
    openHistoryPanel();
  }, [openHistoryPanel]);

  function onPreviewTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    const modes: PreviewMode[] = ["tailored", "original", "diff"];
    const currentIndex = modes.indexOf(previewMode);
    const keyActions: Record<string, PreviewMode> = {
      ArrowRight: modes[(currentIndex + 1) % modes.length],
      ArrowDown: modes[(currentIndex + 1) % modes.length],
      ArrowLeft: modes[(currentIndex - 1 + modes.length) % modes.length],
      ArrowUp: modes[(currentIndex - 1 + modes.length) % modes.length],
      Home: modes[0],
      End: modes[modes.length - 1],
    };
    const nextMode = keyActions[event.key];
    if (!nextMode) return;
    event.preventDefault();
    movePreviewTab(nextMode);
  }

  useEffect(() => {
    function openHashTarget() {
      if (window.location.hash === "#history") {
        openHistoryPanel();
        return;
      }
      if (window.location.hash === "#cover-letter") {
        openGeneratedAsset("cover", { behavior: "auto", updateHash: false });
        return;
      }
      if (window.location.hash === "#interview-prep") {
        openGeneratedAsset("interview", { behavior: "auto", updateHash: false });
        return;
      }
      if (window.location.hash === "#preview-tailored") {
        openPreviewMode("tailored", { behavior: "auto", updateHash: false });
        return;
      }
      if (window.location.hash === "#preview-original") {
        openPreviewMode("original", { behavior: "auto", updateHash: false });
        return;
      }
      if (window.location.hash === "#preview-changes") {
        openPreviewMode("diff", { behavior: "auto", updateHash: false });
      }
    }

    openHashTarget();
    window.addEventListener("hashchange", openHashTarget);

    return () => window.removeEventListener("hashchange", openHashTarget);
  }, [openGeneratedAsset, openHistoryPanel, openPreviewMode]);

  useEffect(() => {
    let frame = 0;
    function focusJobTarget() {
      if (window.location.hash !== "#target") return;
      setActiveTab("gap");
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const editor = document.getElementById("target");
        if (!editor) return;
        const input = editor.querySelector<HTMLTextAreaElement | HTMLInputElement>("textarea, input");
        if (!input) return;
        input.scrollIntoView({ behavior: "instant", block: "center" });
        input.focus({ preventScroll: true });
      });
    }
    focusJobTarget();
    window.addEventListener("hashchange", focusJobTarget);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("hashchange", focusJobTarget); };
  }, [accountStatus]);

  function clearHistoryHash() {
    if (!["#history", "#cover-letter", "#interview-prep", "#preview-tailored", "#preview-original", "#preview-changes"].includes(window.location.hash)) return;
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }

  function scrollToStudioEditor(behavior: ScrollBehavior = "smooth") {
    clearHistoryHash();

    let attempts = 0;
    const scrollWhenReady = () => {
      const target = editorSectionRef.current;
      if (target) {
        target.scrollIntoView({ behavior: attempts === 0 ? behavior : "auto", block: "start" });
        target.focus({ preventScroll: true });
      }

      attempts += 1;
      if (attempts <= 8) {
        window.setTimeout(scrollWhenReady, 80);
      }
    };

    window.setTimeout(scrollWhenReady, 30);
  }

  useEffect(() => {
    const controller = new AbortController();

    refreshAccountStatus(controller.signal, true)
      .catch((caught) => {
        if ((caught as Error).name !== "AbortError") {
          setAccountStatus({
            configured: true,
            enabled: false,
            provider: "supabase",
            user: null,
            next: "Account access could not be confirmed.",
          });
        }
      });

    return () => controller.abort();
  }, [refreshAccountStatus]);

  useEffect(() => {
    workflowTokenGenerationRef.current += 1;
    workflowAccessTokenRef.current = null;
    workflowTokenRequestRef.current = null;
    if (!signedIn) return;

    const warmWorkflowSession = () => {
      void loadWorkflowAccessToken().catch(() => undefined);
    };

    const idleWindow = window as unknown as {
      requestIdleCallback?: Window["requestIdleCallback"];
      cancelIdleCallback?: Window["cancelIdleCallback"];
    };
    if (idleWindow.requestIdleCallback && idleWindow.cancelIdleCallback) {
      const idleId = idleWindow.requestIdleCallback(warmWorkflowSession, { timeout: 1_800 });
      return () => idleWindow.cancelIdleCallback?.(idleId);
    }

    const timeoutId = window.setTimeout(warmWorkflowSession, 1_600);
    return () => window.clearTimeout(timeoutId);
  }, [accountSessionKey, loadWorkflowAccessToken, signedIn]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const account = params.get("account");
    const notice = accountNoticeLabel(account ?? "", params.get("auth_error") ?? "");

    if (notice) {
      setAccountNotice(notice);
      setAccountPanelOpen(true);
      params.delete("account");
      params.delete("auth_error");
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
    } else if (account === "signin") {
      setAccountPanelOpen(true);
      params.delete("account");
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }, []);

  useEffect(() => {
    if (!baseUrl) {
      setCapabilities(null);
      return;
    }

    const controller = new AbortController();
    fetch(`${baseUrl}/capabilities`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Capability check failed");
        return normalizeWorkflowCapabilities(await response.json());
      })
      .then((data) => setCapabilities(data))
      .catch((caught) => {
        if ((caught as Error).name !== "AbortError") setCapabilities(null);
      });

    return () => controller.abort();
  }, [baseUrl]);

  const [startupNote, setStartupNote] = useState("");
  const checkWorkflowReadiness = useCallback(async () => {
    workflowReadinessControllerRef.current?.abort();
    const generation = workflowReadinessGenerationRef.current + 1;
    workflowReadinessGenerationRef.current = generation;

    if (!baseUrl) {
      setWorkflowAvailability("unavailable");
      return "unavailable" as const;
    }

    const controller = new AbortController();
    workflowReadinessControllerRef.current = controller;
    setWorkflowAvailability("checking");
    setStartupNote("");
    const waiting = window.setTimeout(() => {
      if (!controller.signal.aborted) setStartupNote("Starting the resume service. You can keep editing your job target.");
    }, 2500);
    try {
      const ready = await checkWithWakeRetry(async (signal) => {
        const response = await fetch(`${baseUrl}/ready`, {
          signal,
          cache: "no-store",
        });
        if (!response.ok) return response.status >= 500 ? "retry" : "unavailable";
        return normalizeWorkflowReadiness(await response.json()) === "ready" ? "ready" : "unavailable";
      }, controller.signal, () => {
        window.clearTimeout(waiting);
        setStartupNote("Still connecting. Retrying once without submitting your resume.");
      });
      if (workflowReadinessGenerationRef.current === generation) {
        setWorkflowAvailability(ready);
        setStartupNote("");
      }
      return ready;
    } finally {
      window.clearTimeout(waiting);
      if (workflowReadinessControllerRef.current === controller) {
        workflowReadinessControllerRef.current = null;
      }
    }
  }, [baseUrl]);

  useEffect(() => {
    void checkWorkflowReadiness();
    const handleOnline = () => void checkWorkflowReadiness();
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("online", handleOnline);
      workflowReadinessGenerationRef.current += 1;
      workflowReadinessControllerRef.current?.abort();
      workflowReadinessControllerRef.current = null;
    };
  }, [checkWorkflowReadiness]);

  useEffect(() => {
    const currentFileKey = fileUploadKey(file);

    if (!file) {
      if (restoredHistoryId) return;
      setResumeId(null);
      setUploadMeta(null);
      setUploadFileKey("");
      setPreviewUploadState("idle");
      setPreviewUploadError("");
      setSourcePreviewText("");
      setResult(null);
      setDownloadUrl(null);
      setDownloadFormat("pdf");
      setSelectedExportFormat("pdf");
      setDownloadState("idle");
      setDownloadMessage("");
      setDownloadVerification("verify");
      return;
    }

    const controller = new AbortController();

    setResumeId(null);
    setUploadMeta(null);
    setUploadFileKey(currentFileKey);
    setPreviewUploadState("idle");
    setPreviewUploadError("");
    setSourcePreviewText("");
    setResult(null);
    setDownloadUrl(null);
    setDownloadFormat("pdf");
    setSelectedExportFormat("pdf");
    setDownloadVerification("verify");
    setStage("idle");
    setError("");
    setWorkflowError(null);
    setExportNotice(null);
    setCopyState("");
    setPreviewMode("original");
    setRestoredHistoryId(null);

    const uploadValidation = validateResumeUpload(file, {
      maxBytes: maxUploadBytes,
      allowedFormats: allowedUploadFormats,
    });
    if (!uploadValidation.valid) {
      setPreviewUploadState("error");
      setPreviewUploadError(uploadValidation.message);
      return () => controller.abort();
    }

    setPreviewUploadState(baseUrl ? "reading" : "idle");

    if (/\.txt$/i.test(file.name)) {
      file.text()
        .then((value) => {
          if (!controller.signal.aborted) setSourcePreviewText(value.slice(0, 30000));
        })
        .catch(() => {
          if (!controller.signal.aborted) setSourcePreviewText("");
        });
    }

    if (!baseUrl) return () => controller.abort();

    const form = new FormData();
    form.append("file", file);

    workflowHeaders()
      .then((headers) => fetch(`${baseUrl}/upload`, { method: "POST", body: form, headers, signal: controller.signal }))
      .then(async (response) => {
        if (!response.ok) throw await readApiError(response, "Could not read this resume yet.");
        return (await response.json()) as UploadResponse;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setResumeId(data.resume_id);
        setUploadMeta(data);
        setUploadFileKey(currentFileKey);
        if (typeof data.text_preview === "string") setSourcePreviewText(data.text_preview);
        setPreviewUploadState("ready");
      })
      .catch((caught) => {
        if ((caught as Error).name === "AbortError") return;
        setPreviewUploadState("error");
        setPreviewUploadError(caught instanceof Error ? caught.message : "Could not read this resume yet.");
      });

    return () => {
      controller.abort();
    };
  }, [allowedUploadFormats, baseUrl, file, maxUploadBytes, restoredHistoryId, setResult, workflowHeaders]);

  useEffect(() => {
    if (!downloadUrl) {
      setDownloadState("idle");
      setDownloadMessage("");
      return;
    }

    if (!exportFormatAllowed(downloadFormat, accountStatus?.entitlement)) {
      setDownloadState("unavailable");
      setDownloadMessage(`${downloadFormat.toUpperCase()} export requires Premium. Switch to PDF or upgrade to download this format.`);
      return;
    }

    if (downloadVerification === "fresh") {
      const status = readyDownloadStatus(downloadFormat);
      setDownloadState(status.state);
      setDownloadMessage(status.message);
      return;
    }

    const controller = new AbortController();
    setDownloadState("checking");
    setDownloadMessage(`Checking ${downloadFormat.toUpperCase()} download...`);

    fetch(downloadUrl, {
      method: "HEAD",
      signal: controller.signal,
    })
      .then((response) => {
        if (controller.signal.aborted) return;
        const status = downloadStatusFromHead(downloadFormat, response.status);
        setDownloadState(status.state);
        setDownloadMessage(status.message);
      })
      .catch((caught) => {
        if ((caught as Error).name === "AbortError") return;
        setDownloadState("unavailable");
        setDownloadMessage(`This ${downloadFormat.toUpperCase()} link could not be checked. Run the export again if the download does not open.`);
      });

    return () => controller.abort();
  }, [accountStatus?.entitlement, downloadFormat, downloadUrl, downloadVerification]);

  const normalizedJobUrl = normalizePublicUrlInput(jdUrl);
  const normalizedCompanyUrl = normalizePublicUrlInput(companyUrl);
  const targetInput = deriveTargetInputState({
    mode: inputMode,
    jdText,
    jdUrl,
    normalizedJobUrl,
    maxJobDescriptionChars,
  });
  const jobUrlInvalid = targetInput.jobUrlInvalid;
  const companyUrlInvalid = Boolean(companyUrl.trim() && !normalizedCompanyUrl);
  const hasTarget = targetInput.hasTarget;
  const targetInvalid = targetInput.invalid;
  const activeTargetValue = targetInput.activeValue;
  const uploadFailed = previewUploadState === "error";
  const tailorAction = tailorActionState({
    accountConfigured: Boolean(accountStatus?.configured),
    signedIn,
    limitReached,
    busy,
    readingResume: previewUploadState === "reading",
    uploadFailed,
    restoredWithoutFile: Boolean(result && !file),
    hasResult: Boolean(result),
    hasFile: Boolean(file),
    hasTarget,
    targetInvalid,
    workflowAvailability,
  });
  const canRun = tailorAction.canRun;

  const score = result?.score_summary?.fit_after ?? result?.fit_score_after?.score ?? result?.fit_score?.score;
  const presentKeywords = result?.fit_score_after?.present ?? result?.fit_score?.present ?? [];
  const missingKeywords = result?.fit_score_after?.missing ?? result?.fit_score?.missing ?? [];
  const atsIssues = [...(result?.ats_after?.issues ?? [])].sort((a, b) =>
    Number(b.severity?.toLowerCase() === "high") - Number(a.severity?.toLowerCase() === "high"));
  const gapEvidence = result?.gap_analysis?.evidence_to_add ?? [];
  const interviewPrep = result?.interview_prep ?? [];
  const warnings = result?.warnings ?? [];

  async function upload(): Promise<UploadResponse> {
    if (!baseUrl) throw new Error("Resume tailoring is temporarily unavailable. Try again shortly.");
    if (!file) throw new Error("Select a resume file first.");
    const uploadValidation = validateResumeUpload(file, {
      maxBytes: maxUploadBytes,
      allowedFormats: allowedUploadFormats,
    });
    if (!uploadValidation.valid) throw new Error(uploadValidation.message);
    if (previewUploadState === "error") {
      throw new Error(previewUploadError || "Replace the resume file before running Tailor.");
    }
    const currentFileKey = fileUploadKey(file);

    if (resumeId && uploadMeta && uploadFileKey === currentFileKey) {
      return uploadMeta;
    }

    const form = new FormData();
    form.append("file", file);

    const response = await fetch(`${baseUrl}/upload`, { method: "POST", body: form, headers: await workflowHeaders() });
    if (!response.ok) throw await readApiError(response, "The resume could not be uploaded. Try another file or try again.");

    const data = (await response.json()) as UploadResponse;
    setResumeId(data.resume_id);
    setUploadMeta(data);
    setUploadFileKey(currentFileKey);
    setPreviewUploadState("ready");
    setPreviewUploadError("");
    if (typeof data.text_preview === "string") setSourcePreviewText(data.text_preview);
    return data;
  }

  async function tailor(resume_id: string): Promise<TailorResult> {
    if (!baseUrl) throw new Error("Resume tailoring is temporarily unavailable. Try again shortly.");

    const payload: {
      resume_id: string;
      jd_url?: string;
      jd_text?: string;
      company_url?: string;
      tailoring_mode: TailoringMode;
    } = { resume_id, tailoring_mode: tailoringMode };

    Object.assign(payload, activeTargetPayload({ mode: inputMode, jdText, normalizedJobUrl }));
    if (normalizedCompanyUrl) payload.company_url = normalizedCompanyUrl;

    const response = await fetch(`${baseUrl}/tailor`, {
      method: "POST",
      headers: await workflowHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw await readApiError(response, "The tailored draft could not be created. Try again in a moment.");

    const data = (await response.json()) as TailorResult;
    setRunTarget(activeTargetValue);
    setReviewId(undefined);
    setResult(data);
    return data;
  }

  async function exportResume(
    tailoredText: string,
    format: ExportFormat = "pdf",
    options: { templateSlug?: ResumeTemplateSlug; updateActiveDownload?: boolean } = {},
  ): Promise<string> {
    if (!baseUrl) throw new Error("Export is temporarily unavailable. Try again shortly.");
    const requestedTemplateSlug = options.templateSlug ?? selectedTemplateSlug;
    const advertisedTemplates = capabilities?.export_templates ?? [];
    const templateSlug =
      advertisedTemplates.length && !advertisedTemplates.some((template) => template.template === requestedTemplateSlug)
        ? "classic"
        : requestedTemplateSlug;

    const response = await fetch(`${baseUrl}/export`, {
      method: "POST",
      headers: await workflowHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(buildWorkflowExportPayload(tailoredText, format, templateSlug)),
    });
    if (!response.ok) throw await readApiError(response, "The export could not be created. Try again in a moment.");

    const data = (await response.json()) as ExportResponse;
    const url = workflowDownloadUrl(data.download_filename);
    if (options.updateActiveDownload ?? true) {
      setDownloadUrl(url);
      setDownloadFormat(format);
      setDownloadVerification("fresh");
      const status = readyDownloadStatus(format);
      setDownloadState(status.state);
      setDownloadMessage(status.message);
    }
    return url;
  }

  async function syncCompletedRun(
    item: HistoryItem,
    output: TailorResult,
    url: string,
    options: { countUsage?: boolean; preserveSuccessOnFailure?: boolean; successMessage?: string } = {},
  ) {
    if (!signedIn || !accountReady) {
      setHistorySyncState("local");
      setHistorySyncMessage(signedIn ? "Saved projects are reconnecting. Browser history still works." : "Sign in to sync completed runs");
      return false;
    }

    const outputPresent = output.fit_score_after?.present ?? output.fit_score?.present ?? [];
    const outputReadSeconds = output.tailored_text
      ? Math.max(20, Math.round((output.tailored_text.split(/\s+/).length / 220) * 60))
      : undefined;

    if (!options.preserveSuccessOnFailure) {
      setHistorySyncState("saving");
      setHistorySyncMessage("Saving completed run...");
    }

    try {
      const savedRun = await saveCompletedRun({
        ...item,
        sourceResumeName: item.filename,
        jobTarget: savedSnapshotTarget(item.snapshot) || activeTargetValue || item.roleHint,
        companyUrl: item.snapshot?.companyUrl?.trim() || normalizedCompanyUrl || undefined,
        atsScore: output.score_summary?.ats_after,
        keywordMatchCount: outputPresent.length,
        readTimeSeconds: outputReadSeconds,
        downloadFilename: url.split("/").pop(),
        payload: {
          studioSnapshot: item.snapshot,
          runId: output.run_id,
          generatedAt: output.generated_at,
          warnings: output.warnings ?? [],
          suggestions: output.suggestions ?? [],
          changeLog: output.change_log ?? [],
        },
      }, historyScope);

      setSyncedHistoryIds((currentIds) => {
        const nextIds = [item.id, savedRun.runId, ...currentIds.filter((id) => id !== item.id && id !== savedRun.runId)].slice(0, 40);
        saveSyncedHistoryIds(nextIds);
        return nextIds;
      });
      setHistory((current) => {
        const next = current.map((entry) =>
          entry.id === item.id
            ? { ...entry, accountRunId: savedRun.runId, projectId: savedRun.projectId, projectTitle: postingHeading(savedSnapshotTarget(item.snapshot) || activeTargetValue) || item.roleHint, applicationStatus: "exported" as const, saved: true, source: "account" as const }
            : entry,
        );
        saveHistory(next);
        return next;
      });
      setHistorySyncState("synced");
      setHistorySyncMessage(
        options.successMessage ??
          (options.countUsage === false ? `${item.downloadFormat?.toUpperCase() ?? "Export"} saved to this project` : "Saved to your account and ready to restore"),
      );
      if (options.countUsage === false) return true;

      const refreshed = await refreshAccountStatus(undefined, true)
        .then(() => true)
        .catch(() => false);

      if (refreshed) return true;

      setAccountStatus((current) => {
        if (!current?.usage) return current;
        const monthlyRuns = current.usage.monthlyRuns + 1;
        const remainingRuns =
          typeof current.usage.monthlyRunLimit === "number"
            ? Math.max(0, current.usage.monthlyRunLimit - monthlyRuns)
            : null;

        return {
          ...current,
          usage: {
            ...current.usage,
            monthlyRuns,
            remainingRuns,
            runLimited: typeof current.usage.monthlyRunLimit === "number" && monthlyRuns >= current.usage.monthlyRunLimit,
          },
        };
      });
      return true;
    } catch {
      if (options.preserveSuccessOnFailure) {
        setHistorySyncState(isAccountHistoryItem(item, syncedHistoryIds) ? "synced" : "local");
        return false;
      }
      setHistorySyncState("error");
      setHistorySyncMessage("This run could not save to your account yet. It is still saved in this browser.");
      return false;
    }
  }

  async function syncLocalHistoryToAccount() {
    if (!signedIn || !accountReady) {
      setHistorySyncState("error");
      setHistorySyncMessage(signedIn ? "Saved projects are reconnecting. Browser history still works." : "Sign in to sync browser runs.");
      return;
    }

    const syncableItems = syncableLocalHistoryItems(history, syncedHistoryIds);
    if (!syncableItems.length) {
      setHistorySyncState("synced");
      setHistorySyncMessage("No restore-ready browser runs need account sync.");
      return;
    }

    setHistorySyncState("saving");
    setHistorySyncMessage(`Saving ${syncableItems.length} browser run${syncableItems.length === 1 ? "" : "s"} to your account...`);

    let savedCount = 0;
    for (const item of syncableItems) {
      const output = item.snapshot?.result;
      if (!output?.tailored_text?.trim()) continue;

      const download = primaryHistoryDownload(item, accountStatus?.entitlement);
      const url = normalizeWorkflowDownloadUrl(download?.url || item.downloadUrl || item.snapshot?.downloadUrl || "#");
      const saved = await syncCompletedRun(item, output, url, {
        countUsage: false,
        preserveSuccessOnFailure: true,
      });
      if (saved) savedCount += 1;
    }

    if (savedCount) {
      await refreshSavedRuns({ quiet: true });
      setHistorySyncState("synced");
      setHistorySyncMessage(`${savedCount} browser run${savedCount === 1 ? "" : "s"} saved to your account.`);
      return;
    }

    setHistorySyncState("error");
    setHistorySyncMessage("Browser runs could not sync. They are still saved in this browser.");
  }

  function updateCurrentHistoryExport(url: string, format: ExportFormat) {
    let updatedItem: HistoryItem | null = null;

    const nextHistory = history.map((entry) => {
      if (!historyEntryIsOpenInStudio(entry)) return entry;

      const nextDownloads = { ...historyDownloads(entry), [format]: url };
      const nextSnapshot = entry.snapshot
        ? { ...entry.snapshot, downloadUrl: url, downloadFormat: format, downloads: nextDownloads }
        : entry.snapshot;
      const nextEntry = { ...entry, downloadUrl: url, downloadFormat: format, downloads: nextDownloads, snapshot: nextSnapshot };
      updatedItem = nextEntry;
      return nextEntry;
    });

    if (updatedItem) {
      setHistory(nextHistory);
      saveHistory(nextHistory);
    }

    return updatedItem;
  }

  function historyEntryIsOpenInStudio(entry: HistoryItem) {
    const matchIds = new Set([restoredHistoryId, result?.run_id, resumeId, uploadMeta?.resume_id].filter(Boolean) as string[]);
    const snapshotRunId = entry.snapshot?.result?.run_id;
    const snapshotResumeId = entry.snapshot?.uploadMeta?.resume_id;

    return (
      matchIds.has(entry.id) ||
      Boolean(entry.accountRunId && matchIds.has(entry.accountRunId)) ||
      Boolean(snapshotRunId && matchIds.has(snapshotRunId)) ||
      Boolean(snapshotResumeId && matchIds.has(snapshotResumeId))
    );
  }

  function updateHistoryEntryExport(entry: HistoryItem, url: string, format: ExportFormat) {
    let updatedItem: HistoryItem | null = null;

    const nextHistory = history.map((candidate) => {
      if (candidate.id !== entry.id) return candidate;

      const nextDownloads = { ...historyDownloads(candidate), [format]: url };
      const nextSnapshot = candidate.snapshot
        ? { ...candidate.snapshot, downloadUrl: url, downloadFormat: format, downloads: nextDownloads }
        : candidate.snapshot;
      const nextEntry = { ...candidate, downloadUrl: url, downloadFormat: format, downloads: nextDownloads, snapshot: nextSnapshot };
      updatedItem = nextEntry;
      return nextEntry;
    });

    setHistory(nextHistory);
    saveHistory(nextHistory);
    return updatedItem;
  }

  const [fetchingHistoryFile, setFetchingHistoryFile] = useState(false);

  async function downloadHistoryFile(entry: HistoryItem, download: { url: string; format: ExportFormat }) {
    if (fetchingHistoryFile || historyExportRequest) return;
    setFetchingHistoryFile(true);
    try {
      const file = await readSavedDownload(download.url, download.format, async () => {
        setHistorySyncMessage("This link expired. Rebuilding the file from your saved draft…");
        return exportHistoryItem(entry, download.format);
      });
      if (!file) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file.blob);
      link.download = file.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch {
      setHistorySyncState("error");
      setHistorySyncMessage("Download unavailable. Check your sign-in or restore the saved draft and export again.");
    } finally {
      setFetchingHistoryFile(false);
    }
  }

  async function exportHistoryItem(entry: HistoryItem, format: ExportFormat) {
    const tailoredText = entry.snapshot?.result?.tailored_text?.trim();
    const label = format.toUpperCase();

    if (!tailoredText) {
      setHistorySyncState("error");
      setHistorySyncMessage("This file expired and has no saved draft. Check your local downloads for a copy.");
      return;
    }

    if (!exportFormatAllowed(format, accountStatus?.entitlement)) {
      setExportNotice({ format, label });
      setHistorySyncState("local");
      setHistorySyncMessage(`${label} exports unlock with Premium. PDF is still available.`);
      return;
    }

    setHistoryExportRequest({ id: entry.id, format });
    setHistorySyncState("saving");
    setHistorySyncMessage(`Creating ${label} export...`);
    setError("");
    setWorkflowError(null);
    setExportNotice(null);

    try {
      const updatesActiveStudioDownload = historyEntryIsOpenInStudio(entry);
      const url = await exportResume(tailoredText, format, {
        templateSlug: isResumeTemplateSlug(entry.snapshot?.templateSlug) ? entry.snapshot.templateSlug : selectedTemplateSlug,
        updateActiveDownload: updatesActiveStudioDownload,
      });
      const updatedItem = updateHistoryEntryExport(entry, url, format);
      setSelectedHistoryId(entry.id);
      if (updatesActiveStudioDownload) {
        setDownloadFormat(format);
        setSelectedExportFormat(format);
      }
      setCopyState(`${label} export ready`);
      setHistorySyncState(isAccountHistoryItem(entry, syncedHistoryIds) ? "synced" : "local");
      setHistorySyncMessage(`${label} export ready for ${entry.filename}`);

      if (updatedItem && entry.snapshot?.result) {
        void syncCompletedRun(updatedItem, entry.snapshot.result, url, { countUsage: false, preserveSuccessOnFailure: true });
      }
      return url;
    } catch (caught) {
      const nextError = workflowErrorFromCaught(caught, "The export could not be created. Try again in a moment.");
      if (nextError.code === "premium_required") {
        setExportNotice({ format, label });
        setHistorySyncState("local");
        setHistorySyncMessage(`${label} exports unlock with Premium. PDF is still available.`);
      } else {
        setHistorySyncState("error");
        setHistorySyncMessage(`${label} export could not be created. Try again in a moment.`);
      }
    } finally {
      setHistoryExportRequest(null);
    }
  }

  function recoverPreviousRun() {
    const matches = recoverLocal(accountUser?.email, sourcePreviewText, activeTargetValue)
      .filter(item => !history.some(current => current.id === item.id));
    if (!matches.length) {
      setProjectActionMessage("No additional draft matched this account, original resume and job.");
      return;
    }
    if (matches.length + history.length > 12) {
      setProjectActionMessage("Not enough room in browser history. Save your local work before clearing space.");
      return;
    }
    const next = [...matches, ...history];
    setHistory(next);
    saveHistory(next);
    setProjectActionMessage("");
    setHistorySyncMessage("Matching drafts restored on this device. Open one to check it.");
  }

  function buildRunSnapshot(output: TailorResult, uploadData: UploadResponse, url: string, format: ExportFormat = "pdf"): SavedRunSnapshot {
    return {
      result: output,
      sourcePreviewText: typeof uploadData.text_preview === "string" ? uploadData.text_preview : sourcePreviewText,
      uploadMeta: uploadData,
      jdText,
      jdUrl: normalizedJobUrl ?? "",
      companyUrl: normalizedCompanyUrl ?? "",
      inputMode,
      tailoringMode: output.tailoring_mode ?? tailoringMode,
      downloadUrl: url,
      downloadFormat: format,
      downloads: { [format]: url },
      templateSlug: selectedTemplateSlug,
      templateName: getResumeTemplate(selectedTemplateSlug).name,
    };
  }

  const restoreHistoryItem = useCallback((entry: HistoryItem) => {
    const snapshot = entry.snapshot;
    if (!snapshot?.result?.tailored_text?.trim()) {
      setHistorySyncState("error");
      setHistorySyncMessage("This older run has a download link, but cannot be reopened in the studio.");
      return;
    }

    setFile(null);
    setResumeId(snapshot.uploadMeta?.resume_id ?? snapshot.result.run_id ?? entry.accountRunId ?? entry.id);
    setUploadMeta(snapshot.uploadMeta ?? {
      resume_id: snapshot.result.run_id ?? entry.accountRunId ?? entry.id,
      filename: entry.filename,
      format: entry.downloadFormat,
    });
    setUploadFileKey("");
    setPreviewUploadState(snapshot.sourcePreviewText?.trim() ? "ready" : "idle");
    setPreviewUploadError("");
    setSourcePreviewText(snapshot.sourcePreviewText ?? "");
    setRunTarget(savedSnapshotTarget(snapshot) || "");
    setReviewId(entry.id);
    setResult(snapshot.result);
    const restoredDownload = restoredHistoryDownloadSelection(entry, accountStatus?.entitlement);
    setDownloadVerification("verify");
    setDownloadUrl(restoredDownload.url ? normalizeWorkflowDownloadUrl(restoredDownload.url) : null);
    setDownloadFormat(restoredDownload.format);
    setSelectedExportFormat(restoredDownload.format);
    setJdText(snapshot.jdText ?? "");
    setJdUrl(snapshot.jdUrl ?? "");
    setCompanyUrl(snapshot.companyUrl ?? "");
    setInputMode(snapshot.inputMode ?? (snapshot.jdUrl ? "url" : "text"));
    setTailoringMode(snapshot.tailoringMode ?? entry.mode);
    if (isResumeTemplateSlug(snapshot.templateSlug)) {
      setSelectedTemplateSlug(snapshot.templateSlug);
      saveResumeTemplatePreference(snapshot.templateSlug);
    }
    setStage("ready");
    setError("");
    setWorkflowError(null);
    setExportNotice(null);
    setCopyState("");
    setAccountPanelOpen(false);
    setSelectedHistoryId(entry.id);
    setRestoredHistoryId(entry.id);
    setHistorySyncState(isAccountHistoryItem(entry, syncedHistoryIds) ? "synced" : "local");
    setHistorySyncMessage(`${entry.filename} is open in the studio`);
    setCopyState(`${entry.filename} restored`);
    openPreviewMode("tailored");
  }, [accountStatus?.entitlement, openPreviewMode, syncedHistoryIds, setResult]);

  function restoreHistoryGeneratedAsset(entry: HistoryItem, asset: "cover" | "interview") {
    restoreHistoryItem(entry);
    window.setTimeout(() => openGeneratedAsset(asset, { behavior: "auto" }), 80);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const historyRunId = params.get("historyRun")?.trim();
    const historyAction = params.get("historyAction")?.trim();
    const shouldRestore = historyAction === "restore";
    const historyRequestKey = `${historyRunId ?? ""}:${historyAction ?? ""}`;
    if (!historyRunId || handledHistoryRunRef.current === historyRequestKey || !history.length || accountStatus === null) return;

    const entry = history.find((item) =>
      [item.id, item.accountRunId, item.projectId].filter(Boolean).includes(historyRunId),
    );
    if (!entry) return;

    handledHistoryRunRef.current = historyRequestKey;
    setHistoryFilter("all");
    setExpandedHistoryGroupKey(historyGroupKey(entry, syncedHistoryIds));
    setSelectedHistoryId(entry.id);

    params.delete("historyRun");
    params.delete("historyAction");
    if (shouldRestore && hasRestorableSnapshot(entry)) {
      restoreHistoryItem(entry);
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}#preview-tailored`;
      window.history.replaceState(null, "", nextUrl);
      return;
    }

    setProjectActionMessage(`${entry.filename} is selected in History.`);
    openHistoryPanel();
    window.setTimeout(() => scrollToHistoryDetails("auto"), 260);

    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}#history`;
    window.history.replaceState(null, "", nextUrl);
  }, [accountStatus, history, openHistoryPanel, restoreHistoryItem, scrollToHistoryDetails, syncedHistoryIds]);

  async function duplicateCurrentRun() {
    if (!result?.tailored_text?.trim() || !uploadMeta || !downloadUrl) return;

    const sourceHistoryItem = restoredHistoryId ? history.find((entry) => entry.id === restoredHistoryId) : null;
    const copiedDownloads = {
      ...(sourceHistoryItem ? historyDownloads(sourceHistoryItem) : {}),
      [downloadFormat]: downloadUrl,
    };
    const duplicateId = `${result.run_id ?? resumeId ?? uploadMeta.resume_id}-copy-${Date.now()}`;
    const snapshot: SavedRunSnapshot = {
      ...buildRunSnapshot(result, uploadMeta, downloadUrl, downloadFormat),
      downloads: copiedDownloads,
    };
    const item: HistoryItem = {
      id: duplicateId,
      createdAt: new Date().toISOString(),
      filename: uploadMeta.filename || file?.name || "resume",
      mode: result.tailoring_mode ?? tailoringMode,
      score: result.score_summary?.fit_after ?? result.fit_score_after?.score ?? result.fit_score?.score ?? 0,
      downloadUrl,
      downloadFormat,
      downloads: copiedDownloads,
      roleHint: (result.job_title || activeTargetValue || normalizedCompanyUrl || "Role target").slice(0, 90),
      saved: false,
      source: "local",
      snapshot,
    };

    setHistory((current) => {
      const next = [item, ...current.filter((entry) => entry.id !== item.id)].slice(0, 12);
      saveHistory(next);
      return next;
    });
    setSelectedHistoryId(item.id);
    setRestoredHistoryId(item.id);
    setHistoryFilter("all");
    setHistorySyncState("local");
    setCopyState("Duplicated in this browser");
    openHistoryPanel();

    if (!signedIn || !accountReady) {
      setHistorySyncMessage(
        signedIn
          ? `${item.filename} duplicated in this browser. Account sync is reconnecting.`
          : `${item.filename} duplicated in this browser.`,
      );
      return;
    }

    setHistorySyncState("saving");
    setHistorySyncMessage(`${item.filename} duplicated in this browser. Saving to your account...`);
    const saved = await syncCompletedRun(item, result, downloadUrl, {
      countUsage: false,
      preserveSuccessOnFailure: true,
      successMessage: `${item.filename} duplicated to your account.`,
    });

    if (saved) {
      setCopyState("Duplicated to account");
      return;
    }

    setHistorySyncState("local");
    setHistorySyncMessage(`${item.filename} duplicated in this browser. Use Save local to add it to your account.`);
  }

  function clearLocalHistory() {
    const removableCount = signedIn
      ? history.filter((entry) => !isAccountHistoryItem(entry, syncedHistoryIds)).length
      : history.length;

    if (!removableCount) return;

    for (const run of history) {
      if (!signedIn || !isAccountHistoryItem(run, syncedHistoryIds)) {
        clearReview(historyScope, run.id);
        if (reviewId === run.id) setReviewId(undefined);
      }
    }
    const runLabel = `${removableCount} browser run${removableCount === 1 ? "" : "s"}`;
    const next = signedIn ? history.filter((entry) => isAccountHistoryItem(entry, syncedHistoryIds)) : [];
    setHistory(next);
    saveHistory(next);
    setRestoredHistoryId((current) => (current && next.some((entry) => entry.id === current) ? current : null));
    setSelectedHistoryId((current) => (current && next.some((entry) => entry.id === current) ? current : null));
    setProjectActionMessage("");
    setConfirmingClearHistory(false);
    setHistorySyncState(signedIn ? "synced" : "local");
    setHistorySyncMessage(signedIn ? `Cleared ${runLabel}. Account projects are still saved.` : `Cleared ${runLabel}.`);
  }

  function startRenameProject(entry: HistoryItem) {
    if (!entry.projectId) return;
    setEditingProjectId(entry.projectId);
    setEditingProjectTitle(historyProjectTitle(entry, syncedHistoryIds));
    setProjectActionMessage("");
    setConfirmingDeleteProjectId(null);
  }

  async function submitProjectRename(entry: HistoryItem) {
    if (!accountReady || !entry.projectId) return;

    setProjectActionId(entry.id);
    setProjectActionMessage("");

    try {
      const title = await renameSavedProject(entry.projectId, editingProjectTitle);
      setHistory((current) => {
        const next = current.map((item) =>
          item.projectId === entry.projectId ? { ...item, projectTitle: title, roleHint: item.roleHint || title } : item,
        );
        saveHistory(next);
        return next;
      });
      setEditingProjectId(null);
      setEditingProjectTitle("");
      setHistorySyncState("synced");
      setHistorySyncMessage("Saved project renamed");
    } catch {
      setProjectActionMessage("Project name could not be saved. Try again.");
    } finally {
      setProjectActionId(null);
    }
  }

  async function changeSavedProjectStatus(entry: HistoryItem, status: ApplicationStatus) {
    if (!accountReady || !entry.projectId) return;

    setProjectActionId(entry.id);
    setProjectActionMessage("");

    try {
      const savedStatus = await updateSavedProjectStatus(entry.projectId, status);
      const statusCopy = applicationStatusCopy(savedStatus);
      setHistory((current) => {
        const next = current.map((item) =>
          item.projectId === entry.projectId ? { ...item, applicationStatus: savedStatus } : item,
        );
        saveHistory(next);
        return next;
      });
      setHistorySyncState("synced");
      setHistorySyncMessage(`Project moved to ${statusCopy.label}`);
    } catch {
      setProjectActionMessage("Project stage could not be saved. Try again.");
    } finally {
      setProjectActionId(null);
    }
  }

  async function removeSavedProject(entry: HistoryItem) {
    if (!accountReady || !entry.projectId) return;

    setProjectActionId(entry.id);
    setProjectActionMessage("");

    try {
      await deleteSavedProject(entry.projectId);
      for (const run of history.filter(item => item.projectId === entry.projectId)) {
        clearReview(historyScope, run.id);
        if (run.id === reviewId) setReviewId(undefined);
      }
      setHistory((current) => {
        const next = current.filter((item) => item.projectId !== entry.projectId && item.accountRunId !== entry.accountRunId);
        saveHistory(next);
        return next;
      });
      const removedIds = new Set([entry.id, entry.accountRunId, entry.projectId].filter(Boolean) as string[]);
      const nextSyncedIds = syncedHistoryIds.filter((id) => !removedIds.has(id));
      setSyncedHistoryIds(nextSyncedIds);
      saveSyncedHistoryIds(nextSyncedIds);
      setSelectedHistoryId((current) => (current === entry.id ? null : current));
      setRestoredHistoryId((current) => (current === entry.id ? null : current));
      setHistorySyncState("synced");
      setHistorySyncMessage("Saved project deleted");
    } catch {
      setProjectActionMessage("Saved project could not be deleted. Try again.");
    } finally {
      setProjectActionId(null);
      setConfirmingDeleteProjectId(null);
    }
  }

  async function onRun() {
    if (!canRun) return;

    setBusy(true);
    setError("");
    setWorkflowError(null);
    setExportNotice(null);
    setCopyState("");

    let tailoredOutput: TailorResult | null = null;

    try {
      setStage("uploading");
      const uploadData = await upload();
      const id = uploadData.resume_id;
      setStage("tailoring");
      const output = await tailor(id);
      tailoredOutput = output;
      setDownloadUrl(null);
      setDownloadFormat("pdf");
      setSelectedExportFormat("pdf");
      setDownloadVerification("verify");
      setStage("exporting");
      const url = await exportResume(output.tailored_text, "pdf");
      const snapshot = buildRunSnapshot(output, uploadData, url);
      const item: HistoryItem = {
        id: output.run_id ?? id,
        createdAt: output.generated_at ?? new Date().toISOString(),
        filename: uploadData.filename ?? file?.name ?? "resume",
        mode: output.tailoring_mode ?? tailoringMode,
        score: output.score_summary?.fit_after ?? output.fit_score_after?.score ?? output.fit_score?.score ?? 0,
        downloadUrl: url,
        downloadFormat: "pdf",
        downloads: { pdf: url },
        roleHint: (output.job_title || activeTargetValue || "Role target").slice(0, 90),
        saved: false,
        source: "local",
        snapshot,
      };
      setReviewId(item.id);
      const nextHistory = [item, ...history.filter((entry) => entry.id !== item.id)].slice(0, 12);
      setHistory(nextHistory);
      saveHistory(nextHistory);
      void syncCompletedRun(item, output, url, { countUsage: true });
      setStage("ready");
      setActiveTab("score");
      setPreviewMode("tailored");
      window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
      setRestoredHistoryId(null);
    } catch (caught) {
      const nextError = workflowErrorFromCaught(caught, "The workflow stopped before finishing. Try again in a moment.");
      setWorkflowError(nextError);
      setError(nextError.message);
      if (nextError.code === "ai_not_configured") {
        setWorkflowAvailability("unavailable");
      }
      if (nextError.code === "plan_limit_reached") {
        const monthlyRuns = numberDetail(nextError.details, "monthly_runs");
        const monthlyRunLimit = numberDetail(nextError.details, "monthly_limit");
        const resetAt = stringDetail(nextError.details, "reset_at");
        setCopyState("Free monthly limit reached");
        setAccountStatus((current) => current?.usage
          ? {
              ...current,
              usage: {
                ...current.usage,
                currentPeriodEnd: resetAt || current.usage.currentPeriodEnd,
                monthlyRuns: monthlyRuns ?? current.usage.monthlyRuns,
                monthlyRunLimit: monthlyRunLimit ?? current.usage.monthlyRunLimit,
                runLimited: true,
                remainingRuns: 0,
              },
            }
          : current);
      } else if (tailoredOutput && signedIn && accountReady) {
        void refreshAccountStatus(undefined, true).catch(() => undefined);
      }
      setStage("error");
    } finally {
      setBusy(false);
    }
  }

  async function onExportSelectedFormat() {
    if (!result?.tailored_text || busy) return;

    if (!selectedExportCapability?.enabled) {
      setExportNotice({ format: selectedExportFormat, label: selectedFormatLabel });
      setError("");
      setWorkflowError(null);
      return;
    }

    setBusy(true);
    setError("");
    setWorkflowError(null);
    setExportNotice(null);
    setStage("exporting");

    try {
      if (review.modified) {
        const url = await exportResume(review.text, selectedExportFormat, { updateActiveDownload: false });
        review.setFile({ text: review.text, format: selectedExportFormat, template: selectedTemplateSlug, url });
        setCopyState("Reviewed copy ready to download");
        setStage("ready");
        return;
      }
      const url = await exportResume(result.tailored_text, selectedExportFormat);
      const updatedItem = updateCurrentHistoryExport(url, selectedExportFormat);
      setCopyState(`${selectedExportFormat.toUpperCase()} export ready`);
      if (updatedItem) {
        void syncCompletedRun(updatedItem, result, url, { countUsage: false, preserveSuccessOnFailure: true });
      }
      setStage("ready");
    } catch (caught) {
      const nextError = workflowErrorFromCaught(caught, "The export could not be created. Try again in a moment.");
      if (nextError.code === "premium_required") {
        setExportNotice({ format: selectedExportFormat, label: selectedFormatLabel });
        setError("");
        setWorkflowError(null);
        setStage("ready");
        return;
      }
      setWorkflowError(nextError);
      setError(nextError.message);
      setStage("error");
    } finally {
      setBusy(false);
    }
  }

  function onSelectExportFormat(format: ExportCapability) {
    const label = format.label || format.format.toUpperCase();
    setSelectedExportFormat(format.format);

    if (!format.enabled) {
      setExportNotice({ format: format.format, label });
      setError("");
      setWorkflowError(null);
      return;
    }

    setSelectedExportFormat(format.format);
    setExportNotice(null);

    const restoredEntry = restoredHistoryId ? history.find((entry) => entry.id === restoredHistoryId) : null;
    const restoredDownloadUrl = restoredEntry ? historyDownloads(restoredEntry)[format.format] : null;
    if (!restoredDownloadUrl) return;

    const normalizedDownloadUrl = normalizeWorkflowDownloadUrl(restoredDownloadUrl);
    if (normalizedDownloadUrl !== downloadUrl || downloadFormat !== format.format) {
      setDownloadVerification("verify");
      setDownloadUrl(normalizedDownloadUrl);
      setDownloadFormat(format.format);
      setDownloadState("checking");
      setDownloadMessage(`Checking ${label} download...`);
    }
  }

  function selectResumeFile(nextFile: File | null) {
    if (!nextFile) {
      setFile(null);
      setPreviewUploadState("idle");
      setPreviewUploadError("");
      return;
    }

    const uploadValidation = validateResumeUpload(nextFile, {
      maxBytes: maxUploadBytes,
      allowedFormats: allowedUploadFormats,
    });
    setFile(nextFile);
    setPreviewUploadState(uploadValidation.valid ? "idle" : "error");
    setPreviewUploadError(uploadValidation.valid ? "" : uploadValidation.message);
  }

  function onDrop(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragActive(false);
    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) selectResumeFile(droppedFile);
  }

  function selectGeneratedAssetText(elementId: string) {
    const element = document.getElementById(elementId);
    const selection = window.getSelection();
    if (!element || !selection) return false;
    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
    return !selection.isCollapsed;
  }

  async function copyCoverLetter(text: string) {
    const letter = text.trim();
    if (!letter) return;
    setAssetCopyState("Copying cover letter...");
    if (await writeClipboardText(letter)) {
      setAssetCopyState("Cover letter copied");
      window.setTimeout(() => setAssetCopyState(""), 1800);
      return;
    }
    if (selectGeneratedAssetText("generated-cover-letter-copy")) {
      setAssetCopyState("Cover letter selected");
      window.setTimeout(() => setAssetCopyState(""), 2400);
      return;
    }
    setAssetCopyState("Copy unavailable");
  }

  async function copyInterviewPrep() {
    const prep = formatInterviewPrepForClipboard(interviewPrep, sourcePreviewText, answers);
    if (!prep) return;
    setManualPrep("");
    setAssetCopyState("Copying interview prep...");
    if (await writeClipboardText(prep)) {
      setAssetCopyState("Interview prep copied");
      window.setTimeout(() => setAssetCopyState(""), 1800);
      return;
    }
    setManualPrep(prep);
    setAssetCopyState("");
    requestAnimationFrame(() => {
      const field = document.querySelector<HTMLTextAreaElement>("#manual-prep");
      field?.focus();
      field?.select();
    });
  }

  const firstTargetLine = activeTargetValue.split(/\r?\n/).map((line) => line.trim()).find(Boolean) || "";
  const activeResumeName = (file?.name || uploadMeta?.filename)?.replace(/\.(docx|pdf|txt)$/i, "") || "Resume studio";
  const targetUrlInfo = parseTargetUrl(firstTargetLine);
  const activeRole = targetUrlInfo?.label || firstTargetLine || (hasTarget ? "Role target loaded" : "Add a role target");
  const activeTitle = hasTarget && firstTargetLine ? firstTargetLine : activeResumeName;
  const activeTargetName = targetUrlInfo?.label.replace(/\s+job target$/i, "");
  const activeDetail = result
    ? restoredHistoryId && !file
      ? "Saved draft restored. You can review and export it here."
      : activeTargetName
      ? `Tailored and exported for ${activeTargetName}`
      : hasTarget
        ? "Tailored and exported for the current target"
        : "Tailored and exported from the current workflow"
    : (file || uploadMeta) && hasTarget
      ? "Resume and target ready · run the workflow"
      : (file || uploadMeta)
        ? "Resume selected · add a target and run the workflow"
        : hasTarget
          ? "Job target ready · upload a resume to continue"
          : "Upload a resume, add a job target, then run the workflow";
  const topbarLabel = compactLabel(hasTarget ? activeRole : activeResumeName, 36);
  const heroTitle = activeResumeName;
  const heroLabel = compactLabel(heroTitle, 44);
  const targetLabel = compactLabel(result?.job_title?.trim() || activeRole, 62);
  const atsScore = result?.score_summary?.ats_after;
  const keywordTotal = presentKeywords.length + missingKeywords.length;
  const readSeconds = result?.tailored_text ? Math.max(20, Math.round((result.tailored_text.split(/\s+/).length / 220) * 60)) : 0;
  const scoreDetail = result?.score_summary?.fit_delta ? `${formatDelta(result.score_summary.fit_delta)} from baseline` : result ? "Run complete" : "Run needed";
  const hasParserReport = Array.isArray(result?.ats_after?.issues);
  const atsDetail = !result ? "Waiting for run" : !hasParserReport ? "Report unavailable"
    : atsIssues.length ? `${atsIssues.length} ${atsIssues.length === 1 ? "item" : "items"} to review` : "No issues detected";
  const keywordDetail = keywordTotal ? `${missingKeywords.length} missing` : "Waiting for target terms";
  const runLabel = busy && stage === "exporting" ? "Preparing download…"
    : busy && stage === "uploading" ? "Reading resume…" : tailorAction.label;
  const runDisabledReason = targetInvalid && tailorAction.label === "Fix job target"
    ? targetInput.disabledReason
    : tailorAction.disabledReason;
  const editedFile = review.modified && review.file?.text === review.text && review.file.format === selectedExportFormat &&
    review.file.template === selectedTemplateSlug ? review.file.url : null;
  const activeFileUrl = review.loading ? null : review.modified ? editedFile : downloadUrl;
  const downloadReady = review.modified ? Boolean(editedFile) : Boolean(downloadUrl && downloadState === "ready");
  const coverLetterText = result?.cover_letter?.trim() ?? "";
  const canDuplicateCurrentRun = Boolean(result?.tailored_text?.trim() && uploadMeta && downloadUrl);
  const hasActiveWorkspace = Boolean(file || uploadMeta || result || downloadUrl || hasTarget || sourcePreviewText.trim() || restoredHistoryId);
  const exportFormats = customerExportFormats(capabilities?.export_formats, accountStatus?.entitlement);
  const selectedExportCapability = exportFormats.find((format) => format.format === selectedExportFormat) ?? exportFormats[0];
  const selectedExportAllowed = Boolean(selectedExportCapability?.enabled);
  const selectedDownloadReady = review.modified ? Boolean(editedFile && selectedExportAllowed) : exportDownloadReadyForSelection({
    downloadFormat,
    downloadState,
    downloadUrl,
    selectedFormat: selectedExportFormat,
    entitlement: accountStatus?.entitlement,
  });
  const topDownloadReady = selectedDownloadReady;
  const selectedFormatLabel = selectedExportFormat.toUpperCase();
  const selectedTemplate = getResumeTemplate(selectedTemplateSlug);
  const backendExportTemplates = capabilities?.export_templates ?? [];
  const selectedTemplateSupported =
    !backendExportTemplates.length || backendExportTemplates.some((template) => template.template === selectedTemplateSlug);
  const selectedTemplateStatus = backendExportTemplates.length
    ? selectedTemplateSupported
      ? "Supported"
      : "Classic fallback"
    : "Selected";
  const currentDownloadLabel = review.modified ? selectedFormatLabel : downloadFormat.toUpperCase();
  const premiumExportFormat = stringDetail(workflowError?.details, "format")?.toUpperCase() ?? selectedFormatLabel;
  const premiumExportRequested = exportNotice ?? (workflowError?.code === "premium_required" ? { format: selectedExportFormat, label: premiumExportFormat } : null);
  const premiumExportSupportHref = supportRequestHref({
    category: "exports",
    subject: `${premiumExportRequested?.label ?? selectedFormatLabel} export access`,
    contextUrl: "/app",
  });
  const workflowSupportHref = supportRequestHref({
    category: "workflow",
    subject: workflowError?.requestId ? "Workflow request help" : "Workflow stopped",
    contextUrl: workflowError?.requestId ?? "/app",
  });
  const workflowRecoveryTitle =
    workflowError?.code === "ai_capacity" ? "AI is at capacity"
    : workflowError?.code === "ai_unverified" ? "We couldn’t verify this draft"
    : workflowError?.code === "premium_required"
      ? `${premiumExportFormat} export needs Premium access`
      : workflowError?.code === "entitlement_verification_failed"
        ? "Premium access could not be verified"
      : workflowError?.code === "ai_not_configured"
        ? "Tailoring service is temporarily unavailable"
      : workflowError?.code === "plan_limit_reached"
        ? "Monthly run limit reached"
        : workflowError?.requestId
          ? "Workflow stopped with a traceable request"
          : "Workflow stopped before finishing";
  const workflowRecoveryDetail =
    workflowError?.code === "ai_capacity" ? "Try again later. You can still open saved projects and download existing drafts."
    : workflowError?.code === "ai_unverified" ? "Check the dates, job titles and skills in your source. Only include experience you can confirm."
    : workflowError?.code === "premium_required"
      ? "Switch to PDF, refresh Billing, or contact support if Premium access should already be active."
      : workflowError?.code === "entitlement_verification_failed"
        ? "Your plan and tailored draft are unchanged. Wait a moment, then retry this export."
      : workflowError?.code === "ai_not_configured"
        ? "Check live readiness again before retrying. Saved work and existing exports remain available."
      : workflowError?.code === "plan_limit_reached"
        ? resetLabel
          ? `Free runs reset ${resetLabel}. Upgrade or wait for the next monthly reset.`
          : "Upgrade or wait for the next monthly reset before running another tailored draft."
        : workflowError?.requestId
          ? "Use the request reference below if you contact support. It helps trace the exact workflow attempt."
          : "Retry the workflow after checking status. If it repeats, send a support request from this account.";
  const workflowRecoverySteps = workflowError
    ? workflowError.code === "ai_not_configured"
      ? [
          "Keep the current resume and target in place.",
          "Run the live workflow check again.",
          "Check Status or contact support if availability stays degraded.",
        ]
      : [
        workflowError.requestId ? `Copy request ${workflowError.requestId} into a support note.` : "Keep the current resume and target in place.",
        workflowError.code === "premium_required"
          ? "Use PDF or refresh Billing before trying the premium export again."
          : workflowError.code === "entitlement_verification_failed"
            ? "Wait a moment, then retry the same export without rerunning Tailor."
            : "Check Status for workflow and export readiness.",
        workflowError.code === "plan_limit_reached"
          ? "Open Usage or Billing to review the account limit."
          : workflowError.code === "entitlement_verification_failed"
            ? "Check Status or contact support with the request reference if verification keeps failing."
            : "Retry from Studio; contact support if the same step fails again.",
      ]
    : [];
  const accountBillingSupportHref = supportRequestHref({
    category: "billing",
    subject: "Billing or Premium access",
    contextUrl: "/app#account",
  });
  const regenerateExport = !review.modified && selectedExportAllowed && Boolean(result?.tailored_text?.trim()) &&
    downloadFormat === selectedExportFormat && downloadState === "expired";
  const createExportLabel = regenerateExport ? `Create new ${selectedFormatLabel}` : `Export ${selectedFormatLabel}`;
  const topExportLabel = topDownloadReady
    ? `Download ${currentDownloadLabel}`
    : result?.tailored_text?.trim()
      ? createExportLabel
      : "Export";
  const topExportTitle = topDownloadReady
    ? `Download the ready ${currentDownloadLabel} file`
    : result?.tailored_text?.trim()
      ? selectedExportAllowed
        ? `Create a ${selectedFormatLabel} export`
        : `${selectedFormatLabel} exports require Premium`
      : "Run Tailor before exporting";
  const exportLabel = selectedDownloadReady
    ? `Download ${selectedFormatLabel}`
    : !review.modified && downloadFormat === selectedExportFormat && downloadState === "checking"
      ? `Checking ${selectedFormatLabel}`
      : createExportLabel;
  const selectedDownloadMessage = review.modified ? (editedFile ? "Reviewed copy ready to download." : "Export the reviewed copy to download your changes.") : selectedExportStatusMessage({
    downloadFormat,
    downloadState,
    downloadUrl,
    selectedFormat: selectedExportFormat,
    entitlement: accountStatus?.entitlement,
    downloadMessage,
    hasTailoredText: Boolean(result?.tailored_text?.trim()),
  });
  const hasTailoredDraft = Boolean(result?.tailored_text?.trim());
  const exportReadinessItems: Array<{
    icon: RoleForgeIconName;
    label: string;
    value: string;
    detail: string;
    tone: "good" | "ready" | "warn";
  }> = [
    {
      icon: selectedExportAllowed ? "download" : "lock",
      label: "Format",
      value: selectedExportAllowed ? `${selectedFormatLabel} available` : `${selectedFormatLabel} locked`,
      detail: selectedExportAllowed
        ? `${selectedFormatLabel} can be created for the current account.`
        : `${selectedFormatLabel} requires Premium. PDF remains available on Free.`,
      tone: selectedExportAllowed ? "good" : "warn",
    },
    {
      icon: hasTailoredDraft ? "check" : "sparkle",
      label: "Draft",
      value: hasTailoredDraft ? "Ready" : "Run needed",
      detail: hasTailoredDraft ? "A tailored draft is ready to export." : "Run Tailor before creating a download.",
      tone: hasTailoredDraft ? "good" : "ready",
    },
    {
      icon: "layers",
      label: "Template",
      value: selectedTemplate.name,
      detail: selectedTemplateSupported
        ? `${selectedTemplateStatus} for new exports.`
        : "The backend will use the classic fallback for this template.",
      tone: selectedTemplateSupported ? "good" : "warn",
    },
    {
      icon: selectedDownloadReady ? "check" : "file",
      label: "Delivery",
      value: selectedDownloadReady ? "Download ready" : downloadState === "checking" ? "Checking" : hasTailoredDraft ? "Export next" : "Waiting",
      detail: regenerateExport ? "Your saved draft is still available." : selectedDownloadMessage || (hasTailoredDraft ? `Create a ${selectedFormatLabel} export when ready.` : "Exports appear after a tailored draft is generated."),
      tone: selectedDownloadReady ? "good" : hasTailoredDraft ? "ready" : "warn",
    },
  ];
  const uploadAccept = enabledUploadFormats.length
    ? enabledUploadFormats.map((format) => `.${format.format}`).join(",")
    : ".docx,.pdf,.txt";
  const uploadLimitLabel = formatUploadSize(maxUploadBytes);
  const uploadFormatHint = enabledUploadFormats.length
    ? `${enabledUploadFormats.map((format) => format.label).join(", ")} up to ${uploadLimitLabel}. Drop your file here or browse from your computer.`
    : `DOCX, PDF, or TXT up to ${uploadLimitLabel}. Drop your file here or browse from your computer.`;
  const fileSelected = Boolean(file);
  const hasSourcePreview = Boolean(file || uploadMeta);
  const uploadStatusCopy = file
    ? previewUploadState === "reading"
      ? "Reading resume..."
      : previewUploadState === "error"
        ? previewUploadError || "This resume could not be read. Replace the file to continue."
        : uploadMeta
          ? hasTarget
            ? (busy ? "Resume ready." : "Resume ready. Run Tailor when the target looks right.")
            : "Resume ready. Add the job target next."
          : "Resume selected. Add the job target next."
    : uploadFormatHint;
  const showTargetNext = Boolean(fileSelected && !uploadFailed && !hasTarget && !result);
  const targetTextPlaceholder = fileSelected
    ? "Paste the full job description here to unlock Run Tailor..."
    : "Paste the full job description here...";
  const targetUrlPlaceholder = fileSelected
    ? "https://company.com/careers/job - add the role link next"
    : "https://company.com/careers/job";
  const jobUrlHint = !jdUrl.trim()
    ? "Paste a public job link. URLs without https:// are accepted."
    : jobUrlInvalid
      ? "Enter a public role link such as jobs.example.com/role."
      : normalizedJobUrl !== jdUrl.trim()
        ? `Ready to use as ${normalizedJobUrl}`
        : "Public job URL ready.";
  const companyUrlHint = !companyUrl.trim()
    ? "Optional. Add a public company site for extra context."
    : companyUrlInvalid
      ? "Use a public company URL or leave this field blank."
      : normalizedCompanyUrl !== companyUrl.trim()
        ? `Ready to use as ${normalizedCompanyUrl}`
        : "Company context URL ready.";
  const preflightItems: Array<{
    icon: RoleForgeIconName;
    label: string;
    value: string;
    detail: string;
    tone: "good" | "ready" | "warn";
  }> = [
    {
      icon: "lock",
      label: "Account",
      value: signedIn ? "Signed in" : "Needed",
      detail: signedIn
        ? "Saved projects, exports, and usage stay attached to this account."
        : "Sign in before running the protected studio workflow.",
      tone: signedIn ? "good" : "warn",
    },
    {
      icon: workflowAvailability === "ready" ? "check" : "settings",
      label: "Workflow",
      value: workflowAvailability === "ready"
        ? "Available"
        : workflowAvailability === "checking"
          ? "Checking"
          : "Unavailable",
      detail: workflowAvailability === "ready"
        ? "The live tailoring service passed its readiness check."
        : workflowAvailability === "checking"
          ? "Checking live tailoring availability."
          : "Tailoring is temporarily unavailable; saved work and existing exports remain available.",
      tone: workflowAvailability === "ready"
        ? "good"
        : workflowAvailability === "checking"
          ? "ready"
          : "warn",
    },
    {
      icon: "file",
      label: "Resume",
      value: previewUploadState === "reading" ? "Reading" : uploadFailed ? "Replace" : fileSelected ? "Ready" : "Needed",
      detail: fileSelected ? uploadStatusCopy : result ? "Reattach the original only if you want to run Tailor again." : uploadFormatHint,
      tone: uploadFailed ? "warn" : fileSelected && previewUploadState !== "reading" ? "good" : "ready",
    },
    {
      icon: "briefcase",
      label: "Target",
      value: targetInvalid ? "Fix needed" : hasTarget ? "Ready" : "Needed",
      detail: targetInvalid
        ? targetInput.disabledReason
        : hasTarget
          ? compactLabel(activeRole, 86)
          : "Paste a job description or add a public posting URL.",
      tone: targetInvalid ? "warn" : hasTarget ? "good" : "ready",
    },
    {
      icon: limitReached ? "lock" : "sparkle",
      label: "Usage",
      value: limitReached ? "Limit reached" : usageSummary.monthlyRunLimit === null ? "Unlimited" : usageLabel,
      detail: limitReached
        ? resetLabel
          ? `Free runs reset ${resetLabel}.`
          : "Upgrade or wait for the next monthly reset."
        : usageSummary.monthlyRunLimit === null
          ? "Premium runs are unlimited."
          : typeof usage?.remainingRuns === "number"
            ? `${usage.remainingRuns} ${runWord(usage.remainingRuns)} remaining this month.`
            : "Usage refresh is pending.",
      tone: limitReached ? "warn" : "good",
    },
    {
      icon: selectedExportAllowed ? "download" : "lock",
      label: "Export",
      value: selectedExportAllowed ? `${selectedFormatLabel} available` : `${selectedFormatLabel} locked`,
      detail: selectedExportAllowed
        ? `New exports will use the ${selectedTemplateSupported ? selectedTemplate.name : "classic"} layout.`
        : `${selectedFormatLabel} exports require Premium; PDF remains available.`,
      tone: selectedExportAllowed ? "good" : "warn",
    },
  ];
  const preflightReadyCount = preflightItems.filter((item) => item.tone === "good").length;
  const preflightStatusLabel = busy ? runLabel : canRun ? "Ready to tailor" : "Preflight needed";
  const preflightStatusDetail = canRun
    ? "Workflow, resume, target, account, usage, and export settings are ready."
    : runDisabledReason || "Complete the required fields before running Tailor.";
  const runNextAction: StudioNextAction | null = canRun || busy
    ? null
    : !signedIn && accountStatus?.configured
      ? { label: "Sign in", href: "/login?next=/app", detail: "Account sign-in is required before running Tailor." }
      : limitReached
        ? { label: "Review usage", href: "/settings#usage", detail: runDisabledReason }
        : previewUploadState === "reading"
          ? { label: "View resume", href: "#input", detail: "Resume reading is still in progress." }
          : uploadFailed
            ? { label: "Replace resume", href: "#input", detail: previewUploadError || "Choose another resume file before running Tailor." }
            : workflowAvailability === "checking"
              ? { label: "Checking workflow", href: "#preflight", detail: runDisabledReason }
              : workflowAvailability === "unavailable"
                ? {
                    label: "Retry workflow check",
                    href: "#preflight",
                    detail: "Check live availability again without losing this workspace.",
                    recheckWorkflow: true,
                  }
                : result && !file
                  ? { label: "Add original resume", href: "#input", detail: "Paste the original text or upload the file to tailor again." }
                  : !fileSelected
                    ? { label: "Upload resume", href: "#input", detail: "Start by adding the resume file you want to tailor." }
                    : targetInvalid
                      ? {
                          label: targetInput.descriptionTooLong ? "Shorten target" : "Fix job URL",
                          href: "#target",
                          detail: targetInput.disabledReason,
                        }
                      : !hasTarget
                        ? { label: "Add target", href: "#target", detail: "Add a job description or public posting URL next." }
                        : { label: "Review preflight", href: "#preflight", detail: preflightStatusDetail };
  const coverLetterWordCount = countReadableWords(coverLetterText);
  const interviewQuestionCount = interviewPrep.length;
  const restoredRunOpen = Boolean(restoredHistoryId);
  const previewPanelState = derivePreviewPanelState({
    mode: previewMode,
    stage,
    uploadState: previewUploadState,
    sourceText: sourcePreviewText,
    tailoredText: result?.tailored_text,
    sourceCharacterCount: uploadMeta?.character_count,
    sourcePreviewTruncated: uploadMeta?.text_preview_truncated,
    uploadFilename: uploadMeta?.filename ?? file?.name,
    selectedTemplateName: selectedTemplate.name,
    selectedDownloadFormat: downloadFormat,
    downloadReady,
    restoredRunOpen,
    keywordTotal,
    presentKeywordCount: presentKeywords.length,
    changeLogCount: result?.change_log?.length ?? 0,
  });
  const sourcePreviewUnavailable = previewPanelState.sourcePreviewUnavailable;
  const previewTabState = previewPanelState.tabState;
  const previewTitle = previewPanelState.title;
  const previewStatusItems = previewPanelState.statusItems;

  useEffect(() => {
    if (selectedExportFormat !== "pdf" && !selectedExportAllowed) {
      setExportNotice((current) =>
        current?.format === selectedExportFormat
          ? current
          : { format: selectedExportFormat, label: selectedFormatLabel },
      );
    }
  }, [selectedExportAllowed, selectedExportFormat, selectedFormatLabel]);
  const accountButtonLabel = signedIn ? accountInitials(accountUser) : "IN";
  const accountImageUrl = signedIn ? accountUser?.imageUrl || "" : "";
  const accountReferenceLabel = accountUser?.reference || "";
  const accountPremiumActive = Boolean(
    accountStatus?.entitlement?.plan === "premium" &&
      ["active", "trialing"].includes(accountStatus.entitlement.billingStatus),
  );
  const premiumExportSyncing = Boolean(premiumExportRequested && accountPremiumActive);
  const accountPremiumEnding = Boolean(accountPremiumActive && accountStatus?.entitlement?.cancelAtPeriodEnd);
  const accountPremiumEndLabel = formatResetDate(accountStatus?.entitlement?.cancelAt || accountStatus?.entitlement?.currentPeriodEnd || "");
  const premiumBillingReady = Boolean(accountStatus?.billing?.checkoutReady);
  const railPlanCard = accountPremiumActive
    ? {
        title: accountPremiumEnding ? "Premium ending" : "Premium active",
        detail: accountPremiumEnding && accountPremiumEndLabel
          ? `Premium exports stay active until ${accountPremiumEndLabel}.`
          : "Unlimited runs and premium exports are active for this workspace.",
        href: "/settings#billing",
        action: "Manage plan",
      }
    : signedIn
      ? premiumBillingReady
        ? {
            title: "Upgrade workspace",
            detail: "Unlock unlimited tailoring runs plus DOCX and TXT exports.",
            href: "/settings#billing",
            action: "View plans",
          }
        : {
            title: "Free workspace",
            detail: "Premium checkout is unavailable right now. PDF export and saved projects are available now.",
            href: "/settings#billing",
            action: "View settings",
          }
      : {
          title: "Account required",
          detail: "Sign in to use the studio and keep saved projects with your account.",
          href: "/login?next=%2Fapp&account=signin-required",
          action: "Sign in",
        };
  const accountUsageValue = accountStatus?.usage
    ? accountStatus.usage.monthlyRunLimit === null
      ? "Unlimited"
      : `${accountStatus.usage.remainingRuns}`
    : accountStatus?.entitlement?.monthlyRunLimit === null
      ? "Unlimited"
      : "Syncing";
  const accountUsageCaption = accountStatus?.usage
    ? accountStatus.usage.monthlyRunLimit === null
      ? `${accountStatus.usage.monthlyRuns} ${runWord(accountStatus.usage.monthlyRuns)} this month`
      : `${runWord(accountStatus.usage.remainingRuns)} left this month`
    : signedIn
      ? "Usage is refreshing"
      : "Sign in to view usage";
  const accountExportValue = accountStatus?.entitlement?.exportFormats.docx ? "PDF DOCX TXT" : "PDF";
  const accountExportCaption = accountStatus?.entitlement?.exportFormats.docx
    ? "Premium exports active"
    : premiumBillingReady
      ? "Premium adds DOCX and TXT"
      : "Premium exports unavailable";
  const accountSavedProjectCount = accountStatus?.accountSummary?.savedProjectCount;
  const accountSupportRequestCount = accountStatus?.accountSummary?.supportRequestCount;
  const accountProjectsValue = typeof accountSavedProjectCount === "number" ? `${accountSavedProjectCount}` : signedIn ? "Saved" : "Guest";
  const accountProjectsCaption = typeof accountSavedProjectCount === "number"
    ? `${accountSavedProjectCount === 1 ? "project" : "projects"} in account`
    : signedIn
      ? "History in Settings"
      : "Sign in to save";
  const accountSupportValue = typeof accountSupportRequestCount === "number" ? `${accountSupportRequestCount}` : signedIn ? "Support" : "Help";
  const accountSupportCaption = typeof accountSupportRequestCount === "number"
    ? `${accountSupportRequestCount === 1 ? "request" : "requests"} saved`
    : "Support history";
  const accountPlanValue = accountPremiumEnding ? "Ending" : accountPremiumActive ? "Premium" : signedIn ? "Free" : "Guest";
  const accountPlanCaption = signedIn
    ? accountPremiumEnding && accountPremiumEndLabel
      ? `Access until ${accountPremiumEndLabel}`
      : accountPremiumActive
        ? "Unlimited workspace"
        : "PDF export included"
    : "Sign in required";
  const localHistoryCount = history.filter((entry) => !isAccountHistoryItem(entry, syncedHistoryIds)).length;
  const syncableLocalHistoryCount = syncableLocalHistoryItems(history, syncedHistoryIds).length;
  const savedProjectCount = history.filter((entry) => isAccountHistoryItem(entry, syncedHistoryIds)).length;
  const historyGroups = groupHistoryItems(history, syncedHistoryIds);
  const accountHistoryGroups = historyGroups.filter((group) => group.accountCount > 0);
  const localHistoryGroups = historyGroups.filter((group) => group.localCount > 0);
  const recentAccountProjects = accountHistoryGroups.slice(0, 3).map((group) => {
    const restoreEntry = group.items.find(hasRestorableSnapshot);
    const entry = restoreEntry ?? group.accountItem ?? group.latest;
    const status = applicationStatusCopy(group.accountItem?.applicationStatus ?? entry.applicationStatus);
    return {
      key: group.key,
      title: group.title,
      detail: `${group.items.length} ${group.items.length === 1 ? "version" : "versions"} · ${status.label}`,
      href: savedRunHistoryHref(entry, { restore: Boolean(restoreEntry) }),
      entry,
      restore: Boolean(restoreEntry),
    };
  });
  const accountMenuNextStep: {
    action: "resume" | "target" | "run" | "export" | "history" | "sync" | "link";
    detail: string;
    href?: string;
    icon: RoleForgeIconName;
    label: string;
    title: string;
    tone: "good" | "ready" | "warn";
  } = !hasSourcePreview
    ? {
        action: "resume",
        detail: "Choose a resume file to start a new tailoring run.",
        icon: "file",
        label: "Choose resume",
        title: "Start with a resume",
        tone: "ready",
      }
    : !hasTarget
      ? {
          action: "target",
          detail: "Add a role target so the studio can tailor against the right posting.",
          icon: "briefcase",
          label: "Add target",
          title: "Add the job target",
          tone: "ready",
        }
      : canRun
        ? {
            action: "run",
            detail: compactLabel(`${activeRole} is ready for ${tailoringMode} tailoring.`, 96),
            icon: "sparkle",
            label: runLabel,
            title: "Ready to tailor",
            tone: "good",
          }
        : result?.tailored_text?.trim() && selectedDownloadReady
          ? {
              action: "history",
              detail: `${selectedFormatLabel} export is ready. Saved project history can reopen the run.`,
              icon: "download",
              label: "Open history",
              title: "Export ready",
              tone: "good",
            }
          : result?.tailored_text?.trim() && selectedExportAllowed
            ? {
                action: "export",
                detail: `${selectedFormatLabel} export can be created for the selected template.`,
                icon: "download",
                label: `Export ${selectedFormatLabel}`,
                title: "Create the next export",
                tone: "ready",
              }
            : !selectedExportAllowed && selectedExportFormat !== "pdf"
              ? {
                  action: "link",
                  detail: `${selectedFormatLabel} exports require Premium; PDF export remains available.`,
                  href: "/settings#billing",
                  icon: "lock",
                  label: "View plans",
                  title: "Premium export locked",
                  tone: "warn",
                }
              : limitReached && !accountPremiumActive && premiumBillingReady
                ? {
                    action: "link",
                    detail: "Free monthly runs are used. Premium unlocks unlimited tailoring runs.",
                    href: "/settings#billing",
                    icon: "lock",
                    label: "Upgrade",
                    title: "Run limit reached",
                    tone: "warn",
                  }
                : syncableLocalHistoryCount
                  ? {
                      action: "sync",
                      detail: `${syncableLocalHistoryCount} browser ${syncableLocalHistoryCount === 1 ? "run is" : "runs are"} ready to save to this account.`,
                      icon: "upload",
                      label: "Save now",
                      title: "Save browser history",
                      tone: "ready",
                    }
                  : recentAccountProjects.length
                    ? {
                        action: "history",
                        detail: "Recent saved projects are available to restore or manage.",
                        icon: "chart",
                        label: "Open history",
                        title: "Review saved projects",
                        tone: "ready",
                      }
                    : {
                        action: "link",
                        detail: "Tune profile, billing, exports, and support from your account settings.",
                        href: "/settings",
                        icon: "settings",
                        label: "Open settings",
                        title: "Set up workspace",
                        tone: "ready",
                      };
  const onAccountMenuNextStep = () => {
    setAccountPanelOpen(false);
    if (accountMenuNextStep.action === "resume" || accountMenuNextStep.action === "target") {
      const intake = document.querySelector<HTMLDetailsElement>("details.desk-intake");
      if (intake) intake.open = true;
    }
    if (accountMenuNextStep.action === "resume") {
      document.getElementById("input")?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.querySelector<HTMLInputElement>("#input input[type=file]")?.click();
      return;
    }
    if (accountMenuNextStep.action === "target") {
      document.getElementById(inputMode === "url" ? "jdUrl" : "jdText")?.focus({ preventScroll: true });
      document.getElementById("target")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (accountMenuNextStep.action === "run") {
      void onRun();
      return;
    }
    if (accountMenuNextStep.action === "export") {
      void onExportSelectedFormat();
      return;
    }
    if (accountMenuNextStep.action === "sync") {
      void syncLocalHistoryToAccount();
      return;
    }
    if (accountMenuNextStep.action === "history") {
      openHistoryPanel();
    }
  };
  const showHistoryFilter = accountHistoryGroups.length > 0 && localHistoryGroups.length > 0;
  const activeHistoryFilter = showHistoryFilter ? historyFilter : "all";
  const visibleHistoryGroups =
    activeHistoryFilter === "account"
      ? accountHistoryGroups
      : activeHistoryFilter === "local"
        ? localHistoryGroups
        : historyGroups;
  const selectHistoryFilter = (nextFilter: HistoryFilter) => {
    const nextGroups =
      nextFilter === "account"
        ? accountHistoryGroups
        : nextFilter === "local"
          ? localHistoryGroups
          : historyGroups;
    setHistoryFilter(nextFilter);
    setSelectedHistoryId(nextGroups[0]?.latest.id ?? null);
    setExpandedHistoryGroupKey(null);
    setProjectActionMessage("");
    setConfirmingClearHistory(false);
    setConfirmingDeleteProjectId(null);
  };
  const selectedHistoryItem =
    history.find((entry) => entry.id === selectedHistoryId) ??
    history.find((entry) => isAccountHistoryItem(entry, syncedHistoryIds)) ??
    history[0] ??
    null;
  const selectedHistoryGroup =
    (selectedHistoryItem ? visibleHistoryGroups.find((group) => group.items.some((entry) => entry.id === selectedHistoryItem.id)) : null) ??
    visibleHistoryGroups[0] ??
    null;
  const visibleSelectedHistoryItem =
    selectedHistoryGroup?.items.find((entry) => entry.id === selectedHistoryId) ??
    selectedHistoryGroup?.latest ??
    null;
  const clearHistoryLabel = signedIn && savedProjectCount ? `Clear local${localHistoryCount ? ` (${localHistoryCount})` : ""}` : "Clear history";
  const clearHistoryTargetCount = signedIn ? localHistoryCount : history.length;
  const clearHistoryRunLabel = `${clearHistoryTargetCount} browser run${clearHistoryTargetCount === 1 ? "" : "s"}`;
  const clearHistoryDetail = signedIn
    ? "Account projects stay saved. Only runs stored in this browser are removed."
    : "This removes the runs stored in this browser.";
  const historyEmptyTitle =
    activeHistoryFilter === "account"
      ? "No account projects yet"
      : activeHistoryFilter === "local"
        ? "No browser projects"
        : signedIn
          ? "No saved projects yet"
          : "No browser runs yet";
  const historyEmptyDetail =
    activeHistoryFilter === "account"
      ? localHistoryGroups.length
        ? "Your completed browser runs are still available under This browser. Complete a new signed-in run or load saved projects again to see account projects here."
        : "Complete a signed-in tailor run and it will save here with restore, target details, scores, and export links."
      : activeHistoryFilter === "local"
        ? accountHistoryGroups.length
          ? "All visible projects are saved to your account. Switch to All or Account to review them."
          : "Complete a tailor run and it will stay in this browser with the preview, target, scores, and download ready to reopen."
        : signedIn
          ? "Tailor a resume in Studio to save your first project here."
          : "Complete a tailor run and it will stay in this browser with the preview, target, scores, and download ready to reopen.";
  const historyDownloadEntriesFor = (entry: HistoryItem) =>
    historyDownloadEntries(entry, accountStatus?.entitlement).map((download) => ({
      ...download,
      url: normalizeWorkflowDownloadUrl(download.url),
    }));
  const primaryHistoryDownloadFor = (entry: HistoryItem) => {
    const download = primaryHistoryDownload(entry, accountStatus?.entitlement);
    return download ? { ...download, url: normalizeWorkflowDownloadUrl(download.url) } : null;
  };
  const historyTemplateNameFor = (entry: HistoryItem) => {
    if (entry.snapshot?.templateName) return entry.snapshot.templateName;
    if (isResumeTemplateSlug(entry.snapshot?.templateSlug)) return getResumeTemplate(entry.snapshot.templateSlug).name;
    return "";
  };
  const canDownloadHistoryItem = (entry: HistoryItem) => historyDownloadEntriesFor(entry).length > 0;
  const visibleRunCount = visibleHistoryGroups.reduce((total, group) => total + group.items.length, 0);
  const visibleAccountProjectCount = visibleHistoryGroups.filter((group) => group.accountCount > 0).length;
  const showAccountHistorySummary = signedIn || visibleAccountProjectCount > 0;
  const visibleRestoreReadyCount = visibleHistoryGroups.reduce((total, group) => total + group.restorableCount, 0);
  const visibleDownloadReadyCount = visibleHistoryGroups.reduce(
    (total, group) => total + group.items.filter(canDownloadHistoryItem).length,
    0,
  );
  const selectedHistoryIndex = selectedHistoryGroup?.items.findIndex((entry) => entry.id === visibleSelectedHistoryItem?.id) ?? -1;
  const selectedHistoryVersionLabel =
    selectedHistoryGroup && selectedHistoryIndex >= 0
      ? historyVersionLabel(selectedHistoryGroup.items.length, selectedHistoryIndex)
      : "Latest run";
  const selectedHistoryVersions =
    selectedHistoryGroup && expandedHistoryGroupKey === selectedHistoryGroup.key
      ? selectedHistoryGroup.items
      : selectedHistoryGroup?.items.slice(0, 5) ?? [];
  const hiddenHistoryVersionCount = selectedHistoryGroup
    ? Math.max(0, selectedHistoryGroup.items.length - selectedHistoryVersions.length)
    : 0;
  const visibleSelectedHistoryDownloads = visibleSelectedHistoryItem ? historyDownloadEntriesFor(visibleSelectedHistoryItem) : [];
  const selectedHistoryDownloadCount = visibleSelectedHistoryDownloads.length;
  const selectedHistoryRestorable = visibleSelectedHistoryItem ? hasRestorableSnapshot(visibleSelectedHistoryItem) : false;
  const selectedHistoryPrimaryDownload = visibleSelectedHistoryItem
    ? primaryHistoryDownloadFor(visibleSelectedHistoryItem)
    : null;
  const selectedHistoryPrimaryDownloadLabel =
    selectedHistoryPrimaryDownload?.format.toUpperCase() ?? visibleSelectedHistoryItem?.downloadFormat?.toUpperCase() ?? "PDF";
  const selectedHistoryTemplateName = visibleSelectedHistoryItem ? historyTemplateNameFor(visibleSelectedHistoryItem) : "";
  const selectedHistoryStatus = visibleSelectedHistoryItem ? historyRunStatus(visibleSelectedHistoryItem, accountStatus?.entitlement) : null;
  const selectedApplicationStage = selectedHistoryGroup?.accountItem
    ? applicationStatusCopy(selectedHistoryGroup.accountItem?.applicationStatus ?? selectedHistoryGroup.latest.applicationStatus)
    : null;
  const selectedHistoryAssetCounts = visibleSelectedHistoryItem ? historyGeneratedAssetCounts(visibleSelectedHistoryItem) : { coverLetterWords: 0, interviewQuestions: 0 };
  const selectedHistoryAssetSummary = visibleSelectedHistoryItem ? historyGeneratedAssetSummary(visibleSelectedHistoryItem) : "";
  const selectedHistoryActionCopy = visibleSelectedHistoryItem
    ? historyRunActionCopy(visibleSelectedHistoryItem, selectedHistoryPrimaryDownloadLabel, accountStatus?.entitlement)
    : null;
  const editorRailActive = activeTab === "score" || activeTab === "resume";
  const targetRailActive = activeTab === "gap";
  const suggestionsRailActive = activeTab === "changes";
  const atsRailActive = activeTab === "ats";
  const coverRailActive = activeTab === "cover";
  const interviewRailActive = activeTab === "interview";

  const reviewWorkspaceKey = useMemo(
    () => reviewSuggestionWorkspaceKey({
      sourceId: restoredHistoryId,
      runId: result?.run_id,
      generatedAt: result?.generated_at,
      tailoredText: result?.tailored_text,
      changes: result?.change_log,
      suggestions: result?.suggestions,
    }),
    [restoredHistoryId, result?.run_id, result?.generated_at, result?.tailored_text, result?.change_log, result?.suggestions],
  );

  useEffect(() => {
    setReviewDecisions({});
    setHideReviewed(false);
  }, [reviewWorkspaceKey]);

  const suggestionCards: ReviewSuggestionCard[] = useMemo(
    () => buildReviewSuggestionCards({ changes: result?.change_log, suggestions: result?.suggestions }),
    [result?.change_log, result?.suggestions],
  );
  const reviewedSuggestionCount = suggestionCards.filter((suggestion) => reviewDecisions[suggestion.id] === "reviewed").length;
  const editSuggestionCount = suggestionCards.filter((suggestion) => reviewDecisions[suggestion.id] === "edit").length;
  const suggestionReviewSummary = suggestionCards.length
    ? `${reviewedSuggestionCount}/${suggestionCards.length} reviewed${editSuggestionCount ? ` · ${editSuggestionCount} to edit` : ""}`
    : "Ready after a completed run";

  const tool: "cover" | "interview" | "ats" | "changes" = activeTab === "cover" || activeTab === "interview" || activeTab === "ats" ? activeTab : "changes";
  function selectTool(key: typeof tool) {
    setActiveTab(key);
    setWidePreview(false);
    showPaper(false);
    const hash = { changes: "suggestions", ats: "ats", cover: "cover-letter", interview: "interview-prep" }[key];
    window.history.replaceState(null, "", location.pathname + location.search + "#" + hash);
  }
  function tryExample() {
    if (busy || hasActiveWorkspace) return;
    selectResumeFile(new File([exampleResume], "Maya Chen – sample.txt", { type:"text/plain" }));
    setJdText(exampleTarget);
    setInputMode("text");
    setActiveTab("score");
  }
  const resumeUploadCard = (
                <article className="rf-intake-card rf-intake-resume">
                  <h3 className="rf-intake-card-header">Select Resume</h3>
                  <div className="rf-intake-card-body">
                    <label
                      id="input"
                      className={file || dragActive ? "rf-file-drop active" : "rf-file-drop"}
                      onDragEnter={() => setDragActive(true)}
                      onDragOver={(event) => event.preventDefault()}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={onDrop}
                    >
                      <input
                        key={fileInputVersion}
                        className="rf-file-input"
                        type="file"
                        accept={uploadAccept}
                        onChange={(event) => {
                          selectResumeFile(event.currentTarget.files?.[0] ?? null);
                          event.currentTarget.value = "";
                        }}
                        aria-label="Upload resume file"
                        aria-invalid={uploadFailed}
                        aria-describedby="resumeUploadHint"
                      />
                      {hasActiveWorkspace || targetRailActive ? (
                        sourcePreviewText.trim() ? <span className="intake-sheet" aria-hidden="true">{sourcePreviewText.slice(0, 460)}</span> :
                        <span className="rf-file-icon"><RoleForgeIcon name="file" size={24} /></span>
                      ) : <StudioSky />}
                      <span className="rf-file-copy">
                        <strong>{file ? file.name : "Drop your resume here"}</strong>
                        <small id="resumeUploadHint" aria-live="polite">{uploadStatusCopy}</small>
                      </span>
                      <span className="rf-file-action">{file ? "Replace file" : "Choose File"}</span>
                    </label>
                    {allowedUploadFormats.includes("txt") && <PasteResumeInput key={fileInputVersion} maxBytes={maxUploadBytes} onUse={selectResumeFile} />}
                  </div>
                </article>
  );

  const intakePanel = (
<section className="studio-card rf-workflow-card" data-running={busy}>
              <div className="studio-card-head">
                <div>
                  <div className="eyebrow">New run</div>
                  <h2 className="panel-title">Resume and job target</h2>
                </div>
              </div>
              <div className="rf-workflow-panel rf-intake-grid" aria-label="Workflow controls">
                {resumeUploadCard}

                <article className="rf-intake-card rf-intake-target-card">
                  <h3 className="rf-intake-card-header">
                    Job Target
                    {showTargetNext ? <span className="rf-intake-next">Next</span> : null}
                  </h3>
                  <div className="rf-intake-card-body">
                    <div className="rf-target-editor" id="target">
                      {file?.name === "Maya Chen – sample.txt" && <div className="sample-note"><span>Sample · Tailoring uses one run.</span> <button type="button" onClick={startNewResume} disabled={busy}>Start fresh</button></div>}
                      <div className="segment rf-target-segment" role="group" aria-label="Job description input mode">
                        <button className={inputMode === "text" ? "active" : ""} type="button" aria-pressed={inputMode === "text"} onClick={() => setInputMode("text")}>Paste text</button>
                        <button className={inputMode === "url" ? "active" : ""} type="button" aria-pressed={inputMode === "url"} onClick={() => setInputMode("url")}>Job URL</button>
                      </div>
                      {inputMode === "text" ? (
                        <>
                          <textarea
                            id="jdText"
                            value={jdText}
                            onChange={(event) => setJdText(event.target.value)}
                            onPaste={event => {
                              const value = event.clipboardData.getData("text/plain").trim();
                              if (jdText.trim() || jdUrl.trim() || !/^https?:\/\/\S+$/i.test(value) || !normalizePublicUrlInput(value)) return;
                              event.preventDefault();
                              setJdUrl(value); setInputMode("url");
                              requestAnimationFrame(() => document.getElementById("jdUrl")?.focus());
                            }}
                            placeholder={targetTextPlaceholder}
                            aria-label="Job description"
                            aria-invalid={targetInput.descriptionTooLong}
                            aria-describedby="jdTextHint"
                          />
                          <small
                            className={`rf-target-text-hint${targetInput.descriptionTooLong ? " invalid" : targetInput.nearDescriptionLimit ? " near" : ""}`}
                            id="jdTextHint"
                            aria-live="polite"
                          >
                            <span>{targetInput.descriptionTooLong ? targetInput.disabledReason : "Paste a job description or a public link. Either way, your text stays editable."}</span>
                            <strong>{targetInput.countLabel}</strong>
                          </small>
                        </>
                      ) : (
                        <>
                          <input
                            id="jdUrl"
                            type="url"
                            inputMode="url"
                            autoCapitalize="none"
                            spellCheck={false}
                            value={jdUrl}
                            onChange={(event) => setJdUrl(event.target.value)}
                            onBlur={() => {
                              if (normalizedJobUrl && normalizedJobUrl !== jdUrl.trim()) setJdUrl(normalizedJobUrl);
                            }}
                            placeholder={targetUrlPlaceholder}
                            aria-label="Job posting URL"
                            aria-invalid={jobUrlInvalid}
                            aria-describedby="jdUrlHint"
                          />
                          <small className={`rf-url-hint${jobUrlInvalid ? " invalid" : normalizedJobUrl ? " ready" : ""}`} id="jdUrlHint">
                            {jobUrlHint}
                          </small>
                        </>
                      )}
                    </div>
                  </div>
                </article>

                <article className="rf-intake-card rf-intake-config">
                  <h3 className="rf-intake-card-header">Tailor settings</h3>
                  <div className="rf-intake-card-body">
                    <div className="rf-run-controls">
                      <div className="rf-config-label">Tailoring mode</div>
                      <div className="segment mode-segment" role="group" aria-label="Tailoring mode">
                        <button className={tailoringMode === "conservative" ? "active" : ""} type="button" aria-pressed={tailoringMode === "conservative"} onClick={() => setTailoringMode("conservative")}>Conservative</button>
                        <button className={tailoringMode === "balanced" ? "active" : ""} type="button" aria-pressed={tailoringMode === "balanced"} onClick={() => setTailoringMode("balanced")}>Balanced</button>
                        <button className={tailoringMode === "aggressive" ? "active" : ""} type="button" aria-pressed={tailoringMode === "aggressive"} onClick={() => setTailoringMode("aggressive")}>Aggressive</button>
                      </div>
                      <label className="rf-company-field">
                        <span>Company context</span>
                        <input
                          type="url"
                          inputMode="url"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={companyUrl}
                          onChange={(event) => setCompanyUrl(event.target.value)}
                          onBlur={() => {
                            if (normalizedCompanyUrl && normalizedCompanyUrl !== companyUrl.trim()) setCompanyUrl(normalizedCompanyUrl);
                          }}
                          placeholder="Optional company URL"
                          aria-label="Company URL"
                          aria-invalid={companyUrlInvalid}
                          aria-describedby="companyUrlHint"
                        />
                        <small className={`rf-url-hint${companyUrlInvalid ? " invalid" : normalizedCompanyUrl ? " ready" : ""}`} id="companyUrlHint">
                          {companyUrlHint}
                        </small>
                      </label>
                      <span className="sr-only" aria-live="polite">Workflow status: {stage}</span>
                      <button className="primary-button" type="button" onClick={onRun} disabled={!canRun} title={runDisabledReason || undefined}>{runLabel} <RoleForgeIcon name="sparkle" size={14} /></button>
                      {runNextAction ? (
                        <Link
                          className="studio-run-next-action compact"
                          href={runNextAction.href}
                          onClick={runNextAction.recheckWorkflow ? () => void checkWorkflowReadiness() : undefined}
                        >
                          <RoleForgeIcon name="arrow" size={13} />
                          <span>
                            <strong>{runNextAction.label}</strong>
                            <small>{runNextAction.detail}</small>
                          </span>
                        </Link>
                      ) : null}
                      {copyState ? <span className="copy-state">{copyState}</span> : null}
                    </div>
                  </div>
                </article>
                <section className="rf-preflight-panel" id="preflight" aria-label="Workflow preflight">
                  <details className="run-checks">
                  <summary className="rf-preflight-head">
                    <div>
                      <div className="eyebrow">Preflight</div>
                      <h3>{preflightStatusLabel}</h3>
                      <p>{preflightStatusDetail}</p>
                    </div>
                    <span className={`rf-preflight-score ${preflightReadyCount === preflightItems.length ? "ready" : ""}`}>
                      {preflightReadyCount}/{preflightItems.length}
                    </span>
                  </summary>
                  <div className="rf-preflight-list">
                    {preflightItems.map((item) => (
                      <a
                        className={`rf-preflight-item ${item.tone}`}
                        href={
                          item.label === "Account"
                            ? "#account"
                            : item.label === "Resume"
                              ? "#input"
                              : item.label === "Target"
                                ? "#target"
                                : item.label === "Usage"
                                  ? "#account"
                                  : "#assets"
                        }
                        key={item.label}
                      >
                        <span className="rf-preflight-icon" aria-hidden="true">
                          <RoleForgeIcon name={item.icon} size={15} />
                        </span>
                        <span className="rf-preflight-copy">
                          <span>{item.label}</span>
                          <strong>{item.value}</strong>
                          <small>{item.detail}</small>
                        </span>
                      </a>
                    ))}
                  </div>
                  </details>
                </section>
                {premiumExportRequested ? (
                  <div className="rf-callout upgrade">
                    <strong>
                      {premiumExportSyncing
                        ? `${premiumExportRequested.label} export is still syncing with your Premium plan`
                        : `${premiumExportRequested.label} export is included with Premium`}
                    </strong>
                    <p>
                      {premiumExportSyncing
                        ? "Try again in a moment, or open Settings to refresh your plan state. PDF remains available while your export access catches up."
                        : premiumBillingReady
                          ? "Upgrade to export DOCX and TXT files, or keep using PDF on the free plan."
                          : "Premium checkout is unavailable right now. Keep using PDF export on the free plan."}
                    </p>
                    <div className="rf-callout-actions">
                      <Link className="primary-button" href="/settings#billing">
                        {premiumExportSyncing || !premiumBillingReady ? "Open settings" : "View plans"} <RoleForgeIcon name="sparkle" size={14} />
                      </Link>
                      <Link className="ghost-button" href={premiumExportSupportHref}>
                        Contact support
                      </Link>
                      <button
                        className="ghost-button"
                        type="button"
                        onClick={() => {
                          setSelectedExportFormat("pdf");
                          setExportNotice(null);
                          setWorkflowError(null);
                          setError("");
                          setStage(result ? "ready" : "idle");
                        }}
                      >
                        Use PDF
                      </button>
                    </div>
                  </div>
                ) : limitReached ? (
                  <div className="rf-callout upgrade">
                    <strong>Free monthly limit reached</strong>
                    <p>
                      {monthlyRunAllowanceSentence(typeof monthlyRunLimit === "number" ? monthlyRunLimit : FREE_ENTITLEMENT.monthlyRunLimit)}
                    </p>
                    <div className="rf-callout-meta">
                      <span>{usageLabel}</span>
                      {resetLabel ? <span>Resets {resetLabel}</span> : null}
                    </div>
                    <div className="rf-callout-actions">
                      <Link className="primary-button" href="/settings#billing">Upgrade plan <RoleForgeIcon name="sparkle" size={14} /></Link>
                      <Link className="ghost-button" href="/settings#usage">View usage</Link>
                    </div>
                  </div>
                ) : error && workflowError ? (
                  <div className="rf-callout danger rf-recovery-card" role="alert" aria-label="Workflow recovery">
                    <div className="rf-recovery-head">
                      <span className="rf-recovery-icon" aria-hidden="true">
                        <RoleForgeIcon name="settings" size={16} />
                      </span>
                      <div>
                        <span className="eyebrow">Recovery checklist</span>
                        <strong>{workflowRecoveryTitle}</strong>
                        <p>{error}</p>
                      </div>
                    </div>
                    <div className="rf-recovery-detail">
                      <p>{workflowRecoveryDetail}</p>
                      {workflowError.requestId ? <span>Request {workflowError.requestId}</span> : null}
                    </div>
                    <div className="rf-recovery-steps" aria-label="Recovery steps">
                      {workflowRecoverySteps.map((step, index) => (
                        <span key={step}>
                          <strong>{index + 1}</strong>
                          {step}
                        </span>
                      ))}
                    </div>
                    <div className="rf-callout-actions rf-recovery-actions">
                      <button
                        className="primary-button"
                        type="button"
                        onClick={
                          workflowError.code === "entitlement_verification_failed"
                            ? () => void onExportSelectedFormat()
                            : workflowError.code === "ai_not_configured"
                              ? () => void checkWorkflowReadiness()
                              : onRun
                        }
                        disabled={
                          workflowError.code === "entitlement_verification_failed"
                            ? !result?.tailored_text?.trim() || busy
                            : workflowError.code === "ai_not_configured"
                              ? workflowAvailability === "checking" || busy
                              : !canRun || busy
                        }
                      >
                        {workflowError.code === "entitlement_verification_failed"
                          ? `Retry ${selectedFormatLabel} export`
                          : workflowError.code === "ai_not_configured"
                            ? workflowAvailability === "checking"
                              ? "Checking workflow..."
                              : "Check workflow"
                            : "Retry workflow"}{" "}
                        <RoleForgeIcon name="arrow" size={14} />
                      </button>
                      <Link className="ghost-button" href="/status">Check status</Link>
                      <Link className="ghost-button" href="/help#try-first">Help guide</Link>
                      <Link className="ghost-button" href={workflowSupportHref}>Contact support</Link>
                    </div>
                  </div>
                ) : error ? (
                  <div className="rf-callout danger">
                    <strong>Workflow stopped</strong>
                    <p>{error}</p>
                  </div>
                ) : null}
              </div>
            </section>
  );

  if (accountStatus === null) {
    return <StudioAccountGate state="loading" />;
  }

  if (accountStatus.configured && !signedIn) {
    return <StudioAccountGate state="required" />;
  }

  return (
    <main data-studio={hasTailoredDraft ? "review" : "build"} data-history={activeTab === "history"} className={`page-shell rf-studio-page${hasActiveWorkspace ? "" : " rf-first-run"}`}>
      <SessionBoundary scope={historyScope} />
      <div className="rf-studio-shell">
        <SiteHeader className="rf-studio-topbar studio-header" active="studio" signedIn={signedIn} context={hasTailoredDraft ? "Resume studio" : topbarLabel}>
          <div className="rf-studio-top-actions">
            <button
              className="ghost-button studio-top-button"
              type="button"
              onClick={() => void duplicateCurrentRun()}
              disabled={!canDuplicateCurrentRun}
              aria-label={review.modified ? "Duplicate saved run without review edits" : "Duplicate"}
              title={canDuplicateCurrentRun ? (review.modified ? "Duplicate saved run without review edits" : "Duplicate this completed run in History") : "Complete a run before duplicating it"}
            >
              <RoleForgeIcon name="copy" size={16} /><span>{review.modified ? "Duplicate saved run" : "Duplicate"}</span>
            </button>
            {topDownloadReady && activeFileUrl ? (
              <a className="ghost-button studio-top-button" href={activeFileUrl} download title={topExportTitle}>
                <RoleForgeIcon name="download" size={16} /><span>{topExportLabel}</span>
              </a>
            ) : (
              <button
                className="ghost-button studio-top-button"
                type="button"
                onClick={() => void onExportSelectedFormat()}
                disabled={review.loading || !result?.tailored_text || !selectedExportAllowed || busy}
                title={topExportTitle}
              >
                <RoleForgeIcon name="download" size={16} /><span>{topExportLabel}</span>
              </button>
            )}
            <div className="studio-account-menu" id="account" ref={accountMenuRef} onBlur={(event) => {
              if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setAccountPanelOpen(false);
            }}>
              <button
                className="studio-account-button"
                type="button"
                aria-label={signedIn ? "Open account options" : "Open sign-in options"}
                aria-expanded={accountPanelOpen}
                aria-controls="studio-account-popover"
                onClick={() => setAccountPanelOpen((open) => !open)}
              >
                <AccountAvatar initials={accountButtonLabel} imageUrl={accountImageUrl} />
              </button>
              {accountPanelOpen ? (
                <div className="studio-account-popover" id="studio-account-popover" role="dialog" aria-label="Account options">
                  <div className="studio-account-popover-head">
                    <span>Account</span>
                    <button type="button" aria-label="Close account options" onClick={() => {
                      setAccountPanelOpen(false);
                      accountMenuRef.current?.querySelector<HTMLButtonElement>(".studio-account-button")?.focus();
                    }}>
                      <RoleForgeIcon name="x" size={14} />
                    </button>
                  </div>
                  {accountNotice ? <div className="studio-account-notice">{accountNotice}</div> : null}
                  {signedIn ? (
                    <>
                      <div className="studio-account-identity">
                        <div className="studio-account-avatar" aria-hidden="true">
                          <AccountAvatar initials={accountButtonLabel} imageUrl={accountImageUrl} />
                        </div>
                        <div>
                          <strong className="studio-account-email" title={accountUser?.email || "Signed in"}>{accountUser?.email || "Signed in"}</strong>
                          <span>{accountPlanValue} workspace</span>
                          {accountReferenceLabel ? (
                            <span className="studio-account-reference">
                              <span>Account ref {accountReferenceLabel}</span>
                              <AccountReferenceCopyButton className="studio-account-reference-copy" iconSize={12} referenceLabel={accountReferenceLabel} />
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className={`studio-account-next-step ${accountMenuNextStep.tone}`} aria-label="Recommended workspace action">
                        <span className="studio-account-next-step-icon" aria-hidden="true">
                          <RoleForgeIcon name={accountMenuNextStep.icon} size={16} />
                        </span>
                        <span className="studio-account-next-step-copy">
                          <strong>{accountMenuNextStep.title}</strong>
                          {accountMenuNextStep.tone === "warn" && <small>{accountMenuNextStep.detail}</small>}
                        </span>
                        {accountMenuNextStep.action === "link" && accountMenuNextStep.href ? (
                          <Link className="studio-account-next-step-action" title={accountMenuNextStep.detail} href={accountMenuNextStep.href} onClick={() => setAccountPanelOpen(false)}>
                            {accountMenuNextStep.label}
                          </Link>
                        ) : (
                          <button
                            className="studio-account-next-step-action" title={accountMenuNextStep.detail}
                            type="button"
                            onClick={onAccountMenuNextStep}
                            disabled={(accountMenuNextStep.action === "run" && !canRun) || (accountMenuNextStep.action === "export" && busy)}
                          >
                            {accountMenuNextStep.label}
                          </button>
                        )}
                      </div>
                      {(historySyncState !== "synced" || syncableLocalHistoryCount > 0) && <small className={`studio-account-sync ${historySyncState}`} role="status">{historySyncMessage}</small>}
                      {syncableLocalHistoryCount ? (
                        <div className="studio-account-sync-actions">
                          <button
                            type="button"
                            onClick={() => void syncLocalHistoryToAccount()}
                            disabled={historySyncState === "saving"}
                          >
                            <RoleForgeIcon name="upload" size={14} />
                            Save browser {syncableLocalHistoryCount === 1 ? "run" : "runs"}
                            <span>{syncableLocalHistoryCount}</span>
                          </button>
                        </div>
                      ) : null}
                      <div className="studio-account-shortcuts">
                        <Link href="/app" onClick={() => setAccountPanelOpen(false)}>
                          <RoleForgeIcon name="plus" size={14} /> Studio
                        </Link>
                        <Link href="/templates" onClick={() => setAccountPanelOpen(false)}>
                          <RoleForgeIcon name="layers" size={14} /> Templates
                        </Link>
                        <Link href="/settings" onClick={() => setAccountPanelOpen(false)}>
                          <RoleForgeIcon name="settings" size={14} /> Settings
                        </Link>
                        <Link href="/support" onClick={() => setAccountPanelOpen(false)}>
                          <RoleForgeIcon name="mail" size={14} /> Support
                        </Link>
                        <Link href="/app#history" onClick={(event) => openAccountSummaryLink(event, "/app#history")}>
                          <RoleForgeIcon name="chart" size={14} /> Saved projects
                        </Link>
                        <Link href="/help" onClick={() => setAccountPanelOpen(false)}>
                          <RoleForgeIcon name="mail" size={14} /> Help center
                        </Link>
                      </div>
                      <details className="account-fold">
                        <summary>Plan and activity<small>{accountPlanValue}</small></summary>
                        <div className="studio-account-insights" aria-label="Account status summary">
                          <Link href="/settings#billing" onClick={() => setAccountPanelOpen(false)}>
                            <strong>{accountPlanValue}</strong>
                            <span>{accountPlanCaption}</span>
                          </Link>
                          <Link href="/settings#usage" onClick={() => setAccountPanelOpen(false)}>
                            <strong>{accountUsageValue}</strong>
                            <span>{accountUsageCaption}</span>
                          </Link>
                          <Link href="/settings#exports" onClick={() => setAccountPanelOpen(false)}>
                            <strong>{accountExportValue}</strong>
                            <span>{accountExportCaption}</span>
                          </Link>
                          <Link href="/settings#projects" onClick={() => setAccountPanelOpen(false)}>
                            <strong>{accountProjectsValue}</strong>
                            <span>{accountProjectsCaption}</span>
                          </Link>
                          <Link href="/settings#support" onClick={() => setAccountPanelOpen(false)}>
                            <strong>{accountSupportValue}</strong>
                            <span>{accountSupportCaption}</span>
                          </Link>
                        </div>
                      </details>
                      {recentAccountProjects.length ? (
                        <details className="account-fold">
                          <summary>Recent projects</summary>
                          <div className="studio-account-recent" aria-label="Recent saved projects">
                            <div className="studio-account-recent-head">
                              <Link href="/settings#projects" onClick={() => setAccountPanelOpen(false)}>Manage</Link>
                            </div>
                            {recentAccountProjects.map((project) => (
                              <Link
                                className="studio-account-recent-link"
                                href={project.href}
                                key={project.key}
                                onClick={(event) => {
                                  event.preventDefault();
                                  setAccountPanelOpen(false);
                                  setHistoryFilter("all");
                                  setExpandedHistoryGroupKey(project.key);
                                  setSelectedHistoryId(project.entry.id);
                                  if (project.restore) {
                                    restoreHistoryItem(project.entry);
                                    return;
                                  }
                                  openHistoryPanel();
                                  window.setTimeout(() => scrollToHistoryDetails("auto"), 180);
                                }}
                              >
                                <span>
                                  <strong>{project.title}</strong>
                                  <small>{project.detail}</small>
                                </span>
                                <RoleForgeIcon name={project.restore ? "sparkle" : "chart"} size={14} />
                              </Link>
                            ))}
                          </div>
                        </details>
                      ) : null}
                      <details className="account-fold">
                        <summary>Account tools</summary>
                        <div className="studio-account-utilities" aria-label="Account utilities">
                          <a href="/api/account/export" onClick={() => setAccountPanelOpen(false)}>
                            <RoleForgeIcon name="download" size={14} /> Export account record
                          </a>
                          <Link href="/settings#security" onClick={() => setAccountPanelOpen(false)}>
                            <RoleForgeIcon name="lock" size={14} /> Security
                          </Link>
                          <Link href={accountBillingSupportHref} onClick={() => setAccountPanelOpen(false)}>
                            <RoleForgeIcon name="mail" size={14} /> Billing support
                          </Link>
                          <Link href="/settings#support" onClick={() => setAccountPanelOpen(false)}>
                            <RoleForgeIcon name="mail" size={14} /> Support history
                          </Link>
                          <Link href="/status" onClick={() => setAccountPanelOpen(false)}>
                            <RoleForgeIcon name="scan" size={14} /> System status
                          </Link>
                          <Link href="/updates" onClick={() => setAccountPanelOpen(false)}>
                            <RoleForgeIcon name="sparkle" size={14} /> Product updates
                          </Link>
                        </div>
                      </details>
                      <form className="studio-account-form" action="/auth/signout" method="post">
                        <input type="hidden" name="next" value="/login?account=signed-out" />
                        <button className="ghost-button studio-account-submit" type="submit">
                          Sign out
                        </button>
                      </form>
                    </>
                  ) : accountReady ? (
                    <>
                      <strong>Sign in</strong>
                      <p>Use Google for the quickest path, or send a secure email sign-in link.</p>
                      <a className="studio-oauth-button" href="/auth/oauth?provider=google&next=/app">
                        <span className="studio-oauth-mark" aria-hidden="true">G</span>
                        Continue with Google
                      </a>
                      <div className="studio-account-divider"><span>Email sign-in</span></div>
                      <form className="studio-account-form" action="/auth/signin" method="post">
                        <input type="hidden" name="next" value="/app" />
                        <input type="hidden" name="statusNext" value="/login?next=%2Fapp" />
                        <label htmlFor="account-email">Email address</label>
                        <input id="account-email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
                        <button className="primary-button studio-account-submit" type="submit">
                          Send sign-in link
                        </button>
                      </form>
                    </>
                  ) : (
                    <>
                      <strong>Sign-in temporarily unavailable</strong>
                      <p>Account access is taking a moment. Try again shortly.</p>
                    </>
                  )}
                  {!signedIn && (
                    <div className="studio-account-shortcuts">
                      <Link href="/app#history" onClick={(event) => openAccountSummaryLink(event, "/app#history")}>Saved projects</Link>
                      <Link href="/settings#usage">Usage</Link>
                      <Link href="/settings#billing">Plan and billing</Link>
                      <Link href="/settings#exports">Exports</Link>
                      <Link href="/settings#support">Support</Link>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </SiteHeader>
        <div role="status" aria-live="polite" aria-atomic="true" className="studio-connection-note">
          {stage === "tailoring" ? "Tailoring your resume and checking it against your original. Keep this tab open."
            : stage === "exporting" ? "Preparing your download…" : startupNote}
        </div>
        {!hasTailoredDraft && <ol className="studio-run-progress" aria-label="Resume workflow progress">{[
          { label: "Upload", done: previewUploadState === "ready" && Boolean(uploadMeta), href: hasTailoredDraft ? "#preview" : "#input", available: true },
          { label: "Target", done: hasTarget && !targetInvalid, href: "#target", available: true },
          { label: "Tailor", done: hasTailoredDraft, href: hasTailoredDraft ? "#suggestions" : "#preflight", available: hasActiveWorkspace || targetRailActive },
          { label: "Export", done: selectedDownloadReady, href: "#preview", available: hasTailoredDraft },
        ].map((step, index, steps) => {
          const current = !step.done && steps.slice(0, index).every((previous) => previous.done);
          const content = <><span aria-hidden="true">{step.done ? <RoleForgeIcon name="check" size={14} /> : index + 1}</span><strong>{step.label}</strong><small>{step.done ? "Ready" : current ? (busy ? "Working" : "Next") : "Waiting"}</small></>;
          return <li key={step.label} className={step.done ? "complete" : ""}>{step.available
            ? <a href={step.href} aria-current={current ? "step" : undefined}>{content}</a>
            : <span className="studio-run-locked" aria-disabled="true">{content}</span>}</li>;
        })}</ol>}
        <div className="rf-studio-layout">
          <aside className="rf-studio-rail" aria-label="Studio sections">
            <div className="rail-section-title">Build</div>
            <a className={`rail-item ${editorRailActive ? "active" : ""}`} href="#editor" onClick={() => setActiveTab("score")}><RoleForgeIcon name="doc" size={15} /> Editor</a>
            <a className={`rail-item ${targetRailActive ? "active" : ""}`} href="#target" onClick={() => setActiveTab("gap")}><RoleForgeIcon name="target" size={15} /> Job target</a>
            {hasTailoredDraft ? <>
            <a className={`rail-item ${suggestionsRailActive ? "active" : ""}`} href="#suggestions" onClick={() => setActiveTab("changes")}><RoleForgeIcon name="sparkle" size={15} /> AI tailor <span className="rail-pill">{suggestionCards.length || "Next"}</span></a>
            <a className={`rail-item ${atsRailActive ? "active" : ""}`} href="#ats" onClick={() => setActiveTab("ats")}><RoleForgeIcon name="scan" size={15} /> ATS check</a>
            <a className={`rail-item ${coverRailActive ? "active" : ""}`} href="#cover-letter" onClick={(event) => { event.preventDefault(); openGeneratedAsset("cover"); }}><RoleForgeIcon name="mail" size={15} /> Cover letter</a>
            <a className={`rail-item ${interviewRailActive ? "active" : ""}`} href="#interview-prep" onClick={(event) => { event.preventDefault(); openGeneratedAsset("interview"); }}><RoleForgeIcon name="briefcase" size={15} /> Interview prep</a>
            </> : null}
            <div className="rail-divider" />
            <div className="rail-section-title">Workspace</div>
            <Link className="rail-item" href="/home"><RoleForgeIcon name="doc" size={15} /> Projects</Link>
            <Link className="rail-item" href="/templates"><RoleForgeIcon name="layers" size={15} /> Templates</Link>
            <button className={`rail-item ${activeTab === "history" ? "active" : ""}`} type="button" aria-pressed={activeTab === "history"} onClick={openHistoryPanel}><RoleForgeIcon name="chart" size={15} /> History</button>
            <Link className="rail-item" href="/settings"><RoleForgeIcon name="settings" size={15} /> Settings</Link>
            <div className="rf-rail-upgrade">
              <strong><RoleForgeIcon name={accountPremiumActive ? "check" : "sparkle"} size={14} /> {railPlanCard.title}</strong>
              <p>{railPlanCard.detail}</p>
              <Link className="primary-button" href={railPlanCard.href}>{railPlanCard.action}</Link>
            </div>
          </aside>

          <section className="rf-studio-main" id="editor" ref={editorSectionRef} tabIndex={-1}>
            {!hasActiveWorkspace && <FirstRunWelcome roleFirst={targetRailActive} selected={selectedTemplateSlug} viewer={formatViewer} />}
            {hasActiveWorkspace && !hasTailoredDraft && <div className="studio-run-summary"><span>{accountUsageValue} · {accountUsageCaption}</span><Link href="/home">Your projects →</Link></div>}

            {!hasTailoredDraft ? (!hasActiveWorkspace && !targetRailActive ? <div className="studio-first-upload">{resumeUploadCard}
              {allowedUploadFormats.includes("txt") && <div className="example-entry">
                <button type="button" onClick={tryExample}><RoleForgeIcon name="file" size={16}/>Try a sample resume and job</button>
                <small>Fictional example · Only tailoring uses a run.</small>
              </div>}
              <div className="studio-run-summary">{accountPlanValue} · {accountUsageValue}{accountStatus?.usage?.monthlyRunLimit != null ? " " : " · "}{accountUsageCaption}</div></div> : intakePanel) : null}
            {!hasActiveWorkspace && <StudioFirstRunGuide viewer={formatViewer} selected={selectedTemplateSlug} onSelect={(slug) => { setSelectedTemplateSlug(slug); saveResumeTemplatePreference(slug); }} />}
            {hasActiveWorkspace && <>
            {hasTailoredDraft && <ReviewLandscape title={targetLabel} name={activeResumeName}/>}
            <details className="desk-options" id="project-options" open={!hasTailoredDraft || undefined}>
              <summary><RoleForgeIcon name="layers" size={16}/> Project &amp; export options</summary>
            <div className="rf-studio-hero">
              <div>
                <div className="eyebrow">Active resume</div>
                {hasTailoredDraft ? <h2 title={heroTitle}>{heroLabel}</h2> : <h1 title={heroTitle}>{heroLabel}</h1>}
                <p>{activeDetail}</p>
              </div>
              <div className="studio-hero-actions">
                {hasTailoredDraft && <button className="ghost-button" type="button" onClick={onRun} disabled={!canRun} title={runDisabledReason || undefined}>{runLabel}</button>}
                {selectedDownloadReady && activeFileUrl ? (
                  <a className="primary-button" href={activeFileUrl} download>{exportLabel} <RoleForgeIcon name="download" size={14} /></a>
                ) : (
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => void onExportSelectedFormat()}
                    disabled={review.loading || !result?.tailored_text || !selectedExportAllowed || busy}
                  >
                    {exportLabel} <RoleForgeIcon name="download" size={14} />
                  </button>
                )}
                {hasActiveWorkspace ? (
                  <button className="ghost-button" type="button" onClick={startNewResume} title="Clear the current resume, target, preview, and export state">
                    <RoleForgeIcon name="plus" size={14} /> New resume
                  </button>
                ) : null}
                {runNextAction && !(result && !file && runNextAction.href === "#input") ? (
                  <Link
                    className="studio-run-next-action"
                    href={runNextAction.href}
                    onClick={runNextAction.recheckWorkflow ? () => void checkWorkflowReadiness() : undefined}
                  >
                    <RoleForgeIcon name="arrow" size={13} />
                    <span>
                      <strong>{runNextAction.label}</strong>
                      <small>{runNextAction.detail}</small>
                    </span>
                  </Link>
                ) : null}
                <div id="export-formats" className="export-format-strip" aria-label="Export format availability">
                  {exportFormats.map((format) => {
                    const selected = selectedExportFormat === format.format;
                    const planLabel = format.plan === "premium" ? "Premium" : "Free";
                    const badgeLabel = format.reason || planLabel;
                    return (
                      <button
                        key={format.format}
                        className={`export-format-chip${selected ? " active" : ""}${format.enabled ? "" : " disabled"}${format.enabled && format.plan === "premium" ? " included" : ""}`}
                        aria-disabled={!format.enabled}
                        aria-pressed={selected}
                        type="button"
                        title={!format.enabled ? `${format.label} requires Premium` : `${format.label} export available`}
                        onClick={() => onSelectExportFormat(format)}
                      >
                        {!format.enabled ? <RoleForgeIcon name="lock" size={12} /> : null}
                        {format.label} <small>{badgeLabel}</small>
                      </button>
                    );
                  })}
                </div>
                <div className="studio-template-preference" aria-label="Selected resume template direction">
                  <span><RoleForgeIcon name="layers" size={13} /> {selectedTemplate.name} direction</span>
                  <small>{selectedTemplateStatus}</small>
                  <Link href="/templates">Change</Link>
                </div>
                {selectedDownloadMessage ? (
                  <span className={`export-status-note ${downloadState}`} role="status">
                    {selectedDownloadMessage}
                  </span>
                ) : null}
                <div className="export-readiness-panel" aria-label="Export readiness">
                  {exportReadinessItems.map((item) => (
                    <div className={`export-readiness-item ${item.tone}`} key={item.label}>
                      <span className="export-readiness-icon" aria-hidden="true">
                        <RoleForgeIcon name={item.icon} size={14} />
                      </span>
                      <span className="export-readiness-copy">
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                        <small>{item.detail}</small>
                      </span>
                    </div>
                  ))}
                  {!selectedExportAllowed && selectedExportFormat !== "pdf" ? (
                    <Link className="export-readiness-action" href="/settings#billing">
                      View Premium access <RoleForgeIcon name="sparkle" size={13} />
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>

            </details>
            {result?.tailored_text && <nav className="rf-review-nav" aria-label="Resume review">
                  <button type="button" className="mobile-copy" onClick={() => showPaper(!review.mobilePaper)}>{review.mobilePaper ? "Review" : "Draft"}</button>
                  <Reader text={review.text} original={uploadMeta?.text_preview_truncated ? "" : sourcePreviewText}/>
                  <button type="button" className="review-history" onClick={openHistoryPanel}>History</button>
                  <a href="#target" onClick={() => { const el = document.querySelector<HTMLDetailsElement>("details.desk-intake"); if (el) el.open=true; }}>Edit inputs</a>
                  <a href="#suggestions" onClick={() => selectTool("changes")}>Suggestions</a>
                  <a href="#ats" onClick={() => selectTool("ats")}>ATS check</a>
                  <a href="#export-formats" onClick={() => { const options = document.querySelector<HTMLDetailsElement>("#project-options"); if (options) options.open = true; }}>Export</a>
                  {!busy && !review.loading && selectedTemplateSupported && exportFormats.some(item => item.format === "pdf" && item.enabled) &&
                    <ProofDialog key={reviewWorkspaceKey} text={review.text}
                      original={uploadMeta?.text_preview_truncated ? "" : sourcePreviewText || ""}
                      selected={selectedTemplateSlug} supported={backendExportTemplates.map(item => item.template)}
                      create={(copy, templateSlug) => exportResume(copy, "pdf", { templateSlug, updateActiveDownload: false })} />}
            </nav>}
            <div className="rf-studio-grid" data-wide={widePreview} data-paper={review.mobilePaper} data-tool={tool}>
              <section className="studio-card rf-live-card" id="preview">
                <div className="studio-card-head history-card-head">
                  <div>
                    <div className="eyebrow">Live preview</div>
                    <h2 className="panel-title">{previewTitle}</h2>
                  </div>
                  <button className="studio-expand" type="button" aria-pressed={widePreview} onClick={() => setWidePreview(value => !value)}>
                    <RoleForgeIcon name="scan" size={16} /> {widePreview ? "Split view" : "Wide preview"}
                  </button>
                  <div className="studio-tabs-mini" data-ready={Object.values(previewTabState).every(value => value === "Ready")} role="tablist" aria-label="Preview mode">
                    <button
                      className={previewMode === "tailored" ? "active" : ""}
                      id="preview-tab-tailored"
                      type="button"
                      role="tab"
                      aria-label={`Tailored preview, ${previewTabState.tailored}`}
                      aria-selected={previewMode === "tailored"}
                      aria-controls="preview-panel"
                      tabIndex={previewMode === "tailored" ? 0 : -1}
                      onClick={() => openPreviewMode("tailored")}
                      onKeyDown={onPreviewTabKeyDown}
                    >
                      <span>Tailored</span>
                      <span className="preview-tab-separator" aria-hidden="true">·</span>
                      <small className="preview-tab-state">{previewTabState.tailored}</small>
                    </button>
                    <button
                      className={previewMode === "original" ? "active" : ""}
                      id="preview-tab-original"
                      type="button"
                      role="tab"
                      aria-label={`Original preview, ${previewTabState.original}`}
                      aria-selected={previewMode === "original"}
                      aria-controls="preview-panel"
                      tabIndex={previewMode === "original" ? 0 : -1}
                      onClick={() => openPreviewMode("original")}
                      onKeyDown={onPreviewTabKeyDown}
                    >
                      <span>Original</span>
                      <span className="preview-tab-separator" aria-hidden="true">·</span>
                      <small className="preview-tab-state">{previewTabState.original}</small>
                    </button>
                    <button
                      className={previewMode === "diff" ? "active" : ""}
                      id="preview-tab-diff"
                      type="button"
                      role="tab"
                      aria-label={`Changes preview, ${previewTabState.diff}`}
                      aria-selected={previewMode === "diff"}
                      aria-controls="preview-panel"
                      tabIndex={previewMode === "diff" ? 0 : -1}
                      onClick={() => openPreviewMode("diff")}
                      onKeyDown={onPreviewTabKeyDown}
                    >
                      <span>Changes</span>
                      <span className="preview-tab-separator" aria-hidden="true">·</span>
                      <small className="preview-tab-state">{previewTabState.diff}</small>
                    </button>
                  </div>
                </div>
                <div
                  className="rf-preview-wrap"
                  data-preview-mode={previewMode}
                  id="preview-panel"
                  role="tabpanel"
                  aria-labelledby={`preview-tab-${previewMode}`}
                  aria-live="polite"
                  aria-busy={stage === "uploading" || stage === "tailoring" || stage === "exporting"}
                >
                  <details className="preview-info" key={previewMode}>
                    <summary>Preview details</summary>
                    <div className="rf-preview-status" aria-label="Preview status">
                      {previewStatusItems.map((item, index) => (
                        <span
                          className={previewStatusTone(item.value, { uploadState: previewUploadState, mode: previewMode, index })}
                          key={`${item.label}-${item.value}`}
                        >
                          <strong>{item.label}</strong>
                          {item.value}
                        </span>
                      ))}
                    </div>
                  </details>
                  {previewUploadError ? <div className="rf-preview-alert">{previewUploadError}</div> : null}
                  {hasTailoredDraft && previewMode === "tailored" ?
                    <>
                      {review.edits.length > 0 && <button className="toggle-marks" type="button" aria-pressed={!review.clean} onClick={() => review.showClean(!review.clean)}>
                        {review.clean ? "Show edits" : "Clean copy"}
                      </button>}
                      <ReadingCopy review={review} onVisit={() => {
                        selectTool("changes");
                        requestAnimationFrame(() => document.querySelector<HTMLElement>(".desk-edits h2")?.focus({preventScroll:true}));
                      }}/>
                    </> :
                  <MiniResumeDocument
                    text={previewMode === "original" ? sourcePreviewText : review.text}
                    sourceText={sourcePreviewText}
                    keywords={previewMode === "original" ? [] : presentKeywords}
                    mode={previewMode}
                    filename={uploadMeta?.filename ?? file?.name}
                    uploadFormat={uploadMeta?.format}
                    characterCount={uploadMeta?.character_count}
                    sourcePreviewTruncated={uploadMeta?.text_preview_truncated}
                    changeLog={result?.change_log}
                    hasTarget={hasTarget}
                    sourcePreviewUnavailable={sourcePreviewUnavailable}
                    stage={stage}
                    restored={Boolean(restoredHistoryId)}
                  />}
                </div>
              </section>

              <div className="desk-tools" id="review-tools" hidden={!hasTailoredDraft}>
                {hasTailoredDraft && <ReviewTools active={tool} select={selectTool}/>}
              <section className="studio-card" id="suggestions">
                {hasTailoredDraft && <EditReview key={reviewWorkspaceKey} review={review} target={runTarget} busy={busy} goToFit={() => selectTool("ats")}/>}
                <details className="desk-notes" open={!hasTailoredDraft || !review.edits.length || warnings.length > 0 || undefined}>
                <summary>Change notes &amp; suggestions ({suggestionCards.length})</summary>
                <div className="studio-card-head">
                  <div>
                    <h2 className="panel-title">Review suggestions</h2>
                  </div>
                  <span role="status" className="suggestion-review-status">{suggestionReviewSummary}</span>
                </div>
                {suggestionCards.length > 0 && <div className="rf-review-controls">
                  <label><input type="checkbox" checked={hideReviewed} onChange={event => setHideReviewed(event.target.checked)} /> Hide reviewed</label>
                  <span>These follow-up notes are separate from your edits. Their checkmarks last for this session.</span>
                </div>}
                {hideReviewed && suggestionCards.length > 0 && reviewedSuggestionCount === suggestionCards.length && <p role="status">All suggestions reviewed.</p>}
                <div className="suggestion-list">
                  {suggestionCards.length ? suggestionCards.map((suggestion, index) => {
                    const decision = reviewDecisions[suggestion.id];
                    if (hideReviewed && decision === "reviewed") return null;
                    return (
                      <article className={`suggestion${decision ? ` ${decision}` : ""}`} key={suggestion.id}>
                        <div className="suggestion-head">
                          <span>{suggestion.kind === "change" ? `Change ${index + 1}` : suggestion.label}</span>
                          <button type="button" onClick={() => openPreviewMode(suggestion.kind === "change" ? "diff" : "tailored")}>
                            {suggestion.kind === "change" ? "View changes" : "View draft"}
                          </button>
                        </div>
                        <div className="suggestion-body">
                          <div className="suggestion-after">{suggestion.after}</div>
                        </div>
                        <div className="suggestion-actions">
                          <button
                            className="btn btn-brand btn-sm suggestion-decision-button reviewed"
                            type="button"
                            aria-pressed={decision === "reviewed"}
                            onClick={() => markReviewDecision(suggestion.id, "reviewed")}
                          >
                            <RoleForgeIcon name="check" size={12} />{decision === "reviewed" ? "Reviewed" : "Mark reviewed"}
                          </button>
                          <button
                            className="btn btn-soft btn-sm suggestion-decision-button edit"
                            type="button"
                            aria-pressed={decision === "edit"}
                            onClick={() => markReviewDecision(suggestion.id, "edit")}
                          >
                            <RoleForgeIcon name="edit" size={12} />Needs edit
                          </button>
                        </div>
                      </article>
                    );
                  }) : (
                    <div className="empty-state">
                      <strong>Suggestions are waiting</strong>
                      <p>Run the workflow and generated change notes will appear here.</p>
                    </div>
                  )}
                  {warnings.length ? <div className="warning-list">{warnings.map((warning) => <span key={warning}>{warning}</span>)}</div> : null}
                </div>
                </details>
              </section>
              <div className="desk-fit-panel">
            {hasTailoredDraft && <FitGuide target={runTarget} before={result?.score_summary?.fit_before} after={score} missing={missingKeywords}
              matched={presentKeywords} issues={atsIssues.length} changed={review.modified} advice={gapEvidence[0]}/>}
            <div className="rf-studio-stats" data-compared={hasTailoredDraft && result?.score_summary?.fit_before != null && score != null}>
              {(!hasTailoredDraft || result?.score_summary?.fit_before == null || score == null) && <StudioMetric label="Fit score" value={score != null ? `${score}` : "—"} unit={score != null ? "/100" : undefined} detail={scoreDetail} progress={score} />}
              <StudioMetric label="ATS readability" value={atsScore != null ? `${atsScore}` : "—"} unit={atsScore != null ? "/100" : undefined} detail={atsDetail} progress={atsScore} />
              <StudioMetric label="Keyword match" value={keywordTotal ? `${presentKeywords.length}` : "—"} unit={keywordTotal ? `/${keywordTotal} matched` : undefined} detail={keywordDetail} progress={keywordTotal ? (presentKeywords.length / keywordTotal) * 100 : undefined} />
              <StudioMetric label="Read time" value={readSeconds ? `${readSeconds}` : "—"} unit={readSeconds ? "seconds" : undefined} detail={readSeconds ? "Estimated from word count" : "Generated after run"} />
            </div>

            <div className="rf-studio-grid two">
              <section className="studio-card">
                <div className="studio-card-head">
                  <div>
                    <div className="eyebrow">Job target</div>
                    <h2 className="panel-title" title={activeTitle}>{targetLabel}</h2>
                  </div>
                  <button className="btn btn-soft btn-sm" type="button" onClick={() => { const el = document.querySelector<HTMLDetailsElement>("details.desk-intake"); if (el) el.open=true; document.getElementById("target")?.scrollIntoView({ behavior:"smooth" }); }}><RoleForgeIcon name="edit" size={12} />Change</button>
                </div>
                <div className="studio-jd">
                  <div className="studio-jd-meta">
                    <span><RoleForgeIcon name="briefcase" size={12} />{normalizedCompanyUrl ? "Company context added" : "Company optional"}</span>
                    <span><RoleForgeIcon name="globe" size={12} />{inputMode === "url" ? "Public URL target" : "Pasted text target"}</span>
                    <span><RoleForgeIcon name="sparkle" size={12} />{tailoringMode} mode</span>
                  </div>
                  <p>{runTarget || activeTargetValue || "Add a job description or public posting URL to give RoleForge a role target."}</p>
                </div>
                {result && <KeywordMap key={reviewId} matched={presentKeywords} missing={missingKeywords}
                  target={runTarget || activeTargetValue} draft={result.tailored_text ?? ""} />}
                {gapEvidence.length ? (
                  <div className="kw-section">
                    <div className="kw-label">Evidence to add <span className="kw-count">{gapEvidence.length}</span></div>
                    <div className="studio-evidence-list">
                      {gapEvidence.slice(0, 4).map((item) => <span key={`gap-${item}`}>{item}</span>)}
                    </div>
                  </div>
                ) : null}
              </section>

              <section id="ats" aria-labelledby="readability-title">
                <header>
                  <h2 id="readability-title">ATS readability</h2>
                  {atsScore != null && <span>{atsScore}<small>/100</small></span>}
                </header>
                {atsScore != null && <meter className="ats-meter" aria-label="ATS readability" min={0} max={100} value={atsScore}/>}
                <p className="ats-explanation">This checks headings, contact details and text formatting. Job fit measures keyword overlap. Neither predicts a hiring decision.</p>
                {review.modified && <p className="ats-explanation">These results reflect the generated draft before your edits.</p>}
                {atsIssues.length ? (
                  <ul className="parser-notes">
                    {atsIssues.map((issue, index) => (
                      <li key={`${issue.issue}-${index}`}>
                        <strong>{issue.issue}</strong>
                        <small>{issue.severity?.toLowerCase() === "high" ? "Fix first" : "Review"}</small>
                        {issue.fix && <p>{issue.fix}</p>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="parser-result">
                    {hasParserReport && <RoleForgeIcon name="check" size={18} />}
                    <div>
                      <strong>{!result ? "Waiting for a tailored resume" : hasParserReport ? "No readability issues detected" : "Readability report unavailable"}</strong>
                      <p>{result ? "Check the exported document for formatting and accuracy before applying." : "Tailor your resume to check how a parser reads it."}</p>
                    </div>
                  </div>
                )}
              </section>
            </div>

              </div>
            <section className="studio-card" id="assets">
              <div className="studio-card-head">
                <div>
                  <h2 className="panel-title">Application materials</h2>
                </div>
                {assetCopyState ? <span className="copy-state generated-copy-state" role="status">{assetCopyState}</span> : null}
              </div>
              <div className={`generated-grid rf-generated-grid${coverRailActive ? " focus-cover" : interviewRailActive ? " focus-interview" : ""}`}>
                <article className={`generated-card ${coverRailActive ? "active" : ""}${coverLetterText ? " filled" : ""}`} id="cover-letter">
                  <div className="generated-head"><RoleForgeIcon name="mail" size={14} /> Cover letter{coverLetterWordCount > 0 && <small>{coverLetterWordCount} words</small>}</div>
                  <div
                    className={`generated-body${coverLetterText ? " generated-scroll" : ""}`}
                    id="generated-cover-letter-copy"
                  >
                    {coverLetterText || "After tailoring, the generated cover letter will appear here for review."}
                  </div>
                  <div className="suggestion-actions">
                    {coverLetterText ? (
                      <>
                        <button className="btn btn-soft btn-sm" type="button" onClick={() => openGeneratedAsset("cover")}><RoleForgeIcon name="edit" size={12} />Open</button>
                        <button className="btn btn-soft btn-sm" type="button" onClick={() => copyCoverLetter(coverLetterText)}><RoleForgeIcon name="copy" size={12} />Copy letter</button>
                      </>
                    ) : (
                      <span className="generated-action-note">Ready after tailoring</span>
                    )}
                  </div>
                </article>
                <article className={`generated-card ${interviewRailActive ? "active" : ""}${interviewPrep.length ? " filled" : ""}`} id="interview-prep">
                  <div className="generated-head"><RoleForgeIcon name="briefcase" size={14} /> Interview prep{interviewQuestionCount > 0 && <small>{interviewQuestionCount} {interviewQuestionCount === 1 ? "question" : "questions"}</small>}</div>
                  {interviewPrep.length > 0 && <small className="prep-retention" id="prep-retention">Answers stay in this session. Use Copy prep before leaving or switching projects.</small>}
                  {interviewPrep.length ? (
                    <ul className="generated-list" id="generated-interview-prep-copy">
                      {practiceQuestions(interviewPrep, sourcePreviewText).map(({ question, evidence, notes, outline, followUps, prompt }, index) => {
                        const answer = answers[index] ?? "";
                        const count = wordCount(answer);
                        return (
                          <li key={`${question}-${index}`}>
                            <details>
                              <summary>
                                <span className="practice-number" aria-hidden="true">{index + 1}</span>
                                <span>{question || `Practice question ${index + 1}`}{count > 0 && <small className="answer-started">Answer drafted</small>}</span>
                                <RoleForgeIcon name="plus" size={16} />
                              </summary>
                              <div className="practice-body">
                                {evidence && <div><strong>From your resume</strong><p>{evidence}</p></div>}
                                {notes.length > 0 && <div><strong>Talking points</strong>{notes.map((note, i) => <p key={i}>{note}</p>)}</div>}
                                <div className="answer-space">
                                  <label htmlFor={`answer-${index}`}><strong>Practice answer</strong></label>
                                  <p id={`cue-${index}`}>{prompt}</p>
                                  <textarea id={`answer-${index}`} aria-label={`Your answer to question ${index + 1}`}
                                    aria-describedby={`cue-${index} prep-retention`} value={answer} rows={4}
                                    placeholder="Try saying it in your own words…"
                                    onChange={(event) => {
                                      const value = event.currentTarget.value;
                                      setManualPrep("");
                                      setAnswers(current => {
                                        const next = current.slice();
                                        next[index] = value;
                                        return next;
                                      });
                                    }}/>
                                  <div className="answer-tools">
                                    <small>{count} {count === 1 ? "word" : "words"}{count > 0 && ` · about ${Math.ceil(count / 2)} sec aloud`}</small>
                                    {outline && !answer && <button type="button" onClick={() => {
                                      const next = answers.slice();
                                      next[index] = outline;
                                      setManualPrep("");
                                      setAnswers(next);
                                      const input = document.getElementById(`answer-${index}`) as HTMLTextAreaElement;
                                      input.focus();
                                      const slot = /\[[^\]]+\]/.exec(outline);
                                      if (slot) requestAnimationFrame(() => input.setSelectionRange(slot.index, slot.index + slot[0].length));
                                    }}>Use outline</button>}
                                  </div>
                                  {outline && !answer && <p className="answer-model">{outline}</p>}
                                  {answer.includes("[") && <small>Replace the brackets with details from your experience.</small>}
                                </div>
                                {followUps.length > 0 && <div><strong>Follow-up</strong>{followUps.map((line, i) => <p key={i}>{line}</p>)}</div>}
                              </div>
                            </details>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="generated-body">Interview prompts will appear here when preparation notes are ready.</div>
                  )}
                  <div className="suggestion-actions">
                    {interviewPrep.length ? (
                      <>
                        {!interviewRailActive && <button className="btn btn-soft btn-sm" type="button" onClick={() => openGeneratedAsset("interview")}><RoleForgeIcon name="edit" size={12} />Open</button>}
                        <button className="btn btn-soft btn-sm" type="button" onClick={() => void copyInterviewPrep()}><RoleForgeIcon name="copy" size={12} />{assetCopyState === "Interview prep copied" ? "Copied" : "Copy prep"}</button>
                      </>
                    ) : (
                      <span className="generated-action-note">Ready after tailoring</span>
                    )}
                  </div>
                  {manualPrep && <label className="manual-prep">Copy the selected text
                    <textarea id="manual-prep" readOnly rows={5} value={manualPrep} onFocus={e => e.currentTarget.select()} />
                  </label>}
                </article>
              </div>
            </section>

              </div>
            </div>
            </>}
            {hasTailoredDraft && <details className="desk-intake"><summary>Resume and job inputs</summary>{intakePanel}</details>}

            {activeTab === "history" ? (
              <section className="studio-card studio-history-panel" id="history" ref={historySectionRef}>
                {signedIn && <details className="recover-local">
                  <summary>Recover an older browser draft</summary>
                  <p>In Studio, add the same complete resume and job posting or link. The resume must include your signed-in email. Return here to look for unsynced drafts on this device. No tailoring run is needed.</p>
                  <button type="button" className="ghost-button" onClick={recoverPreviousRun}
                    disabled={!sourcePreviewText.trim() || uploadMeta?.text_preview_truncated || !activeTargetValue.trim() || busy || historySyncState === "loading"}>Find matching drafts</button>
                </details>}
                {hasTailoredDraft && <button type="button" className="ghost-button back-review" onClick={() => {
                  selectTool("changes");
                  window.scrollTo({top: 0, behavior: "instant"});
                }}>Back to review</button>}
                <div className="studio-card-head">
                  <div>
                    {visibleHistoryGroups.length > 0 && <div className="eyebrow">{signedIn ? "Saved projects" : "Browser history"}</div>}
                    <h2 className="panel-title">
                      {visibleHistoryGroups.length
                        ? `${visibleHistoryGroups.length} project${visibleHistoryGroups.length === 1 ? "" : "s"}`
                        : signedIn
                          ? "Saved projects"
                          : "Recent runs"}
                    </h2>
                    <p className="history-sync-note" role="status" aria-live="polite">{historySyncMessage}</p>
                    {projectActionMessage ? <p className="history-action-note error" role="alert">{projectActionMessage}</p> : null}
                  </div>
                  <div className="history-panel-actions">
                    {showHistoryFilter ? (
                      <div className="history-filter-bar" role="tablist" aria-label="Saved project storage filter">
                        <button
                          className={activeHistoryFilter === "all" ? "active" : ""}
                          type="button"
                          role="tab"
                          aria-selected={activeHistoryFilter === "all"}
                          onClick={() => selectHistoryFilter("all")}
                        >
                          All <span>{historyGroups.length}</span>
                        </button>
                        {signedIn || accountHistoryGroups.length ? (
                          <button
                            className={activeHistoryFilter === "account" ? "active" : ""}
                            type="button"
                            role="tab"
                            aria-selected={activeHistoryFilter === "account"}
                            onClick={() => selectHistoryFilter("account")}
                          >
                            Account <span>{accountHistoryGroups.length}</span>
                          </button>
                        ) : null}
                        <button
                          className={activeHistoryFilter === "local" ? "active" : ""}
                          type="button"
                          role="tab"
                          aria-selected={activeHistoryFilter === "local"}
                          onClick={() => selectHistoryFilter("local")}
                        >
                          This browser <span>{localHistoryGroups.length}</span>
                        </button>
                      </div>
                    ) : null}
                    {signedIn ? (
                      <button className="btn btn-soft btn-sm" type="button" onClick={() => void refreshSavedRuns()} disabled={historySyncState === "loading"}>
                        Refresh
                      </button>
                    ) : null}
                    {signedIn && syncableLocalHistoryCount ? (
                      <button className="btn btn-soft btn-sm" type="button" onClick={() => void syncLocalHistoryToAccount()} disabled={historySyncState === "saving"}>
                        Save local <span>{syncableLocalHistoryCount}</span>
                      </button>
                    ) : null}
                    {clearHistoryTargetCount ? (
                      <button
                        className="btn btn-soft btn-sm"
                        type="button"
                        onClick={() => setConfirmingClearHistory(true)}
                      >
                        {clearHistoryLabel}
                      </button>
                    ) : null}
                  </div>
                </div>
                {confirmingClearHistory && clearHistoryTargetCount ? (
                  <div className="history-confirm-inline" role="alert">
                    <div>
                      <strong>Clear {clearHistoryRunLabel}?</strong>
                      <span>{clearHistoryDetail}</span>
                    </div>
                    <div>
                      <button className="btn btn-brand btn-sm" type="button" onClick={clearLocalHistory}>
                        Clear
                      </button>
                      <button className="btn btn-soft btn-sm" type="button" onClick={() => setConfirmingClearHistory(false)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
                {visibleHistoryGroups.length ? (
                  <div className={`history-overview ${showAccountHistorySummary ? "" : "compact"}`} aria-label="Saved project overview">
                    <div>
                      <strong>{visibleRunCount}</strong>
                      <span>{visibleRunCount === 1 ? "Run" : "Runs"}</span>
                    </div>
                    {showAccountHistorySummary ? (
                      <div>
                        <strong>{visibleAccountProjectCount}</strong>
                        <span>{visibleAccountProjectCount === 1 ? "Account project" : "Account projects"}</span>
                      </div>
                    ) : null}
                    <div>
                      <strong>{visibleRestoreReadyCount}</strong>
                      <span>Restore-ready</span>
                    </div>
                    <div>
                      <strong>{visibleDownloadReadyCount}</strong>
                      <span>Download-ready</span>
                    </div>
                  </div>
                ) : null}
                <div className={`history-content-grid${visibleSelectedHistoryItem && selectedHistoryGroup ? " has-detail" : ""}`}>
                  <div className="change-list panel-body history-project-list">
                    {visibleHistoryGroups.length ? visibleHistoryGroups.map((group) => {
                      const entry = group.latest;
                      const manageEntry = group.accountItem ?? entry;
                      const restorable = hasRestorableSnapshot(entry);
                      const primaryDownload = primaryHistoryDownloadFor(entry);
                      const availableDownloadCount = historyDownloadEntriesFor(entry).length;
                      const groupStatus = historyGroupStatus(group, accountStatus?.entitlement);
                      const canManageProject = Boolean(group.accountItem?.projectId && signedIn);
                      const isEditingProject = Boolean(canManageProject && editingProjectId === group.accountItem?.projectId);
                      const actionBusy = group.items.some((item) => projectActionId === item.id);
                      const selected = group.items.some((item) => selectedHistoryId === item.id);
                      const active = group.items.some((item) => restoredHistoryId === item.id);
                      const latestDownloadLabel = primaryDownload?.format.toUpperCase() ?? entry.downloadFormat?.toUpperCase() ?? "PDF";
                      const entryTemplateName = historyTemplateNameFor(entry);
                      const entryAssetSummary = historyGeneratedAssetSummary(entry);
                      const applicationStage = applicationStatusCopy(manageEntry.applicationStatus ?? entry.applicationStatus);
                      return (
                        <article className={`history-item${active ? " active" : ""}${selected ? " selected" : ""}`} key={group.key}>
                          <div className="history-item-main">
                            <div className="history-title-row">
                              {isEditingProject ? (
                                <label className="history-rename-field">
                                  <span className="sr-only">Saved project name</span>
                                  <input
                                    value={editingProjectTitle}
                                    onChange={(event) => setEditingProjectTitle(event.target.value)}
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") void submitProjectRename(manageEntry);
                                      if (event.key === "Escape") {
                                        setEditingProjectId(null);
                                        setEditingProjectTitle("");
                                      }
                                    }}
                                    autoFocus
                                  />
                                </label>
                              ) : (
                                <strong>{group.title}</strong>
                              )}
                              <small className={`history-sync-badge ${group.accountCount ? "account" : "local"}`}>{historyStorageLabel(group)}</small>
                              <small className={`history-sync-badge ${groupStatus.tone}`} title={groupStatus.detail}>
                                {groupStatus.label}
                              </small>
                              {canManageProject ? (
                                <small className={`history-sync-badge ${applicationStage.tone}`} title={applicationStage.detail}>
                                  {applicationStage.label}
                                </small>
                              ) : null}
                              {active ? <small className="history-sync-badge open">Open now</small> : null}
                            </div>
                            <p>{group.target}</p>
                            <div className="history-project-facts" aria-label="Project facts">
                              <span>
                                <strong>{group.items.length}</strong>
                                <small>{group.items.length === 1 ? "Version" : "Versions"}</small>
                              </span>
                              <span>
                                <strong>{group.bestScore}/100</strong>
                                <small>Best fit</small>
                              </span>
                              <span>
                                <strong>{formatHistoryTimestamp(entry.createdAt)}</strong>
                                <small>Latest run</small>
                              </span>
                            </div>
                            <div className="history-project-meta" aria-label="Project run summary" title={historyGroupSummary(group, accountStatus?.entitlement)}>
                              {entryAssetSummary ? <span>Application kit: {entryAssetSummary}</span> : null}
                              <span>{entry.mode} mode</span>
                              {entryTemplateName ? <span>{entryTemplateName} direction</span> : null}
                            </div>
                            {projectActionMessage && actionBusy ? <small className="history-action-note error" role="alert">{projectActionMessage}</small> : null}
                          </div>
                          <div className="history-actions">
                            {isEditingProject ? (
                              <>
                                <button className="btn btn-brand btn-sm" type="button" onClick={() => void submitProjectRename(manageEntry)} disabled={actionBusy || !editingProjectTitle.trim()}>
                                  Save
                                </button>
                                <button className="btn btn-soft btn-sm" type="button" onClick={() => { setEditingProjectId(null); setEditingProjectTitle(""); }} disabled={actionBusy}>
                                  Cancel
                                </button>
                              </>
                            ) : canManageProject ? (
                              <>
                                <div className="history-stage-controls" role="group" aria-label={`Project stage for ${group.title}`}>
                                  {APPLICATION_STATUS_OPTIONS.map((option) => {
                                    const stageSelected = applicationStage.status === option.status;
                                    return (
                                      <button
                                        className={stageSelected ? "active" : ""}
                                        type="button"
                                        key={`${manageEntry.projectId}-${option.status}`}
                                        onClick={() => void changeSavedProjectStatus(manageEntry, option.status)}
                                        disabled={actionBusy || stageSelected}
                                        title={option.detail}
                                        aria-pressed={stageSelected}
                                      >
                                        {option.label}
                                      </button>
                                    );
                                  })}
                                </div>
                                <button className="ghost-button history-action-manage" type="button" onClick={() => startRenameProject(manageEntry)} disabled={actionBusy}>
                                  Rename <RoleForgeIcon name="edit" size={14} />
                                </button>
                                {confirmingDeleteProjectId === manageEntry.projectId ? (
                                  <div className="history-confirm-actions" role="alert" aria-label={`Confirm deleting ${group.title}`}>
                                    <button className="ghost-button danger history-action-manage" type="button" onClick={() => void removeSavedProject(manageEntry)} disabled={actionBusy}>
                                      Confirm delete
                                    </button>
                                    <button className="ghost-button history-action-manage" type="button" onClick={() => setConfirmingDeleteProjectId(null)} disabled={actionBusy}>
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button className="ghost-button history-action-manage" type="button" onClick={() => setConfirmingDeleteProjectId(manageEntry.projectId ?? null)} disabled={actionBusy}>
                                    Delete <RoleForgeIcon name="x" size={14} />
                                  </button>
                                )}
                              </>
                            ) : null}
                            <button
                              className="ghost-button history-action-details"
                              type="button"
                              onClick={() => (selected ? closeHistoryDetails() : openHistoryDetails(entry))}
                              aria-pressed={selected}
                              aria-label={selected ? `Hide details for ${entry.filename}` : `Show details for ${entry.filename}`}
                            >
                              {selected ? "Hide" : "Details"} <RoleForgeIcon name="doc" size={14} />
                            </button>
                            <button
                              className="ghost-button history-action-restore"
                              type="button"
                              onClick={() => restoreHistoryItem(entry)}
                              disabled={!restorable}
                              title={restorable ? `Restore ${entry.filename} in the studio` : "This saved run only has a download link"}
                              aria-label={`Restore ${entry.filename} in the studio`}
                            >
                              Restore <RoleForgeIcon name="edit" size={14} />
                            </button>
                            {primaryDownload ? (
                              <button type="button" className="ghost-button history-action-download" onClick={() => void downloadHistoryFile(entry, primaryDownload)} disabled={fetchingHistoryFile || Boolean(historyExportRequest)} aria-label={`Download ${latestDownloadLabel} for ${entry.filename}`}>
                                <span className="history-download-prefix">Download </span>{latestDownloadLabel}{availableDownloadCount > 1 ? ` +${availableDownloadCount - 1}` : ""} <RoleForgeIcon name="download" size={14} />
                              </button>
                            ) : (
                              <button className="ghost-button history-action-download" type="button" disabled aria-label={`${latestDownloadLabel} download is not ready for ${entry.filename}`}><span className="history-download-prefix">Download </span>{latestDownloadLabel} <RoleForgeIcon name="download" size={14} /></button>
                            )}
                          </div>
                        </article>
                      );
                    }) : (
                      <div className="empty-state">
                        <strong>{historyEmptyTitle}</strong>
                        <p>{historyEmptyDetail}</p>
                        <button
                          className="btn btn-soft btn-sm empty-state-action"
                          type="button"
                          onClick={() => {
                            setActiveTab("score");
                            scrollToStudioEditor();
                          }}
                        >
                          Start a run
                        </button>
                      </div>
                    )}
                  </div>
                  {visibleSelectedHistoryItem && selectedHistoryGroup ? (
                    <aside className="history-detail-panel" aria-label="Saved project details" ref={historyDetailRef} tabIndex={-1}>
                      <div>
                        <div className="history-detail-heading">
                          <div>
                            <div className="eyebrow">Project detail</div>
                            <h3>{selectedHistoryGroup.title}</h3>
                          </div>
                          <button
                            className="ghost-button history-detail-close"
                            type="button"
                            onClick={closeHistoryDetails}
                            aria-label={`Close details for ${selectedHistoryGroup.title}`}
                          >
                            Close <RoleForgeIcon name="x" size={12} />
                          </button>
                        </div>
                        <p>{selectedHistoryGroup.target}</p>
                        <div className="history-detail-badges" aria-label="Selected project state">
                          {selectedHistoryStatus ? <span>{selectedHistoryStatus.label}</span> : null}
                          {selectedHistoryTemplateName ? <span>{selectedHistoryTemplateName} layout</span> : null}
                        </div>
                      </div>
                    <dl>
                      <div>
                        <dt>{selectedHistoryGroup.items.length === 1 ? "Run" : "Runs"}</dt>
                        <dd>{selectedHistoryGroup.items.length}</dd>
                      </div>
                      <div>
                        <dt>Storage</dt>
                        <dd>{historyStorageLabel(selectedHistoryGroup)}</dd>
                      </div>
                      <div>
                        <dt>Best score</dt>
                        <dd>{selectedHistoryGroup.bestScore}/100</dd>
                      </div>
                      <div>
                        <dt>Export</dt>
                        <dd>{selectedHistoryStatus?.detail ?? (selectedHistoryDownloadCount ? `${selectedHistoryDownloadCount} file${selectedHistoryDownloadCount === 1 ? "" : "s"} ready` : "Needs re-export")}</dd>
                      </div>
                      <div>
                        <dt>Stage</dt>
                        <dd>{selectedApplicationStage ? `${selectedApplicationStage.label}: ${selectedApplicationStage.detail}` : "Saved project"}</dd>
                      </div>
                      <div>
                        <dt>Application kit</dt>
                        <dd>{selectedHistoryAssetSummary || "Restore-ready runs will show cover letter and interview prep here."}</dd>
                      </div>
                    </dl>
                    <div className="history-selected-run">
                      <span>{selectedHistoryVersionLabel}</span>
                      <strong>{formatHistoryTimestamp(visibleSelectedHistoryItem.createdAt)}</strong>
                      <small>{visibleSelectedHistoryItem.score}/100 · {visibleSelectedHistoryItem.mode} · {historyStatusLabel(visibleSelectedHistoryItem, syncedHistoryIds)}</small>
                    </div>
                    <div className="history-detail-actions" aria-label="Selected saved run actions">
                      <button
                        className="btn btn-brand btn-sm"
                        type="button"
                        onClick={() => restoreHistoryItem(visibleSelectedHistoryItem)}
                        disabled={!selectedHistoryRestorable}
                        title={selectedHistoryRestorable ? `Restore ${visibleSelectedHistoryItem.filename} in the studio` : "This saved run only has a download link"}
                      >
                        Restore in studio <RoleForgeIcon name="edit" size={12} />
                      </button>
                      {selectedHistoryPrimaryDownload ? (
                        <button type="button" className="btn btn-soft btn-sm" onClick={() => void downloadHistoryFile(visibleSelectedHistoryItem, selectedHistoryPrimaryDownload)} disabled={fetchingHistoryFile || Boolean(historyExportRequest)}>
                          Download {selectedHistoryPrimaryDownloadLabel} <RoleForgeIcon name="download" size={12} />
                        </button>
                      ) : (
                        <button className="btn btn-soft btn-sm" type="button" disabled title={selectedHistoryActionCopy?.downloadFallbackTitle}>
                          {selectedHistoryActionCopy?.downloadFallbackLabel ?? `Download ${selectedHistoryPrimaryDownloadLabel}`} <RoleForgeIcon name="download" size={12} />
                        </button>
                      )}
                    </div>
                    {selectedHistoryAssetSummary ? (
                      <div className="history-application-kit" aria-label="Saved application kit">
                        <div>
                          <span className="eyebrow">Application kit</span>
                          <strong>{selectedHistoryAssetSummary}</strong>
                        </div>
                        <div>
                          {selectedHistoryAssetCounts.coverLetterWords ? (
                            <button
                              className="btn btn-soft btn-sm"
                              type="button"
                              onClick={() => restoreHistoryGeneratedAsset(visibleSelectedHistoryItem, "cover")}
                              disabled={!selectedHistoryRestorable}
                              title={selectedHistoryRestorable ? "Restore and open the saved cover letter" : "Restore data is not available for this run"}
                            >
                              Open cover letter <RoleForgeIcon name="mail" size={12} />
                            </button>
                          ) : null}
                          {selectedHistoryAssetCounts.interviewQuestions ? (
                            <button
                              className="btn btn-soft btn-sm"
                              type="button"
                              onClick={() => restoreHistoryGeneratedAsset(visibleSelectedHistoryItem, "interview")}
                              disabled={!selectedHistoryRestorable}
                              title={selectedHistoryRestorable ? "Restore and open saved interview prep" : "Restore data is not available for this run"}
                            >
                              Open interview prep <RoleForgeIcon name="briefcase" size={12} />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                    <div className="history-export-panel">
                      <div>
                        <span className="eyebrow">Export this run</span>
                        <strong>{selectedHistoryActionCopy?.exportHeading ?? "Create a fresh file from the saved tailored resume"}</strong>
                      </div>
                      <div className="history-export-actions" aria-label="Export selected saved run">
                        {exportFormats.map((format) => {
                          const label = format.format.toUpperCase();
                          const exporting = historyExportRequest?.id === visibleSelectedHistoryItem.id && historyExportRequest.format === format.format;
                          const locked = !format.enabled;
                          const blocked = !hasRestorableSnapshot(visibleSelectedHistoryItem);
                          const existingDownloadReady =
                            Boolean(historyDownloads(visibleSelectedHistoryItem)[format.format]) &&
                            exportFormatAllowed(format.format, accountStatus?.entitlement);
                          return (
                            <button
                              className={`btn btn-soft btn-sm ${format.enabled ? "" : "locked"}`}
                              type="button"
                              key={`history-export-${visibleSelectedHistoryItem.id}-${format.format}`}
                              onClick={() => void exportHistoryItem(visibleSelectedHistoryItem, format.format)}
                              disabled={blocked || Boolean(historyExportRequest)}
                              title={blocked ? selectedHistoryActionCopy?.blockedExportTitle : locked ? `${label} exports unlock with Premium` : `Export ${label}`}
                              aria-label={locked ? `${label} export requires Premium` : `Export ${label}`}
                            >
                              {locked ? <RoleForgeIcon name="lock" size={12} /> : null}
                              {exporting ? `Exporting ${label}` : locked ? `Premium ${label}` : existingDownloadReady ? `Refresh ${label}` : `Export ${label}`}
                            </button>
                          );
                        })}
                      </div>
                      {premiumExportRequested && !accountPremiumActive ? (
                        <div className="history-export-upgrade" role="status">
                          <span>{premiumExportRequested.label} is a Premium export.</span>
                          <Link href="/settings#billing">View plans</Link>
                        </div>
                      ) : null}
                    </div>
                    {visibleSelectedHistoryDownloads.length ? (
                      <div className="history-download-panel" aria-label="Ready downloads for selected run">
                        <span className="eyebrow">Ready downloads</span>
                        <div>
                          {visibleSelectedHistoryDownloads.map((download) => (
                            <button type="button" className="btn btn-soft btn-sm" onClick={() => void downloadHistoryFile(visibleSelectedHistoryItem, download)} disabled={fetchingHistoryFile || Boolean(historyExportRequest)} key={`selected-download-${download.format}`}>
                              Download {download.format.toUpperCase()} <RoleForgeIcon name="download" size={12} />
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    <div className="history-version-list" aria-label="Runs in this project">
                      {selectedHistoryVersions.map((entry, index) => {
                        const restorable = hasRestorableSnapshot(entry);
                        const versionLabel = historyVersionLabel(selectedHistoryGroup.items.length, index);
                        const entryDownloads = historyDownloadEntriesFor(entry);
                        const entryStatus = historyRunStatus(entry, accountStatus?.entitlement);
                        return (
                          <article className={selectedHistoryId === entry.id ? "selected" : ""} key={`detail-${entry.id}`}>
                            <button type="button" onClick={() => setSelectedHistoryId(entry.id)} aria-pressed={selectedHistoryId === entry.id}>
                              <strong>{versionLabel}</strong>
                              <span>{formatHistoryTimestamp(entry.createdAt)} · {entry.score}/100 · {entry.mode} · {historyStatusLabel(entry, syncedHistoryIds)}</span>
                            </button>
                            <div>
                              <button
                                className="btn btn-soft btn-sm"
                                type="button"
                                onClick={() => restoreHistoryItem(entry)}
                                disabled={!restorable}
                                title={restorable ? `Restore ${entry.filename} in the studio` : "This saved run only has a download link"}
                              >
                                Restore
                              </button>
                              {entryDownloads.length ? (
                                <span className="history-version-formats">
                                  {entryDownloads.map((download) => download.format.toUpperCase()).join(" / ")} ready
                                </span>
                              ) : (
                                <span className="history-version-formats muted">{entryStatus.label}</span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                      {hiddenHistoryVersionCount ? (
                        <button
                          className="history-version-more"
                          type="button"
                          onClick={() => setExpandedHistoryGroupKey(selectedHistoryGroup.key)}
                        >
                          Show {hiddenHistoryVersionCount} older run{hiddenHistoryVersionCount === 1 ? "" : "s"}
                        </button>
                      ) : selectedHistoryGroup.items.length > 5 ? (
                        <button
                          className="history-version-more"
                          type="button"
                          onClick={() => setExpandedHistoryGroupKey(null)}
                        >
                          Show latest 5 runs
                        </button>
                      ) : null}
                    </div>
                    </aside>
                  ) : null}
                </div>
              </section>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}

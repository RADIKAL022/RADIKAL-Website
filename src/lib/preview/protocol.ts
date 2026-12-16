import type { FieldTarget } from './match';

/**
 * Messages between the CMS editor (`public/admin/preview.js`) and the live preview page
 * (`/cms-preview`). Both sides are on the same origin and check `event.origin`, so no other
 * site can drive the preview. Keep the `type` strings in sync with `preview.js` (plain script).
 */

/** Preview → editor: the preview page is ready to receive data. */
export interface PreviewReadyMessage {
  type: 'radikal:preview-ready';
}

/** What the entry being edited is: a whole page, or the shared site, shop or Our Voice data. */
export type PreviewKind = 'page' | 'site' | 'shop' | 'voice';

/** Editor → preview: the entry being edited, plus blob URLs of pictures not yet saved. */
export interface PreviewDataMessage {
  type: 'radikal:preview-data';
  /** Defaults to 'page'. The other kinds are shown inside a real page (see `?base=` in the URL). */
  kind?: PreviewKind;
  page: unknown;
  /** `/images/x.jpg` → `blob:...` for pictures uploaded in this editing session. */
  assets: Record<string, string>;
}

/** Editor → preview: highlight and scroll to a section (the editor focused its fields). */
export interface PreviewFocusMessage {
  type: 'radikal:preview-focus';
  index: number;
  /** The focused field's text value, so the preview can outline the exact element. */
  field?: { kind: 'text'; value: string };
}

/** Editor → preview: switch between clicking fields and reading the page without edit overlays. */
export interface PreviewModeMessage {
  type: 'radikal:preview-mode';
  mode: 'editing' | 'reading';
}

/** Preview → editor: the editor should open the fields of this section. */
export interface EditSectionMessage {
  type: 'radikal:edit-section';
  index: number;
}

/** Preview → editor: open and focus one field (a clicked heading, paragraph, button, picture). */
export interface EditFieldMessage {
  type: 'radikal:edit-field';
  index: number;
  field: FieldTarget;
}

/** Preview → editor: open one of the page-level fields (page name, search result, share picture). */
export interface EditPageFieldMessage {
  type: 'radikal:edit-page-field';
  field: 'title' | 'seo.title' | 'seo.description' | 'seo.image' | 'seo.noindex';
}

export interface PreviewIssue {
  path: string[];
  message: string;
}

/** Preview → editor: validation issues on the current draft so the editor can highlight them. */
export interface PreviewIssuesMessage {
  type: 'radikal:preview-issues';
  issues: PreviewIssue[];
}

/** Preview → editor: jump to and focus the field for a clicked validation issue. */
export interface EditIssueMessage {
  type: 'radikal:edit-issue';
  path: string[];
}

export type EditorToPreview = PreviewDataMessage | PreviewFocusMessage | PreviewModeMessage;

/** Narrowing for messages the preview accepts. */
export function isEditorMessage(data: unknown): data is EditorToPreview {
  if (typeof data !== 'object' || data === null || !('type' in data)) return false;
  if (data.type === 'radikal:preview-mode') {
    return 'mode' in data && (data.mode === 'editing' || data.mode === 'reading');
  }
  return data.type === 'radikal:preview-data' || data.type === 'radikal:preview-focus';
}

import type { EnDict } from '../../i18n/index.ts';
import type { bn } from './primitives.bn.ts';

// Proposed English (tracked suggestion for BRAC, M4).
export const en: EnDict<typeof bn> = {
  'button.loading': 'Sending…',
  'link.newTab': ' (opens in a new tab)',

  'field.required': 'Required',
  'field.optional': 'Optional',
  'field.counter': '{n} / {max}',
  'field.remaining': '{n} characters left',
  'field.over': '{n} characters over',
  'field.readonlyNote': 'From your BRAC account',
  'field.error.required': 'Fill in this field',
  'field.error.tooShort': 'Write at least {n} characters',
  'field.error.tooLong': 'Keep it within {n} characters',
  'field.error.url': 'Enter a full link, e.g. https://…',
  'field.error.consent': 'Confirm consent before sending',
  'summary.title': 'Fix {n} fields',
  'summary.titleOne': 'Fix {n} field',

  'status.draft': 'Draft',
  'status.submitted': 'Awaiting review',
  'status.in_review': 'Awaiting review',
  'status.returned': 'Returned for changes',
  'status.approved': 'Published',
  'status.rejected': 'Rejected',
  'status.withdrawn': 'Withdrawn',
  'status.overdue': 'Overdue',

  'upload.label': 'Upload media (photos/files)',
  'upload.hint': 'Up to 5 files, each up to 10 MB; JPG, PNG, WebP, PDF',
  'upload.add': 'Add photos or files',
  'upload.queued': 'Waiting',
  'upload.resizing': 'Resizing…',
  'upload.uploading': 'Uploading {pct}%',
  'upload.done': 'Uploaded',
  'upload.tooLarge': 'The file is over 10 MB',
  'upload.badType': "This file type isn't accepted",
  'upload.network': 'Network problem',
  'upload.retry': 'Try again',
  'upload.cancel': 'Cancel',
  'upload.remove': 'Remove',
  'upload.waitToSend': 'You can send once the uploads finish',

  'stepper.label': 'Step {n} of {total}',
  'stepper.back': 'Previous step',
  'stepper.done': 'done',
  'stepper.list': 'Steps',

  'layers.button': 'Layers',
  'layers.buttonLabel': 'Map layers',
};

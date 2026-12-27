import {
  Children,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useLang } from '../../i18n/index.ts';
import { Button } from '../Button/index.ts';
import { cx } from '../cx.ts';
import { FieldError, FieldMarker } from '../FormField/index.ts';
import { AlertMark, Glyph } from '../icons/index.ts';
import { IconButton } from '../IconButton/index.ts';
import { t } from '../strings/primitives.ts';
import { TextButton } from '../TextLink/index.ts';
import styles from './FileUploader.module.css';

export interface FileUploaderProps {
  /** Files the user picked (the input is reset after each pick, so the same file can return). */
  onFiles: (files: File[]) => void;
  /** Default "মিডিয়া আপলোড (ছবি/ফাইল)". */
  label?: ReactNode;
  /** Default "সর্বোচ্চ ৫টি ফাইল, প্রতিটি ১০ MB পর্যন্ত; JPG, PNG, WebP, PDF". */
  hint?: ReactNode;
  /** Marker after the label. Default false ("ঐচ্ছিক"). */
  required?: boolean;
  /** Default "ছবি বা ফাইল যোগ করুন". */
  buttonLabel?: ReactNode;
  /** The `accept` list. Default the §4.38 types. */
  accept?: string;
  multiple?: boolean;
  /**
   * `aria-disabled` on the add button (e.g. 5 files reached); put the reason in `hint`.
   * Clicks are swallowed, the picker doesn't open.
   */
  disabled?: boolean;
  /** A group-level error, e.g. too many files. */
  error?: ReactNode;
  /** The add button, for returning focus after a row is removed. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** `<UploadItem>` rows; the list renders only when there are any. */
  children?: ReactNode;
  className?: string | undefined;
}

const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf';

/**
 * Uploader (DESIGN-SPEC §4.38): a labelled group with the full-width secondary "add" button
 * (G:upload) that opens a visually hidden file input, then the UploadItem list. Pure UI: the
 * feature owns queueing, resizing, upload and limits.
 */
export function FileUploader({
  onFiles,
  label,
  hint,
  required = false,
  buttonLabel,
  accept = ACCEPT,
  multiple = true,
  disabled = false,
  error,
  buttonRef,
  children,
  className,
}: FileUploaderProps) {
  useLang();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = `${id}-l`;
  const hintId = `${id}-h`;
  const errId = `${id}-e`;
  const describedBy = cx(hintId, error ? errId : null);
  const hasItems = Children.count(children) > 0;

  const picked = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length) onFiles(files);
  };

  return (
    <div role="group" aria-labelledby={labelId} className={cx(styles.uploader, className)}>
      <p id={labelId} className={styles.label}>
        {label ?? t('upload.label')}
        <FieldMarker required={required} />
      </p>
      <p id={hintId} className={cx('meta', styles.hint)}>
        {hint ?? t('upload.hint')}
      </p>
      <input
        ref={inputRef}
        type="file"
        className="vh"
        tabIndex={-1}
        aria-hidden="true"
        accept={accept}
        multiple={multiple}
        onChange={picked}
      />
      <Button
        ref={buttonRef}
        variant="secondary"
        full
        icon="upload"
        disabled={disabled}
        aria-describedby={describedBy}
        className={styles.add}
        onClick={() => inputRef.current?.click()}
      >
        {buttonLabel ?? t('upload.add')}
      </Button>
      {error ? <FieldError id={errId}>{error}</FieldError> : null}
      {hasItems ? <ul className={styles.list}>{children}</ul> : null}
    </div>
  );
}

export type UploadState = 'queued' | 'resizing' | 'uploading' | 'done' | 'failed';
export type UploadFailure = 'tooLarge' | 'badType' | 'network';

export interface UploadItemProps {
  /** The file name; long names ellipsize in the middle, keeping the extension. */
  name: string;
  state: UploadState;
  /** 0–100 while uploading. */
  progress?: number | undefined;
  /** Why it failed: "ফাইলটি ১০ MB-এর বেশি" / "এই ধরনের ফাইল নেওয়া যায় না" / "নেটওয়ার্ক সমস্যা". */
  failure?: UploadFailure | undefined;
  /** Overrides the status text (e.g. a server message). */
  message?: ReactNode;
  /** After "আপলোড হয়েছে", e.g. "১.২ MB". */
  detail?: ReactNode;
  /** A thumbnail URL (object URL of the resized image). */
  thumbnail?: string | undefined;
  /** No thumbnail: an image shows the placeholder square, a file the G:file tile. */
  kind?: 'image' | 'file';
  /** Shows "আবার চেষ্টা করুন" when failed. */
  onRetry?: (() => void) | undefined;
  /**
   * Called after the row's 160ms fade (or at once under Lite). The feature then drops the item
   * and should move focus (the next row's button, or the uploader's add button).
   */
  onRemove: () => void;
}

const TAIL = 8; // characters kept after the middle ellipsis (extension + a few)
const LEAVE_FALLBACK_MS = 300;

/**
 * UploadItem (DESIGN-SPEC §4.38): 72px row, 48px thumb, name (middle ellipsis), status line
 * (check / alert mark 16), a 4px progressbar while uploading (scaleX fill, no transition),
 * retry text button on failure and a 44px ghost close ("বাতিল করুন" while in progress, "সরান"
 * after). The end states are announced through a polite status region.
 */
export function UploadItem({
  name,
  state,
  progress = 0,
  failure = 'network',
  message,
  detail,
  thumbnail,
  kind = 'image',
  onRetry,
  onRemove,
}: UploadItemProps) {
  useLang();
  const id = useId();
  const nameId = `${id}-n`;
  const [leaving, setLeaving] = useState(false);
  const removed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  const busy = state === 'queued' || state === 'resizing' || state === 'uploading';

  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = () => {
    if (removed.current) return;
    removed.current = true;
    clearTimeout(timer.current);
    onRemove();
  };
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    timer.current = setTimeout(finish, LEAVE_FALLBACK_MS);
  };

  const status: ReactNode =
    message ??
    {
      queued: t('upload.queued'),
      resizing: t('upload.resizing'),
      uploading: t('upload.uploading', { pct }),
      done: t('upload.done'),
      failed: t(`upload.${failure}`),
    }[state];

  const split = name.length > TAIL + 4;
  const head = split ? name.slice(0, -TAIL) : name;
  const tail = split ? name.slice(-TAIL) : '';

  return (
    <li
      className={cx(styles.item, leaving && styles.leaving)}
      onTransitionEnd={(e) => {
        if (leaving && e.target === e.currentTarget) finish();
      }}
    >
      {thumbnail ? (
        <img className={styles.thumb} src={thumbnail} alt="" width={48} height={48} />
      ) : kind === 'file' ? (
        <span aria-hidden="true" className={cx(styles.thumb, styles.fileTile)}>
          <Glyph name="file" />
        </span>
      ) : (
        <span aria-hidden="true" className={cx(styles.thumb, styles.placeholder)} />
      )}
      <span className={styles.body}>
        <span id={nameId} className={styles.name}>
          <span className={styles.head}>{head}</span>
          {tail ? <span className={styles.tail}>{tail}</span> : null}
        </span>
        <span className={cx('lbl', styles.status, state === 'done' && styles.statusDone)}>
          {state === 'failed' ? <AlertMark size={16} /> : null}
          {state === 'done' ? <Glyph name="check" size={16} /> : null}
          <span>
            {status}
            {state === 'done' && detail ? <> · {detail}</> : null}
          </span>
        </span>
        {state === 'uploading' ? (
          <span
            role="progressbar"
            aria-labelledby={nameId}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className={styles.bar}
          >
            <span className={styles.fill} style={{ transform: `scaleX(${pct / 100})` }} />
          </span>
        ) : null}
        {state === 'failed' && onRetry ? (
          <TextButton className={styles.retry} aria-describedby={nameId} onClick={onRetry}>
            {t('upload.retry')}
          </TextButton>
        ) : null}
        <span role="status" className="vh">
          {state === 'done' || state === 'failed' ? (
            <>
              {name}: {status}
            </>
          ) : null}
        </span>
      </span>
      <IconButton
        icon="close"
        iconSize={20}
        label={busy ? t('upload.cancel') : t('upload.remove')}
        aria-describedby={nameId}
        onClick={leave}
      />
    </li>
  );
}

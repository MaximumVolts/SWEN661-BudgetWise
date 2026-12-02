import { type FormEvent, type InputHTMLAttributes, type ReactNode, useEffect, useId, useRef } from 'react';
import { isoDate, parseIsoDate } from '../../../src/utils/calendar';
import { Icon } from './Icon';

/**
 * Form controls. What's valid is always the services' decision (they reject a submission with
 * per-field messages); these show the messages next to their fields, tie them to the field for
 * screen readers (aria-invalid / aria-describedby), and pick the right keyboard on phones.
 */

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

function FieldShell({ id, label, error, hint, children }: FieldShellProps) {
  return (
    <div className={error ? 'field field--error' : 'field'}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field__error">
          <Icon name="error-outline" size={16} />
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: string) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'> {
  label: string;
  value: string;
  onChange(value: string): void;
  error?: string;
  hint?: string;
  /** Text before the value inside the box (e.g. "$"). */
  prefix?: string;
  /** The field name services use for errors; also the input's name (and how the form finds it to focus). */
  name: string;
}

export function TextField({ label, value, onChange, error, hint, prefix, name, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <div className="field__box">
        {prefix && (
          <span className="field__prefix" aria-hidden>
            {prefix}
          </span>
        )}
        <input
          id={id}
          name={name}
          className="field__input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          {...input}
        />
      </div>
    </FieldShell>
  );
}

/** An amount of money: a decimal keypad on phones and a "$" in front. */
export function MoneyField(props: Omit<TextFieldProps, 'prefix' | 'inputMode'>) {
  return <TextField inputMode="decimal" autoComplete="off" prefix="$" placeholder="0.00" {...props} />;
}

interface DateFieldProps {
  label: string;
  name: string;
  value?: Date;
  onChange(value: Date | undefined): void;
  /** Earliest date allowed (the services also check). */
  min?: Date;
  error?: string;
  hint?: string;
  disabled?: boolean;
}

/** A date, with the browser's own date picker (and keyboard entry). */
export function DateField({ label, name, value, onChange, min, error, hint, disabled }: DateFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <div className="field__box">
        <input
          id={id}
          name={name}
          type="date"
          className="field__input"
          value={value ? isoDate(value) : ''}
          min={min ? isoDate(min) : undefined}
          onChange={(e) => onChange(parseIsoDate(e.target.value))}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          disabled={disabled}
        />
      </div>
    </FieldShell>
  );
}

interface SelectFieldProps {
  label: string;
  name: string;
  value?: string;
  options: { id: string; label: string }[];
  onChange(id: string): void;
  /** Shown first while nothing is chosen. */
  placeholder?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
}

/** One choice from a list, with the platform's own picker (a wheel on iOS, a sheet on Android). */
export function SelectField({ label, name, value, options, onChange, placeholder, error, hint, disabled }: SelectFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <div className="field__box field__box--select">
        <select
          id={id}
          name={name}
          className="field__input"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          disabled={disabled}
        >
          {placeholder !== undefined && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="expand-more" className="field__chevron" />
      </div>
    </FieldShell>
  );
}

/** An on / off setting, as a switch (role="switch") with its label and description. */
export function Switch({ label, description, checked, onChange, disabled }: { label: string; description?: string; checked: boolean; onChange(value: boolean): void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="switch-row">
      <div className="switch-row__text">
        <span id={`${id}-label`} className="switch-row__label">
          {label}
        </span>
        {description && (
          <span id={`${id}-desc`} className="switch-row__desc">
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
        className="switch"
        onClick={() => onChange(!checked)}
        disabled={disabled}
      >
        <span className="switch__thumb" />
      </button>
    </div>
  );
}

/** A checkbox with its label (the whole row can be clicked or tapped). */
export function Checkbox({ label, checked, onChange, disabled }: { label: ReactNode; checked: boolean; onChange(value: boolean): void; disabled?: boolean }) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
      <span>{label}</span>
    </label>
  );
}

interface FormProps {
  /** Runs on submit (Enter in a field, or the submit button); the page's controller does the work. */
  onSubmit(): unknown;
  /** The services' messages, by field name. */
  errors: Record<string, string>;
  /** What the form is, for screen readers. */
  label: string;
  children: ReactNode;
  className?: string;
}

/**
 * A form: submits with Enter, and when the services send back errors it lists them at the top and
 * moves focus to the first field that has one, so a keyboard or screen reader user goes straight
 * there (WCAG 3.3.1).
 */
export function Form({ onSubmit, errors, label, children, className }: FormProps) {
  const ref = useRef<HTMLFormElement>(null);
  const names = Object.keys(errors);
  const key = names.join('|');
  useEffect(() => {
    if (!key) return;
    const form = ref.current;
    const first = key.split('|').map((n) => form?.querySelector<HTMLElement>(`[name="${CSS.escape(n)}"]`)).find(Boolean);
    first?.focus();
  }, [key]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSubmit();
  };
  return (
    <form ref={ref} className={className ? `form ${className}` : 'form'} onSubmit={submit} noValidate aria-label={label}>
      {names.length > 1 && (
        // Shown, not announced: the notice at the top already says it (useFormSubmit).
        <div className="form__summary">
          <Icon name="error-outline" size={20} />
          <span>Please fix the {names.length} highlighted fields.</span>
        </div>
      )}
      {children}
    </form>
  );
}

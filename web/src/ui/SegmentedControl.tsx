import { useId } from 'react';

interface SegmentedControlProps {
  /** What's being chosen, for screen readers ("Period", "Scenario"). */
  label: string;
  options: string[];
  selected: number;
  onSelect(index: number): void;
  /** Stretch to fill the row (phones). */
  block?: boolean;
}

/**
 * One choice of a few, side by side (Month / 3 months / Year). Built on radio buttons, so the
 * arrow keys move between options and screen readers say "2 of 3".
 */
export function SegmentedControl({ label, options, selected, onSelect, block }: SegmentedControlProps) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={block ? 'segmented segmented--block' : 'segmented'}>
      {options.map((option, i) => (
        <label key={option} className={i === selected ? 'segmented__option is-selected' : 'segmented__option'}>
          <input type="radio" name={name} checked={i === selected} onChange={() => onSelect(i)} />
          <span>{option}</span>
        </label>
      ))}
    </div>
  );
}

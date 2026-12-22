import { useId } from "react";

type ChoiceProps<T extends string> = {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean;
  className?: string;
};

/** One of a few options, side by side. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  hideLabel = false,
  className = "",
}: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className={hideLabel ? "sr-only" : "field-label"}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, text]) => (
          <label
            key={option}
            className={`chip relative cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${option === value ? "chip-on" : ""}`}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              onChange={() => onChange(option)}
              className="absolute inset-0 cursor-pointer appearance-none opacity-0"
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

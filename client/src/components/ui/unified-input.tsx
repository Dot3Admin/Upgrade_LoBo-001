import { forwardRef, useEffect, useRef, type TextareaHTMLAttributes, type InputHTMLAttributes } from "react";

const STYLE = {
  base: [
    "w-full text-sm font-normal",
    "bg-[#F7F7F8] text-[#1A1A1A]",
    "placeholder:text-[#1A1A1A]/40",
    "border border-[#E0E0E0]",
    "rounded-2xl",
    "px-4 py-3",
    "outline-none",
    "transition-shadow duration-150",
  ].join(" "),
  focus: "focus:border-[#B56BFF] focus:shadow-[0_0_0_3px_rgba(181,107,255,0.18)]",
  disabled: "disabled:bg-[#EFEFEF] disabled:text-[#1A1A1A]/40 disabled:cursor-not-allowed",
  readOnly: "read-only:bg-[#EFEFEF] read-only:text-[#1A1A1A]/60",
} as const;

const cls = `${STYLE.base} ${STYLE.focus} ${STYLE.disabled} ${STYLE.readOnly}`;

type SharedProps = {
  fieldId?: string;
  label?: string;
  helperText?: string;
  error?: string;
  rightAddon?: React.ReactNode;
};

type SingleProps = SharedProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
    multiline?: false;
  };

type MultiProps = SharedProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
    multiline: true;
    autoGrow?: boolean;
  };

type UnifiedInputProps = SingleProps | MultiProps;

export const UnifiedInput = forwardRef<
  HTMLInputElement | HTMLTextAreaElement,
  UnifiedInputProps
>((props, ref) => {
  const {
    fieldId,
    label,
    helperText,
    error,
    rightAddon,
    className: extraCls,
    ...rest
  } = props;

  const variant = props.multiline ? "multi" : "single";
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current && import.meta.env.DEV) {
      mountedRef.current = true;
      console.log(`[UI] unified_input mounted field=${fieldId ?? "unknown"} variant=${variant}`);
    }
  }, [fieldId, variant]);

  const combinedCls = `${cls} ${extraCls ?? ""}`.trim();
  const inputId = fieldId ?? (rest as any).id as string | undefined;

  const wrapperCls = rightAddon ? "relative" : undefined;

  const labelEl = label ? (
    <label
      htmlFor={inputId}
      className="block text-xs font-medium text-[#8B82A8] mb-1.5"
    >
      {label}
    </label>
  ) : null;

  const helperEl =
    error ? (
      <p className="text-xs text-red-500 mt-1" data-testid={fieldId ? `text-error-${fieldId}` : undefined}>{error}</p>
    ) : helperText ? (
      <p className="text-xs text-[#8B82A8] mt-1">{helperText}</p>
    ) : null;

  if (props.multiline) {
    const { multiline: _, autoGrow, ...textareaRest } = rest as Omit<MultiProps, keyof SharedProps>;

    const handleAutoGrow = autoGrow
      ? (e: React.FormEvent<HTMLTextAreaElement>) => {
          const t = e.currentTarget;
          t.style.height = "auto";
          t.style.height = `${t.scrollHeight}px`;
          (textareaRest as any).onInput?.(e);
        }
      : (textareaRest as any).onInput;

    return (
      <div>
        {labelEl}
        <div className={wrapperCls}>
          <textarea
            ref={ref as React.Ref<HTMLTextAreaElement>}
            id={inputId}
            data-testid={fieldId}
            className={`${combinedCls} resize-none overflow-hidden`}
            onInput={handleAutoGrow}
            {...textareaRest}
          />
          {rightAddon && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {rightAddon}
            </div>
          )}
        </div>
        {helperEl}
      </div>
    );
  }

  const { multiline: _, ...inputRest } = rest as Omit<SingleProps, keyof SharedProps>;
  return (
    <div>
      {labelEl}
      <div className={wrapperCls}>
        <input
          ref={ref as React.Ref<HTMLInputElement>}
          id={inputId}
          data-testid={fieldId}
          className={combinedCls}
          {...inputRest}
        />
        {rightAddon && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {rightAddon}
          </div>
        )}
      </div>
      {helperEl}
    </div>
  );
});

UnifiedInput.displayName = "UnifiedInput";

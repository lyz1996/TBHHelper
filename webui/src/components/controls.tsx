import { useEffect, useRef, useState, type ReactNode } from "react";
import { Input, Label, ListBox, Select, Switch } from "@heroui/react";
import { cn } from "../lib/format";

export interface SelectOption {
  value: string;
  label: string;
}

export function SettingSwitch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  className,
}: {
  label: string;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("switch-row", className)}>
      <div className="min-w-0">
        <p className="text-[0.8rem] font-semibold text-white/82">{label}</p>
        {description && (
          <p className="mt-0.5 text-[0.68rem] leading-relaxed text-white/38">{description}</p>
        )}
      </div>
      <Switch
        aria-label={label}
        isSelected={checked}
        isDisabled={disabled}
        onChange={onChange}
        className="flex-none"
      >
        <Switch.Content>
          <Switch.Control className="!rounded-full">
            <Switch.Thumb className="!rounded-full" />
          </Switch.Control>
        </Switch.Content>
      </Switch>
    </div>
  );
}

export function SettingField({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("form-field", className)}>
      <span className="form-field__label">{label}</span>
      {children}
      {hint && <span className="text-[0.64rem] leading-relaxed text-white/34">{hint}</span>}
    </label>
  );
}

export function NumberInput({
  value,
  onChange,
  label,
  hint,
  min,
  max,
  step = 1,
  suffix,
  disabled = false,
  className,
}: {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const initial = useRef(true);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  useEffect(() => {
    if (initial.current) {
      initial.current = false;
    }
  }, []);

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    if (parsed !== value) onChange(parsed);
  };

  const field = (
    <div className="relative">
      <Input
        aria-label={label || "数值"}
        type="number"
        value={draft}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        className={cn("glass-control !h-10 w-full !text-[0.78rem] !font-semibold", suffix && "!pr-10")}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
          if (event.key === "Escape") {
            setDraft(String(value));
            event.currentTarget.blur();
          }
        }}
        onChange={(event) => setDraft(event.target.value)}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[0.65rem] font-medium text-white/32">
          {suffix}
        </span>
      )}
    </div>
  );

  if (!label) return field;
  return (
    <SettingField label={label} hint={hint} className={className}>
      {field}
    </SettingField>
  );
}

export function SelectField({
  value,
  options,
  onChange,
  label,
  placeholder = "请选择",
  className,
  compact = false,
  disabled = false,
}: {
  value: string;
  options: Array<string | SelectOption>;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const normalized = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  return (
    <Select
      className={cn("w-full", className)}
      selectedKey={value}
      onSelectionChange={(key) => {
        if (key !== null) onChange(String(key));
      }}
      placeholder={placeholder}
      isDisabled={disabled}
    >
      {label && (
        <Label className="form-field__label !text-[0.71rem] !font-semibold !text-white/57">
          {label}
        </Label>
      )}
      <Select.Trigger
        className={cn(
          "select__trigger !h-10 !min-h-10 !rounded-[14px] !px-3 !text-[0.76rem] !font-semibold",
          compact && "!h-9 !min-h-9 !text-[0.7rem]",
        )}
      >
        <Select.Value className="!text-white/85" />
        <Select.Indicator className="!text-white/35" />
      </Select.Trigger>
      <Select.Popover className="select__popover !p-1.5">
        <ListBox className="!gap-0.5">
          {normalized.map((option) => (
            <ListBox.Item
              key={option.value}
              id={option.value}
              textValue={option.label}
              className="!rounded-xl !px-2.5 !py-1.5 !text-[0.75rem] data-[focused=true]:!bg-white/[0.07]"
            >
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export function InlineSelect({
  value,
  options,
  onChange,
  label,
  compact = false,
  disabled = false,
}: {
  value: string;
  options: Array<string | SelectOption>;
  onChange: (value: string) => void;
  label: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const normalized = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  return (
    <Select
      aria-label={label}
      className="w-full"
      selectedKey={value}
      onSelectionChange={(key) => {
        if (key !== null) onChange(String(key));
      }}
      isDisabled={disabled}
    >
      <Select.Trigger
        className={cn(
          "select__trigger !h-10 !min-h-10 !rounded-[14px] !px-3 !text-[0.76rem] !font-semibold",
          compact && "!h-9 !min-h-9 !text-[0.7rem]",
        )}
      >
        <Select.Value className="!text-white/85" />
        <Select.Indicator className="!text-white/35" />
      </Select.Trigger>
      <Select.Popover className="select__popover !p-1.5">
        <ListBox className="!gap-0.5">
          {normalized.map((option) => (
            <ListBox.Item
              key={option.value}
              id={option.value}
              textValue={option.label}
              className="!rounded-xl !px-2.5 !py-1.5 !text-[0.75rem] data-[focused=true]:!bg-white/[0.07]"
            >
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export function SwitchOnly({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Switch
      aria-label={label}
      isSelected={checked}
      isDisabled={disabled}
      onChange={onChange}
      className="flex-none"
    >
      <Switch.Content>
        <Switch.Control className="!rounded-full">
          <Switch.Thumb className="!rounded-full" />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  );
}


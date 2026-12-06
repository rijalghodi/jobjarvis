export type Option = { value: string; label: string; hint?: string };

export const normalizeOptions = (options: Option[] | string[]): Option[] => {
  return options?.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
};

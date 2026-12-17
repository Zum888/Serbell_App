"use client";

import { useState } from "react";
import { CategoryMenu } from "@/components/category-menu";
import type { CategoryNode } from "@/lib/category-path";

export function CategoryField({
  tree,
  value,
  onChange,
  disabled = false,
  name,
  testId,
}: {
  tree: CategoryNode[];
  value: string;
  onChange?: (id: string) => void;
  disabled?: boolean;
  name?: string;
  testId?: string;
}) {
  const [selected, setSelected] = useState(value);
  return (
    <>
      {name ? <input type="hidden" name={name} value={selected} /> : null}
      <CategoryMenu
        tree={tree}
        value={selected}
        disabled={disabled}
        wide
        testId={testId}
        placeholder="Elegir categoría"
        onPick={(id) => {
          setSelected(id);
          onChange?.(id);
        }}
      />
    </>
  );
}

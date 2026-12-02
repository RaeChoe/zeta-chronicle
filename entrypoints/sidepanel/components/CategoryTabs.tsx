import { LayoutGrid, Clock, Users, Globe } from "lucide-react";

import type { FilterCategory } from "../types/note";

import styles from "../Workspace.module.css";

const categories = [
  {
    value: "전체",
    label: "전체",
    icon: LayoutGrid,
  },
  {
    value: "사건",
    label: "타임라인",
    icon: Clock,
  },
  {
    value: "인물",
    label: "인물 도감",
    icon: Users,
  },
  {
    value: "세계관",
    label: "세계관",
    icon: Globe,
  },
] as const;

interface CategoryTabsProps {
  value: FilterCategory;
  onChange: (value: FilterCategory) => void;
}

function CategoryTabs({ value, onChange }: CategoryTabsProps) {
  return (
    <nav className={styles.categoryTabs} aria-label="기록 카테고리">
      {categories.map(item => {
        const Icon = item.icon;

        return (
          <button
            key={item.value}
            type="button"
            className={styles.categoryTab}
            data-active={value === item.value}
            aria-pressed={value === item.value}
            onClick={() => onChange(item.value)}
          >
            <Icon size={18} />

            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default CategoryTabs;

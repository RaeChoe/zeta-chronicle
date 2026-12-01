import { NOTE_CATEGORIES } from "../types/note";
import type { FilterCategory } from "../types/note";
import styles from "../App.module.css";

const categories: FilterCategory[] = ["전체", ...NOTE_CATEGORIES];

interface CategoryTabsProps {
  value: FilterCategory;
  onChange: (value: FilterCategory) => void;
}

function CategoryTabs({ value, onChange }: CategoryTabsProps) {
  return (
    <nav className={styles.categories} aria-label="기록 카테고리">
      {categories.map(item => (
        <button
          key={item}
          className={`${styles.category} ${value === item ? styles.active : ""}`}
          aria-pressed={value === item}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
    </nav>
  );
}

export default CategoryTabs;

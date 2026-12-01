import { Search } from "lucide-react";
import styles from "../App.module.css";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className={styles.searchBox}>
      <Search size={18} />
      <input
        type="search"
        placeholder="기록을 검색해 보세요"
        aria-label="기록 검색"
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  );
}

export default SearchBar;

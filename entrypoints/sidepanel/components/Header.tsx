import { BookOpen, Settings } from "lucide-react";

import styles from "../App.module.css";
import headerStyles from "./Header.module.css";

interface HeaderProps {
  onSettingsClick?: () => void;
}

function Header({ onSettingsClick }: HeaderProps) {
  return (
    <header className={styles.header}>
      <BookOpen size={28} />

      <div className={headerStyles.brand}>
        <h1>Chronicle</h1>
        <p>나만의 스토리 도감</p>
      </div>

      {onSettingsClick && (
        <button
          type="button"
          className={headerStyles.settingsButton}
          onClick={onSettingsClick}
          aria-label="설정 열기"
          title="설정"
        >
          <Settings size={20} />
        </button>
      )}
    </header>
  );
}

export default Header;

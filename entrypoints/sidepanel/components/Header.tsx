import { BookOpen } from "lucide-react";
import styles from "../App.module.css";

function Header() {
  return (
    <header className={styles.header}>
      <BookOpen size={28} />
      <div>
        <h1>Chronicle</h1>
        <p>나만의 스토리 도감</p>
      </div>
    </header>
  );
}

export default Header;

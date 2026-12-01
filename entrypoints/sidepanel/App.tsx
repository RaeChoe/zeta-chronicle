import { useState } from "react";
import { BookOpen, Search, Plus } from "lucide-react";
import styles from "./App.module.css";

const categories = ["전체", "사건", "인물", "세계관"];

function App() {
  const [category, setCategory] = useState("전체");
  const [search, setSearch] = useState("");

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <BookOpen size={28} />
        <div>
          <h1>Chronicle</h1>
          <p>나만의 스토리 도감</p>
        </div>
      </header>

      <div className={styles.searchBox}>
        <Search size={18} />
        <input
          type="search"
          placeholder="기록을 검색해 보세요"
          aria-label="기록 검색"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <nav className={styles.categories} aria-label="기록 카테고리">
        {categories.map(item => (
          <button
            key={item}
            className={`${styles.category} ${category === item ? styles.active : ""}`}
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </nav>

      <p className={styles.count}>전체 기록 0개</p>

      <main className={styles.content}>
        <div className={styles.empty}>
          <BookOpen size={44} />
          <h2>아직 기록된 이야기가 없어요</h2>
          <p>
            소중한 장면과 등장인물을 기록하고
            <br />
            나만의 이야기를 만들어 보세요.
          </p>
        </div>
      </main>

      <footer className={styles.footer}>
        <button className={styles.addButton} disabled>
          <Plus size={20} />새 기록 작성
        </button>
      </footer>
    </div>
  );
}

export default App;

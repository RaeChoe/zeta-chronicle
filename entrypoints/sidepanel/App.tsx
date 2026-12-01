import { useState } from "react";
import { Plus } from "lucide-react";

import Header from "./components/Header";
import SearchBar from "./components/SearchBar";
import CategoryTabs from "./components/CategoryTabs";
import NoteList from "./components/NoteList";

import type { FilterCategory } from "./types/note";
import styles from "./App.module.css";

function App() {
  const [category, setCategory] = useState<FilterCategory>("전체");

  const [search, setSearch] = useState("");

  return (
    <div className={styles.container}>
      <Header />

      <SearchBar value={search} onChange={setSearch} />

      <CategoryTabs value={category} onChange={setCategory} />

      <p className={styles.count}>전체 기록 0개</p>

      <NoteList />

      <footer className={styles.footer}>
        <button className={styles.addButton} disabled>
          <Plus size={20} />새 기록 작성
        </button>
      </footer>
    </div>
  );
}

export default App;

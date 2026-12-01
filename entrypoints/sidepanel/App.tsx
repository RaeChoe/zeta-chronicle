import { useState } from "react";
import { Plus } from "lucide-react";

import Header from "./components/Header";
import SearchBar from "./components/SearchBar";
import CategoryTabs from "./components/CategoryTabs";
import NoteList from "./components/NoteList";
import NoteForm from "./components/NoteForm";
import ChatImport from "./components/ChatImport";

import { useLocalStorage } from "./hooks/useLocalStorage";
import { STORAGE_KEYS } from "../../utils/storage";

import type { Note, NoteFormData, FilterCategory } from "./types/note";

import styles from "./App.module.css";

function App() {
  const [category, setCategory] = useState<FilterCategory>("전체");

  const [search, setSearch] = useState("");
  const [isWriting, setIsWriting] = useState(false);

  // Chrome Storage 기반 기록 관리
  const {
    value: notes,
    setValue: setNotes,
    isLoaded: isNotesLoaded,
    loadFailed: notesLoadFailed,
    storageError: notesStorageError,
  } = useLocalStorage<Note[]>(STORAGE_KEYS.NOTES, []);

  // 기록 추가
  const handleAddNote = (data: NoteFormData) => {
    if (!isNotesLoaded || notesLoadFailed) return;

    const now = Date.now();

    const newNote: Note = {
      id: crypto.randomUUID(),
      chatId: "",
      category: data.category,
      title: data.title,
      content: data.content,
      sourceText: "",
      createdAt: now,
      updatedAt: now,
    };

    setNotes(prev => [newNote, ...prev]);

    setCategory("전체");
    setSearch("");
    setIsWriting(false);
  };

  // 카테고리 및 검색어 필터링
  const filteredNotes = notes.filter(note => {
    const matchesCategory = category === "전체" || note.category === category;

    const keyword = search.trim().toLowerCase();

    const matchesSearch =
      note.title.toLowerCase().includes(keyword) || note.content.toLowerCase().includes(keyword);

    return matchesCategory && matchesSearch;
  });

  // 저장된 기록 로딩 화면
  if (!isNotesLoaded) {
    return (
      <div className={styles.container}>
        <Header />

        <p className={styles.loading}>저장된 기록을 불러오는 중...</p>
      </div>
    );
  }

  // 기록 작성 화면
  if (isWriting) {
    return (
      <div className={styles.container}>
        <NoteForm onSave={handleAddNote} onCancel={() => setIsWriting(false)} />
      </div>
    );
  }

  // 기록 목록 화면
  return (
    <div className={styles.container}>
      <Header />

      {notesStorageError && (
        <p className={styles.storageError} role="alert">
          {notesStorageError}
        </p>
      )}

      <ChatImport />

      <SearchBar value={search} onChange={setSearch} />

      <CategoryTabs value={category} onChange={setCategory} />

      <p className={styles.count}>
        {category} 기록 {filteredNotes.length}개
      </p>

      <NoteList notes={filteredNotes} hasNotes={notes.length > 0} />

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => setIsWriting(true)}
          disabled={notesLoadFailed}
        >
          <Plus size={20} />새 기록 작성
        </button>
      </footer>
    </div>
  );
}

export default App;

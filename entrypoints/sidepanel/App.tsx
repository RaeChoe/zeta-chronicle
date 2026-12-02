import { useRef, useState } from "react";
import { browser } from "wxt/browser";
import { Plus } from "lucide-react";

import Header from "./components/Header";
import SearchBar from "./components/SearchBar";
import CategoryTabs from "./components/CategoryTabs";
import NoteList from "./components/NoteList";
import NoteForm from "./components/NoteForm";
import NoteDetail from "./components/NoteDetail";
import ChatImport from "./components/ChatImport";
import Settings from "./components/Settings";
import StorySelector from "./components/StorySelector";

import { useLocalStorage } from "./hooks/useLocalStorage";
import { useStoryLibrary } from "./hooks/useStoryLibrary";

import { getStorage, STORAGE_KEYS } from "../../utils/storage";

import { buildAnalysisHistory } from "../../utils/analysisHistory";

import { mergeAnalyzedNotes } from "../../utils/mergeAnalyzedNotes";

import { ALL_STORIES, UNASSIGNED_STORY } from "../../types/story";

import type { ImportedChat } from "../../types/chat";

import type { AnalyzedNote } from "../../types/analysis";

import type { Note, NoteFormData, FilterCategory } from "./types/note";

import styles from "./App.module.css";

type View = "main" | "writing" | "settings" | "detail" | "editing";

function App() {
  const [category, setCategory] = useState<FilterCategory>("전체");

  const [search, setSearch] = useState("");

  const [view, setView] = useState<View>("main");

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const [isCommitting, setIsCommitting] = useState(false);

  const commitLockRef = useRef(false);

  // Chrome Storage 기반 기록 관리
  const {
    value: notes,
    setValue: setNotes,
    isLoaded: isNotesLoaded,
    loadFailed: notesLoadFailed,
    storageError: notesStorageError,
  } = useLocalStorage<Note[]>(STORAGE_KEYS.NOTES, []);

  // 채팅방별 스토리 도감 관리
  const {
    stories,
    selectedStory,
    selectedStoryInfo,
    setSelectedStory,
    isLoaded: isStoriesLoaded,
    loadFailed: storiesLoadFailed,
    storageError: storiesStorageError,
  } = useStoryLibrary(notes);

  const selectedNote = notes.find(note => note.id === selectedNoteId);

  // 기록 상세 화면 열기
  const handleOpenNote = (id: string) => {
    if (commitLockRef.current) return;

    setSelectedNoteId(id);
    setView("detail");
  };

  // 기록 상세 화면 닫기
  const handleCloseNote = () => {
    setSelectedNoteId(null);
    setView("main");
  };

  // 기존 기록 수정
  const handleUpdateNote = (data: NoteFormData) => {
    if (!isNotesLoaded || notesLoadFailed || !selectedNote || commitLockRef.current) {
      return;
    }

    const now = Date.now();

    setNotes(previous =>
      previous.map(note =>
        note.id === selectedNote.id
          ? {
              ...note,
              ...data,
              updatedAt: now,
            }
          : note,
      ),
    );

    setView("detail");
  };

  // 기존 기록 삭제
  const handleDeleteNote = () => {
    if (!isNotesLoaded || notesLoadFailed || !selectedNote || commitLockRef.current) {
      return;
    }

    setNotes(previous => previous.filter(note => note.id !== selectedNote.id));

    handleCloseNote();
  };

  // 도감 변경
  const handleStoryChange = (storyId: string) => {
    if (commitLockRef.current) return;

    setSelectedStory(storyId);

    setCategory("전체");
    setSearch("");
  };

  // 수동 기록 추가
  const handleAddNote = (data: NoteFormData) => {
    if (
      !isNotesLoaded ||
      notesLoadFailed ||
      !isStoriesLoaded ||
      storiesLoadFailed ||
      commitLockRef.current
    ) {
      return;
    }

    const now = Date.now();

    const chatId =
      selectedStory === ALL_STORIES || selectedStory === UNASSIGNED_STORY ? "" : selectedStory;

    const newNote: Note = {
      id: crypto.randomUUID(),
      chatId,

      category: data.category,
      title: data.title,
      content: data.content,

      source: "manual",
      sourceText: "",

      createdAt: now,
      updatedAt: now,
    };

    setNotes(previous => [newNote, ...previous]);

    setCategory("전체");
    setSearch("");
    setView("main");
  };

  // AI 분석 결과 및 분석 이력 저장
  const handleCommitAnalysis = async (
    drafts: AnalyzedNote[],
    analyzedChat: ImportedChat,
    summary: string,
    skippedCount: number,
  ): Promise<string> => {
    if (
      !isNotesLoaded ||
      notesLoadFailed ||
      !isStoriesLoaded ||
      storiesLoadFailed ||
      commitLockRef.current
    ) {
      throw new Error("현재 기록을 저장할 수 없습니다.");
    }

    commitLockRef.current = true;
    setIsCommitting(true);

    try {
      // 현재 저장소에 있는 기록 조회
      const savedNotes = await getStorage<Note[]>(STORAGE_KEYS.NOTES, []);

      // 메모리와 저장소 상태가 다르면 저장 중단
      if (JSON.stringify(savedNotes) !== JSON.stringify(notes)) {
        throw new Error(
          "기록이 아직 저장 중이거나 다른 화면에서 변경되었습니다. 다시 시도해 주세요.",
        );
      }

      // 신규 기록 생성 및 기존 기록 갱신
      const merged = mergeAnalyzedNotes(savedNotes, drafts, analyzedChat);

      if (skippedCount === 0) {
        // 정상적으로 검토를 완료한 대화만
        // 분석 완료로 처리
        const nextHistory = await buildAnalysisHistory(analyzedChat, summary);

        // 기록과 분석 이력을 함께 저장
        await browser.storage.local.set({
          [STORAGE_KEYS.NOTES]: merged.notes,

          [STORAGE_KEYS.ANALYSIS_HISTORY]: nextHistory,
        });
      } else {
        // 일부 분석 결과가 잘못됐다면
        // 유효한 기록만 저장
        await browser.storage.local.set({
          [STORAGE_KEYS.NOTES]: merged.notes,
        });
      }

      // 실제 저장 성공 이후 화면 상태 반영
      setNotes(merged.notes);

      setSelectedStory(analyzedChat.chatId);

      setCategory("전체");
      setSearch("");

      const resultMessage = [
        `신규 ${merged.createdCount}개`,
        `갱신 ${merged.updatedCount}개`,
        `중복 제외 ${merged.duplicateCount}개`,
      ].join(" · ");

      return skippedCount > 0
        ? `${resultMessage}. 일부 결과의 검증 실패로 분석 이력은 유지됩니다.`
        : `${resultMessage}. 분석 이력 저장 완료.`;
    } catch (error) {
      throw error instanceof Error ? error : new Error("분석 결과를 저장하지 못했습니다.");
    } finally {
      commitLockRef.current = false;
      setIsCommitting(false);
    }
  };

  // 1차 필터: 선택한 채팅방
  const storyNotes = notes.filter(note => {
    if (selectedStory === ALL_STORIES) {
      return true;
    }

    if (selectedStory === UNASSIGNED_STORY) {
      return !note.chatId;
    }

    return note.chatId === selectedStory;
  });

  // 2차 필터: 카테고리 및 검색어
  const filteredNotes = storyNotes.filter(note => {
    const matchesCategory = category === "전체" || note.category === category;

    const keyword = search.trim().toLowerCase();

    const matchesSearch =
      note.title.toLowerCase().includes(keyword) || note.content.toLowerCase().includes(keyword);

    return matchesCategory && matchesSearch;
  });

  // 저장 데이터 로딩 화면
  if (!isNotesLoaded || !isStoriesLoaded) {
    return (
      <div className={styles.container}>
        <Header />

        <p className={styles.loading}>저장된 이야기를 불러오는 중...</p>
      </div>
    );
  }

  // 기록 상세 및 수정 화면
  if (view === "detail" || view === "editing") {
    return (
      <div className={styles.container}>
        {notesStorageError && (
          <p className={styles.storageError} role="alert">
            {notesStorageError}
          </p>
        )}

        {!selectedNote ? (
          <>
            <p>기록을 찾을 수 없습니다.</p>

            <button type="button" className={styles.addButton} onClick={handleCloseNote}>
              목록으로 돌아가기
            </button>
          </>
        ) : view === "editing" ? (
          <NoteForm
            key={selectedNote.id}
            initialNote={selectedNote}
            onSave={handleUpdateNote}
            onCancel={() => setView("detail")}
            disabled={notesLoadFailed}
          />
        ) : (
          <NoteDetail
            note={selectedNote}
            storyTitle={
              stories.find(story => story.id === selectedNote.chatId)?.title ?? "미분류 기록"
            }
            onBack={handleCloseNote}
            onEdit={() => setView("editing")}
            onDelete={handleDeleteNote}
            disabled={notesLoadFailed}
          />
        )}
      </div>
    );
  }

  // 설정 화면
  if (view === "settings") {
    return (
      <div className={styles.container}>
        <Settings onBack={() => setView("main")} />
      </div>
    );
  }

  // 기록 작성 화면
  if (view === "writing") {
    return (
      <div className={styles.container}>
        <p className={styles.count}>
          작성할 도감:{" "}
          {selectedStory === ALL_STORIES
            ? "미분류 기록"
            : (selectedStoryInfo?.title ?? "미분류 기록")}
        </p>

        <NoteForm
          onSave={handleAddNote}
          onCancel={() => setView("main")}
          disabled={notesLoadFailed || storiesLoadFailed}
        />
      </div>
    );
  }

  // 메인 화면
  return (
    <div className={styles.container}>
      <Header onSettingsClick={isCommitting ? undefined : () => setView("settings")} />

      {notesStorageError && (
        <p className={styles.storageError} role="alert">
          {notesStorageError}
        </p>
      )}

      {storiesStorageError && (
        <p className={styles.storageError} role="alert">
          {storiesStorageError}
        </p>
      )}

      {/* 스토리 도감 선택 */}
      <StorySelector
        stories={stories}
        value={selectedStory}
        onChange={handleStoryChange}
        disabled={notesLoadFailed || storiesLoadFailed || isCommitting}
      />

      {/* 대화 수집 및 증분 AI 분석 */}
      <ChatImport
        existingNotes={notes}
        onCommitAnalysis={handleCommitAnalysis}
        analysisDisabled={notesLoadFailed || storiesLoadFailed || Boolean(notesStorageError)}
      />

      {/* 검색 */}
      <SearchBar value={search} onChange={setSearch} />

      {/* 카테고리 필터 */}
      <CategoryTabs value={category} onChange={setCategory} />

      {/* 기록 개수 */}
      <p className={styles.count}>
        {category} 기록 {filteredNotes.length}개
      </p>

      {/* 기록 목록 */}
      <NoteList
        notes={filteredNotes}
        hasNotes={storyNotes.length > 0}
        onOpenNote={handleOpenNote}
      />

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => {
            if (!commitLockRef.current) {
              setView("writing");
            }
          }}
          disabled={notesLoadFailed || storiesLoadFailed || isCommitting}
        >
          <Plus size={20} />새 기록 작성
        </button>
      </footer>
    </div>
  );
}

export default App;

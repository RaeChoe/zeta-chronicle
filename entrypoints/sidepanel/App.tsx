import { useEffect, useMemo, useState } from "react";

import { Plus, MessagesSquare, Library, ChevronRight, Users, Globe, Clock } from "lucide-react";

import Header from "./components/Header";
import SearchBar from "./components/SearchBar";
import CategoryTabs from "./components/CategoryTabs";
import NoteList from "./components/NoteList";
import NoteForm from "./components/NoteForm";
import NoteDetail from "./components/NoteDetail";
import ChatImport from "./components/ChatImport";
import Settings from "./components/Settings";
import StorySelector from "./components/StorySelector";
import StoryTimeline from "./components/StoryTimeline";
import CollectionStatus from "./components/CollectionStatus";

import { useNoteManager } from "./hooks/useNoteManager";

import { useStoryLibrary } from "./hooks/useStoryLibrary";

import { useChatCollector } from "./hooks/useChatCollector";

import { ALL_STORIES, UNASSIGNED_STORY } from "../../types/story";

import type { ImportedChat } from "../../types/chat";

import type { AnalyzedNote } from "../../types/analysis";

import type { NoteFormData, FilterCategory } from "./types/note";

import styles from "./App.module.css";
import workspaceStyles from "./Workspace.module.css";

type View = "main" | "writing" | "settings" | "detail" | "editing";

type Workspace = "collection" | "library";

function App() {
  const [category, setCategory] = useState<FilterCategory>("전체");

  const [search, setSearch] = useState("");

  const [view, setView] = useState<View>("main");

  const [workspace, setWorkspace] = useState<Workspace>("collection");

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // 전역 자동·수동 대화 수집 상태
  const collector = useChatCollector();

  // 기록 관리 및 저장
  const {
    notes,
    isLoaded: isNotesLoaded,
    loadFailed: notesLoadFailed,
    storageError: notesStorageError,

    isCommitting,
    commitLockRef,

    addNote,
    updateNote,
    deleteNote,
    commitAnalysis,
  } = useNoteManager();

  // 채팅방별 스토리 도감 관리
  const {
    chats,
    stories,
    selectedStory,
    selectedStoryInfo,
    setSelectedStory,

    isLoaded: isStoriesLoaded,
    loadFailed: storiesLoadFailed,
    storageError: storiesStorageError,
  } = useStoryLibrary(notes);

  // 현재 선택한 기록
  const selectedNote = notes.find(note => note.id === selectedNoteId);

  // 특정 이야기의 선택 여부
  const isSpecificStory = selectedStory !== ALL_STORIES && selectedStory !== UNASSIGNED_STORY;

  // 타임라인에서 사용할 원본 대화
  const selectedChat = isSpecificStory ? chats[selectedStory] : undefined;

  // 화면 전환 시 스크롤 위치 초기화
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  }, [view, workspace]);

  // 작업 영역 전환
  const handleWorkspaceChange = (nextWorkspace: Workspace) => {
    if (commitLockRef.current) return;

    setWorkspace(nextWorkspace);
  };

  // 기록 상세 화면 열기
  const handleOpenNote = (id: string) => {
    if (commitLockRef.current) return;

    setSelectedNoteId(id);
    setView("detail");
  };

  // 기록 상세 화면 닫기
  const handleCloseNote = () => {
    setSelectedNoteId(null);

    setWorkspace("library");
    setView("main");
  };

  // 기존 기록 수정
  // 저장에 성공한 뒤에만 화면 이동
  const handleUpdateNote = async (data: NoteFormData) => {
    if (!selectedNote || commitLockRef.current) {
      return;
    }

    try {
      await updateNote(selectedNote.id, data);

      setView("detail");
    } catch {
      // useNoteManager의 오류 메시지를
      // 화면에 표시
    }
  };

  // 기존 기록 삭제
  const handleDeleteNote = async () => {
    if (!selectedNote || commitLockRef.current) {
      return;
    }

    try {
      await deleteNote(selectedNote.id);

      handleCloseNote();
    } catch {
      // 삭제 실패 시 상세 화면 유지
    }
  };

  // 도감 변경
  const handleStoryChange = (storyId: string) => {
    if (commitLockRef.current) return;

    setSelectedStory(storyId);

    setCategory("전체");
    setSearch("");
  };

  // 수동 기록 추가
  const handleAddNote = async (data: NoteFormData) => {
    if (!isStoriesLoaded || storiesLoadFailed || commitLockRef.current) {
      return;
    }

    const chatId =
      selectedStory === ALL_STORIES || selectedStory === UNASSIGNED_STORY ? "" : selectedStory;

    try {
      await addNote(data, chatId);

      setCategory("전체");
      setSearch("");

      setWorkspace("library");
      setView("main");
    } catch {
      // 저장 실패 시 작성 화면 유지
    }
  };

  // AI 분석 결과 및 분석 이력 저장
  const handleCommitAnalysis = async (
    drafts: AnalyzedNote[],
    analyzedChat: ImportedChat,
    summary: string,
    skippedCount: number,
  ): Promise<string> => {
    if (!isStoriesLoaded || storiesLoadFailed) {
      throw new Error("현재 도감 정보를 저장할 수 없습니다.");
    }

    const message = await commitAnalysis(drafts, analyzedChat, summary, skippedCount);

    // 저장한 이야기의 도감 선택
    setSelectedStory(analyzedChat.chatId);

    setCategory("전체");
    setSearch("");

    return message;
  };

  // 1차 필터: 선택한 채팅방
  const storyNotes = useMemo(
    () =>
      notes.filter(note => {
        if (selectedStory === ALL_STORIES) {
          return true;
        }

        if (selectedStory === UNASSIGNED_STORY) {
          return !note.chatId;
        }

        return note.chatId === selectedStory;
      }),
    [notes, selectedStory],
  );

  // 2차 필터: 카테고리 및 검색어
  const keyword = search.trim().toLowerCase();

  const filteredNotes = useMemo(
    () =>
      storyNotes.filter(note => {
        const matchesCategory = category === "전체" || note.category === category;

        const matchesSearch =
          note.title.toLowerCase().includes(keyword) ||
          note.content.toLowerCase().includes(keyword);

        return matchesCategory && matchesSearch;
      }),
    [storyNotes, category, keyword],
  );

  // 현재 카테고리의 전체 기록 존재 여부
  const hasCategoryNotes = storyNotes.some(
    note => category === "전체" || note.category === category,
  );

  // 저장 데이터 로딩 화면
  if (!isNotesLoaded || !isStoriesLoaded) {
    return (
      <div className={styles.container}>
        <Header />

        <p className={styles.loading}>저장된 이야기를 불러오는 중...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* 전역 자동 수집 상태 */}
      <CollectionStatus isCollecting={collector.isCollecting} onStop={collector.stopAutoCollect} />

      {/* 메인 화면
          화면 전환 시에도 언마운트하지 않음 */}
      <div className={workspaceStyles.panel} hidden={view !== "main"}>
        <Header
          onSettingsClick={
            isCommitting
              ? undefined
              : () => {
                  if (!commitLockRef.current) {
                    setView("settings");
                  }
                }
          }
        />

        {/* 최상위 작업 영역 전환 */}
        <nav className={workspaceStyles.workspaceTabs} aria-label="Chronicle 작업 영역">
          <button
            type="button"
            className={workspaceStyles.workspaceTab}
            data-active={workspace === "collection"}
            aria-pressed={workspace === "collection"}
            disabled={isCommitting}
            onClick={() => handleWorkspaceChange("collection")}
          >
            <MessagesSquare size={17} />
            수집 · 분석
          </button>

          <button
            type="button"
            className={workspaceStyles.workspaceTab}
            data-active={workspace === "library"}
            aria-pressed={workspace === "library"}
            disabled={isCommitting}
            onClick={() => handleWorkspaceChange("library")}
          >
            <Library size={17} />
            스토리 도감
          </button>
        </nav>

        {/* 저장소 오류 */}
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

        {/* 수집 및 분석 화면 */}
        <section
          className={workspaceStyles.panel}
          hidden={workspace !== "collection"}
          aria-label="스토리 수집 및 분석"
        >
          <ChatImport
            collector={collector}
            existingNotes={notes}
            onCommitAnalysis={handleCommitAnalysis}
            onOpenSettings={() => {
              if (!commitLockRef.current) {
                setView("settings");
              }
            }}
            analysisDisabled={notesLoadFailed || storiesLoadFailed}
          />

          {/* 도감 바로가기 */}
          <button
            type="button"
            className={workspaceStyles.libraryShortcut}
            disabled={isCommitting}
            onClick={() => handleWorkspaceChange("library")}
          >
            <Library size={22} />

            <span className={workspaceStyles.shortcutText}>
              <strong>내 스토리 도감 보기</strong>

              <span>저장된 기록 {notes.length}개를 확인해 보세요.</span>
            </span>

            <ChevronRight size={18} />
          </button>
        </section>

        {/* 스토리 도감 화면 */}
        <section
          className={workspaceStyles.panel}
          hidden={workspace !== "library"}
          aria-label="스토리 도감"
        >
          {/* 채팅방별 도감 선택 */}
          <StorySelector
            stories={stories}
            value={selectedStory}
            onChange={handleStoryChange}
            disabled={notesLoadFailed || storiesLoadFailed || isCommitting}
          />

          {/* 검색 */}
          <SearchBar value={search} onChange={setSearch} />

          {/* 도감 카테고리 */}
          <CategoryTabs value={category} onChange={setCategory} />

          {/* 기록 개수 */}
          <p className={styles.count}>
            {category === "사건" ? "사건" : category} 기록 {filteredNotes.length}개
          </p>

          {/* 인물 도감 헤더 */}
          {category === "인물" && (
            <div className={workspaceStyles.libraryHeading}>
              <Users size={18} />
              <h2>인물 도감</h2>
            </div>
          )}

          {/* 세계관 도감 헤더 */}
          {category === "세계관" && (
            <div className={workspaceStyles.libraryHeading}>
              <Globe size={18} />
              <h2>세계관 도감</h2>
            </div>
          )}

          {/* 특정 채팅방의 사건 타임라인 */}
          {category === "사건" && isSpecificStory ? (
            <StoryTimeline
              notes={filteredNotes}
              chat={selectedChat}
              hasNotes={hasCategoryNotes}
              onOpenNote={handleOpenNote}
            />
          ) : (
            <>
              {/* 서로 다른 세계관의 사건은
                  하나의 시간축으로 정렬하지 않음 */}
              {category === "사건" && (
                <>
                  <div className={workspaceStyles.libraryHeading}>
                    <Clock size={18} />
                    <h2>사건 기록</h2>
                  </div>

                  <p className={workspaceStyles.libraryDescription}>
                    {selectedStory === ALL_STORIES
                      ? "특정 이야기를 선택하면 사건을 타임라인으로 볼 수 있습니다."
                      : "미분류 기록은 이야기의 순서를 확인할 수 없습니다."}
                  </p>
                </>
              )}

              {/* 전체·인물·세계관 기록 목록 */}
              <NoteList
                notes={filteredNotes}
                hasNotes={hasCategoryNotes}
                onOpenNote={handleOpenNote}
              />
            </>
          )}

          {/* 새 기록 작성 */}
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
        </section>
      </div>

      {/* 설정 화면 */}
      {view === "settings" && <Settings onBack={() => setView("main")} />}

      {/* 기록 작성 화면 */}
      {view === "writing" && (
        <>
          {notesStorageError && (
            <p className={styles.storageError} role="alert">
              {notesStorageError}
            </p>
          )}

          <p className={styles.count}>
            작성할 도감:{" "}
            {selectedStory === ALL_STORIES
              ? "미분류 기록"
              : (selectedStoryInfo?.title ?? "미분류 기록")}
          </p>

          <NoteForm
            onSave={handleAddNote}
            onCancel={() => {
              if (!commitLockRef.current) {
                setView("main");
              }
            }}
            disabled={notesLoadFailed || storiesLoadFailed || isCommitting}
          />
        </>
      )}

      {/* 기록 상세 및 수정 화면 */}
      {(view === "detail" || view === "editing") && (
        <>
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
              onCancel={() => {
                if (!commitLockRef.current) {
                  setView("detail");
                }
              }}
              disabled={notesLoadFailed || isCommitting}
            />
          ) : (
            <NoteDetail
              note={selectedNote}
              storyTitle={
                stories.find(story => story.id === selectedNote.chatId)?.title ?? "미분류 기록"
              }
              onBack={() => {
                if (!commitLockRef.current) {
                  handleCloseNote();
                }
              }}
              onEdit={() => {
                if (!commitLockRef.current) {
                  setView("editing");
                }
              }}
              onDelete={handleDeleteNote}
              disabled={notesLoadFailed || isCommitting}
            />
          )}
        </>
      )}
    </div>
  );
}

export default App;

import { useMemo, useState } from "react";

import {
  ArrowLeft,
  FlaskConical,
  MessageSquare,
  Sparkles,
  Library,
  CheckCircle2,
  RotateCcw,
  Plus,
  Save,
  AlertCircle,
} from "lucide-react";

import Header from "../components/Header";
import AnalysisNoteCard from "../components/AnalysisNoteCard";
import CategoryTabs from "../components/CategoryTabs";
import SearchBar from "../components/SearchBar";
import NoteList from "../components/NoteList";
import StoryTimeline from "../components/StoryTimeline";
import NoteDetail from "../components/NoteDetail";
import NoteForm from "../components/NoteForm";

import { mergeAnalyzedNotes } from "../../../utils/mergeAnalyzedNotes";

import type { ImportedChat } from "../../../types/chat";

import type { AnalyzedNote, StoryAnalysisResult } from "../../../types/analysis";

import type { FilterCategory, Note, NoteFormData } from "../types/note";

import {
  DEMO_CHAT_ID,
  DEMO_TITLE,
  DEMO_DESCRIPTION,
  INITIAL_MESSAGE_COUNT,
  TOTAL_DEMO_MESSAGE_COUNT,
  createDemoChat,
  appendDemoMessages,
  createDemoAnalysis,
} from "./demoData";

import appStyles from "../App.module.css";
import styles from "./DemoApp.module.css";

interface DemoAppProps {
  onExit: () => void;
}

type DemoView = "collection" | "library" | "detail" | "writing" | "editing";

type EditableNote = Pick<AnalyzedNote, "category" | "title" | "content">;

function DemoApp({ onExit }: DemoAppProps) {
  // 데모 전용 데이터
  const [chat, setChat] = useState<ImportedChat | null>(null);

  const [notes, setNotes] = useState<Note[]>([]);

  const [analyzedCount, setAnalyzedCount] = useState(0);

  const [savedSummary, setSavedSummary] = useState("");

  // 분석 결과 검토 상태
  const [result, setResult] = useState<StoryAnalysisResult | null>(null);

  const [drafts, setDrafts] = useState<AnalyzedNote[]>([]);

  const [selected, setSelected] = useState<boolean[]>([]);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  // 데모 화면 상태
  const [view, setView] = useState<DemoView>("collection");

  const [category, setCategory] = useState<FilterCategory>("전체");

  const [search, setSearch] = useState("");

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const totalMessages = chat?.messages.length ?? 0;

  const pendingCount = Math.max(0, totalMessages - analyzedCount);

  const selectedCount = selected.filter(Boolean).length;

  const progress = totalMessages > 0 ? Math.round((analyzedCount / totalMessages) * 100) : 0;

  const createCount = drafts.filter(note => note.action === "create").length;

  const updateCount = drafts.filter(note => note.action === "update").length;

  const selectedNote = notes.find(note => note.id === selectedNoteId);

  // 도감 필터링
  const filteredNotes = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return notes.filter(note => {
      const matchesCategory = category === "전체" || note.category === category;

      const matchesSearch =
        note.title.toLowerCase().includes(keyword) || note.content.toLowerCase().includes(keyword);

      return matchesCategory && matchesSearch;
    });
  }, [notes, category, search]);

  // 검토 상태 초기화
  const clearReview = () => {
    setResult(null);
    setDrafts([]);
    setSelected([]);
    setEditingIndex(null);
  };

  // 최초 샘플 대화 불러오기
  const handleLoadChat = () => {
    if (chat) return;

    setChat(createDemoChat());

    setError("");
    setSuccess("샘플 대화 12개를 불러왔습니다.");
  };

  // 추가 대화 불러오기
  const handleAppendChat = () => {
    if (
      !chat ||
      result ||
      analyzedCount !== INITIAL_MESSAGE_COUNT ||
      totalMessages >= TOTAL_DEMO_MESSAGE_COUNT
    ) {
      return;
    }

    setChat(appendDemoMessages(chat));

    setError("");

    setSuccess("새로운 샘플 대화 6개를 불러왔습니다.");
  };

  // 미리 정의한 분석 응답 불러오기
  // 실제 Gemini API는 호출하지 않음
  const handleAnalyze = () => {
    if (!chat || pendingCount === 0 || result) {
      return;
    }

    const response = createDemoAnalysis(chat, notes, analyzedCount);

    setResult(response);
    setDrafts(response.notes);

    setSelected(response.notes.map(() => true));

    setEditingIndex(null);

    setError("");
    setSuccess("");
  };

  // 분석 후보 개별 선택
  const toggleNote = (index: number) => {
    setSelected(previous => previous.map((value, i) => (i === index ? !value : value)));
  };

  // 분석 후보 전체 선택
  const toggleAllNotes = () => {
    setSelected(previous => {
      const shouldSelect = !previous.every(Boolean);

      return previous.map(() => shouldSelect);
    });
  };

  // 분석 후보 편집 완료
  const updateDraft = (index: number, changes: EditableNote) => {
    if (editingIndex !== index) return;

    const title = changes.title.trim();
    const content = changes.content.trim();

    if (!title || !content) return;

    setDrafts(previous =>
      previous.map((note, i) =>
        i === index
          ? {
              ...note,
              ...changes,
              title,
              content,
            }
          : note,
      ),
    );

    setEditingIndex(null);
  };

  // 샘플 분석 결과 반영
  const handleCommit = () => {
    if (!chat || !result || editingIndex !== null) {
      return;
    }

    if (selectedCount < drafts.length) {
      const confirmed = window.confirm(
        "선택하지 않은 기록은 반영하지 않습니다. 이번 구간의 검토를 완료할까요?",
      );

      if (!confirmed) return;
    }

    try {
      const selectedDrafts = drafts.filter((_, index) => selected[index]);

      // 실제 분석한 구간에 해당하는 샘플 대화
      const analyzedChat: ImportedChat = {
        ...chat,

        messages: chat.messages.slice(analyzedCount),
      };

      // 실제 서비스의 병합 유틸리티 재사용
      const merged = mergeAnalyzedNotes(notes, selectedDrafts, analyzedChat);

      // Chrome Storage를 사용하지 않음
      setNotes(merged.notes);

      setAnalyzedCount(chat.messages.length);

      setSavedSummary(result.summary);

      setCategory("전체");
      setSearch("");

      setError("");

      setSuccess(
        `신규 ${merged.createdCount}개 · 갱신 ${merged.updatedCount}개 · 중복 제외 ${merged.duplicateCount}개. 데모 기록 반영 완료.`,
      );

      clearReview();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "샘플 기록을 반영하지 못했습니다.");
    }
  };

  // 분석 결과 취소
  const handleCancelReview = () => {
    const confirmed = window.confirm("현재 샘플 분석 결과를 반영하지 않고 닫을까요?");

    if (!confirmed) return;

    clearReview();
    setError("");
  };

  // 기록 상세보기
  const handleOpenNote = (id: string) => {
    setSelectedNoteId(id);
    setView("detail");

    window.scrollTo(0, 0);
  };

  // 도감으로 돌아가기
  const handleCloseNote = () => {
    setSelectedNoteId(null);
    setView("library");
  };

  // 데모 수동 기록 작성
  const handleAddNote = (data: NoteFormData) => {
    const now = Date.now();

    const note: Note = {
      ...data,

      id: crypto.randomUUID(),
      chatId: DEMO_CHAT_ID,

      source: "manual",
      sourceText: "",

      createdAt: now,
      updatedAt: now,
    };

    setNotes(previous => [note, ...previous]);

    setCategory("전체");
    setSearch("");
    setView("library");
  };

  // 데모 기록 수정
  const handleUpdateNote = (data: NoteFormData) => {
    if (!selectedNote) return;

    setNotes(previous =>
      previous.map(note =>
        note.id === selectedNote.id
          ? {
              ...note,
              ...data,

              updatedAt: Math.max(Date.now(), note.updatedAt + 1),
            }
          : note,
      ),
    );

    setView("detail");
  };

  // 데모 기록 삭제
  const handleDeleteNote = () => {
    if (!selectedNote) return;

    setNotes(previous => previous.filter(note => note.id !== selectedNote.id));

    handleCloseNote();
  };

  // 데모 데이터만 초기화
  const handleReset = () => {
    if (chat || notes.length > 0 || result) {
      const confirmed = window.confirm(
        "데모 데이터를 초기화할까요? 실제 Chronicle 데이터에는 영향을 주지 않습니다.",
      );

      if (!confirmed) return;
    }

    setChat(null);
    setNotes([]);

    setAnalyzedCount(0);
    setSavedSummary("");

    clearReview();

    setSelectedNoteId(null);

    setCategory("전체");
    setSearch("");

    setError("");
    setSuccess("");

    setView("collection");
  };

  // 실제 서비스로 돌아가기
  const handleExit = () => {
    if (result || view === "writing" || view === "editing") {
      const confirmed = window.confirm(
        "작성하거나 검토 중인 데모 내용이 사라질 수 있습니다. 데모를 종료할까요?",
      );

      if (!confirmed) return;
    }

    onExit();
  };

  const canAppend =
    chat !== null &&
    !result &&
    analyzedCount === INITIAL_MESSAGE_COUNT &&
    totalMessages < TOTAL_DEMO_MESSAGE_COUNT;

  const isMainView = view === "collection" || view === "library";

  return (
    <div className={appStyles.container}>
      <Header />

      {/* 데모 모드 안내 */}
      <section className={styles.banner}>
        <div className={styles.bannerHeading}>
          <FlaskConical size={19} />
          <strong>데모 모드</strong>
        </div>

        <p>API 키와 제타 계정 없이 Chronicle의 핵심 기능을 체험할 수 있습니다.</p>

        <p>
          모든 대화와 분석 결과는 미리 준비한 샘플이며 실제 Gemini를 호출하지 않습니다. 데모 기록은
          현재 세션에서만 유지됩니다.
        </p>

        <div className={styles.bannerActions}>
          <button type="button" onClick={handleExit}>
            <ArrowLeft size={15} />
            실제 서비스
          </button>

          <button type="button" onClick={handleReset}>
            <RotateCcw size={15} />
            초기화
          </button>
        </div>
      </section>

      {/* 수집·도감 화면 전환 */}
      {isMainView && (
        <nav className={styles.tabs} aria-label="데모 작업 영역">
          <button
            type="button"
            data-active={view === "collection"}
            aria-pressed={view === "collection"}
            onClick={() => setView("collection")}
          >
            <MessageSquare size={17} />
            수집 · 분석
          </button>

          <button
            type="button"
            data-active={view === "library"}
            aria-pressed={view === "library"}
            onClick={() => setView("library")}
          >
            <Library size={17} />
            스토리 도감
          </button>
        </nav>
      )}

      {/* 수집·분석 화면의 상태 유지 */}
      <div className={styles.panel} hidden={view !== "collection"}>
        {/* 샘플 대화 수집 */}
        <section className={styles.section}>
          <h2 className={styles.heading}>
            <MessageSquare size={18} />
            샘플 스토리
          </h2>

          <span className={styles.genre}>미스터리 · 판타지</span>

          <h3 className={styles.storyTitle}>{DEMO_TITLE}</h3>

          <p className={styles.description}>{DEMO_DESCRIPTION}</p>

          {!chat ? (
            <button type="button" className={styles.primaryButton} onClick={handleLoadChat}>
              <MessageSquare size={17} />
              샘플 대화 불러오기
            </button>
          ) : (
            <>
              <div className={styles.stats}>
                <div className={styles.stat}>
                  <strong>{totalMessages}</strong>

                  <span>수집 대화</span>
                </div>

                <div className={styles.stat}>
                  <strong>{analyzedCount}</strong>

                  <span>분석 완료</span>
                </div>

                <div className={styles.stat}>
                  <strong>{notes.length}</strong>

                  <span>도감 기록</span>
                </div>
              </div>

              <details className={styles.preview}>
                <summary>수집한 샘플 대화 {totalMessages}개</summary>

                <div className={styles.messageList}>
                  {chat.messages.map(message => (
                    <article key={message.id} className={styles.message} data-role={message.role}>
                      <strong>{message.speaker}</strong>

                      <p>{message.content}</p>
                    </article>
                  ))}
                </div>
              </details>

              {canAppend && (
                <button type="button" className={styles.secondaryButton} onClick={handleAppendChat}>
                  <Plus size={17} />
                  추가 샘플 대화 6개 수집
                </button>
              )}
            </>
          )}
        </section>

        {/* 샘플 분석 */}
        {chat && (
          <section className={styles.section}>
            <h2 className={styles.heading}>
              <Sparkles size={18} />
              샘플 스토리 분석
            </h2>

            <p className={styles.description}>
              실제 AI 요청 대신 준비된 분석 응답을 불러오는 체험 기능입니다.
            </p>

            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="데모 분석 진행률"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={styles.progressFill}
                style={{
                  width: `${progress}%`,
                }}
              />
            </div>

            <p className={styles.description}>
              분석 완료 {analyzedCount} / {totalMessages}개 ({progress}%)
            </p>

            {savedSummary && (
              <details className={styles.preview}>
                <summary>저장된 누적 줄거리</summary>

                <p className={styles.summary}>{savedSummary}</p>
              </details>
            )}

            {!result && (
              <button
                type="button"
                className={styles.primaryButton}
                onClick={handleAnalyze}
                disabled={pendingCount === 0}
              >
                <Sparkles size={17} />

                {pendingCount > 0 ? `샘플 대화 ${pendingCount}개 분석 체험` : "현재 대화 분석 완료"}
              </button>
            )}

            {/* 분석 후보 검토 */}
            {result && (
              <>
                <div className={styles.resultHeading}>
                  <h3>샘플 분석 결과</h3>

                  <span>
                    신규 {createCount}개 · 갱신 {updateCount}개
                  </span>
                </div>

                <details className={styles.preview}>
                  <summary>누적 줄거리 요약</summary>

                  <p className={styles.summary}>{result.summary}</p>
                </details>

                <div className={styles.selection}>
                  <span>
                    전체 {drafts.length}개 중 {selectedCount}개 선택
                  </span>

                  <button type="button" onClick={toggleAllNotes}>
                    {selectedCount === drafts.length ? "전체 해제" : "전체 선택"}
                  </button>
                </div>

                {drafts.map((note, index) => (
                  <AnalysisNoteCard
                    key={index}
                    note={note}
                    target={notes.find(item => item.id === note.targetNoteId)}
                    messages={chat.messages}
                    selected={Boolean(selected[index])}
                    editing={editingIndex === index}
                    canEdit={editingIndex === null}
                    disabled={false}
                    onToggle={() => toggleNote(index)}
                    onStartEdit={() => setEditingIndex(index)}
                    onCancelEdit={() => setEditingIndex(null)}
                    onApplyEdit={changes => updateDraft(index, changes)}
                  />
                ))}

                {/* 결과 반영 */}
                <footer className={styles.reviewFooter}>
                  {editingIndex !== null && (
                    <p className={styles.description}>
                      기록 편집을 완료하거나 취소한 뒤 반영해 주세요.
                    </p>
                  )}

                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={handleCommit}
                    disabled={editingIndex !== null}
                  >
                    <Save size={17} />

                    {selectedCount > 0 ? `선택한 기록 ${selectedCount}개 반영` : "검토 완료"}
                  </button>

                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={handleCancelReview}
                  >
                    결과 닫기
                  </button>
                </footer>
              </>
            )}
          </section>
        )}

        {/* 오류 안내 */}
        {error && (
          <div className={styles.error} role="alert">
            <AlertCircle size={17} />

            <span>{error}</span>
          </div>
        )}

        {/* 저장 완료 */}
        {success && (
          <div className={styles.success} role="status">
            <CheckCircle2 size={17} />

            <span>{success}</span>
          </div>
        )}

        {/* 모든 샘플 분석 완료 */}
        {analyzedCount === TOTAL_DEMO_MESSAGE_COUNT && (
          <section className={styles.completed}>
            <CheckCircle2 size={28} />

            <strong>데모 체험 완료</strong>

            <p>대화 수집부터 신규 기록 생성, 기존 기록 갱신까지 체험했습니다.</p>
          </section>
        )}

        {notes.length > 0 && (
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setView("library")}
          >
            <Library size={18} />
            데모 도감 보기
          </button>
        )}
      </div>

      {/* 데모 도감 */}
      {view === "library" && (
        <section className={styles.panel}>
          <div className={styles.section}>
            <h2 className={styles.heading}>
              <Library size={18} />
              {DEMO_TITLE}
            </h2>

            <p className={styles.description}>샘플 기록 {notes.length}개</p>
          </div>

          <SearchBar value={search} onChange={setSearch} />

          <CategoryTabs value={category} onChange={setCategory} />

          <p className={styles.description}>
            {category} 기록 {filteredNotes.length}개
          </p>

          {category === "사건" ? (
            <StoryTimeline
              notes={filteredNotes}
              chat={chat ?? undefined}
              hasNotes={notes.some(note => note.category === "사건")}
              onOpenNote={handleOpenNote}
            />
          ) : (
            <NoteList
              notes={filteredNotes}
              hasNotes={notes.length > 0}
              onOpenNote={handleOpenNote}
            />
          )}

          <button type="button" className={styles.primaryButton} onClick={() => setView("writing")}>
            <Plus size={18} />새 샘플 기록 작성
          </button>
        </section>
      )}

      {/* 데모 기록 작성 */}
      {view === "writing" && (
        <NoteForm onSave={handleAddNote} onCancel={() => setView("library")} />
      )}

      {/* 데모 기록 상세보기 */}
      {view === "detail" && selectedNote && (
        <NoteDetail
          note={selectedNote}
          storyTitle={DEMO_TITLE}
          onBack={handleCloseNote}
          onEdit={() => setView("editing")}
          onDelete={handleDeleteNote}
        />
      )}

      {/* 데모 기록 수정 */}
      {view === "editing" && selectedNote && (
        <NoteForm
          key={selectedNote.id}
          initialNote={selectedNote}
          onSave={handleUpdateNote}
          onCancel={() => setView("detail")}
        />
      )}
    </div>
  );
}

export default DemoApp;

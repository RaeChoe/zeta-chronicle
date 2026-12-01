import { Library, ChevronDown } from "lucide-react";

import { ALL_STORIES, UNASSIGNED_STORY, type StoryOption } from "../../../types/story";

import styles from "./StorySelector.module.css";

interface StorySelectorProps {
  stories: StoryOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function StorySelector({ stories, value, onChange, disabled = false }: StorySelectorProps) {
  const selected = stories.find(story => story.id === value);

  return (
    <section className={styles.container}>
      <div className={styles.heading}>
        <label htmlFor="story-selector">
          <Library size={18} />내 이야기
        </label>

        <span className={styles.count}>기록 {selected?.noteCount ?? 0}개</span>
      </div>

      <div className={styles.selectBox}>
        <select
          id="story-selector"
          value={value}
          onChange={event => onChange(event.target.value)}
          disabled={disabled}
        >
          {stories.map(story => (
            <option key={story.id} value={story.id}>
              {story.title} ({story.noteCount})
            </option>
          ))}
        </select>

        <ChevronDown size={16} className={styles.chevron} />
      </div>

      <p className={styles.description}>
        {value === ALL_STORIES
          ? "모든 이야기의 기록을 표시합니다."
          : value === UNASSIGNED_STORY
            ? "채팅방을 지정하지 않은 기록을 표시합니다."
            : "선택한 이야기의 기록만 표시합니다."}
      </p>
    </section>
  );
}

export default StorySelector;

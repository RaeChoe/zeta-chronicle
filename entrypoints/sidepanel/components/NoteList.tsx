import { BookOpen } from "lucide-react";
import styles from "../App.module.css";

function NoteList() {
  return (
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
  );
}

export default NoteList;

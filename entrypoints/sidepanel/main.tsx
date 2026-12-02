import React, { useState } from "react";

import ReactDOM from "react-dom/client";

import { FlaskConical } from "lucide-react";

import App from "./App.tsx";

import DemoApp from "./demo/DemoApp";

import demoStyles from "./demo/DemoApp.module.css";

import "./style.css";

function ChronicleRoot() {
  const [isDemoMode, setIsDemoMode] = useState(false);

  // 데모 모드 진입
  const handleEnterDemo = () => {
    const confirmed = window.confirm(
      "데모 모드로 전환할까요? 데모에서는 실제 API를 호출하거나 실제 기록을 변경하지 않습니다. 기존 화면에서 시작한 작업은 계속 유지될 수 있습니다.",
    );

    if (!confirmed) return;

    setIsDemoMode(true);

    window.scrollTo(0, 0);
  };

  // 실제 서비스 복귀
  const handleExitDemo = () => {
    setIsDemoMode(false);

    window.scrollTo(0, 0);
  };

  return (
    <>
      {/* 실제 서비스
          데모 진입 시에도 기존 상태 유지 */}
      <div className={demoStyles.liveApp} hidden={isDemoMode}>
        <div className={demoStyles.entryBar}>
          <button type="button" className={demoStyles.entryButton} onClick={handleEnterDemo}>
            <FlaskConical size={14} />
            데모 체험하기
          </button>
        </div>

        <App />
      </div>

      {/* 데모 종료 시 임시 데이터 제거 */}
      {isDemoMode && <DemoApp onExit={handleExitDemo} />}
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ChronicleRoot />
  </React.StrictMode>,
);

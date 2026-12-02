import type { ChatMessage, ImportedChat } from "../../../types/chat";

import type { AnalyzedNote, StoryAnalysisResult } from "../../../types/analysis";

import type { Note } from "../types/note";

export const DEMO_CHAT_ID = "chronicle-demo";

export const DEMO_TITLE = "사라진 별의 기록";

export const DEMO_DESCRIPTION =
  "어느 날 밤, 하늘에서 별 하나가 사라졌다. 왕립 기록관 에단과 여행자는 그 원인을 찾아 폐쇄된 천문대로 향한다.";

type DemoMessageData = Pick<ChatMessage, "role" | "speaker" | "content">;

// 최초 수집할 샘플 대화
const INITIAL_MESSAGES: DemoMessageData[] = [
  {
    role: "narration",
    speaker: "나레이션",
    content:
      "자정이 지나자 북쪽 하늘을 비추던 은빛 별 아스텔이 흔적도 없이 사라졌다. 왕립 기록관 에단은 관측 기록을 확인하기 위해 여행자를 찾아왔다.",
  },
  {
    role: "character",
    speaker: "에단",
    content:
      "저는 왕립 기록관 에단입니다. 사라진 별에 관한 기록을 조사하고 있죠. 혹시 어젯밤 하늘을 보셨습니까?",
  },
  {
    role: "user",
    speaker: "여행자",
    content: "네. 별빛이 갑자기 사라지는 것을 봤어요. 단순한 기상 현상은 아닌 것 같더군요.",
  },
  {
    role: "character",
    speaker: "에단",
    content:
      "아스텔은 지난 300년 동안 한 번도 관측 기록에서 사라진 적이 없습니다. 이번 현상은 매우 이례적입니다.",
  },
  {
    role: "user",
    speaker: "여행자",
    content: "별을 관측하던 시설이 따로 있나요?",
  },
  {
    role: "character",
    speaker: "에단",
    content:
      "도시 북쪽에 오래된 천문대가 있습니다. 7년 전 관측 사고가 발생한 이후 왕실에서 출입을 금지한 곳이죠.",
  },
  {
    role: "narration",
    speaker: "나레이션",
    content:
      "에단은 낡은 지도 한 장을 펼쳤다. 지도에는 도시 북쪽의 폐쇄된 천문대와 그곳으로 이어지는 산길이 표시되어 있었다.",
  },
  {
    role: "user",
    speaker: "여행자",
    content: "그곳을 조사하면 별이 사라진 원인을 알아낼 수 있을까요?",
  },
  {
    role: "character",
    speaker: "에단",
    content: "확신할 수는 없지만, 마지막 관측 기록이 그곳에 남아 있을 가능성이 있습니다.",
  },
  {
    role: "narration",
    speaker: "나레이션",
    content:
      "두 사람은 해가 뜨기 전에 천문대에 도착했다. 굳게 닫힌 철문에는 별을 형상화한 문양이 새겨져 있었다.",
  },
  {
    role: "character",
    speaker: "에단",
    content:
      "이 문양은 천문대를 관리했던 관측단의 상징입니다. 별의 움직임을 기록하고 연구하던 집단이었죠.",
  },
  {
    role: "user",
    speaker: "여행자",
    content: "안으로 들어가서 남아 있는 기록을 확인해 보죠.",
  },
];

// 증분 분석을 체험하기 위한 추가 대화
const ADDITIONAL_MESSAGES: DemoMessageData[] = [
  {
    role: "narration",
    speaker: "나레이션",
    content:
      "천문대 내부에서 두 사람은 푸른빛을 발하는 수정 장치를 발견했다. 장치 주변에는 7년 전의 관측 일지가 흩어져 있었다.",
  },
  {
    role: "character",
    speaker: "에단",
    content:
      "이건 별의 빛을 저장하는 성광석입니다. 관측단은 이 장치를 이용해 별빛의 변화를 연구했습니다.",
  },
  {
    role: "user",
    speaker: "여행자",
    content: "이 장치가 아스텔의 실종과 관련된 걸까요?",
  },
  {
    role: "character",
    speaker: "에단",
    content:
      "가능성은 있습니다. 하지만 아직 근거가 부족합니다. 그리고 사실 저도 7년 전까지 이 천문대의 관측단에 소속되어 있었습니다.",
  },
  {
    role: "narration",
    speaker: "나레이션",
    content:
      "관측 일지의 마지막 페이지에는 성광석의 과부하로 관측 시설이 손상되었다는 기록이 남아 있었다.",
  },
  {
    role: "user",
    speaker: "여행자",
    content:
      "그렇다면 당시 사고와 이번 별의 소실이 연결되어 있을지도 모르겠군요. 우선 일지를 더 조사해 봅시다.",
  },
];

function createMessages(data: DemoMessageData[], offset = 0): ChatMessage[] {
  return data.map((message, index) => ({
    ...message,

    id: `demo-message-${offset + index + 1}`,

    index: offset + index,
  }));
}

// 최초 샘플 대화
export function createDemoChat(): ImportedChat {
  return {
    chatId: DEMO_CHAT_ID,
    title: DEMO_TITLE,

    messages: createMessages(INITIAL_MESSAGES),

    capturedAt: Date.now(),
  };
}

// 추가 대화 수집
export function appendDemoMessages(chat: ImportedChat): ImportedChat {
  if (chat.messages.length > INITIAL_MESSAGES.length) {
    return chat;
  }

  return {
    ...chat,

    messages: [...chat.messages, ...createMessages(ADDITIONAL_MESSAGES, INITIAL_MESSAGES.length)],

    capturedAt: Date.now(),
  };
}

// 최초 분석 대상 메시지 개수
export const INITIAL_MESSAGE_COUNT = INITIAL_MESSAGES.length;

// 전체 샘플 메시지 개수
export const TOTAL_DEMO_MESSAGE_COUNT = INITIAL_MESSAGES.length + ADDITIONAL_MESSAGES.length;

// 샘플 분석 후보 생성
interface DemoNoteData {
  category: AnalyzedNote["category"];
  title: string;
  content: string;
  sources: number[];
  lookupTitles?: string[];
}

// 기존 기록과 일치하면 갱신 후보 생성
function createDemoDraft(data: DemoNoteData, existingNotes: Note[]): AnalyzedNote {
  const target = existingNotes.find(
    note =>
      note.chatId === DEMO_CHAT_ID &&
      note.category === data.category &&
      [data.title, ...(data.lookupTitles ?? [])].includes(note.title),
  );

  const draft: AnalyzedNote = {
    action: target ? "update" : "create",

    category: data.category,
    title: data.title,
    content: data.content,

    sourceMessageIds: data.sources.map(number => `demo-message-${number}`),
  };

  if (target) {
    draft.targetNoteId = target.id;
    draft.targetUpdatedAt = target.updatedAt;
  }

  return draft;
}

// 최초 분석용 샘플 기록
const INITIAL_NOTES: DemoNoteData[] = [
  {
    category: "사건",

    title: "아스텔의 소실",

    content:
      "북쪽 하늘의 은빛 별 아스텔이 자정 이후 사라졌다. 아스텔은 지난 300년간 한 번도 관측 기록에서 사라진 적이 없으며, 소실의 원인은 아직 밝혀지지 않았다.",

    sources: [1, 3, 4],
  },
  {
    category: "사건",

    title: "폐쇄된 천문대 조사",

    content:
      "왕립 기록관 에단과 여행자는 아스텔의 마지막 관측 기록을 찾기 위해 도시 북쪽의 폐쇄된 천문대로 향했다.",

    sources: [7, 9, 10, 12],
  },
  {
    category: "인물",

    title: "왕립 기록관 에단",

    content:
      "아스텔의 소실 원인을 조사하는 왕립 기록관. 관측 기록과 천문대에 관한 지식을 갖추고 있으며, 확실한 근거가 없는 사실은 단정하지 않는다.",

    sources: [2, 4, 6, 9],
  },
  {
    category: "세계관",

    title: "폐쇄된 천문대",

    content:
      "도시 북쪽에 위치한 관측 시설. 7년 전 발생한 관측 사고 이후 왕실에서 출입을 금지했다. 과거 별을 연구하는 관측단이 관리하던 장소다.",

    sources: [6, 7, 10, 11],
  },
];

// 추가 대화 분석용 샘플 기록
const ADDITIONAL_NOTES: DemoNoteData[] = [
  {
    category: "사건",

    title: "성광석과 관측 일지 발견",

    content:
      "천문대 내부에서 푸른빛을 발하는 성광석과 7년 전의 관측 일지를 발견했다. 당시 사고와 현재 별의 소실이 관련되어 있을 가능성이 제기되었으나 아직 확인되지 않았다.",

    sources: [13, 15, 16, 17, 18],
  },
  {
    category: "인물",

    title: "왕립 기록관 에단",

    content:
      "아스텔의 소실 원인을 조사하는 왕립 기록관. 7년 전까지 천문대 관측단에 소속되어 있었으며, 성광석과 관측 시설에 관한 전문 지식을 갖추고 있다. 확실한 근거가 없는 사실은 단정하지 않는 신중한 성향을 보인다.",

    sources: [14, 16],
  },
  {
    category: "세계관",

    title: "성광석",

    content:
      "별의 빛을 저장하는 수정 장치. 과거 관측단이 별빛의 변화를 연구하는 데 사용했다. 7년 전 성광석의 과부하로 천문대 관측 시설이 손상되었다.",

    sources: [13, 14, 17],
  },
  {
    category: "세계관",

    title: "폐쇄된 천문대",

    content:
      "도시 북쪽의 관측 시설. 7년 전 성광석의 과부하로 관측 시설이 손상된 이후 왕실에 의해 폐쇄되었다. 현재 내부에는 성광석과 당시의 관측 일지가 남아 있다.",

    sources: [13, 14, 17],
  },
];

// 실제 API를 호출하지 않는 고정 샘플 응답
export function createDemoAnalysis(
  chat: ImportedChat,
  existingNotes: Note[],
  analyzedCount: number,
): StoryAnalysisResult {
  const isAdditional = analyzedCount >= INITIAL_MESSAGE_COUNT;

  const data = isAdditional ? ADDITIONAL_NOTES : INITIAL_NOTES;

  const availableIds = new Set(chat.messages.slice(analyzedCount).map(message => message.id));

  const notes = data
    .map(item => createDemoDraft(item, existingNotes))
    .filter(note => note.sourceMessageIds.every(id => availableIds.has(id)));

  return {
    summary: isAdditional
      ? "아스텔의 소실 원인을 조사하던 에단과 여행자는 폐쇄된 천문대 내부에서 성광석과 관측 일지를 발견했다. 에단이 과거 관측단 소속이었다는 사실과 7년 전 성광석 과부하 사고가 밝혀졌다. 당시 사고와 현재 별의 소실 사이의 관련성은 아직 확인되지 않았다."
      : "북쪽 하늘의 은빛 별 아스텔이 300년 만에 관측 기록에서 사라졌다. 왕립 기록관 에단과 여행자는 원인을 조사하기 위해 7년 전 관측 사고 이후 폐쇄된 천문대로 향했다.",

    notes,

    skippedCount: 0,
  };
}

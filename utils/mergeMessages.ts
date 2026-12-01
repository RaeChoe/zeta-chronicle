import type { ChatMessage } from "../types/chat";

export function mergeMessages(previous: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const merged = [...previous];

  incoming.forEach((message, index) => {
    const existingIndex = merged.findIndex(item => item.id === message.id);

    // 기존 메시지는 최신 내용으로 갱신
    if (existingIndex !== -1) {
      merged[existingIndex] = message;
      return;
    }

    // 신규 메시지 앞에 있는 기존 메시지 찾기
    const previousAnchor = incoming
      .slice(0, index)
      .reverse()
      .find(item => merged.some(saved => saved.id === item.id));

    if (previousAnchor) {
      const anchorIndex = merged.findIndex(item => item.id === previousAnchor.id);

      merged.splice(anchorIndex + 1, 0, message);
      return;
    }

    // 신규 메시지 뒤에 있는 기존 메시지 찾기
    const nextAnchor = incoming
      .slice(index + 1)
      .find(item => merged.some(saved => saved.id === item.id));

    if (nextAnchor) {
      const anchorIndex = merged.findIndex(item => item.id === nextAnchor.id);

      merged.splice(anchorIndex, 0, message);
      return;
    }

    // 겹치는 메시지가 없다면 배열 끝에 추가
    merged.push(message);
  });

  return merged;
}

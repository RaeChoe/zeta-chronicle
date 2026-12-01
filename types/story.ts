export const ALL_STORIES = "all";
export const UNASSIGNED_STORY = "unassigned";

export const SELECTED_STORY_KEY = "chronicle:selectedStory";

export const STORY_LIBRARY_KEY = "chronicle:storyLibrary";

export interface Story {
  chatId: string;
  title: string;
  updatedAt: number;
}

export type StoryLibrary = Record<string, Story>;

export interface StoryOption {
  id: string;
  title: string;
  noteCount: number;
}

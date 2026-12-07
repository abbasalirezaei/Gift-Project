export const boardThemes = ['paper', 'lavender', 'mint'] as const;
export const boardLayouts = ['grid', 'masonry'] as const;
export const MAX_BOARD_POSTS = 60;

export type BoardPost = { id: string; title: string; text: string; pinned: boolean; hidden: boolean };
export type BoardDocument = {
  schemaVersion: 1;
  layout: typeof boardLayouts[number];
  theme: typeof boardThemes[number];
  header: { title: string; description: string };
  posts: BoardPost[];
};

export function initialBoardDocument(): BoardDocument {
  return { schemaVersion: 1, layout: 'grid', theme: 'paper', header: { title: '', description: '' }, posts: [] };
}

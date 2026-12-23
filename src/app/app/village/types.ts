export type Entry = {
  source: "yes24" | "apple-books";
  book: {
    itemId: number;
    title: string;
    author: string;
    link: string;
    coverUrl?: string;
    totalPages?: number;
  };
};
export type Note = {
  id: string;
  entry: Entry;
  nickname: string;
  reason: string;
  likes: number;
  liked: boolean;
  bookmarked?: boolean;
  mine: boolean;
  authorKey?: string;
  moderated?: boolean;
  version: number;
  createdAt: string;
};

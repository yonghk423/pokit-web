import type { LibraryBook } from "./library-shelves";

const NOISE_PATTERN =
  /기출|수능|모의고사|토익|TOEIC|자격증|문제집|형사법|행정법|민법|공무원|필기|실기|전산회계|컴퓨터활용|수험|합격|교재|워크북|단어장|라이트\s*\d|202[67]\s|학원|특강|내신|국어\s*영역|영어\s*영역|초등\s*\d|중학\s*\d|고등\s*\d|만화|코믹스|학습만화|동화|세트|어린이|주니어|육아|잉글리시|수영책|BOOKK|부크크|컬러링/i;

export function isCuratedBook(book: LibraryBook): boolean {
  if (!book.itemId || !book.title || !book.coverUrl) return false;
  const text = `${book.title} ${book.publisher} ${(book.description ?? "").slice(0, 140)}`;
  return !NOISE_PATTERN.test(text);
}

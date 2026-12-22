import "server-only";
import { GET as yesDetail } from "@/app/api/pokitstory-books/route";
import { lookupVillageEbook } from "@/lib/apple-books";

// Never fetch an address supplied by a reader. Trust metadata from the catalogue only.
export async function catalogue(source: string, itemId: number, link: string) {
  if (!Number.isSafeInteger(itemId) || itemId < 1 || typeof link !== "string")
    return null;
  if (
    source === "yes24" &&
    new RegExp(
      "^https://(?:www[.])?yes24[.]com/product/goods/" +
        itemId +
        "/?(?:[?#].*)?$",
      "i",
    ).test(link)
  ) {
    const res = await yesDetail(
      new Request(
        "https://www.pokitstory.com/api/pokitstory-books?operation=detail&query=" +
          itemId,
      ),
    );
    if (!res.ok) throw Error("catalogue");
    const b = (await res.json()).items?.[0];
    if (b?.itemId !== itemId) return null;
    return {
      source,
      book: {
        itemId,
        title: b.title,
        author: b.author,
        link: b.link,
        coverUrl: b.coverUrl,
        totalPages: b.totalPages,
      },
    };
  }
  const store =
    /^https:\/\/books\.apple\.com\/(us|jp|tw)\/book\/(?:[^?#]*\/)?id(\d+)\/?(?:[?#].*)?$/.exec(
      link,
    );
  if (source !== "apple-books" || !store || store[2] !== String(itemId))
    return null;
  const book = await lookupVillageEbook(itemId, store[1]);
  return book ? { source, book } : null;
}

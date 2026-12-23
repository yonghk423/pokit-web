const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export function initial(s: string) {
  return segmenter.segment(s).containing(0)?.segment ?? "";
}
export function size(s: string) {
  return Array.from(segmenter.segment(s)).length;
}
export function clean(s: string) {
  return s.normalize("NFC").replace(/\s+/gu, " ").trim();
}
const privateInfo =
  /https?:\/\/|www\.|\S+@\S+\.\w+|(?:\d[ .()-]?){9,}|[\p{Cc}\u202a-\u202e\u2066-\u2069]/iu;
// Narrow, explicit pre-publication filters. Reports cover abuse that requires context.
const abuseOrAds =
  /(?:씨발|개새끼|병신|죽어라|돈버는법|무료상담|대출문의|死ね|くたばれ|副業募集|去死|白痴|加賴|穩賺不賠|\b(?:fuck you|kill yourself|buy now|guaranteed profits?|dm me for)\b)/iu;
export function validText(s: string, nick = false) {
  const count = size(s);
  return (
    /[^\s\p{Cf}]/u.test(s) &&
    !privateInfo.test(s.normalize("NFKC")) &&
    !abuseOrAds.test(s.normalize("NFKC").replace(/\p{Cf}/gu, "")) &&
    (nick
      ? count >= 2 &&
        count <= 10 &&
        s.length <= 96 &&
        !/[@/]|admin|moderator|daylight|운영자|관리자|管理員|管理者|運営|데이라이트/i.test(
          s,
        )
      : count <= 120 && s.length <= 1024)
  );
}

import type { Locale } from "@/i18n/config";

export const topics = ["find", "save", "log", "daylight"] as const;
export type Topic = (typeof topics)[number];

type GuideCopy = {
  name: string;
  greeting: string;
  hint: string;
  bookHint: string;
  dismiss: string;
  close: string;
  back: string;
  search: string;
  store: string;
  intro: string;
  questions: Record<Topic, string>;
  answers: Record<Topic, string>;
};

export const guideCopy: Record<Locale, GuideCopy> = {
  ko: {
    name: "Daylight 앱 사용 도우미",
    greeting: "무엇이 궁금하세요?",
    hint: "서재 이용이 궁금하세요?",
    bookHint: "이 책을 기억해 두고 싶으세요?",
    dismiss: "말풍선 닫기",
    close: "대화 닫기",
    back: "다른 질문 보기",
    search: "책 검색하기",
    store: "App Store에서 받기",
    intro: "Daylight 둘러보기",
    questions: {
      find: "책은 어떻게 찾나요?",
      save: "읽고 싶은 책을 저장할 수 있나요?",
      log: "오늘 읽은 만큼 기록하고 싶어요",
      daylight: "Daylight는 어떤 앱인가요?",
    },
    answers: {
      find: "책 제목이나 저자 이름으로 무료로 검색할 수 있어요. 아직 고른 책이 없다면 검색창 아래에서 관심 있는 주제를 눌러 보세요.",
      save: "Daylight 앱에서 무료로 저장할 수 있어요. Library 탭의 ‘책 둘러보기’에서 원하는 책을 열고 ‘이 책 선택’을 눌러 주세요.",
      log: "날짜별 독서 기록은 Daylight Pro 유료 기능이에요. Library 탭에서 책을 열고 ‘독서 히스토리’를 눌러 주세요. 월간 달력에서 오늘을 선택한 뒤 아래 기록 카드를 누르면 읽은 분량과 메모를 입력해 저장할 수 있어요.",
      daylight: "Daylight는 사진과 글로 하루를 남기는 일기 앱이에요. 서재에 책을 담고 감상평을 쓰는 건 무료예요. 날짜별로 읽은 분량을 기록하려면 유료 구독인 Daylight Pro가 필요해요.",
    },
  },
  en: {
    name: "Daylight App Guide",
    greeting: "How can I help?",
    hint: "Need help with the library?",
    bookHint: "Want to save this book for later?",
    dismiss: "Dismiss tip",
    close: "Close chat",
    back: "Other questions",
    search: "Search for a book",
    store: "Download on the App Store",
    intro: "Explore Daylight",
    questions: {
      find: "How do I find a book?",
      save: "Can I save a book for later?",
      log: "How do I log today’s reading?",
      daylight: "What is Daylight?",
    },
    answers: {
      find: "Search for free by title or author. If you’re looking for ideas, try a topic below the search bar.",
      save: "You can save books for free in the Daylight app. Go to Library and tap “Book Picks”, choose a book, then tap “Select this book”.",
      log: "Daily reading logs require a paid Daylight Pro subscription. Open a book in your library and tap “Reading history”. Select today’s date in the monthly view, tap the entry card below the calendar, then enter how many pages you read, add an optional note and tap Save.",
      daylight: "Daylight is a diary app for photos and stories. Saving books and writing reviews are free. Tracking how many pages you read each day requires a paid Daylight Pro subscription.",
    },
  },
  ja: {
    name: "Daylightアプリの使い方ガイド",
    greeting: "何が気になりますか？",
    hint: "本棚の使い方をご案内します",
    bookHint: "この本をあとで読みたいですか？",
    dismiss: "吹き出しを閉じる",
    close: "チャットを閉じる",
    back: "ほかの質問を見る",
    search: "本を検索する",
    store: "App Storeでダウンロード",
    intro: "Daylightを見る",
    questions: {
      find: "本はどうやって探せますか？",
      save: "読みたい本を保存できますか？",
      log: "今日読んだ分を記録したいです",
      daylight: "Daylightはどんなアプリですか？",
    },
    answers: {
      find: "タイトルや著者名で無料で検索できます。読む本がまだ決まっていなければ、検索欄の下から気になるテーマを選んでみてください。",
      save: "Daylightアプリでは無料で本を保存できます。「Library」タブの「本を探す」から気になる本を開き、「この本を選ぶ」をタップしてください。",
      log: "日ごとの読書記録はDaylight Proの有料機能です。本棚で本を開き、「読書履歴」をタップします。月間カレンダーで今日の日付を選び、カレンダーの下のカードをタップすると、読んだページ数やメモを入力して保存できます。",
      daylight: "Daylightは写真と言葉で日々を綴る日記アプリです。本棚への本の追加や感想の記入は無料です。日ごとの読書量を記録するには、有料のDaylight Proへの登録が必要です。",
    },
  },
  "zh-TW": {
    name: "Daylight App 使用小幫手",
    greeting: "想了解什麼呢？",
    hint: "想知道怎麼使用書房嗎？",
    bookHint: "想把這本書存起來嗎？",
    dismiss: "關閉提示",
    close: "關閉對話",
    back: "查看其他問題",
    search: "搜尋書籍",
    store: "在 App Store 下載",
    intro: "認識 Daylight",
    questions: {
      find: "怎麼在書房找書？",
      save: "可以收藏想讀的書嗎？",
      log: "想記下今天讀了多少頁",
      daylight: "Daylight 是什麼樣的 App？",
    },
    answers: {
      find: "可以免費用書名或作者姓名搜尋。還沒決定要讀哪本書的話，可以點選搜尋欄下方感興趣的主題。",
      save: "可以在 Daylight App 免費收藏書籍。在「Library」分頁點選「找書」，開啟喜歡的書，再點「選擇此書」。",
      log: "每日閱讀紀錄是 Daylight Pro 的付費功能。在書櫃開啟一本書，點選「閱讀紀錄」。在月曆上選擇今天的日期，點一下月曆下方的紀錄卡片，就能輸入閱讀頁數和筆記並儲存。",
      daylight: "Daylight 是一款用照片和文字記錄日常的日記 App。收藏書籍和撰寫感想都是免費的。若要記錄每天讀了幾頁，則需付費訂閱 Daylight Pro。",
    },
  },
};

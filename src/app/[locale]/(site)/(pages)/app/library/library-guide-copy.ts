import type { Locale } from "@/i18n/config";

export const topics = ["find", "save", "log", "daylight", "support"] as const;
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
  help: string;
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
    help: "문의하기",
    questions: {
      find: "책은 어떻게 찾나요?",
      save: "읽고 싶은 책을 저장할 수 있나요?",
      log: "오늘 읽은 만큼 기록하고 싶어요",
      daylight: "Daylight는 어떤 앱인가요?",
      support: "다른 문의가 있어요",
    },
    answers: {
      find: "검색창에 제목이나 저자 이름을 적어 보세요. 아직 마음에 둔 책이 없다면 검색창 아래에서 끌리는 주제를 하나 골라 보세요.",
      save: "책 저장은 Daylight 앱에서 할 수 있어요. ‘책 추가’를 누르고 제목을 검색해 내 서재에 담아 보세요.",
      log: "Daylight Pro에서 책을 고르고 ‘독서 기록’을 열어 보세요. 날짜를 누르면 읽은 쪽수와 한 줄 메모를 남길 수 있어요.",
      daylight:
        "사진과 글로 하루를 남기는 일기 앱이에요. 내 서재에 책을 모으고 짧은 감상평도 적을 수 있어요.",
      support:
        "Daylight 지원 페이지에서 자주 묻는 질문을 확인하거나 이메일로 문의할 수 있어요. 어떤 화면에서 궁금한 점이 생겼는지 함께 알려 주세요.",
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
    help: "Contact support",
    questions: {
      find: "How do I find a book?",
      save: "Can I save a book for later?",
      log: "How do I log today’s reading?",
      daylight: "What is Daylight?",
      support: "I have another question",
    },
    answers: {
      find: "Search by title or author. If you’re still deciding what to read, pick a topic below the search bar and browse the books that come up.",
      save: "You can browse books here on the web. To save one for later, open Daylight, tap “Add book” and search for the title to add it to your library.",
      log: "In Daylight Pro, pick a book in your library and open its reading log. Choose the date you read to save your page number and a note about a favorite passage.",
      daylight:
        "Daylight is a diary for your photos and stories. You can also keep a personal bookshelf and write a short review of each book you read.",
      support:
        "The Daylight support page has answers to common questions and an email link. If you write to us, let us know which screen you were on.",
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
    help: "お問い合わせ",
    questions: {
      find: "本はどうやって探せますか？",
      save: "読みたい本を保存できますか？",
      log: "今日読んだ分を記録したいです",
      daylight: "Daylightはどんなアプリですか？",
      support: "ほかに聞きたいことがあります",
    },
    answers: {
      find: "タイトルや著者名で検索できます。読む本がまだ決まっていなければ、検索欄の下から気になるテーマを選んでみてください。",
      save: "ウェブでは本を探せます。あとで読みたい本は、Daylightアプリで「本を追加」を押してタイトルを検索し、自分の本棚に入れておきましょう。",
      log: "Daylight Proの本棚で本を選び、「読書記録」を開きます。読んだ日を選ぶと、読み進めたページと心に残った一節をメモできます。",
      daylight:
        "写真と言葉で一日を残す日記アプリです。自分の本棚に本を集めたり、読み終えた本の感想を書いたりできます。",
      support:
        "Daylightのサポートページで、よくある質問を確認したり、メールで問い合わせたりできます。どの画面で困ったかもお知らせください。",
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
    help: "聯絡我們",
    questions: {
      find: "怎麼在書房找書？",
      save: "可以收藏想讀的書嗎？",
      log: "想記下今天讀了多少頁",
      daylight: "Daylight 是什麼樣的 App？",
      support: "我有其他問題",
    },
    answers: {
      find: "在搜尋欄輸入書名或作者姓名。還沒決定要讀哪本書的話，可以從搜尋欄下方挑一個感興趣的主題逛逛。",
      save: "網頁版可以瀏覽書籍。想留著之後讀的話，請在 Daylight App 點「新增書」，搜尋書名後加入自己的書櫃。",
      log: "在 Daylight Pro 的書櫃選一本書，開啟「閱讀紀錄」。選擇閱讀日期，就能記下讀到哪一頁，順手寫下喜歡的句子。",
      daylight:
        "Daylight 是一款用照片和文字記錄日常的日記 App。你也可以在自己的書櫃裡收藏書籍，寫下讀後感想。",
      support:
        "Daylight 支援頁面提供常見問題解答，也可以透過電子郵件聯絡我們。來信時請告訴我們你在哪個畫面遇到問題。",
    },
  },
};

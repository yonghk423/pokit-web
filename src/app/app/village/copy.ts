export type Locale = "ko" | "en" | "ja" | "zh-TW";
const words = {
  namePlaceholder: ["닉네임 입력","Nickname","ニックネーム","暱稱"],
  nameSuggestion: ["이름 추천","Suggest","名前を提案","推薦名字"],
  nameAgreement: ["이용 규칙과 앱·웹 공개에 동의해요.","I agree to the rules and public sharing in the app and on the web.","利用ルールとアプリ・ウェブでの公開に同意します。","我同意使用規則及在 App 和網站上公開。"],
  welcomeName: ["마을에서 어떤 이름으로 불릴까요?", "Choose a name your neighbors will see", "村のみんなに表示する名前を決めてください", "請取一個讓村裡的朋友看見的名字"],
  nameHint: ["이웃에게 보일 닉네임을 2~10자로 지어주세요.", "Nickname, 2–10 characters", "ニックネーム（2〜10文字）", "暱稱（2 至 10 個字）"],
  nicknameTaken: [
    "이미 사용 중인 닉네임이에요.",
    "This nickname is already taken.",
    "このニックネームはすでに使われています。",
    "這個暱稱已有人使用。",
  ],
  nameUnavailable: ["이 닉네임은 사용할 수 없어요.", "This nickname can’t be used.", "この名前は使えません。", "這個暱稱無法使用。"],
  enterVillage: ["확인", "OK", "確認", "確認"],

  language: ["언어 변경", "Change language", "言語を変更", "切換語言"],
  loading: ["추천을 불러오는 중", "Loading picks", "おすすめを読み込み中", "正在載入推薦"],
  menu: ["더보기", "More options", "その他", "更多選項"],
  reportPost: ["추천 글 신고", "Report note", "投稿を通報", "檢舉貼文"],
  reportName: ["닉네임 신고", "Report nickname", "名前を通報", "檢舉暱稱"],
  hide: ["이 글 숨기기", "Hide this note", "この投稿を非表示", "隱藏這篇貼文"],
  block: ["작성자 차단", "Block reader", "投稿者をブロック", "封鎖作者"],
  blockAsk: [
    "이 독자가 쓴 추천이 모두 숨겨져요. 내 추천에서 차단을 해제할 수 있어요.",
    "All picks from this reader will be hidden. Unblock them in My picks.",
    "この人の投稿をすべて非表示にします。自分の投稿から解除できます。",
    "此作者的所有推薦都會隱藏，可在我的推薦中解除。",
  ],
  reported: [
    "신고를 접수하고 이 글을 숨겼어요.",
    "Report received. This note is now hidden.",
    "通報を受け付け、投稿を非表示にしました。",
    "已收到檢舉並隱藏貼文。",
  ],
  reason: ["신고 사유", "Reason for reporting", "通報の理由", "檢舉原因"],
  send: ["신고하고 숨기기", "Report and hide", "通報して非表示", "檢舉並隱藏"],
  spam: ["광고·도배", "Spam or advertising", "広告・スパム", "廣告或垃圾訊息"],
  abuse: [
    "욕설·혐오·괴롭힘",
    "Abuse, hate or harassment",
    "暴言・差別・嫌がらせ",
    "辱罵、仇恨或騷擾",
  ],
  threat: ["위협·폭력", "Threats or violence", "脅迫・暴力", "威脅或暴力"],
  personal: [
    "개인정보 노출",
    "Exposed personal details",
    "個人情報の公開",
    "洩漏個資",
  ],
  other: [
    "기타 규칙 위반",
    "Other rule violation",
    "その他の違反",
    "其他違規行為",
  ],
  blocks: [
    "차단한 독자",
    "Blocked readers",
    "ブロック中の読者",
    "已封鎖的讀者",
  ],
  noBlocks: [
    "차단한 독자가 없어요.",
    "No blocked readers.",
    "ブロック中の読者はいません。",
    "尚未封鎖任何讀者。",
  ],
  unblock: ["차단 해제", "Unblock", "解除", "解除封鎖"],
  anonymous: ["익명 독자", "Reader", "匿名の読者", "匿名讀者"],
  safety: [
    "이용 규칙과 개인정보",
    "Rules and privacy",
    "利用ルールとプライバシー",
    "使用規範與隱私",
  ],
  rules: [
    "책을 읽은 경험을 존중해 주세요. 개인정보, 광고, 혐오, 괴롭힘, 위협, 사칭은 허용하지 않아요. 부적절한 글과 닉네임은 더보기에서 신고하거나 차단할 수 있어요.",
    "Respect other readers. No private details, ads, hate, harassment, threats or impersonation. Use More options to report a post or nickname, or block a reader.",
    "読者を尊重しましょう。個人情報、広告、差別、嫌がらせ、脅迫、なりすましは禁止です。その他から投稿や名前の通報、ブロックができます。",
    "請尊重其他讀者。禁止個資、廣告、仇恨、騷擾、威脅和冒名。可從更多選項檢舉貼文、暱稱或封鎖作者。",
  ],
  data: [
    "닉네임, 책, 추천 이유와 게시 시각은 앱과 웹에 공개돼요. 공감 수만 공개하며 개인 서재와 일기는 공유하지 않아요. 익명 계정은 복구가 어려울 수 있어요.",
    "Your nickname, edition, note and posting time are public in the app and on the web. Only reaction counts are public. Your library and diary stay private. Anonymous access may be lost.",
    "名前、本、推薦文、投稿日時はアプリとウェブで公開されます。共感は件数のみ公開し、本棚や日記は非公開です。匿名アカウントは復元できない場合があります。",
    "暱稱、書籍、推薦理由及發佈時間會在 App 和網頁公開。僅公開愛心數，書櫃和日記維持私密。匿名帳號可能無法復原。",
  ],
  retention: [
    "안전 운영을 위해 신고된 내용과 사유는 30일, 처리 이력은 90일, 이용량 제한 기록은 24시간 보관 후 정리해요. 신고자 정보는 공개하지 않아요. 신고는 24시간 안에 처음 검토하는 것을 목표로 해요.",
    "We keep reported content and reasons for 30 days, moderation logs for 90 days and usage limit records for 24 hours before cleanup. Reporter details stay private. We aim to review each report within 24 hours.",
    "安全のため通報内容と理由は30日、対応履歴は90日、利用制限の記録は24時間の保存後に削除します。通報者は非公開です。通報は24時間以内の初回確認を目指します。",
    "為維護安全，檢舉內容與原因保留 30 天、處理紀錄 90 天、用量紀錄 24 小時後清除。檢舉人資訊不公開。我們以在 24 小時內初步審查檢舉為目標。",
  ],
  erase: [
    "내 공개 활동 삭제",
    "Delete public activity",
    "公開した活動を削除",
    "刪除公開活動",
  ],
  eraseAsk: [
    "닉네임, 추천과 공감이 영구 삭제돼요. 계정, 차단 설정, 서재와 일기는 남아요. 익명 계정 전체 삭제는 앱 설정에서 할 수 있어요.",
    "Permanently delete your nickname, picks and likes. Your account, blocks, library and diary remain. To delete the anonymous account, use app settings.",
    "名前、投稿、共感を完全に削除します。アカウント、ブロック設定、本棚、日記は残ります。匿名アカウントはアプリ設定で削除できます。",
    "永久刪除暱稱、推薦和愛心。帳號、封鎖設定、書櫃及日記會保留。若要刪除匿名帳號，請前往 App 設定。",
  ],
  erased: [
    "공개 활동을 삭제했어요.",
    "Public activity deleted.",
    "公開した活動を削除しました。",
    "已刪除公開活動。",
  ],
  readOnly: [
    "지금은 읽기 전용이에요. 담기, 신고, 차단과 삭제는 가능해요.",
    "Read-only for now. Saving, reporting, blocking and deleting remain available.",
    "現在は閲覧のみです。保存、通報、ブロック、削除は利用できます。",
    "目前為唯讀。仍可收藏、檢舉、封鎖和刪除。",
  ],
  maintenance: [
    "잠시 마을을 정비하고 있어요.",
    "Village is under maintenance.",
    "ただいまメンテナンス中です。",
    "村莊維護中。",
  ],
  library: ["서재로", "Back to Library", "本棚へ", "回到書櫃"],
  limited: [
    "요청이 많아요. 잠시 후 다시 시도해 주세요.",
    "Too many requests. Try again later.",
    "リクエストが多すぎます。しばらくしてからお試しください。",
    "請求過多，請稍後再試。",
  ],
  restricted: [
    "이 계정의 게시 또는 닉네임 사용이 제한됐어요.",
    "Posting or nickname use is restricted for this account.",
    "このアカウントの投稿または名前の利用は制限されています。",
    "此帳號的發文或暱稱功能受到限制。",
  ],
  moderated: [
    "운영자가 비공개로 전환했어요.",
    "Hidden by a moderator.",
    "運営により非公開になりました。",
    "管理員已將此推薦設為不公開。",
  ],
  contact: ["문의", "Contact", "お問い合わせ", "聯絡我們"],
  rulesConsent: [
    "이용 규칙에 동의해요.",
    "I agree to the community rules.",
    "利用ルールに同意します。",
    "我同意使用規範。",
  ],

  all: ["전체", "All", "すべて", "全部"],
  feed: ["이웃의 책 추천", "Neighbors’ picks", "みんなのおすすめ", "鄰居推薦"],
  mine: ["내 추천", "My picks", "自分の投稿", "我的推薦"],
  recommend: ["책 추천하기", "Recommend", "本をすすめる", "推薦書籍"],
  edit: ["수정", "Edit", "編集", "編輯"],
  remove: ["삭제", "Delete", "削除", "刪除"],
  confirm: [
    "추천을 삭제할까요? 서재의 책은 남아요.",
    "Delete this pick? The book stays in your library.",
    "本棚に残したまま投稿を削除しますか？",
    "刪除這篇推薦嗎？書仍留在書櫃。",
  ],
  pages: ["쪽", " pp.", "ページ", " 頁"],
  like: ["공감", "Like", "共感", "喜歡"],
  add: ["서재에 담기", "Add to Library", "本棚に追加", "加入書櫃"],
  added: ["담았어요", "Added", "追加しました", "已加入"],
  exists: ["이미 서재에 있어요", "In Library", "追加済み", "已在書櫃中"],
  reveal: ["책 보기", "View book", "本を見る", "查看書籍"],
  nick: ["닉네임", "Nickname", "ニックネーム", "暱稱"],
  rename: ["닉네임 변경", "Change nickname", "名前を変更", "變更暱稱"],
  names: [
    "기존 추천의 닉네임도 바뀌어요.",
    "Also updates your previous picks.",
    "以前の投稿にも反映されます。",
    "也會更新先前的推薦。",
  ],
  suggest: ["다른 이름", "Suggest a name", "別の名前", "換個名字"],
  reader: ["책갈피", "Leaf", "しおり", "小書籤"],
  close: ["닫기", "Close", "閉じる", "關閉"],
  reasonTitle: ["추천 이유", "Recommendation", "おすすめの理由", "推薦理由"],
  invalidReason: [
    "추천 이유는 1~120자로 써 주세요. 연락처, 링크, 광고와 모욕 표현은 제외해 주세요.",
    "Use 1–120 characters. Omit links, contact details, ads and insults.",
    "推薦文は1〜120文字です。連絡先、リンク、広告、侮辱表現は使えません。",
    "推薦理由限 1–120 字，請勿提供聯絡方式、連結、廣告或侮辱性言論。",
  ],
  why: [
    "이 책을 추천하는 이유를 적어 주세요.",
    "Why recommend this book?",
    "この本をすすめる理由を書いてください。",
    "寫下你推薦這本書的理由。",
  ],
  consent: [
    "닉네임, 책, 추천 이유와 게시 시각을 앱과 웹에 공개하는 데 동의해요. 개인정보와 광고는 올리지 않아요. 기기를 바꾸거나 익명 계정을 잃으면 글을 관리하기 어려울 수 있어요.",
    "I agree to share my nickname, book, note and posting time publicly in the app and on the web. No personal information or ads. Changing devices or losing my anonymous account may prevent me from managing my posts.",
    "ニックネーム、本、推薦文、投稿日時をアプリとウェブで公開することに同意します。個人情報や広告は投稿しません。機種変更や匿名アカウントの紛失で投稿を管理できなくなる場合があります。",
    "我同意在 App 和網頁上公開暱稱、書籍、推薦理由和發佈時間。不分享個資或廣告。更換裝置或遺失匿名帳號後可能無法管理貼文。",
  ],
  publish: ["게시하기", "Publish", "投稿", "發佈"],
  save: ["저장", "Save", "保存", "儲存"],
  cancel: ["취소", "Cancel", "キャンセル", "取消"],
  done: ["목록으로", "Back to picks", "一覧へ", "回到列表"],
  verify: ["등록 확인", "Check submission", "投稿を確認", "確認是否已發佈"],
  uncertain: [
    "전송 결과를 확인해 주세요.",
    "Please check whether your note was saved.",
    "投稿結果を確認してください。",
    "請確認發佈結果。",
  ],
  conflict: [
    "최신 글이 바뀌었어요. 다시 열어 확인해 주세요.",
    "This post changed. Reopen it to review.",
    "投稿が更新されました。開き直してください。",
    "貼文已更新，請重新開啟。",
  ],
  duplicate: [
    "이미 추천한 판본이에요. 기존 추천을 수정할 수 있어요.",
    "Already recommended. You can edit your note.",
    "投稿済みの版です。編集できます。",
    "這個版本已推薦，可編輯原文。",
  ],
  invalid: [
    "닉네임은 2~10자, 추천 이유는 1~120자로 써 주세요. 연락처, 링크, 광고와 모욕 표현은 제외해 주세요.",
    "Use a 2–10 character name and a 1–120 character note. Omit links, contact details, ads and insults.",
    "名前は2〜10文字、推薦文は1〜120文字です。連絡先、リンク、広告、侮辱表現は使えません。",
    "暱稱限 2–10 字，理由限 1–120 字。請勿提供聯絡方式、連結、廣告或侮辱性言論。",
  ],
  edition: [
    "서점에서 이 판본을 확인하지 못했어요.",
    "Could not verify this edition.",
    "書店でこの版を確認できませんでした。",
    "無法確認此版本。",
  ],
  missing: [
    "삭제된 추천이에요.",
    "This pick was removed.",
    "削除された投稿です。",
    "推薦已刪除。",
  ],
  expired: [
    "Village에 다시 입장해 주세요.",
    "Please reopen Village.",
    "Villageを開き直してください。",
    "請重新開啟 Village。",
  ],
  retry: ["다시 시도", "Retry", "再試行", "重試"],
  failed: [
    "요청을 처리하지 못했어요. 다시 시도해 주세요.",
    "Could not complete the request. Try again.",
    "処理できませんでした。もう一度お試しください。",
    "無法完成，請重試。",
  ],
  empty: [
    "아직 추천이 없어요.",
    "No recommendations yet.",
    "まだ投稿がありません。",
    "還沒有推薦。",
  ],
  more: ["더 보기", "More", "もっと見る", "載入更多"],
  invite: [
    "Village 탭이 있는 Daylight 앱에서 책을 추천하고 공감을 남길 수 있어요.",
    "Recommend books and leave likes in versions of Daylight with the Village tab.",
    "VillageタブのあるDaylightアプリで、本をおすすめしたり共感を送ったりできます。",
    "在有 Village 分頁的 Daylight App 中，你可以推薦書籍和按愛心。",
  ],
  install: [
    "App Store에서 Daylight 받기",
    "Get Daylight on the App Store",
    "App StoreでDaylightを入手",
    "在 App Store 下載 Daylight",
  ],
};
export type Word = keyof typeof words;
export function language(locale: string): Locale {
  return locale === "ko" || locale === "ja" || locale === "zh-TW"
    ? locale
    : "en";
}
export function translate(locale: Locale) {
  const i = ["ko", "en", "ja", "zh-TW"].indexOf(locale);
  return (word: Word) => words[word][i];
}
export function message(error: unknown): Word {
  return error instanceof Error && Object.hasOwn(words, error.message)
    ? (error.message as Word)
    : "failed";
}

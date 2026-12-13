import type { Locale } from "@/i18n/config";

type Copy = {
  title: string;
  country: string;
  gender: string;
  age: string;
  skip: string;
  genders: [string, string, string];
  note: string;
  consent: string;
  placeholder: string;
  send: string;
  operator: string;
  visitor: string;
  reply: string;
  resume: string;
  reset: string;
  confirm: string;
  failure: string;
  retry: string;
  limited: string;
  sync: string;
  waiting: string;
};

export const chatCopy: Record<Locale, Copy> = {
  ko: {
    title: "운영자에게 피드백 보내기",
    country: "국적",
    gender: "성별",
    age: "연령대",
    skip: "응답 안 함",
    genders: ["여성", "남성", "기타"],
    note: "선택한 정보와 메시지를 운영자의 비공개 Slack 채널로 보내요. 답변을 위해 대화는 Supabase에 저장돼요. 연락처나 민감한 내용은 적지 마세요.",
    consent: "문의 처리와 서비스 개선을 위한 전송에 동의해요",
    placeholder: "어떤 점이 더 좋아지면 좋을까요?",
    send: "보내기",
    operator: "운영자",
    visitor: "나",
    reply: "운영자 답변이 도착했어요",
    resume: "운영자와 대화 이어가기",
    reset: "새 문의",
    confirm: "새 문의를 시작하면 이 기기에서 이전 대화와 이후 답변을 볼 수 없어요. 계속할까요?",
    failure: "보내지 못했어요. 잠시 후 다시 시도하거나 이메일로 문의해 주세요.",
    retry: "다시 연결",
    limited: "메시지가 많아요. 잠시 후 다시 시도해 주세요.",
    sync: "대화를 불러오지 못했어요.",
    waiting: "답변은 이 기기의 같은 브라우저나 앱에서 확인해 주세요. 시간이 걸릴 수 있어요.",
  },
  en: {
    title: "Send feedback to the team",
    country: "Nationality",
    gender: "Gender",
    age: "Age group",
    skip: "Prefer not to say",
    genders: ["Female", "Male", "Other"],
    note: "Messages and optional answers go to our private Slack channel. We store chat on Supabase so we can reply. Leave out contact and sensitive details.",
    consent: "I agree to share this for support and service improvements.",
    placeholder: "What could we improve?",
    send: "Send",
    operator: "Team",
    visitor: "You",
    reply: "You have a new reply",
    resume: "Continue your conversation",
    reset: "New inquiry",
    confirm: "Start over? You’ll lose access to this conversation and any future replies to it.",
    failure: "Couldn’t send. Try again later or email us.",
    retry: "Reconnect",
    limited: "Too many messages. Please try again later.",
    sync: "Couldn’t load the conversation.",
    waiting: "Check back in this browser or app on this device for a reply. It may take a while.",
  },
  ja: {
    title: "運営にフィードバックを送る",
    country: "国籍",
    gender: "性別",
    age: "年代",
    skip: "回答しない",
    genders: ["女性", "男性", "その他"],
    note: "任意の回答とメッセージを運営の非公開Slackチャンネルに送り、返信のために会話をSupabaseに保存します。連絡先や機密情報は入力しないでください。",
    consent: "お問い合わせ対応とサービス改善のための送信に同意します。",
    placeholder: "改善してほしい点をお聞かせください",
    send: "送信",
    operator: "運営",
    visitor: "自分",
    reply: "運営から返信が届きました",
    resume: "運営との会話を続ける",
    reset: "新しい相談",
    confirm: "前の会話と今後の返信は見られなくなります。新しい相談を始めますか？",
    failure: "送信できませんでした。後でもう一度お試しいただくか、メールでご連絡ください。",
    retry: "再接続",
    limited: "送信が集中しています。後でお試しください。",
    sync: "会話を読み込めませんでした。",
    waiting: "返信には時間がかかる場合があります。この端末の同じブラウザまたはアプリでご確認ください。",
  },
  "zh-TW": {
    title: "向團隊傳送意見回饋",
    country: "國籍",
    gender: "性別",
    age: "年齡層",
    skip: "不回答",
    genders: ["女性", "男性", "其他"],
    note: "訊息和選填資料將傳至團隊的私人 Slack 頻道。對話會儲存在 Supabase 以便回覆。請勿填寫聯絡方式或敏感資訊。",
    consent: "我同意傳送資料供客服回覆及改善服務使用。",
    placeholder: "你希望我們改善什麼？",
    send: "傳送",
    operator: "團隊",
    visitor: "我",
    reply: "收到團隊的新回覆",
    resume: "繼續和團隊對話",
    reset: "新問題",
    confirm: "開始新對話後將無法查看舊對話及後續回覆。要繼續嗎？",
    failure: "傳送失敗。請稍後再試或來信聯絡我們。",
    retry: "重新連線",
    limited: "訊息過多，請稍後再試。",
    sync: "無法載入對話。",
    waiting: "回覆可能需要一些時間，請在此裝置的同一個瀏覽器或 App 查看。",
  },
};

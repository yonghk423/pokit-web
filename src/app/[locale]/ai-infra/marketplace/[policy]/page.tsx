import { notFound } from "next/navigation";
import { PillLink } from "@/components/pill-button";
import { site } from "@/config/site";

const policies = {
  privacy: {
    title: "Web Brief 개인정보 처리방침",
    sections: [
      [
        "조회하는 정보",
        "Web Brief의 MCP는 공개된 POKIT 웹 컴포넌트, 디자인 토큰의 사용 경로와 화면 검토 링크를 제공합니다. 계정 연결은 필요하지 않습니다. 서버는 요청에 따라 컴포넌트 검색어, 토큰 분류·이름·제안 색상 또는 검토 시나리오와 화면 너비를 처리합니다. 검토 링크에는 공개 화면 주소, 예시 검색 조건, 화면 너비, 변경 색상과 UI 요소 위치가 담길 수 있습니다.",
      ],
      [
        "MCP 요청과 접속 기록의 보관 기간",
        "POKIT은 응답을 만드는 동안에만 MCP 입력과 조회 결과를 처리하며, 요청이 끝나면 이를 별도 데이터베이스에 보관하지 않습니다. 호스팅 제공사 Vercel은 서비스 운영과 장애 분석을 위해 IP 주소, 요청 시간, 응답 상태 등을 처리할 수 있습니다. 실행 로그의 조회 기간은 Vercel 요금제와 관측 기능 설정에 따라 정해집니다. ChatGPT의 대화 기록은 OpenAI의 개인정보 처리방침과 계정 설정을 따릅니다.",
      ],
      [
        "선택 사항인 의견 정리",
        "검토 링크를 만드는 것만으로는 의견을 저장하거나 전송하지 않습니다. 웹에서 ‘문서로 정리’를 선택하면 의견과 핀 설명을 OpenAI API에 보내 초안을 만듭니다. POKIT은 응답 저장을 끄고 요청합니다. OpenAI는 오용 방지 기록을 기본적으로 최대 30일간 보관하며, 법적 의무나 안전상 필요한 경우 더 오래 보관할 수 있습니다. 초안은 30분간 전송할 수 있으며 전송을 확인하기 전에는 POKIT 의견 저장소에 기록되지 않습니다.",
      ],
      [
        "제출한 의견과 삭제 요청",
        "‘Slack으로 보내기’를 최종 확인하면 개선 요청을 검토하기 위해 의견 원문, 정리본과 핀 링크를 POKIT의 Supabase 저장소에 남깁니다. 제출한 의견은 자동 만료 기한 없이 운영자가 삭제할 때까지 보관합니다. n8n이 예약 실행되면 화면에 표시된 공개 Slack 채널에 세 항목을 전달합니다. Slack 메시지는 워크스페이스와 채널의 보관 설정에 따라 유지됩니다. 저장된 의견이나 Slack 메시지의 삭제를 원하시면 아래 이메일로 제출 시각과 검토 대상을 알려 주세요.",
      ],
      [
        "공유 링크 유의 사항",
        "핀 링크에는 화면 상태와 검색어가 포함될 수 있고 링크 자체에는 만료 기한이 없습니다. 저장소에서 의견을 삭제해도 이미 복사한 링크는 계속 열릴 수 있습니다. 도구 입력과 의견, 공유할 화면에 개인정보나 기밀 정보를 넣지 마세요.",
      ],
    ],
  },
  terms: {
    title: "Web Brief 이용약관",
    sections: [
      [
        "서비스 범위",
        "Web Brief는 문서화된 POKIT 컴포넌트의 코드에서 색상 사용 경로를 추적합니다. 조건부 사용을 포함하므로 실제 적용 여부는 예시와 화면에서 확인하세요. 변경안은 미리보기에 적용되며 운영 화면과 Storybook의 검색 폼을 같은 조건에서 비교할 수 있습니다.",
      ],
      [
        "이용 조건",
        "서비스 운영을 방해하는 자동 대량 요청이나 비공개 정보에 접근하려는 요청을 보내지 마세요. 공개 자료의 재사용에는 해당 자료에 표시된 권리와 조건이 적용됩니다.",
      ],
      [
        "서비스 변경",
        "서비스 운영에 따라 조회 가능한 항목과 제공 범위가 변경될 수 있습니다. ChatGPT에서 이용할 때는 OpenAI 서비스의 이용약관도 적용됩니다.",
      ],
    ],
  },
} as const;

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ policy: string }>;
}) {
  const { policy } = await params;
  if (policy !== "privacy" && policy !== "terms") notFound();
  const document = policies[policy];

  return (
    <main
      lang="ko"
      className="mx-auto max-w-3xl space-y-7 px-5 py-12 leading-7"
    >
      <PillLink href="/ko/ai-infra/marketplace">Web Brief</PillLink>
      <h1 className="text-3xl font-semibold">{document.title}</h1>
      {document.sections.map(([heading, content]) => (
        <section
          key={heading}
          className="space-y-2 border-t border-ink/15 pt-5"
        >
          <h2 className="text-lg font-semibold">{heading}</h2>
          <p>{content}</p>
        </section>
      ))}
      {policy === "privacy" && (
        <nav className="flex flex-wrap gap-4 underline" aria-label="서비스별 보관 기준">
          <a href="https://vercel.com/docs/logs/runtime">Vercel 실행 로그</a>
          <a href="https://developers.openai.com/api/docs/guides/your-data">OpenAI API 보관 기준</a>
          <a href="https://slack.com/help/articles/203457187-Customize-data-retention-in-Slack">Slack 메시지 보관 설정</a>
        </nav>
      )}
      <p>
        운영 문의{" "}
        <a className="underline" href={"mailto:" + site.supportEmail}>
          {site.supportEmail}
        </a>
      </p>
    </main>
  );
}

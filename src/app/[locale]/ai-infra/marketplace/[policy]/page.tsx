import { notFound } from "next/navigation";
import { PillLink } from "@/components/pill-button";
import { site } from "@/config/site";

const policies = {
  privacy: {
    title: "Web Brief 개인정보 처리방침",
    sections: [
      [
        "조회하는 정보",
        "Web Brief의 MCP는 공개된 POKIT 웹 컴포넌트, 디자인 토큰과 검색 검토 링크를 제공합니다. 계정 연결은 필요하지 않습니다. 서버는 요청에 따라 컴포넌트 검색어, 토큰 분류 또는 검토 시나리오와 화면 너비를 처리합니다. 검토 링크에는 공개 화면 주소, 예시 검색 조건, 화면 너비와 UI 요소 위치가 담깁니다.",
      ],
      [
        "처리와 저장",
        "Web Brief의 MCP 코드는 도구 입력이나 조회 결과를 별도 데이터베이스에 저장하지 않습니다. 요청을 처리하는 호스팅 인프라에서 IP 주소, 요청 시간, 응답 상태 등 접속 기록이 처리될 수 있습니다. 도구 입력에 개인정보나 기밀 정보를 넣지 마세요.",
      ],
      [
        "ChatGPT와 AI Infra",
        "ChatGPT 대화 및 도구 사용에는 OpenAI의 개인정보 처리방침과 계정 설정이 적용됩니다. MCP에서 검토 링크를 만드는 작업은 의견을 저장하거나 Slack에 전송하지 않습니다. POKIT AI Infra에서 의견 정리를 직접 요청하면 의견과 핀 설명이 OpenAI에 전달됩니다. Slack 전송을 확인하면 POKIT의 의견 저장소에 원문과 정리본을 저장하고, 화면에 표시된 Slack 채널에 원문, 정리본과 핀 링크를 공유합니다. 저장된 의견은 자동으로 만료되지 않으며 아래 주소로 삭제를 요청할 수 있습니다.",
      ],
    ],
  },
  terms: {
    title: "Web Brief 이용약관",
    sections: [
      [
        "서비스 범위",
        "Web Brief는 POKIT 매거진 검색을 검토할 수 있도록 운영 화면과 Storybook 예시에 같은 검색 조건과 화면 너비를 적용한 링크를 제공합니다. Storybook은 예시 데이터를 사용합니다. 검토 항목은 각 화면을 열어 직접 확인할 수 있습니다. Web Brief는 공개 POKIT 웹 디자인 시스템 정보도 조회합니다.",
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
      <p>
        운영 문의{" "}
        <a className="underline" href={"mailto:" + site.supportEmail}>
          {site.supportEmail}
        </a>
      </p>
    </main>
  );
}

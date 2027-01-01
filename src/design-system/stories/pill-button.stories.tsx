import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { useReportPage } from "@/app/[locale]/ai-infra/admin/analytics/use-report-page";
import report from "@/app/[locale]/ai-infra/admin/analytics/analytics.module.css";
import { PillButton, PillLink } from "@/components/pill-button";
import { catalog } from "../catalog";
import { archiveHref } from "./fixtures";

const meta = {
  title: "컴포넌트/입력 및 작업/공통 버튼",
  component: PillButton,
  args: {
    children: "기획서 생성",
    disabled: false,
    type: "button",
    onClick: fn(),
  },
  argTypes: {
    children: { description: "라벨", control: "text" },
    disabled: { description: "비활성", control: "boolean" },
    type: {
      description: "동작 유형",
      options: ["button", "submit", "reset"],
      control: "select",
    },
  },
  parameters: {
    controls: { include: ["children", "disabled", "type"] },
    docs: {
      description: {
        component:
          catalog.PillButton[1] +
          " 라벨에는 사용자에게 일어날 동작을 적습니다. leadingIcon으로 기본 점을 장식용 아이콘으로 바꿀 수 있습니다. 입력 조건을 충족할 때까지 기다리는 작업에는 비활성 상태를 사용합니다.",
      },
    },
  },
} satisfies Meta<typeof PillButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "기본" };

export const LeadingIcon: Story = {
  name: "앞쪽 아이콘",
  args: { children: "보고서 다운로드", leadingIcon: <span>↓</span> },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: /^보고서 다운로드$/ }),
    ).toBeVisible();
  },
};

export const Disabled: Story = {
  name: "비활성",
  args: { children: "제출 대기", disabled: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "제출 대기" }),
    ).toBeDisabled();
  },
};

export const Keyboard: Story = {
  name: "키보드 포커스와 실행",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await expect(
      canvas.getByRole("button", { name: "기획서 생성" }),
    ).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

export const Navigation: Story = {
  name: "페이지 이동",
  render: () => <PillLink href={archiveHref}>모두 보기</PillLink>,
  parameters: { controls: { disable: true } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "모두 보기" }),
    ).toHaveAttribute("href", archiveHref);
  },
};
export const Busy: Story = {
  name: "처리 중",
  args: { children: "저장 중…", disabled: true, "aria-busy": true },
};
export const LongLabel: Story = {
  name: "긴 동작 레이블",
  args: { children: "이번 주에 읽은 모든 이야기 확인하기" },
};

function ReportExample() {
  const page = useReportPage("방문자 순위", 11, 5);
  return (
    <div className={report.desk} style={{ minHeight: 0, padding: 0 }}>
      <div className={report.root}>
        <div style={{ padding: 12 }}>
          <strong>방문자 순위</strong>
          <ol start={page.start + 1}>
            {Array.from({ length: page.end - page.start }, (_, i) => (
              <li key={i}>{page.start + i + 1}위</li>
            ))}
          </ol>
          {page.controls}
        </div>
      </div>
    </div>
  );
}

export const ReportPages: Story = {
  name: "목록 범위와 전체 보기",
  render: () => <ReportExample />,
  parameters: { controls: { disable: true } },
  play: async ({ canvas, userEvent }) => {
    const previous = canvas.getByRole("button", {
      name: "방문자 순위 이전 페이지",
    });
    const next = canvas.getByRole("button", {
      name: "방문자 순위 다음 페이지",
    });
    const range = canvas.getByRole("combobox", {
      name: "방문자 순위 표시 범위",
    });
    await expect(previous).toBeDisabled();
    await userEvent.click(next);
    await expect(canvas.getByText("6위")).toBeVisible();
    await userEvent.click(next);
    await expect(canvas.getAllByRole("listitem")).toHaveLength(1);
    await expect(next).toBeDisabled();
    await userEvent.selectOptions(range, "-1");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(11);
    await expect(previous).toBeDisabled();
    await expect(next).toBeDisabled();
    await userEvent.selectOptions(range, "0");
    await expect(canvas.getAllByRole("listitem")).toHaveLength(5);
  },
};

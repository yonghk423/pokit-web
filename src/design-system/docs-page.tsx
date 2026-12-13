import { useContext, useState } from "react";
import {
  Controls,
  Description,
  DocsContext,
  Primary,
  Stories,
  Title,
  useOf,
} from "@storybook/addon-docs/blocks";
import { references } from "./references";
import { bookLink } from "./book-link";
import s from "./handbook.module.css";

function Review({ item }: { item: (typeof references)[string] }) {
  const stories = useContext(DocsContext).componentStories();
  const [choice, setChoice] = useState("");
  const [message, setMessage] = useState("");
  const [fallback, setFallback] = useState("");
  const example = stories.find((story) => story.id === choice) ?? stories[0];
  const link = bookLink(example.id);
  async function copy() {
    const text = [
      item.label + " · " + example.name,
      new URL(link.href, window.location.href).href,
      "",
      "검토 항목　" + item.check,
      "기대 동작　" + item.behavior,
      "",
      "기기와 화면 너비　",
      "재현 순서　",
      "실제 결과　",
      "개선 의견　",
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setFallback("");
      setMessage("복사했습니다. 의견을 작성할 곳에 붙여 넣으세요.");
    } catch {
      setMessage("아래 양식을 선택해 복사하세요.");
      setFallback(text);
    }
  }
  return (
    <>
      <div className={s.review}>
        <select
          aria-label="검토할 예시"
          value={example.id}
          onChange={(event) => {
            setChoice(event.target.value);
            setFallback("");
            setMessage("");
          }}
        >
          {stories.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <a {...link}>예시 열기</a>
        <button type="button" onClick={copy}>
          검토 양식 복사
        </button>
      </div>
      <p className={s.hint} role="status">
        {message}
      </p>
      {fallback && <pre className={s.fallback}>{fallback}</pre>}
    </>
  );
}

export function ComponentDocs() {
  const { story } = useOf("story", ["story"]);
  const entry = Object.entries(references).find(([, item]) =>
    story.id.startsWith(item.id + "--"),
  );
  return (
    <>
      {entry && (
        <div className={"sb-unstyled " + s.eyebrow}>
          {entry[1].group}　/　{entry[0]}
        </div>
      )}
      <Title />
      {entry ? (
        <div lang="ko" className={"sb-unstyled " + s.book}>
          <p>{entry[1].use}</p>
          <dl className={s.spec}>
            <div>
              <dt>동작 기준</dt>
              <dd>{entry[1].behavior}</dd>
            </div>
            <div>
              <dt>검토 항목</dt>
              <dd>{entry[1].check}</dd>
            </div>
          </dl>
          <code className={s.source}>src/components/{entry[1].file}.tsx</code>
          <Review key={entry[1].id} item={entry[1]} />
        </div>
      ) : (
        <Description />
      )}
      <Primary />
      <Controls />
      <Stories />
    </>
  );
}

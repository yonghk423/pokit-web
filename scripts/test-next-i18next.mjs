import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const require = createRequire(import.meta.url);
const { locales } = require("../src/i18n/config.ts");
const { loadMessages, translationsFor } = require("../src/i18n/server.ts");
const { I18nProvider, useT } = require("next-i18next/client");
const namespaces = readdirSync(new URL("../src/i18n/messages/ko/", import.meta.url)).map(file => file.replace(/\.json$/, ""));

test("concurrent server loaders return only the requested language and match the source JSON", async () => {
  await Promise.all(locales.flatMap(locale => namespaces.map(async ns => {
    const expected = require(`../src/i18n/messages/${locale}/${ns}.json`);
    const messages = await loadMessages(locale, ns);
    assert.deepEqual(messages, expected);
    const { i18n, lng } = await translationsFor(locale).getT(ns, { lng: locale });
    assert.equal(lng, locale);
    assert.deepEqual(Object.keys(i18n.store.data), [locale]);
  })));
});

test("Nana renders every flat key including punctuation in all languages", async () => {
  for (const language of locales) {
    const nana = await loadMessages(language, "nana");
    function Probe() {
      const { t } = useT("nana");
      for (const [key, value] of Object.entries(nana)) assert.equal(t(key), value);
      return t("국적");
    }
    const markup = renderToStaticMarkup(createElement(I18nProvider, {
      language, fallbackLng: language, supportedLngs: [language], defaultNS: "nana",
      resources: { [language]: { nana } },
      i18nextOptions: { keySeparator: false, nsSeparator: false, load: "currentOnly" },
    }, createElement(Probe)));
    assert.equal(markup, nana["국적"]);
  }
});

test("public UI stays free of direct Korean JSX labels and attributes", async () => {
  const { execFileSync } = await import("node:child_process");
  const { hits } = JSON.parse(execFileSync(process.execPath, ["scripts/measure-i18n.mjs"], {
    encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
  }));
  const labels = [...hits.jsx, ...hits.attribute].filter(({ file }) =>
    (file.startsWith("src/app/[locale]/") && !file.startsWith("src/app/[locale]/ai-infra/")) ||
    file.startsWith("src/components/"));
  assert.deepEqual(labels, [], "Move Korean labels into a translation catalog");
});

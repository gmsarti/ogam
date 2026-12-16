import { expect, test } from "vitest";
import { toBrowserUrl } from "./links";

test("keeps URLs that already have a scheme", () => {
  expect(toBrowserUrl("https://ogam.dev/a")).toBe("https://ogam.dev/a");
  expect(toBrowserUrl("mailto:eu@ogam.dev")).toBe("mailto:eu@ogam.dev");
});

test("adds https to bare domains", () => {
  expect(toBrowserUrl("www.asd.com")).toBe("https://www.asd.com");
  expect(toBrowserUrl("asd.com.br/pagina?x=1")).toBe(
    "https://asd.com.br/pagina?x=1",
  );
});

test("ignores relative paths and empty hrefs", () => {
  expect(toBrowserUrl("./capitulo.md")).toBeNull();
  expect(toBrowserUrl("notas/capitulo")).toBeNull();
  expect(toBrowserUrl("")).toBeNull();
});

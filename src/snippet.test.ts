import { expect, test } from "vitest";
import { plainSnippet } from "./snippet";

test("drops the block marker at the start of the line", () => {
  expect(plainSnippet("# Helena")).toBe("Helena");
  expect(plainSnippet("> citação")).toBe("citação");
  expect(plainSnippet("- [ ] revisar")).toBe("revisar");
  expect(plainSnippet("1. **A partida** — ")).toBe("A partida — ");
  // Only at the start: text after a match keeps its dash.
  expect(plainSnippet(" - e depois")).toBe(" - e depois");
});

test("keeps the text of links, images and inline marks", () => {
  expect(plainSnippet("*A Travessia* acompanha **")).toBe(
    "A Travessia acompanha ",
  );
  expect(plainSnippet("ver [o mapa](mapa.md) e ![rio](rio.png)")).toBe(
    "ver o mapa e rio",
  );
  expect(plainSnippet("ver [[Helena|a cartógrafa]] e [[Tomás]]")).toBe(
    "ver a cartógrafa e Tomás",
  );
  expect(plainSnippet("um `trecho` ~~velho~~")).toBe("um trecho velho");
});

test("cleans syntax cut at the excerpt's edges", () => {
  expect(plainSnippet("…também [[")).toBe("…também ");
  expect(plainSnippet("]] e o rio…")).toBe(" e o rio…");
  expect(plainSnippet("](mapa.md) no fim")).toBe(" no fim");
});

test("keeps lone underscores in names", () => {
  expect(plainSnippet("Gato_preto")).toBe("Gato_preto");
});

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { Palette } from "./Palette";

afterEach(cleanup);

test("bolds the matched characters and marks the active row", async () => {
  render(
    <Palette
      root="/p"
      entries={[
        { kind: "file", name: "Helena.md", path: "/p/Helena.md" },
        { kind: "image", name: "mapa.png", path: "/p/mapa.png" },
      ]}
      recent={[]}
      commands={[]}
      openFile={() => {}}
      close={() => {}}
    />,
  );
  await userEvent.type(screen.getByRole("combobox"), "hel");
  const option = screen.getByRole("option", { selected: true });
  expect(option.textContent).toBe("Helena");
  expect(
    [...option.querySelectorAll("mark")].map((m) => m.textContent),
  ).toEqual(["H", "e", "l"]);
  expect(option.className).toContain("bg-accent/15");
});

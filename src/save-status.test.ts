import { expect, test } from "vitest";
import { saveStatus, type SaveState } from "./save-status";

const base: SaveState = {
  titled: true,
  dirty: false,
  saving: false,
  failed: false,
  autosave: true,
};

test.each<[Partial<SaveState>, string | null, boolean]>([
  [{}, "Salvo", false],
  [{ saving: true, dirty: true }, "Salvando…", false],
  [{ dirty: true }, "Editado", false],
  [{ dirty: true, autosave: false }, "Não salvo", true],
  [{ dirty: true, failed: true }, "Não salvo", true],
  [{ titled: false }, null, false],
  [{ titled: false, dirty: true }, "Ainda não salvo", false],
])("%o shows %s", (change, text, alert) => {
  const status = saveStatus({ ...base, ...change });
  expect(status?.text ?? null).toBe(text);
  expect(status?.alert ?? false).toBe(alert);
});

test("never says saved for text that is not on disk", () => {
  for (const titled of [true, false])
    for (const saving of [true, false])
      for (const failed of [true, false])
        for (const autosave of [true, false]) {
          const state = { titled, dirty: true, saving, failed, autosave };
          expect(saveStatus(state)?.text).not.toBe("Salvo");
        }
  expect(saveStatus({ ...base, titled: false })?.text).not.toBe("Salvo");
});

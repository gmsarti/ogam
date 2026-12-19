import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Button, IconButton } from "./Button";

afterEach(cleanup);

test("a button inside a form doesn't submit it unless asked to", async () => {
  const submit = vi.fn((event: SubmitEvent) => event.preventDefault());
  render(
    <form onSubmit={(event) => submit(event.nativeEvent as SubmitEvent)}>
      <Button>Cancelar</Button>
      <Button type="submit">Enviar</Button>
    </form>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(submit).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
  expect(submit).toHaveBeenCalledOnce();
});

test("an icon button names itself and shows the shortcut in the tooltip", () => {
  render(
    <IconButton label="Fechar busca" shortcut="Esc">
      ×
    </IconButton>,
  );
  const button = screen.getByRole("button", { name: "Fechar busca" });
  expect(button.title).toBe("Fechar busca (Esc)");
});

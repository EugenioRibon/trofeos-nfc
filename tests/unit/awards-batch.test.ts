import { describe, expect, it } from "vitest";
import { parseAwardLines } from "@/lib/awards-batch";

describe("parseAwardLines", () => {
  it("acepta «;» y tabulador, ignora líneas vacías y cuenta las inválidas", () => {
    const text = [
      "Premio a la Trayectoria; Carmen Olivares; Magistrada; Trayectoria",
      "Premio Joven Jurista\tIgnacio Beltrán\tLetrado",
      "",
      "Solo un campo",
      "Premio sin cargo; Ana Pérez",
    ].join("\n");
    const { rows, skipped } = parseAwardLines(text);
    expect(skipped).toBe(1);
    expect(rows).toEqual([
      {
        title: "Premio a la Trayectoria",
        recipientName: "Carmen Olivares",
        recipientTitle: "Magistrada",
        category: "Trayectoria",
      },
      {
        title: "Premio Joven Jurista",
        recipientName: "Ignacio Beltrán",
        recipientTitle: "Letrado",
        category: undefined,
      },
      {
        title: "Premio sin cargo",
        recipientName: "Ana Pérez",
        recipientTitle: undefined,
        category: undefined,
      },
    ]);
  });
});

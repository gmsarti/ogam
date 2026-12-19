import {
  addSection,
  createFolder,
  createMarkdown,
  type Section,
} from "./documents";

const NAME = "A Travessia";

const SECTIONS: Section[] = [
  { folder: "Romance", kind: "livro" },
  { folder: "Personagens", kind: "verbete" },
  { folder: "Diário", kind: "diario" },
];

const FILES: Record<string, string> = {
  "Leia-me.md": `# Bem-vindo ao Ogam

Este é um projeto de exemplo: um romance curto, com seus personagens e um diário de escrita. Edite à vontade; nada aqui é seu ainda.

- **⌘P** abre qualquer arquivo ou comando.
- Digite **[[** para ligar um documento a outro, como [[Helena]].
- **⌘-clique** num link abre o documento.
- **⌘⇧D** cria a entrada de hoje no Diário.
- Selecione um trecho e use **⌘⌥M** para comentar.
`,
  "Romance/01 - A partida.md": `---
tags: [capitulo]
---

# A partida

A carta chegou numa terça-feira, dobrada em quatro, com a letra miúda do pai. [[Helena]] leu duas vezes antes de entender que ele pedia para ela voltar.

Vinte anos longe do rio. Ela guardou o mapa antigo na mochila e comprou a passagem naquela mesma noite.
`,
  "Romance/02 - O rio.md": `---
tags: [capitulo]
---

# O rio

O barco de [[Tomás]] saía ao amanhecer. A margem que Helena lembrava não existia mais: o rio tinha mudado de curso, e com ele a cidade inteira.

> O rio não quer ir, o rio quer chegar.
`,
  "Personagens/Helena.md": `# Helena

Cartógrafa, 42 anos. Saiu da cidade aos 22 e nunca mais voltou. Aparece em [[01 - A partida]].
`,
  "Personagens/Tomás.md": `# Tomás

Barqueiro, amigo de infância de [[Helena]]. Sabe onde o pai dela escondeu o mapa.
`,
  "Diário/2026-01-15.md": `# 2026-01-15

Comecei o capítulo 2. Ainda não sei se Tomás conta a verdade logo de cara.
`,
};

/** Creates the sample project inside `parent` and returns its folder; an existing folder is never touched. */
export async function createSampleProject(parent: string): Promise<string> {
  const root = await createFolder(parent, parent, NAME);
  for (const [file, content] of Object.entries(FILES))
    await createMarkdown(root, file, content);
  for (const section of SECTIONS) await addSection(root, section);
  return root;
}

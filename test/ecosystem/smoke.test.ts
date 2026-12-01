import type { AddressInfo } from "node:net";
import { createServer } from "node:http";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { NativeNode } from "@sveltenative/swiftui/testing";
import { cleanup, render } from "@sveltenative/swiftui/testing";
import Books from "./Books.svelte";
import Chat from "./Chat.svelte";
import { chunks } from "./chat.ts";
import Form from "./Form.svelte";
import Icons from "./Icons.svelte";
import Markdown from "./Markdown.svelte";
import Picture from "./Picture.svelte";
import Table from "./Table.svelte";
import Validation from "./Validation.svelte";
import Greeting from "./wuchale/Greeting.svelte";

let origin = "";
let release = (): void => {};
const server = createServer((request, response) => {
  if (request.url?.startsWith("/graphql") === true) {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        data: { books: [{ title: "Dune" }, { title: "Emma" }] },
      }),
    );
    return;
  }
  response.writeHead(200, {
    "content-type": "text/event-stream",
    "x-vercel-ai-ui-message-stream": "v1",
  });
  const [first, ...rest] = chunks;
  response.write(first);
  release = () => response.end(rest.join(""));
});

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  server.close();
});

function tree(node: NativeNode): unknown {
  if (node.kind === "text") return node.text;
  return [node.name, ...node.children.map((child) => tree(child))];
}

function texts(node: NativeNode): Array<string> {
  return node.children.map((child) => child.children[0]?.text ?? "");
}

async function icon(index: number): Promise<NativeNode> {
  const screen = await render(Icons);
  const node = screen.getAllByName("svg")[index];
  if (node == null) throw new Error(`Icons.svelte has no svg ${String(index)}`);
  return node;
}

describe("@lucide/svelte", () => {
  it("renders an icon as an svg with its path and stroke", async () => {
    const lucide = await icon(0);
    expect(lucide.attributes.get("stroke")).toBe("red");
    expect(lucide.attributes.get("viewBox")).toBe("0 0 24 24");
    expect(tree(lucide)).toEqual(["svg", ["path"]]);
  });
});

describe("phosphor-svelte", () => {
  it("renders an icon as an svg with its rect and path", async () => {
    const phosphor = await icon(1);
    expect(phosphor.attributes.get("width")).toBe(32);
    expect(tree(phosphor)).toEqual(["svg", ["rect"], ["path"]]);
  });
});

describe("@tanstack/svelte-form", () => {
  it("updates a field from a textfield and validates it", async () => {
    const screen = await render(Form);
    await screen.dispatch(screen.getByTestId("name"), "input", "A");
    expect(screen.getByTestId("errors").children[0]?.text).toBe("Too short");
    await screen.dispatch(screen.getByTestId("name"), "input", "Ada");
    expect(screen.getByTestId("name").attributes.get("value")).toBe("Ada");
    expect(screen.getByTestId("errors").children[0]?.text ?? "").toBe("");
  });
});

describe("@tanstack/svelte-table", () => {
  it("renders sorted rows in a list and sorts them again on a tap", async () => {
    const screen = await render(Table);
    expect(texts(screen.getByTestId("rows"))).toEqual(["Linus: 28", "Ada: 36"]);
    await screen.tap(screen.getByText("Oldest first"));
    expect(texts(screen.getByTestId("rows"))).toEqual(["Ada: 36", "Linus: 28"]);
  });
});

describe("svelte-exmarkdown", () => {
  it("renders Markdown as the markup tags the host draws", async () => {
    const screen = await render(Markdown);
    expect(screen.root.children.map((node) => tree(node))).toEqual([
      ["h1", "Title"],
      ["p", "Some ", ["strong", "bold"], " text and a ", ["a", "link"], "."],
      ["ul", ["li", "one"], ["li", "two"]],
    ]);
  });
});

describe("@unpic/svelte", () => {
  it("renders an img with a sized src, and maps its layout style to native attributes", async () => {
    const screen = await render(Picture);
    const [image] = screen.getAllByName("img");
    expect(image?.attributes.get("src")).toBe(
      "https://images.unsplash.com/photo-1?w=400&h=300&fit=min&auto=format",
    );
    expect(image?.attributes.get("aspectratio")).toBeCloseTo(4 / 3, 3);
    expect(image?.attributes.get("maxwidth")).toBe(400);
  });
});

describe("@wuchale/svelte", () => {
  it("renders the strings it extracted in the chosen locale", async () => {
    const screen = await render(Greeting, { locale: "es", name: "Ada" });
    const hello = await vi.waitFor(() => screen.getByTestId("hello"));
    expect(hello.children.map((node) => node.text).join("")).toBe(
      "¡Hola, Ada!",
    );
    expect(screen.getByTestId("save").children[0]?.text).toBe(
      "Guardar cambios",
    );
  });
});

describe("valibot", () => {
  it("validates a textfield's value with a schema", async () => {
    const screen = await render(Validation);
    expect(screen.getByTestId("issue").children[0]?.text).toBe(
      "Enter an email address",
    );
    await screen.dispatch(
      screen.getByTestId("email"),
      "input",
      "ada@example.com",
    );
    expect(screen.getByTestId("issue").children[0]?.text ?? "").toBe("");
  });
});

describe("@urql/svelte", () => {
  it("renders the result of a query over fetch", async () => {
    const screen = await render(Books, { url: `${origin}/graphql` });
    const books = await vi.waitFor(() => screen.getByTestId("books"));
    expect(texts(books)).toEqual(["Dune", "Emma"]);
  });
});

describe("@ai-sdk/svelte", () => {
  it("streams a Chat reply from a server", async () => {
    const screen = await render(Chat, { api: `${origin}/chat` });
    await screen.tap(screen.getByTestId("send"));
    await vi.waitFor(() => {
      expect(screen.getByTestId("assistant").children[0]?.text).toBe("Hello");
    });
    expect(screen.getByTestId("status").children[0]?.text).toBe("streaming");
    release();
    await vi.waitFor(() => {
      expect(screen.getByTestId("status").children[0]?.text).toBe("ready");
    });
    expect(screen.getByTestId("user").children[0]?.text).toBe("Hi");
    expect(screen.getByTestId("assistant").children[0]?.text).toBe(
      "Hello there",
    );
  });
});

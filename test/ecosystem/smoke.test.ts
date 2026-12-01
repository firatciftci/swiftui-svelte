import { afterEach, describe, expect, it } from "vitest";
import type { NativeNode } from "@sveltenative/swiftui/testing";
import { cleanup, render } from "@sveltenative/swiftui/testing";
import Form from "./Form.svelte";
import Icons from "./Icons.svelte";
import Markdown from "./Markdown.svelte";
import Picture from "./Picture.svelte";
import Table from "./Table.svelte";

afterEach(() => {
  cleanup();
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
  it("renders an img with a sized src, and its layout as a style string", async () => {
    const screen = await render(Picture);
    const [image] = screen.getAllByName("img");
    expect(image?.attributes.get("src")).toBe(
      "https://images.unsplash.com/photo-1?w=400&h=300&fit=min&auto=format",
    );
    expect(image?.attributes.get("style")).toContain("aspect-ratio");
  });
});

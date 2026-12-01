import { mountApp } from "@sveltenative/swiftui";
import Books from "./Books.svelte";
import Chat from "./Chat.svelte";
import Form from "./Form.svelte";
import Icons from "./Icons.svelte";
import Markdown from "./Markdown.svelte";
import Picture from "./Picture.svelte";
import Table from "./Table.svelte";
import Validation from "./Validation.svelte";
import Greeting from "./wuchale/Greeting.svelte";

mountApp({
  Books,
  Chat,
  Form,
  Greeting,
  Icons,
  Markdown,
  Picture,
  Table,
  Validation,
});

import type { Case } from "./suite.ts";
import { deep, equal, ok, throws } from "./assert.ts";

type ReadMethod =
  | "readAsArrayBuffer"
  | "readAsBinaryString"
  | "readAsDataURL"
  | "readAsText";

type Reading = { events: Array<string>; result: unknown };

export const fileReaderCases: Array<Case> = [
  {
    name: "FileReader reads a Blob as bytes, text, a data URL, and a binary string",
    run: async (web) => {
      const Reader = web.FileReader!;
      const read = async (
        blob: Blob,
        method: ReadMethod,
        encoding?: string,
      ): Promise<Reading> =>
        new Promise((resolve) => {
          const reader = new Reader();
          const events = new Array<string>();
          for (const type of ["loadstart", "progress", "load", "loadend"])
            reader.addEventListener(type, (event) => {
              events.push(type);
              if (type === "progress" && event instanceof web.ProgressEvent!) {
                equal(event.loaded, blob.size);
                equal(event.total, blob.size);
                ok(event.lengthComputable, "the total is known");
              } else if (type === "loadend")
                resolve({ events, result: reader.result });
            });
          if (method === "readAsText") reader.readAsText(blob, encoding);
          else reader[method](blob);
          equal(reader.readyState, Reader.LOADING);
          equal(reader.result, null);
        });
      const resultOf = async (
        blob: Blob,
        method: ReadMethod,
        encoding?: string,
      ): Promise<unknown> => {
        const reading = await read(blob, method, encoding);
        return reading.result;
      };
      const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
      const text = new web.Blob([bom, "héllo"], { type: "text/plain" });
      const bytes = await read(text, "readAsArrayBuffer");
      deep(bytes.events, ["loadstart", "progress", "load", "loadend"]);
      ok(bytes.result instanceof ArrayBuffer, "the result is an ArrayBuffer");
      deep(
        [...new Uint8Array(bytes.result)],
        [0xef, 0xbb, 0xbf, 0x68, 0xc3, 0xa9, 0x6c, 0x6c, 0x6f],
      );
      equal(await resultOf(text, "readAsText"), "héllo");
      equal(
        await resultOf(text, "readAsDataURL"),
        "data:text/plain;base64,77u/aMOpbGxv",
      );
      equal(
        await resultOf(new web.Blob(["hi"]), "readAsDataURL"),
        "data:application/octet-stream;base64,aGk=",
      );
      equal(await resultOf(text, "readAsBinaryString"), "ï»¿hÃ©llo");
      const latin = new web.Blob([new Uint8Array([0x63, 0x61, 0x66, 0xe9])]);
      equal(await resultOf(latin, "readAsText", "iso-8859-1"), "café");
      equal(await resultOf(latin, "readAsText", "unknown"), "caf�");
      const labeled = new web.Blob([new Uint8Array([0xe9])], {
        type: "text/plain;charset=windows-1252",
      });
      equal(await resultOf(labeled, "readAsText"), "é");
    },
  },
  {
    name: "FileReader runs promise reactions between its events",
    run: async (web) => {
      const reader = new web.FileReader!();
      const order = new Array<string>();
      const done = new Promise<void>((resolve) => {
        for (const type of ["loadstart", "progress", "load", "loadend"])
          reader.addEventListener(type, () => {
            order.push(type);
            queueMicrotask(() => {
              order.push(`after ${type}`);
              if (type === "loadend") resolve();
            });
          });
      });
      reader.readAsText(new web.Blob(["a"]));
      await done;
      deep(order, [
        "loadstart",
        "after loadstart",
        "progress",
        "after progress",
        "load",
        "after load",
        "loadend",
        "after loadend",
      ]);
    },
  },
  {
    name: "FileReader reports its state, calls on handlers, and aborts",
    run: async (web) => {
      const Reader = web.FileReader!;
      equal(Reader.EMPTY, 0);
      equal(Reader.LOADING, 1);
      equal(Reader.DONE, 2);
      const reader = new Reader();
      equal(reader.readyState, Reader.EMPTY);
      const blob = new web.Blob(["abc"]);
      const loaded = new Promise<string>((resolve) => {
        reader.onload = () => {
          resolve(String(reader.result));
        };
      });
      reader.readAsText(blob);
      throws(() => {
        reader.readAsText(blob);
      }, "InvalidStateError");
      equal(await loaded, "abc");
      equal(reader.readyState, Reader.DONE);
      equal(reader.error, null);

      const aborted = new Reader();
      const events = new Array<string>();
      for (const type of ["loadstart", "load", "abort", "loadend"])
        aborted.addEventListener(type, () => {
          events.push(type);
        });
      aborted.readAsArrayBuffer(blob);
      aborted.abort();
      equal(aborted.readyState, Reader.DONE);
      equal(aborted.result, null);
      await new Promise((resolve) => setTimeout(resolve, 10));
      deep(events, ["abort", "loadend"]);
      aborted.abort();
      deep(events, ["abort", "loadend"]);

      const progress = new web.ProgressEvent!("progress", {
        lengthComputable: true,
        loaded: 2,
        total: 4,
      });
      equal(progress.loaded, 2);
      equal(progress.total, 4);
      ok(progress instanceof web.Event, "a ProgressEvent is an Event");
    },
  },
];

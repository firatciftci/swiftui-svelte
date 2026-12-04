import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast, useSonner } from "@sveltenative/core/sonner";
import { dispatch, findAll, mountComponent, reset, settle } from "./bridge.ts";
import Toasts from "./components/Toasts.svelte";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  toast.dismiss();
  vi.runAllTimers();
  vi.useRealTimers();
});

describe("sonner", () => {
  it("creates typed toasts and returns their ids", () => {
    const id = toast.success("kopyalandı");
    const error = toast.error("hata");
    expect(toast.getActiveToasts().map((item) => item.id)).toEqual([error, id]);
    expect(toast.getActiveToasts()[1]).toMatchObject({
      type: "success",
      title: "kopyalandı",
    });
  });

  it("updates a live toast that reuses its id", () => {
    toast.loading("gönderiliyor", { id: "send" });
    toast.success("gönderildi", { id: "send" });
    const active = toast.getActiveToasts();
    expect(active).toHaveLength(1);
    expect(active[0]).toMatchObject({ id: "send", type: "success" });
  });

  it("replaces a dismissed toast that reuses its id", () => {
    toast.message("ilk", {
      id: "same",
      action: { label: "Geri al", onClick() {} },
    });
    toast.dismiss("same");
    toast.message("ikinci", { id: "same" });
    const active = toast.getActiveToasts();
    expect(active).toHaveLength(1);
    expect(active[0]).toMatchObject({ title: "ikinci" });
    expect(active[0]?.action).toBeUndefined();
  });

  it("drops a dismissed toast from the active list", () => {
    const id = toast("bitti");
    toast.dismiss(id);
    expect(toast.getActiveToasts()).toHaveLength(0);
  });

  it("dismisses every toast when no id is given", () => {
    toast("bir");
    toast("iki");
    toast.dismiss();
    expect(toast.getActiveToasts()).toHaveLength(0);
  });

  it("follows a promise from loading to success", async () => {
    const id = toast.promise(Promise.resolve(7), {
      loading: "yükleniyor",
      success: (value) => `tamam ${value}`,
      error: "olmadı",
    });
    expect(toast.getActiveToasts()[0]).toMatchObject({ id, type: "loading" });
    await vi.runAllTimersAsync();
    expect(toast.getActiveToasts()[0]).toMatchObject({
      id,
      type: "success",
      title: "tamam 7",
    });
  });

  it("dismisses a loading toast when the promise resolves without a success message", async () => {
    toast.promise(Promise.resolve(), { loading: "bekleyin" });
    await vi.runAllTimersAsync();
    expect(toast.getActiveToasts()).toHaveLength(0);
  });

  it("keeps the error message when the promise rejects", async () => {
    toast.promise(Promise.reject(new Error("ağ")), {
      loading: "bekleyin",
      error: (error) => (error instanceof Error ? error.message : "olmadı"),
    });
    await vi.runAllTimersAsync();
    expect(toast.getActiveToasts()[0]).toMatchObject({
      type: "error",
      title: "ağ",
    });
  });

  it("exposes the active toasts through useSonner", () => {
    toast("görünür");
    expect(useSonner().toasts.map((item) => item.title)).toEqual(["görünür"]);
  });
});

async function update(change: () => void): Promise<void> {
  change();
  flushSync();
  await settle();
}

function toastHandle(): ReturnType<typeof findAll>[number] | undefined {
  return findAll("hstack").find((node) => {
    const listens = node.attributes.get("listens");
    return Array.isArray(listens) && listens.includes("pointer");
  });
}

async function dragToast(
  phases: Array<readonly ["down" | "move" | "up" | "cancel", number]>,
): Promise<void> {
  const handle = toastHandle();
  for (const [phase, y] of phases)
    await update(() =>
      dispatch(handle, "pointer", {
        phase,
        location: { x: 20, y: 10 },
        client: { x: 200, y },
      }),
    );
}

describe("sonner toasts", () => {
  let unmount: (() => void) | undefined;

  async function render(): Promise<void> {
    reset();
    unmount = mountComponent(Toasts);
    await update(() => {});
  }

  afterEach(() => {
    unmount?.();
    unmount = undefined;
  });

  it("holds the scroll views around a toast while a finger drags it", async () => {
    await render();
    await update(() => toast("Copied"));
    expect(toastHandle()?.attributes.get("touchaction")).toBe("none");
  });

  it("dismisses a toast dragged toward its edge", async () => {
    await render();
    await update(() => toast("Copied"));
    await dragToast([
      ["down", 400],
      ["move", 430],
      ["move", 470],
      ["up", 470],
    ]);
    await update(() => vi.advanceTimersByTime(200));
    expect(toast.getActiveToasts()).toEqual([]);
  });

  it("springs a toast back when the host cancels its drag and still closes it after its duration", async () => {
    await render();
    await update(() => toast("Copied"));
    await dragToast([
      ["down", 400],
      ["move", 415],
      ["cancel", 415],
    ]);
    expect(
      new Set(
        findAll("hstack")
          .map((node) => node.attributes.get("offset"))
          .filter((offset) => offset != null)
          .map((offset) => JSON.stringify(offset)),
      ),
    ).toEqual(new Set(['{"x":0,"y":0}']));
    await update(() => vi.advanceTimersByTime(4000));
    expect(toast.getActiveToasts()).toEqual([]);
  });
});

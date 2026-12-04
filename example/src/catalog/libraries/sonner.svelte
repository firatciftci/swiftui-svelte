<script lang="ts">
  import { toast, Toaster } from "@sveltenative/core/sonner";
  import CustomToast from "./parts/CustomToast.svelte";

  const delay = (milliseconds: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
</script>

<div class="relative size-full">
  <div class="flex flex-col items-center gap-3 w-fit p-4">
    <button variant="bordered" onclick={() => toast("Link copied")}>
      Message
    </button>
    <button variant="prominent" onclick={() => toast.success("Saved")}>
      Success
    </button>
    <button
      variant="bordered"
      onclick={() =>
        toast.error("Could not save", {
          description: "Check your connection and try again.",
        })}
    >
      Error
    </button>
    <button
      variant="bordered"
      onclick={() =>
        toast("Word deleted", {
          action: { label: "Undo", onClick: () => toast.info("Restored") },
        })}
    >
      Action
    </button>
    <button
      variant="bordered"
      onclick={() =>
        toast.promise(delay(1_500), {
          loading: "Sending",
          success: "Sent",
          error: "Failed",
        })}
    >
      Promise
    </button>
    <button
      variant="bordered"
      onclick={() =>
        toast.promise(
          delay(1_500).then(() => Promise.reject(new Error("Offline"))),
          { loading: "Sending", success: "Sent", error: "Failed" },
        )}
    >
      Promise error
    </button>
    <button
      variant="bordered"
      onclick={() =>
        toast.custom(CustomToast, {
          componentProps: { title: "Custom toast" },
        })}
    >
      Custom
    </button>
    <button variant="borderless" role="cancel" onclick={() => toast.dismiss()}>
      Dismiss all
    </button>
  </div>
  <Toaster richColors closeButton />
</div>

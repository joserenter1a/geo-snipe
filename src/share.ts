export type ShareOutcome = "shared" | "copied" | "manual" | "cancelled";

/**
 * Share result text, falling back until something works:
 * system share sheet (phones) → clipboard → legacy copy → "manual" (caller shows the text).
 * Share and clipboard need a secure context, so on plain http (e.g. testing on a phone
 * over the local network) only the legacy copy or manual fallback are available.
 */
export async function shareResult(text: string): Promise<ShareOutcome> {
  const phone = window.matchMedia?.("(pointer: coarse)").matches;

  // Legacy copy must run before any await, while the tap still counts as a user gesture.
  if (!navigator.share && !navigator.clipboard?.writeText) {
    return legacyCopy(text) ? "copied" : "manual";
  }

  if (phone && navigator.share) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
      // Otherwise fall through and copy instead.
    }
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return "copied";
    } catch {
      /* fall through */
    }
  }
  return legacyCopy(text) ? "copied" : "manual";
}

/** document.execCommand("copy") via a hidden textarea: works without a secure context. */
function legacyCopy(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.top = "0";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length); // iOS needs an explicit range
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

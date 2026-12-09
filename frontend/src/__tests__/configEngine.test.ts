import { describe, expect, it } from "vitest";
import { formatMoney } from "../utils/format";
import { SIGNATURE_AURELIA_OPTIONS, useConfigStore } from "../store/useConfigStore";

describe("MOTRÉVA Frontend Pricing & State Engine", () => {
  it("formats Indian Rupee amounts accurately with en-IN grouping", () => {
    expect(formatMoney(1890000, "INR")).toBe("₹18,90,000");
    expect(formatMoney(148000, "INR")).toBe("₹1,48,000");
    expect(formatMoney(2038000, "INR")).toBe("₹20,38,000");
    expect(formatMoney(25000, "INR", true)).toBe("+ ₹25,000");
  });

  it("supports undo, redo, and factory reset on configuration snapshots", () => {
    const store = useConfigStore.getState();
    store.setOption("paint", "paint_crimson_velvet");
    expect(useConfigStore.getState().snapshot.selectedOptions.paint).toBe("paint_crimson_velvet");
    expect(useConfigStore.getState().undoStack.length).toBeGreaterThan(0);

    useConfigStore.getState().undo();
    expect(useConfigStore.getState().snapshot.selectedOptions.paint).toBe(SIGNATURE_AURELIA_OPTIONS.paint);

    useConfigStore.getState().redo();
    expect(useConfigStore.getState().snapshot.selectedOptions.paint).toBe("paint_crimson_velvet");

    useConfigStore.getState().resetToFactory();
    expect(useConfigStore.getState().snapshot.selectedAccessories).toEqual([]);
  });
});

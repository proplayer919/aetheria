import { describe, expect, it, vi } from "vitest";
import { buildGazetteer, loadGazetteer } from "../gazetteer";
import { parsePath } from "../ids";

describe("gazetteer", () => {
  it("builds deterministic entries", () => {
    const entries = buildGazetteer(42077, 1);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[0].path.startsWith("42077/g/")).toBe(true);
    expect(parsePath(entries[0].path)).not.toBeNull();
    expect(buildGazetteer(42077, 1)[0]).toEqual(entries[0]);
  });

  it("falls back to the main thread when the worker fails", async () => {
    const factory = vi.fn(() => {
      throw new Error("worker blocked");
    }) as unknown as () => Worker;
    const entries = await loadGazetteer(42077, factory, 1);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[0].path.startsWith("42077/g/")).toBe(true);
  });

  it("uses and terminates a successful worker, then reuses cached results", async () => {
    const entries = buildGazetteer(42078, 0);
    let worker: Worker;
    worker = {
      onmessage: null,
      onerror: null,
      postMessage: () => {
        queueMicrotask(() => worker.onmessage?.call(worker, { data: { entries } } as MessageEvent));
      },
      terminate: vi.fn(),
    } as unknown as Worker;
    const factory = vi.fn(() => worker);

    await expect(loadGazetteer(42078, factory, 0)).resolves.toEqual(entries);
    await expect(loadGazetteer(42078, factory, 0)).resolves.toEqual(entries);
    expect(factory).toHaveBeenCalledOnce();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("falls back and terminates when a worker errors at runtime", async () => {
    let worker: Worker;
    worker = {
      onmessage: null,
      onerror: null,
      postMessage: () => {
        queueMicrotask(() => worker.onerror?.call(worker, {} as ErrorEvent));
      },
      terminate: vi.fn(),
    } as unknown as Worker;

    const entries = await loadGazetteer(42079, () => worker, 0);
    expect(entries).toEqual(buildGazetteer(42079, 0));
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});

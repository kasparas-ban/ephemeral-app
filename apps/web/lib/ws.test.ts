import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WSClient } from "./ws";

class FakeWebSocket {
  static latest: FakeWebSocket;

  onerror: ((event: Event) => void) | null = null;

  constructor() {
    FakeWebSocket.latest = this;
  }

  close() {}

  fail() {
    this.onerror?.(new Event("error"));
  }
}

describe("WSClient error logging", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:8080");
    vi.stubGlobal("WebSocket", FakeWebSocket);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("stays quiet when a connection is closed before it opens", () => {
    const client = new WSClient();
    client.connect();
    client.disconnect();

    FakeWebSocket.latest.fail();

    expect(console.error).not.toHaveBeenCalled();
  });

  it("logs an error when the connection fails on its own", () => {
    const client = new WSClient();
    client.connect();

    FakeWebSocket.latest.fail();

    expect(console.error).toHaveBeenCalledOnce();
  });
});

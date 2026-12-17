import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const insert = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: () => ({ insert }) }),
}));

import * as route from "@/app/api/corso/photos/route";

const BASE = "https://project.supabase.co";

function post(body: unknown) {
  return route.POST(new NextRequest("https://tulipday.online/api/corso/photos", {
    method: "POST",
    headers: { "x-forwarded-for": "203.0.113.7" },
    body: JSON.stringify(body),
  }));
}

describe("POST /api/corso/photos", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", BASE);
    insert.mockReset();
    insert.mockReturnValue({
      select: () => ({ single: async () => ({ data: { id: "1", status: "pending" }, error: null }) }),
    });
  });

  it("bewaart geen IP-adres en zet de foto op pending", async () => {
    const res = await post({ image_url: `${BASE}/storage/v1/object/public/location-images/corso/a.jpg` });
    expect(res.status).toBe(201);
    const row = insert.mock.calls[0][0];
    expect(row.status).toBe("pending");
    expect(JSON.stringify(row)).not.toContain("203.0.113.7");
  });

  it("weigert een foto van buiten de eigen opslag", async () => {
    const res = await post({ image_url: "https://example.com/a.jpg" });
    expect(res.status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });

  it("heeft geen openbare leesroute", () => {
    expect("GET" in route).toBe(false);
  });
});

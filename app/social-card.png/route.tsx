import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    <div style={{
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      width: "100%",
      height: "100%",
      padding: 86,
      background: "#0E1116",
      color: "#F4F5F5",
    }}>
      <div style={{ color: "#7FAF9F", fontSize: 54 }}>{SITE_NAME}</div>
      <div style={{ fontSize: 88, lineHeight: 1.12, marginTop: 26, maxWidth: 960 }}>
        Free tools that run in your browser
      </div>
      <div style={{ fontSize: 32, color: "#B6C1C2", marginTop: 38 }}>
        JSON, CSV, PDF, text, and more
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}

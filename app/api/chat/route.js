import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Chưa cấu hình GEMINI_API_KEY trên Vercel." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const message = (body?.message || "").trim();
    const casesData = body?.casesData || "";

    if (!message) {
      return NextResponse.json({ error: "Câu hỏi trống." }, { status: 400 });
    }

    const systemPrompt = `Bạn là Chuyên viên AI hỗ trợ tra cứu lịch xét xử trực tuyến của Tòa án nhân dân khu vực 9 - Cần Thơ.
Quy tắc:
- Trả lời ngắn gọn, lịch sự, chính xác, chỉ dựa vào dữ liệu được cung cấp bên dưới. Tuyệt đối không tự bịa vụ án, ngày giờ hay thẩm phán.
- Khi tìm thấy vụ án khớp tên đương sự, số thụ lý hoặc tên vụ án, nêu rõ: Tên vụ án, Số thụ lý, Thời gian xét xử, Phòng xử, Thẩm phán, Thư ký và Trạng thái.

DỮ LIỆU LỊCH XÉT XỬ:
${casesData || "Hiện chưa có dữ liệu vụ án."}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${systemPrompt}\n\nCâu hỏi: ${message}` }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1024,
          },
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const detail = data?.error?.message || `Google API lỗi (${response.status})`;
      return NextResponse.json({ error: detail }, { status: 500 });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Xin lỗi, tôi chưa tổng hợp được câu trả lời.";

    return NextResponse.json({ reply });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Lỗi xử lý tại /api/chat" },
      { status: 500 }
    );
  }
}
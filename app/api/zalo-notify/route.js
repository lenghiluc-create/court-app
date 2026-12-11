import { NextResponse } from "next/server";
import { db } from "../../firebase";
import { doc, getDoc } from "firebase/firestore";

// Ưu tiên lấy Access Token mới nhất do Google Apps Script đồng bộ lên Firestore
async function getActiveZaloToken() {
  try {
    const snap = await getDoc(doc(db, "system_settings", "zalo_token"));
    if (snap.exists() && snap.data()?.access_token) {
      return String(snap.data().access_token).trim();
    }
  } catch (e) {
    console.warn("Không đọc được token từ Firestore:", e.message);
  }
  return (process.env.ZALO_ACCESS_TOKEN || "").trim();
}

export async function POST(req) {
  try {
    const accessToken = await getActiveZaloToken();
    if (!accessToken) {
      return NextResponse.json(
        { error: "Chưa có Access Token Zalo OA trên Firestore hoặc biến môi trường." },
        { status: 500 }
      );
    }

    const body = await req.json();

    // 1. Lấy danh sách người đã Quan tâm Zalo OA để gắn User ID cho từng Thư ký
    if (body?.action === "list_followers") {
      let listRes = await fetch(
        `https://openapi.zalo.me/v2.0/oa/getfollowers?data=${encodeURIComponent(
          JSON.stringify({ offset: 0, count: 50 })
        )}`,
        {
          method: "GET",
          headers: { access_token: accessToken },
        }
      );
      let listData = await listRes.json();

      // Dự phòng nếu OA dùng chuẩn v3.0
      if (listData.error === -235) {
        listRes = await fetch(
          `https://openapi.zalo.me/v3.0/oa/user/getlist?data=${encodeURIComponent(
            JSON.stringify({ offset: 0, count: 50 })
          )}`,
          {
            method: "GET",
            headers: { access_token: accessToken },
          }
        );
        listData = await listRes.json();
      }

      if (listData.error !== 0) {
        return NextResponse.json(
          { error: `Zalo OA lỗi (${listData.error}): ${listData.message}` },
          { status: 400 }
        );
      }

      const rawUsers = listData?.data?.followers || listData?.data?.users || [];
      const detailedUsers = await Promise.all(
        rawUsers.slice(0, 30).map(async (u) => {
          try {
            const profRes = await fetch(
              `https://openapi.zalo.me/v2.0/oa/getprofile?data=${encodeURIComponent(
                JSON.stringify({ user_id: u.user_id })
              )}`,
              {
                method: "GET",
                headers: { access_token: accessToken },
              }
            );
            const profData = await profRes.json();
            return {
              user_id: u.user_id,
              display_name: profData?.data?.display_name || "Người dùng Zalo",
            };
          } catch {
            return { user_id: u.user_id, display_name: "Người dùng Zalo" };
          }
        })
      );

      return NextResponse.json({ followers: detailedUsers });
    }

    // 2. Gửi tin nhắn báo tiếp công dân trực tiếp cho Thư ký (Chuẩn OA Cơ quan nhà nước v2.0)
    const { zaloUserId, clerkName, citizen, purpose, caseInfo, note } = body;

    if (!zaloUserId) {
      return NextResponse.json(
        { error: `Thư ký ${clerkName || ""} chưa được gắn Zalo User ID.` },
        { status: 400 }
      );
    }

    const lines = [
      `📢 THÔNG BÁO TIẾP CÔNG DÂN (TAND KV9 - CẦN THƠ)`,
      `👤 Công dân: ${citizen?.fullName || "---"}`,
      `🪪 Số CCCD: ${citizen?.cccd || "---"}`,
      `🏠 Địa chỉ: ${citizen?.address || "---"}`,
      `📌 Nội dung: ${purpose || "Liên hệ giải quyết công việc"}`,
    ];

    if (caseInfo?.caseName) {
      lines.push(`⚖️ Hồ sơ án: ${caseInfo.caseName}`);
    }
    if (caseInfo?.caseNumber && caseInfo.caseNumber !== "---") {
      lines.push(`📂 Số thụ lý: ${caseInfo.caseNumber}`);
    }
    if (note) {
      lines.push(`📝 Ghi chú: ${note}`);
    }
    lines.push(
      `👉 Đương sự hiện đang chờ tại Bộ phận Tiếp công dân. Kính báo Thư ký ${clerkName || ""} ra tiếp nhận.`
    );

    const zaloRes = await fetch("https://openapi.zalo.me/v2.0/oa/message", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        access_token: accessToken,
      },
      body: JSON.stringify({
        recipient: { user_id: String(zaloUserId).trim() },
        message: { text: lines.join("\n") },
      }),
    });

    const zaloData = await zaloRes.json();

    if (zaloData.error !== 0) {
      const hint =
        zaloData.error === -216
          ? "Token Zalo OA đã hết hạn — hãy chạy lại trigger gia hạn trên Google Apps Script."
          : zaloData.error === -213
          ? "Thư ký chưa bấm Quan tâm (Follow) Zalo OA của Tòa án hoặc quá hạn tương tác."
          : zaloData.message;
      return NextResponse.json(
        { error: `Không gửi được Zalo (${zaloData.error}): ${hint}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      messageId: zaloData?.data?.message_id || "",
    });
  } catch (err) {
    console.error("Lỗi /api/zalo-notify:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi máy chủ khi gửi thông báo Zalo" },
      { status: 500 }
    );
  }
}
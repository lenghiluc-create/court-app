'use client';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/locale/vi';
import "react-big-calendar/lib/css/react-big-calendar.css";
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { QRCodeSVG } from 'qrcode.react';
import NotificationBell from '../components/NotificationBell';

// Firebase Imports
import { db, auth } from './firebase'; 
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, setPersistence, browserSessionPersistence, updatePassword } from 'firebase/auth';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc, setDoc, query, orderBy, where, onSnapshot, deleteField } from 'firebase/firestore';

const DANH_MUC_QUAN_HE = {
  "Dân sự": [
    "Tranh chấp hợp đồng vay tài sản",
    "Tranh chấp quyền sử dụng đất",
    "Tranh chấp hợp đồng tín dụng",
    "Tranh chấp về bồi thường thiệt hại ngoài hợp đồng",
    "Tranh chấp thừa kế tài sản",
    "Tranh chấp hợp đồng đặt cọc",
    "Tranh chấp hợp đồng mua bán tài sản"
  ],
  "Hôn nhân & GĐ": [
    "Ly hôn",
    "Ly hôn, tranh chấp về nuôi con",
    "Ly hôn, tranh chấp về nuôi con, chia tài sản khi ly hôn",
    "Tranh chấp về chia tài sản chung của vợ chồng sau khi ly hôn",
    "Tranh chấp về thay đổi người trực tiếp nuôi con sau khi ly hôn",
    "Yêu cầu cấp dưỡng",
    "Yêu cầu xác định cha, mẹ cho con"
  ],
  "Hình sự": [
    "Trộm cắp tài sản",
    "Cố ý gây thương tích",
    "Lừa đảo chiếm đoạt tài sản",
    "Vi phạm quy định về tham gia giao thông đường bộ",
    "Mua bán trái phép chất ma túy",
    "Tàng trữ trái phép chất ma túy"
  ],
  "Kinh tế": [
    "Tranh chấp hợp đồng mua bán hàng hóa",
    "Tranh chấp hợp đồng dịch vụ",
    "Tranh chấp giữa các thành viên công ty",
    "Tranh chấp hợp đồng tín dụng doanh nghiệp"
  ],
  "Lao động": [
    "Tranh chấp về đơn phương chấm dứt hợp đồng lao động",
    "Tranh chấp về đòi tiền lương, trợ cấp thôi việc",
    "Tranh chấp kỷ luật lao động theo hình thức sa thải"
  ],
  "Hành chính": [
    "Khiếu kiện quyết định hành chính về quản lý đất đai",
    "Khiếu kiện quyết định xử phạt vi phạm hành chính",
    "Khiếu kiện hành vi hành chính"
  ],
  "Áp dụng biện pháp xử lý hành chính": [
    "Đề nghị áp dụng biện pháp đưa vào cơ sở cai nghiện bắt buộc",
    "Đề nghị áp dụng biện pháp đưa vào trường giáo dưỡng",
    "Đề nghị áp dụng biện pháp đưa vào cơ sở giáo dục bắt buộc",
    "Xem xét giảm thời hạn, tạm đình chỉ, miễn chấp hành quyết định"
  ]
};
const DANH_SACH_HTND_CHUAN = [
  "Nguyễn Kim Phước",
  "Thạch Hoàng Tha",
  "Võ Văn Phượng",
  "Bùi Hồng Hiệp",
  "Nguyễn Thanh Rực",
  "Thạch Thanh Tâm",
  "Trà Minh Châu",
  "Lê Hồng Điệp",
  "Trần Thị Thanh Nhanh",
  "Nguyễn Phương Nhi",
  "Trần Thúy Kiều",
  "Nguyễn Hồng Được",
  "Võ Thị Nhì",
  "Nguyễn Thành Thái",
  "Hà Ngân Kim Tới",
  "Huỳnh Minh Thuận",
  "Trần Hoàng Việt",
  "Nguyễn Văn Hòa",
  "Lâm Minh Đoàn",
  "Thạch Văn Mến",
  "Trần Huy Tùng",
  "Lê Thị Tiến",
  "Phan Văn Hùng",
  "Võ Quốc Hưng",
  "Đỗ Văn Quân",
  "Dương Hồng Hải",
  "Lê Thị Hồng Loan",
  "Lê Thị Ánh Tuyết",
  "Nguyễn Thanh Phong",
  "Nguyễn Thanh Phương"
  // 👉 Anh nhập tiếp tên các vị Hội thẩm của KV9 vào đây...
];
const TRAN_HTND_MOI_THANG = 8;
const localizer = typeof window !== 'undefined' ? momentLocalizer(moment) : null;
const DnDCalendar = withDragAndDrop(Calendar);
// ==============================================================
// ⚡ HOOK CHỐNG LAG: Chỉ cập nhật giá trị sau khi người dùng NGỪNG GÕ
// ==============================================================
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = React.useState(value);
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
}

export default function PremiumCourtApp() {
  const [isMounted, setIsMounted] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState('viewer'); 
  const [userRoles, setUserRoles] = useState([]);
  // Quyền Admin (duy nhất được duyệt, khóa & mở khóa lịch xét xử)
  const isAdmin = userRoles.includes("admin");

  // =========================================================
  // 🔒 KIỂM DUYỆT & KHÓA LỊCH XÉT XỬ (CHỈ ADMIN ĐƯỢC DUYỆT)
  // =========================================================
  const [trialApprovalFilter, setTrialApprovalFilter] = useState("all"); // "all" | "pending" | "approved" | "rejected"
  const [isTrialRegLocked, setIsTrialRegLocked] = useState(false);

  // Lắng nghe trạng thái Khóa sổ đăng ký lịch xét xử toàn đơn vị
  useEffect(() => {
    const unsub = onSnapshot(doc(db, "system_settings", "trial_schedule_lock"), (snap) => {
      if (snap.exists()) {
        setIsTrialRegLocked(Boolean(snap.data().isLocked));
      }
    });
    return () => unsub();
  }, []);

  // Bật / Tắt khóa sổ đăng ký lịch xét xử (Chỉ Admin)
  const handleToggleTrialRegLock = async () => {
    if (!isAdmin) return showToast("⛔ Chỉ Admin mới có quyền khóa/mở sổ đăng ký!", "error");
    const nextState = !isTrialRegLocked;
    try {
      await setDoc(
        doc(db, "system_settings", "trial_schedule_lock"),
        {
          isLocked: nextState,
          updatedBy: userFullName || user?.email || "Admin",
          updatedAt: moment().toISOString(),
        },
        { merge: true }
      );
      showToast(
        nextState
          ? "🔒 Đã KHÓA SỔ đăng ký lịch xét xử! Thư ký không thể tự thêm mới."
          : "🔓 Đã MỞ SỔ cho phép đăng ký lịch xét xử.",
        "success"
      );
    } catch (err) {
      showToast("Lỗi cập nhật khóa sổ: " + err.message, "error");
    }
  };

  // 1. Admin Duyệt & Khóa cứng từng vụ án
  const handleApproveTrial = async (item) => {
    if (!isAdmin) return showToast("⛔ Chỉ Admin mới có quyền duyệt lịch xét xử!", "error");
    try {
      await updateDoc(doc(db, "schedule", item.id), {
        approvalStatus: "approved",
        isLocked: true,
        rejectReason: "",
        approvedBy: userFullName || user?.email || "Admin",
        approvedAt: moment().toISOString(),
      });
      showToast(`✅ Đã duyệt & khóa lịch: ${item.caseName}`, "success");
      ghiNhatKy("Duyệt lịch xét xử", `Admin duyệt & khóa vụ: ${item.caseName}`);
    } catch (err) {
      showToast("Lỗi khi duyệt lịch: " + err.message, "error");
    }
  };

  // 2. Admin Duyệt & Khóa hàng loạt các vụ đang chờ duyệt
  const handleApproveAllPendingTrials = async (pendingList) => {
    if (!isAdmin || pendingList.length === 0) return;
    if (!window.confirm(`Xác nhận DUYỆT & KHÓA toàn bộ ${pendingList.length} lịch xét xử đang chờ?`)) return;

    try {
      await Promise.all(
        pendingList.map((item) =>
          updateDoc(doc(db, "schedule", item.id), {
            approvalStatus: "approved",
            isLocked: true,
            rejectReason: "",
            approvedBy: userFullName || user?.email || "Admin",
            approvedAt: moment().toISOString(),
          })
        )
      );
      showToast(`✅ Đã duyệt & khóa ${pendingList.length} lịch xét xử!`, "success");
      ghiNhatKy("Duyệt hàng loạt", `Admin duyệt & khóa ${pendingList.length} lịch xét xử`);
    } catch (err) {
      showToast("Lỗi duyệt hàng loạt: " + err.message, "error");
    }
  };

  // 3. Admin Trả lại / Không duyệt để Thư ký sửa lại
  const handleRejectTrial = async (item) => {
    if (!isAdmin) return showToast("⛔ Chỉ Admin mới có quyền trả lại lịch!", "error");
    const reason = window.prompt(
      `Nhập lý do không duyệt / yêu cầu sửa lại cho vụ "${item.caseName || ""}":`,
      item.rejectReason || "Sai khung giờ xét xử, đề nghị Thư ký kiểm tra và đăng ký lại."
    );
    if (reason === null) return;

    try {
      await updateDoc(doc(db, "schedule", item.id), {
        approvalStatus: "rejected",
        isLocked: false,
        rejectReason: reason.trim() || "Chưa đảm bảo điều kiện xét duyệt",
        reviewedBy: userFullName || user?.email || "Admin",
        reviewedAt: moment().toISOString(),
      });
      showToast("Đã trả lại lịch để Thư ký chỉnh sửa!", "success");
      ghiNhatKy("Trả lại lịch xét xử", `Admin trả lại vụ "${item.caseName}". Lý do: ${reason}`);
    } catch (err) {
      showToast("Lỗi cập nhật trạng thái: " + err.message, "error");
    }
  };

  // 4. Admin Mở khóa lại lịch đã duyệt (khi cần điều chỉnh)
  const handleUnlockTrial = async (item) => {
    if (!isAdmin) return showToast("⛔ Chỉ Admin mới có quyền mở khóa lịch!", "error");
    try {
      await updateDoc(doc(db, "schedule", item.id), {
        approvalStatus: "pending",
        isLocked: false,
        unlockedBy: userFullName || user?.email || "Admin",
        unlockedAt: moment().toISOString(),
      });
      showToast("🔓 Đã mở khóa lịch để chỉnh sửa!", "success");
      ghiNhatKy("Mở khóa lịch", `Admin mở khóa vụ: ${item.caseName}`);
    } catch (err) {
      showToast("Lỗi mở khóa: " + err.message, "error");
    }
  };
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [canhBaoTrungLap, setCanhBaoTrungLap] = useState([]);
  const [workSchedules, setWorkSchedules] = useState([]);
  const [workForm, setWorkForm] = useState({ 
    date: moment().format("YYYY-MM-DD"), 
    time: "07:30", 
    content: "", 
    host: "", 
    participants: "Toàn thể cơ quan", 
    location: "Phòng họp" 
  });
  // 🔄 TẢI LỊCH CÔNG TÁC ĐỘC LẬP
  const [exportStartDate, setExportStartDate] = useState(moment().startOf('isoWeek').format("YYYY-MM-DD"));
  const [exportEndDate, setExportEndDate] = useState(moment().endOf('isoWeek').format("YYYY-MM-DD"));
  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [editingWorkId, setEditingWorkId] = useState(null);
  const [workPreviewOpen, setWorkPreviewOpen] = useState(false);
  const [workStatusFilter, setWorkStatusFilter] = useState("all");
  const [workViewMode, setWorkViewMode] = useState("list"); // 'list' | 'month'
  const [workCalendarMonth, setWorkCalendarMonth] = useState(moment().format("YYYY-MM"));

  // Phương án 2: Modal Lịch xét xử tháng cho Hội thẩm nhân dân
  const [htndModalOpen, setHtndModalOpen] = useState(false);
  const [htndMonth, setHtndMonth] = useState(moment().format("YYYY-MM"));
  useEffect(() => {
    let active = true;
    let unsubscribeWork = () => {};

    const loadWorkSchedules = async () => {
      try {
        const { collection, onSnapshot } = await import('firebase/firestore');
        if (!active) return;

        unsubscribeWork = onSnapshot(
          collection(db, "work_schedules"),
          (snapshot) => {
            const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            list.sort((a, b) => {
              if (a.date === b.date) return (a.time || "").localeCompare(b.time || "");
              return (a.date || "").localeCompare(b.date || "");
            });
            console.log("✅ Đã tải work_schedules:", list);
            setWorkSchedules(list);
          },
          (error) => {
            console.error("❌ Lỗi đọc work_schedules:", error);
          }
        );
      } catch (err) {
        console.error("❌ Lỗi khởi tạo work_schedules:", err);
      }
    };

    loadWorkSchedules();
    return () => {
      active = false;
      unsubscribeWork();
    };
  }, []);
  // States
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [schedule, setSchedule] = useState([]);

  // =========================================================
  // 🪪 MODULE QUÉT CCCD TIẾP DÂN, BÁO ZALO THƯ KÝ & XUẤT EXCEL
  // =========================================================
  const [qrRawInput, setQrRawInput] = useState("");
  const [scannedCitizen, setScannedCitizen] = useState(null);
  const [matchedCitizenCases, setMatchedCitizenCases] = useState([]);
  const [visitPurpose, setVisitPurpose] = useState("Gặp Thẩm phán / Thư ký giải quyết án");
  const [visitJudge, setVisitJudge] = useState("");
  const [visitNote, setVisitNote] = useState("");
  const [todayReceptions, setTodayReceptions] = useState([]);
  const cccdInputRef = useRef(null);
  const clerkSelectRef = useRef(null);
  const [clerkError, setClerkError] = useState(false);
  const isMediationCenter =
    String(visitJudge || "").normalize("NFC").toLowerCase().includes("trung tâm hòa giải") ||
    String(visitPurpose || "").normalize("NFC").toLowerCase().includes("trung tâm hòa giải");

  const [selectedClerk, setSelectedClerk] = useState("");
  const [clerkZaloMap, setClerkZaloMap] = useState({});
  const [isSendingZalo, setIsSendingZalo] = useState(false);
  const [showClerkZaloModal, setShowClerkZaloModal] = useState(false);
  const [oaFollowers, setOaFollowers] = useState([]);
  const [isLoadingFollowers, setIsLoadingFollowers] = useState(false);
  const [newClerkNameInput, setNewClerkNameInput] = useState("");
  const [newClerkZaloIdInput, setNewClerkZaloIdInput] = useState("");

  // Chuẩn hóa tên tiếng Việt để đối chiếu đương sự & Thư ký
  const normalizePersonName = (str) =>
    String(str || "")
      .normalize("NFC")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  // Định dạng DDMMYYYY trên CCCD thành DD/MM/YYYY
  const formatCccdDate = (rawDate) => {
    const clean = String(rawDate || "").replace(/\D/g, "");
    if (clean.length !== 8) return rawDate || "---";
    return `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 8)}`;
  };

  // Lắng nghe nhật ký tiếp công dân Realtime từ Firestore
  useEffect(() => {
    if (!user) {
      setTodayReceptions([]);
      return;
    }
    const q = query(collection(db, "citizen_receptions"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setTodayReceptions(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        console.error("Lỗi tải nhật ký tiếp công dân:", err);
        showToast("Không tải được nhật ký tiếp công dân: " + err.code, "error");
      }
    );
    return () => unsubscribe();
  }, [user]);

  // Lắng nghe danh bạ Zalo Thư ký từ Firestore
   useEffect(() => {
    if (!user) {
      setClerkZaloMap({});
      return;
    }
    const unsub = onSnapshot(
      collection(db, "clerk_zalo_contacts"),
      (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.clerkName) {
            map[data.clerkName.trim()] = { id: d.id, ...data };
          }
        });
        setClerkZaloMap(map);
      },
      (err) => {
        console.error("Lỗi tải danh bạ Zalo:", err);
        showToast("Không tải được danh bạ Zalo: " + err.code, "error");
      }
    );
    return () => unsub();
  }, [user]);

  // Tổng hợp danh sách toàn bộ Thư ký
  const allClerksList = useMemo(() => {
    const setNames = new Set(Object.keys(clerkZaloMap));
    (Array.isArray(schedule) ? schedule : []).forEach((item) => {
      if (item.clerk && String(item.clerk).trim()) {
        setNames.add(String(item.clerk).trim());
      }
    });
    return Array.from(setNames).sort((a, b) => a.localeCompare(b, "vi"));
  }, [clerkZaloMap, schedule]);

  // Kiểm tra Thư ký đang chọn đã gắn Zalo User ID chưa
  const selectedClerkZaloInfo = useMemo(() => {
    if (!selectedClerk) return null;
    if (clerkZaloMap[selectedClerk]) return clerkZaloMap[selectedClerk];
    const target = normalizePersonName(selectedClerk);
    const foundKey = Object.keys(clerkZaloMap).find(
      (k) => normalizePersonName(k) === target
    );
    return foundKey ? clerkZaloMap[foundKey] : null;
  }, [selectedClerk, clerkZaloMap]);

  // Bóc tách chuỗi QR CCCD & tự động dò Thẩm phán + Thư ký
  const handleScanCccd = (rawText) => {
    const raw = String(rawText || "").trim();
    if (!raw) return;

    const parts = raw.split("|");
    if (parts.length < 6) {
      showToast("Mã QR chưa đúng định dạng CCCD (tắt bộ gõ tiếng Việt Unikey sang E)!", "error");
      return;
    }

    const citizen = {
      cccd: (parts[0] || "").trim(),
      oldCmnd: (parts[1] || "").trim() || "Không có",
      fullName: (parts[2] || "").trim().toUpperCase(),
      dob: formatCccdDate(parts[3]),
      gender: (parts[4] || "").trim() || "---",
      address: (parts[5] || "").trim() || "---",
      issueDate: formatCccdDate(parts[6]),
    };

    setScannedCitizen(citizen);
    setQrRawInput("");

    const targetName = normalizePersonName(citizen.fullName);
    const matches = (Array.isArray(schedule) ? schedule : [])
      .filter((item) => {
        const pName = normalizePersonName(item.plaintiff);
        const dName = normalizePersonName(item.defendant);
        return (
          (targetName && pName.includes(targetName)) ||
          (targetName && dName.includes(targetName))
        );
      })
      .map((item) => {
        const isPlaintiff = normalizePersonName(item.plaintiff).includes(targetName);
        return {
          ...item,
          roleLabel: isPlaintiff ? "Nguyên đơn / Bị hại / Người ĐN" : "Bị đơn / Bị cáo / Người bị ĐN",
        };
      });

    setMatchedCitizenCases(matches);

    if (matches.length > 0) {
      const judges = [...new Set(matches.map((m) => m.judge).filter(Boolean))];
      const clerks = [...new Set(matches.map((m) => m.clerk).filter(Boolean))];
      setVisitJudge(judges.join(", "));
      setSelectedClerk(clerks[0] || "");
      setVisitPurpose("Gặp Thẩm phán / Thư ký giải quyết án");
      showToast(`Đã nhận diện: ${citizen.fullName} — Khớp ${matches.length} vụ án!`, "success");
    } else {
      setVisitJudge("");
      setSelectedClerk("");
      setVisitPurpose("Nộp đơn khởi kiện / Yêu cầu giải quyết");
      showToast(`Đã quét CCCD: ${citizen.fullName} (Chưa có án đang thụ lý trên lịch)`, "success");
    }
  };

  // Gửi tin nhắn Zalo OA tới đúng Thư ký đã chọn
  const sendZaloAlertToClerk = async (
    clerkName,
    citizenObj,
    casesList,
    purposeText = visitPurpose,
    noteText = visitNote.trim()
  ) => {
    if (!clerkName) return { ok: false, reason: "Chưa chọn Thư ký" };

    const targetNorm = normalizePersonName(clerkName);
    const matchedKey = Object.keys(clerkZaloMap).find(
      (k) => normalizePersonName(k) === targetNorm
    );
    const zaloUserId = matchedKey ? clerkZaloMap[matchedKey]?.zaloUserId : "";

    if (!zaloUserId) {
      return {
        ok: false,
        reason: `Thư ký "${clerkName}" chưa được cài đặt Zalo User ID`,
      };
    }

    setIsSendingZalo(true);
    try {
      const res = await fetch("/api/zalo-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zaloUserId,
          clerkName,
          citizen: citizenObj,
          purpose: purposeText,
          caseInfo: casesList?.[0] || null,
          note: noteText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, reason: data?.error || "Gửi Zalo thất bại" };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err.message };
    } finally {
      setIsSendingZalo(false);
    }
  };

  // Lưu lượt tiếp công dân ngay lập tức + tự động gửi Zalo chạy ngầm
  const handleSaveReception = async () => {
    if (!scannedCitizen) return;

    // Chỉ bắt buộc chọn Thư ký khi KHÔNG phải Trung tâm hòa giải, đối thoại
    if (!isMediationCenter && (!selectedClerk || !selectedClerk.trim())) {
      setClerkError(true);
      showToast("⚠️ Vui lòng chọn Thư ký cần gặp để gửi thông báo Zalo!", "error");
      if (clerkSelectRef.current) {
        clerkSelectRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
        clerkSelectRef.current.focus();
      }
      return;
    }

    setClerkError(false);

    const citizenSnap = scannedCitizen;
    const clerkSnap = selectedClerk;
    const casesSnap = matchedCitizenCases;
    const purposeSnap = visitPurpose;
    const noteSnap = visitNote.trim();
    const judgeSnap =
      visitJudge ||
      (isMediationCenter
        ? "Trung tâm hòa giải, đối thoại"
        : "Bộ phận Hành chính - Tư pháp");

    try {
      const docRef = await addDoc(collection(db, "citizen_receptions"), {
        ...citizenSnap,
        purpose: purposeSnap,
        targetJudge: judgeSnap,
        targetClerk: clerkSnap || "",
        zaloSent: false,
        note: noteSnap,
        matchedCount: casesSnap.length,
        matchedCasesSummary: casesSnap.map((m) => ({
          caseName: m.caseName || "---",
          caseNumber: m.caseNumber || m.soThuLy || "---",
          judge: m.judge || "---",
          clerk: m.clerk || "---",
          datetime: m.datetime || "",
          room: m.room || "---",
        })),
        status: "waiting",
        createdAt: new Date().toISOString(),
        createdBy: user?.email || "tiepdan",
      });

      setVisitNote("");
      if (cccdInputRef.current) cccdInputRef.current.focus();

      if (!clerkSnap) {
        showToast(
          isMediationCenter
            ? "Đã ghi nhận công dân đến Trung tâm hòa giải, đối thoại!"
            : "Đã ghi nhận công dân lên hệ thống làm việc!",
          "success"
        );
        return;
      }

      showToast(`Đã lưu! Đang gửi Zalo báo Thư ký ${clerkSnap}...`, "success");

      sendZaloAlertToClerk(clerkSnap, citizenSnap, casesSnap, purposeSnap, noteSnap)
        .then(async (zaloResult) => {
          if (zaloResult.ok) {
            await updateDoc(doc(db, "citizen_receptions", docRef.id), { zaloSent: true });
            showToast(`✅ Đã gửi tin nhắn Zalo báo Thư ký ${clerkSnap}!`, "success");
          } else {
            showToast(`Đã lưu (Lưu ý Zalo: ${zaloResult.reason})`, "error");
          }
        })
        .catch((err) => {
          showToast(`Đã lưu (Lỗi gửi Zalo: ${err.message})`, "error");
        });
    } catch (err) {
      console.error("Lỗi lưu tiếp dân:", err);
      showToast("Lỗi khi lưu thông tin tiếp công dân!", "error");
    }
  };
  // Copy nhanh nội dung báo Zalo (dự phòng khi Thư ký chưa gắn Zalo ID)
  const handleCopyZaloNotify = (citizen, cases) => {
    const firstCase = cases?.[0];
    const msg = firstCase
      ? `📢 BÁO TIẾP ĐƯƠNG SỰ:\n- Công dân: ${citizen.fullName} (CCCD: ${citizen.cccd})\n- Địa chỉ: ${citizen.address}\n- Vụ án: ${firstCase.caseName || "---"}\n- Thẩm phán: ${firstCase.judge || "---"} | Thư ký: ${selectedClerk || firstCase.clerk || "---"}\n- Hiện đang có mặt tại Bộ phận Tiếp công dân.`
      : `📢 BÁO TIẾP CÔNG DÂN:\n- Họ tên: ${citizen.fullName} (CCCD: ${citizen.cccd})\n- Địa chỉ: ${citizen.address}\n- Nội dung: ${visitPurpose}${visitNote ? ` (${visitNote})` : ""}`;

    navigator.clipboard.writeText(msg);
    showToast("Đã chép nội dung báo tin — Dán gửi Zalo ngay!", "success");
  };

  // Lưu/cập nhật Zalo User ID cho Thư ký
  const handleSaveClerkZaloContact = async (clerkName, zaloUserId) => {
    const cleanName = String(clerkName || "").trim();
    const cleanId = String(zaloUserId || "").trim();
    if (!cleanName || !cleanId) {
      showToast("Vui lòng nhập đủ Họ tên Thư ký và Zalo User ID!", "error");
      return;
    }
    const docId = cleanName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]/g, "_")
      .toLowerCase();

    await setDoc(doc(db, "clerk_zalo_contacts", docId), {
      clerkName: cleanName,
      zaloUserId: cleanId,
      updatedAt: new Date().toISOString(),
    });
    showToast(`Đã liên kết Zalo cho Thư ký ${cleanName}!`, "success");
    setNewClerkNameInput("");
    setNewClerkZaloIdInput("");
  };

  // Tải danh sách người theo dõi từ Zalo OA
  const handleFetchOaFollowers = async () => {
    setIsLoadingFollowers(true);
    try {
      const res = await fetch("/api/zalo-notify", {
        method: "POST",
        headers: {
  "Content-Type": "application/json",
  Authorization: "Bearer " + (await auth.currentUser.getIdToken()),
},
        body: JSON.stringify({ action: "list_followers" }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data?.error || "Không tải được danh sách Zalo OA", "error");
        return;
      }
      setOaFollowers(data.followers || []);
      showToast(`Đã tải ${(data.followers || []).length} tài khoản Zalo OA!`, "success");
    } catch (e) {
      showToast("Lỗi kết nối Zalo OA!", "error");
    } finally {
      setIsLoadingFollowers(false);
    }
  };

  // =========================================================
  // 📊 LỌC LỊCH SỬ TIẾP DÂN & XUẤT EXCEL BÁO CÁO
  // =========================================================
  const [receptionFilterMode, setReceptionFilterMode] = useState("day"); // "day" | "month"
  const [receptionFilterDate, setReceptionFilterDate] = useState(() => moment().format("YYYY-MM-DD"));
  const [receptionFilterMonth, setReceptionFilterMonth] = useState(() => moment().format("YYYY-MM"));

  const filteredReceptions = useMemo(() => {
    return todayReceptions.filter((rec) => {
      if (!rec.createdAt) return false;
      if (receptionFilterMode === "month") {
        return moment(rec.createdAt).format("YYYY-MM") === receptionFilterMonth;
      }
      return moment(rec.createdAt).format("YYYY-MM-DD") === receptionFilterDate;
    });
  }, [todayReceptions, receptionFilterMode, receptionFilterDate, receptionFilterMonth]);

  const handleExportReceptionExcel = async () => {
    if (filteredReceptions.length === 0) {
      showToast("Không có dữ liệu công dân trong thời gian đã chọn để xuất Excel!", "error");
      return;
    }

    try {
      const XLSX = await import("xlsx");
      const timeLabel =
        receptionFilterMode === "month"
          ? `Tháng ${moment(receptionFilterMonth, "YYYY-MM").format("MM/YYYY")}`
          : `Ngày ${moment(receptionFilterDate, "YYYY-MM-DD").format("DD/MM/YYYY")}`;

      const headerRows = [
        ["TÒA ÁN NHÂN DÂN KHU VỰC 9 - CẦN THƠ"],
        ["BỘ PHẬN TIẾP CÔNG DÂN - HÀNH CHÍNH TƯ PHÁP"],
        [],
        ["BÁO CÁO TỔNG HỢP CÔNG DÂN ĐẾN LIÊN HỆ LÀM VIỆC"],
        [`Thời gian thống kê: ${timeLabel} (Tổng số: ${filteredReceptions.length} lượt)`],
        [],
        [
          "STT",
          "Ngày đến",
          "Giờ đến",
          "Họ và tên công dân",
          "Số CCCD",
          "Ngày sinh",
          "Giới tính",
          "Địa chỉ thường trú",
          "Nội dung / Mục đích liên hệ",
          "Hồ sơ vụ án liên quan",
          "Thẩm phán / Bộ phận tiếp nhận",
          "Thư ký phụ trách",
          "Trạng thái xử lý",
          "Ghi chú",
        ],
      ];

      const sortedList = [...filteredReceptions].sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
      );

      const dataRows = sortedList.map((rec, idx) => {
        const statusText =
          rec.status === "done"
            ? "Đã tiếp xong"
            : rec.status === "acknowledged"
            ? `${rec.acknowledgedBy || "TP/TK"} đã nhận tin`
            : "Đang chờ tiếp";

        const casesText =
          rec.matchedCasesSummary && rec.matchedCasesSummary.length > 0
            ? rec.matchedCasesSummary
                .map((c) => `${c.caseName}${c.caseNumber && c.caseNumber !== "---" ? ` (Số TL: ${c.caseNumber})` : ""}`)
                .join("; ")
            : "Chưa có án trên lịch";

        return [
          idx + 1,
          moment(rec.createdAt).format("DD/MM/YYYY"),
          moment(rec.createdAt).format("HH:mm"),
          rec.fullName || "---",
          rec.cccd || "---",
          rec.dob || "---",
          rec.gender || "---",
          rec.address || "---",
          rec.purpose || "---",
          casesText,
          rec.targetJudge || "---",
          rec.targetClerk || "---",
          statusText,
          rec.note || "",
        ];
      });

      const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
      ws["!cols"] = [
        { wch: 6 },
        { wch: 13 },
        { wch: 10 },
        { wch: 24 },
        { wch: 16 },
        { wch: 13 },
        { wch: 10 },
        { wch: 36 },
        { wch: 30 },
        { wch: 34 },
        { wch: 24 },
        { wch: 22 },
        { wch: 20 },
        { wch: 24 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "TiepCongDan");

      const fileDateSuffix =
        receptionFilterMode === "month"
          ? `Thang_${moment(receptionFilterMonth, "YYYY-MM").format("MM-YYYY")}`
          : moment(receptionFilterDate, "YYYY-MM-DD").format("DD-MM-YYYY");

      XLSX.writeFile(wb, `Bao_cao_Tiep_cong_dan_${fileDateSuffix}.xlsx`);
      showToast(`Đã xuất file Excel (${filteredReceptions.length} lượt công dân)!`, "success");
    } catch (err) {
      console.error("Lỗi xuất Excel tiếp công dân:", err);
      showToast("Không thể xuất file Excel: " + err.message, "error");
    }
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [searchChonNhanh, setSearchChonNhanh] = useState("");
  const [searchAssigned, setSearchAssigned] = useState(""); // Đem lên đây!
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const debouncedSearchChonNhanh = useDebounce(searchChonNhanh, 300);
  const debouncedSearchAssigned = useDebounce(searchAssigned, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [showOnlyUrgent, setShowOnlyUrgent] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [displayMode, setDisplayMode] = useState("table"); 
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showTVMode, setShowTVMode] = useState(false);
  const [isPublicView, setIsPublicView] = useState(false);
  const [userFullName, setUserFullName] = useState("");
  const [isSystemMenuOpen, setIsSystemMenuOpen] = useState(false); 
  const [editingUserId, setEditingUserId] = useState(null);
  const [viewMode, setViewMode] = useState("portal");
  const [newsList, setNewsList] = useState([]);
  const [legalDocs, setLegalDocs] = useState([]);
  const [quickLinks, setQuickLinks] = useState([]);
  const [readingLink, setReadingLink] = useState(null);
  const [listJudges, setListJudges] = useState([]); 
  const [phanAnForm, setPhanAnForm] = useState({ caseName: "", plaintiff: "", defendant: "", caseType: "Dân sự" });
  const [dsChoPhanAn, setDsChoPhanAn] = useState([]);
  const [choPhanAnId, setChoPhanAnId] = useState(null);
  const [manualJudge, setManualJudge] = useState(null); 
  const [newsForm, setNewsForm] = useState({ title: "", content: "", date: moment().format("YYYY-MM-DD") });
  const [tuKhoa, setTuKhoa] = useState("");
  const [ketQuaTraCuu, setKetQuaTraCuu] = useState(null);
  const [selectedStatType, setSelectedStatType] = useState(null);
  const [statMonth, setStatMonth] = useState(moment().format('YYYY-MM'));
  const [thangLoc, setThangLoc] = useState(""); // Lưu tháng lọc (định dạng YYYY-MM)
  const [editingSoThuLy, setEditingSoThuLy] = useState(null); // Lưu ID của án đang được sửa STL
  const [tempSoThuLy, setTempSoThuLy] = useState("")
  const filteredAssignedCases = useMemo(() => {
    // 1. Lấy danh sách án đã phân (có thẩm phán)
    const assigned = schedule.filter(item => item.judge && item.judge !== "");
    
    // 2. Nếu không gõ tìm kiếm thì trả về nguyên danh sách
    if (!debouncedSearchAssigned) return assigned; 
    
    // 3. Nếu có gõ tìm kiếm thì lọc tiếp
    const searchLower = debouncedSearchAssigned.toLowerCase().trim();
    return assigned.filter(item => {
      const matchTrichYeu = (item.caseName || item.soThuLy || "").toLowerCase().includes(searchLower);
      const matchLoaiAn = (item.caseType || "").toLowerCase().includes(searchLower);
      const matchThamPhan = (item.judge || "").toLowerCase().includes(searchLower);
      
      return matchTrichYeu || matchLoaiAn || matchThamPhan; 
    });
  }, [schedule, debouncedSearchAssigned]);
  // Modal States
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportStart, setExportStart] = useState(moment().startOf('month').format('YYYY-MM-DD')); 
  const [exportEnd, setExportEnd] = useState(moment().endOf('month').format('YYYY-MM-DD')); 
  const [exportFilterType, setExportFilterType] = useState('datetime');
  const [exportUnexportedOnly, setExportUnexportedOnly] = useState(false); // Cờ lọc án chưa xuất
  // State dành cho Chatbot AI Portal
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { sender: 'bot', text: 'Xin chào! Tôi là Trợ lý AI của Tòa án. Bạn cần tra cứu lịch xét xử hay thông tin vụ án nào hôm nay?' }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Filter States
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dateFilterType, setDateFilterType] = useState("datetime");
  const [reportMonth, setReportMonth] = useState("");
  const [creatorFilter, setCreatorFilter] = useState("all");
  const [judgeFilter, setJudgeFilter] = useState("all");
  const [clerkFilter, setClerkFilter] = useState("all");

  const calendarSectionRef = useRef(null);
  const tableSectionRef = useRef(null); 
  const tvScrollRef = useRef(null);
  
  const initialForm = {
    datetime: "", room: "Phòng xét xử 1", caseType: "Hình sự", duration: 120, trialCount: "Lần 1", caseName: "", 
    plaintiff: "", defendant: "", judge: "", clerk: "", juror1: "", juror2: "", 
    prosecutor: "", status: "pending"
  };
  const [form, setForm] = useState(initialForm);
  const [activeTab, setActiveTab] = useState("trial"); 
  const [inspections, setInspections] = useState([]);
  const [insForm, setInsForm] = useState({ 
  date: "", 
  time: "08:00", 
  judge: "", 
  clerk: "", 
  commune: "An Thạnh", 
  content: "" 
});
  const communes = ["An Thạnh", "Cù Lao Dung", "Trường Khánh", "Đại Ngãi", "Tân Thạnh","Long Phú", "Thạnh Thới An", "Liêu Tú", "Lịch Hội Thượng", "Trần Đề", "Tài Văn"];

  const handleInsSubmit = async () => {
  if (!insForm.date || !insForm.time || !insForm.judge) {
    return showToast("Vui lòng nhập đầy đủ Ngày đi, Giờ đi và Thẩm phán!", "error");
  }
  try {
    await addDoc(collection(db, "inspections"), { 
      ...insForm, 
      createdAt: moment().toISOString(), 
      createdBy: user.email 
    });
    
    showToast("✅ Đã lưu lịch thẩm định thành công!", "success");
    setInsForm({ date: "", time: "08:00", judge: "", clerk: "", commune: "An Thạnh", content: "" });
  } catch (e) {
    console.error("Lỗi lưu:", e);
    showToast("Lỗi khi lưu dữ liệu vào hệ thống!", "error"); 
  }
};
const handlePostNews = async () => {
  if (!newsForm.title || !newsForm.content) {
    return showToast("Vui lòng nhập đủ Tiêu đề và Nội dung tin!", "error");
  }
  try {
    await addDoc(collection(db, "news"), { 
      ...newsForm, 
      createdAt: moment().toISOString(), 
      createdBy: user.email 
    });
    showToast("✅ Đã đăng tin thành công!", "success");
    setNewsForm({ title: "", content: "", date: moment().format("YYYY-MM-DD") }); // Reset form
  } catch (e) {
    showToast("Lỗi khi đăng tin!", "error"); 
  }
};
const getLabelBenBi = (loaiAn) => {
  switch (loaiAn) {
    case 'Hình sự':
      return 'Bị cáo:';
    case 'cainghien':
    case 'Cai nghiện': 
    case 'Áp dụng biện pháp xử lý hành chính':
      return 'Người bị đề nghị:';
    case 'Dân sự':
    case 'Hôn nhân & GĐ':
    case 'Hành chính':
    case 'Lao động':
    case 'Kinh tế':
      return 'Bị đơn:';
    default:
      return 'Bị cáo / Bị đơn / Đương sự:';
  }
};

const getLabelBenKien = (loaiAn) => {
  switch (loaiAn) {
    case 'Hình sự':
      return 'Bị hại / Người liên quan:';
    case 'cainghien':
    case 'Cai nghiện': 
    case 'Áp dụng biện pháp xử lý hành chính':
      return 'Cơ quan đề nghị:';
    case 'Dân sự':
    case 'Hôn nhân & GĐ':
    case 'Hành chính':
    case 'Lao động':
    case 'Kinh tế':
      return 'Nguyên đơn / Người khởi kiện:';
    default:
      return 'Nguyên đơn / VKS / CQ Đề nghị:';
  }
};
// ⚡ BỌC LẠI BỘ MÁY TÍNH TOÁN AI ĐỂ CHỐNG LAG KHI GÕ CHỮ TRONG FORM ⚡
  const thongTinThamPhanGoiY = useMemo(() => {
    const danhSachChoAI = listJudges.filter(j => j.role !== "Chánh án");
    
    if (!danhSachChoAI || danhSachChoAI.length === 0) return null;

    const calculations = danhSachChoAI.map(j => {
      // Chỉ đếm án pending chưa lên lịch từ 01/10 trở đi để cộng với Tồn cũ
      const soAnDangCho = schedule.filter(a => {
        const dateToFilter = a.assignedAt || a.ngayThuLy || a.createdAt;
        const now = moment();
        const moc01Thang10 = now.month() + 1 >= 10 
          ? moment(`${now.year()}-10-01`).startOf('day') 
          : moment(`${now.year() - 1}-10-01`).startOf('day');
          
        return a.judge === j.name && 
               a.status === 'pending' && 
               !a.datetime && 
               dateToFilter && 
               moment(dateToFilter).isSameOrAfter(moc01Thang10);
      }).length;
      
      const tongAnThucTe = (parseInt(j.tonCu, 10) || 0) + soAnDangCho;
      const heSo = j.weight && j.weight > 0 ? j.weight : 1; 
      const chiSoTai = tongAnThucTe / heSo;

      return { ...j, chiSoTai, tongAnThucTe };
    });

    calculations.sort((a, b) => a.chiSoTai - b.chiSoTai);
    return calculations[0]; 
  }, [listJudges, schedule]); // 👈 Chỉ tính toán lại khi có án mới hoặc danh sách Thẩm phán thay đổi

  // 💡 Trả về biến đã được "đóng băng" để không phải sửa lại các dòng HTML dài thòngng bên dưới
  const goiYThamPhan = () => {
    return thongTinThamPhanGoiY;
  };
    
  const handleLuuChoPhanAn = async () => {
    if (!phanAnForm.caseName) return showToast("Vui lòng nhập Trích yếu vụ án!", "error");
    try {
      if (choPhanAnId) {
        await updateDoc(doc(db, "schedule", choPhanAnId), {
          ...phanAnForm, updatedAt: moment().toISOString(), updatedBy: user?.email || "Hệ thống"
        });
      } else {
        await addDoc(collection(db, "schedule"), {
          soThuLy: phanAnForm.soThuLy || "", 
          ngayThuLy: phanAnForm.ngayThuLy || "",// 👈 ĐÃ BỔ SUNG
          quanHePhapLuat: phanAnForm.quanHePhapLuat || "", // 👈 ĐÃ BỔ SUNG
          caseName: phanAnForm.caseName, 
          plaintiff: phanAnForm.plaintiff,
          defendant: phanAnForm.defendant, 
          caseType: phanAnForm.caseType,
          status: "cho_phan_an", 
          createdAt: moment().toISOString(), 
          createdBy: user?.email || "Hệ thống"
        });
      }
      showToast("✅ Đã lưu hồ sơ vào hàng chờ thành công!", "success");
      // 👈 RESET LẠI TOÀN BỘ Ô NHẬP LIỆU CHO SẠCH
      setPhanAnForm({ soThuLy: "", ngayThuLy: "", caseName: "", plaintiff: "", defendant: "", caseType: "Dân sự", quanHePhapLuat: "" });
      setChoPhanAnId(null);
      // layDuLieuBangTongHop(); 
    } catch (e) { showToast("Lỗi: " + e.message, "error"); }
  };

  const handleLuuSoThuLy = async (anId) => {
    if (!anId) return;
    try {
      // Nhớ đảm bảo Ní đã import doc, updateDoc từ "firebase/firestore" và db nha
      const anRef = doc(db, "schedule", anId);
      await updateDoc(anRef, {
        soThuLy: tempSoThuLy
      });
      
      // Xong thì ẩn ô nhập liệu đi
      setEditingSoThuLy(null);
      setTempSoThuLy("");
    } catch (error) {
      console.error("Lỗi cập nhật số thụ lý:", error);
      alert("Có lỗi xảy ra khi lưu số thụ lý!");
    }
  };
  // ====================================================================
  // 0. HÀM TRỢ THỦ: ĐẾM SỐ ÁN TRONG THÁNG CỦA THẨM PHÁN
  // ====================================================================
  const countCasesThisMonth = (judgeName) => {
    const currentMonth = moment().month() + 1;
    const currentYear = moment().year();
    
    return schedule.filter(item => {
      if (item.judge !== judgeName) return false;
      
      // ✅ CHỈNH LẠI: Ưu tiên lấy ngày phân án (assignedAt) hoặc ngày thụ lý. 
      // TUYỆT ĐỐI bỏ updatedAt để không bị nhảy số khi Thư ký/Thẩm phán vào sửa án
      const dateToCount = item.assignedAt || item.ngayThuLy || item.createdAt;
      if (!dateToCount) return false; 

      const itemDate = moment(dateToCount);
      return itemDate.month() + 1 === currentMonth && itemDate.year() === currentYear;
    }).length;
  };

  const filterNamCongTacToaAn = (list, nam) => {
    // Bắt đầu: 00:00:00 ngày 01/10 năm trước
    const ngayBatDau = new Date(`${nam - 1}-10-01T00:00:00`); 
    // Kết thúc chốt sổ: 23:59:59 ngày 30/09 năm nay 
    const ngayKetThuc = new Date(`${nam}-09-30T23:59:59`);   

    return list.filter(item => {
      // Ưu tiên ngày phân công, sau đó tới ngày thụ lý, cuối cùng là ngày tạo
      const dateToFilter = item.assignedAt || item.ngayThuLy || item.createdAt;
      if (!dateToFilter) return false;
      
      const itemDate = new Date(dateToFilter);
      return itemDate >= ngayBatDau && itemDate <= ngayKetThuc;
    });
  };

  // 1️⃣ BỌC LẠI DANH SÁCH ÁN PHÂN TỰ ĐỘNG
  const danhSachAnPhanTuDong = useMemo(() => {
    return schedule.filter((an) => {
      // 1. Phải là án phân tự động
      const isAuto = an.phuongThucPhanAn === "Hệ thống phân ngẫu nhiên";
      if (!isAuto) return false;

      // 2. Lọc theo tháng dựa vào Ngày phân công hoặc Ngày thụ lý
      if (thangLoc) {
        const dateToFilter = an.assignedAt || an.ngayThuLy || an.createdAt;
        if (!dateToFilter) return false; 
        
        const anMonth = moment(dateToFilter).format("YYYY-MM");
        return anMonth === thangLoc;
      }
      
      return true; 
    }).sort((a, b) => {
      // SẮP XẾP: Lấy ngày phân án/tạo án mới nhất đẩy lên trên cùng
      const timeA = new Date(a.assignedAt || a.ngayThuLy || a.createdAt || 0).getTime();
      const timeB = new Date(b.assignedAt || b.ngayThuLy || b.createdAt || 0).getTime();
      return timeB - timeA; 
    });
  }, [schedule, thangLoc]); // 👈 Chỉ tính lại khi có án mới hoặc sếp chọn tháng khác

  // 2️⃣ BỌC LẠI BẢNG THỐNG KÊ CHI TIẾT THẨM PHÁN
  const thongKeChiTietThamPhan = useMemo(() => {
    return listJudges
      .filter(j => j.role !== "Chánh án")
      .map(j => {
        // Tìm tất cả án của thẩm phán này
        const cacAnCuaTP = schedule.filter(a => a.judge === j.name);
        const anDaXong = cacAnCuaTP.filter(a => a.status === 'completed' || a.status === 'dinh_chi').length;
        
        // CHỈ TÍNH ÁN TỒN MỚI TỪ 01/10
        const anMoiChuaXu = cacAnCuaTP.filter(a => {
          const dateToFilter = a.assignedAt || a.ngayThuLy || a.createdAt;
          const now = moment();
          const moc01Thang10 = now.month() + 1 >= 10 
            ? moment(`${now.year()}-10-01`).startOf('day') 
            : moment(`${now.year() - 1}-10-01`).startOf('day');
          
          return a.status !== 'completed' && a.status !== 'dinh_chi' && 
                 dateToFilter && moment(dateToFilter).isSameOrAfter(moc01Thang10);
        }).length;
        
        return {
          tenThamPhan: j.name,
          tongAn: cacAnCuaTP.length,
          anDaXong: anDaXong,
          // Tổng tồn = Tồn cũ (nhập tay) + Án mới chưa xử từ 01/10
          anTon: (parseInt(j.tonCu) || 0) + anMoiChuaXu, 
          anThangNay: countCasesThisMonth(j.name)
        };
      });
  }, [schedule, listJudges]); // 👈 Chỉ tính lại khi có án mới hoặc thêm/xóa Thẩm phán
  // ====================================================================
  // 1. HÀM LƯU PHÂN ÁN (1 VỤ)
  // ====================================================================
  const handleLuuPhanAn = async () => {
    if (!isChanHan && !isAdmin) return showToast("⛔ Chỉ Chánh án mới có quyền phê duyệt giao án!", "error");
    if (!phanAnForm.caseName) return showToast("Vui lòng nhập trích yếu!", "error");
    
    const targetJudge = manualJudge || goiYThamPhan(); 
    
    if (!targetJudge) return showToast("Không tìm thấy Thẩm phán phù hợp (hoặc chưa có ai ngoài Chánh án)!", "error");

    try {
      const data = {
        soThuLy: phanAnForm.soThuLy || "",
        ngayThuLy: phanAnForm.ngayThuLy || "",// Đã bổ sung ngày thụ lý
        caseName: phanAnForm.caseName,
        plaintiff: phanAnForm.plaintiff || "",
        defendant: phanAnForm.defendant || "",
        caseType: phanAnForm.caseType,
        quanHePhapLuat: phanAnForm.quanHePhapLuat || "",
        judge: targetJudge.name, 
        phuongThucPhanAn: "Hệ thống phân ngẫu nhiên",
        status: "pending",
        room: "Chưa phân phòng",
        updatedAt: moment().toISOString(),
        updatedBy: user?.email || "Hệ thống"
      };

      if (choPhanAnId) {
        await updateDoc(doc(db, "schedule", choPhanAnId), data);
      } else {
        await addDoc(collection(db, "schedule"), { ...data, createdAt: moment().toISOString() });
      }

      showToast(`⚖️ Đã giao án thành công cho ${targetJudge.name}!`, "success");
      setPhanAnForm({ soThuLy: "", ngayThuLy: "", caseName: "", plaintiff: "", defendant: "", caseType: "Dân sự", quanHePhapLuat: "" });
      setChoPhanAnId(null);
      setManualJudge(null); 
      // layDuLieuBangTongHop();
    } catch (e) { showToast("Lỗi phân án: " + e.message, "error"); }
  };

  // 1.5. HÀM ĐỔI NHANH THẨM PHÁN TRÊN THẺ
  const handleChangeJudgeDirectly = async (id, judgeName) => {
    try {
      await updateDoc(doc(db, "schedule", id), { 
        judge: judgeName,
        phuongThucPhanAn: "Hệ thống phân ngẫu nhiên", 
        isManual: true 
      });
    } catch (e) {
      showToast("Lỗi: " + e.message, "error");
    }
  };

  // ====================================================================
  // 2. HÀM TÍNH TOÁN DỰ KIẾN (ĐÃ UPDATE AI ẨN THẨM PHÁN >= 10 VỤ)
  // ====================================================================
  const dsDuKienPhanAn = useMemo(() => {
    let tempLoads = listJudges.filter(j => j.role !== "Chánh án").map(j => ({
        name: j.name,
        tonCu: parseInt(j.tonCu) || 0,
        soAnDangCho: schedule.filter(a => {
          const dateToFilter = a.assignedAt || a.ngayThuLy || a.createdAt;
          const now = moment();
          const moc01Thang10 = now.month() + 1 >= 10 
            ? moment(`${now.year()}-10-01`).startOf('day') 
            : moment(`${now.year() - 1}-10-01`).startOf('day');
          return a.judge === j.name && a.status === 'pending' && !a.datetime && dateToFilter && moment(dateToFilter).isSameOrAfter(moc01Thang10);
        }).length,
        anThangNay: countCasesThisMonth(j.name), // Lấy số án đang ôm trong tháng này
        weight: j.weight && j.weight > 0 ? j.weight : 1
    }));

    return dsChoPhanAn.map(item => {
        // NẾU LÃNH ĐẠO ĐÃ CHỌN TAY: Vượt rào thoải mái
        if (item.judge) { 
           const target = tempLoads.find(j => j.name === item.judge);
           if (target) {
               target.soAnDangCho += 1;
               target.anThangNay += 1; 
           }
           return { ...item, suggestedJudge: item.judge, isManual: true };
        }

        // NẾU LÀ AI TỰ TÍNH: Lọc bỏ ngay những ông đã đủ 10 vụ
        let availableJudges = tempLoads.filter(j => j.anThangNay < 10);
        
        // Cảnh báo nếu ai cũng full 10 vụ
        if (availableJudges.length === 0) {
            return { ...item, suggestedJudge: "⛔ Đều đã max 10 vụ", isManual: false };
        }

        // Ưu tiên chia cho người rảnh việc (Trừ ra những người đã loại ở trên)
        availableJudges.sort((a, b) => ((a.tonCu + a.soAnDangCho) / a.weight) - ((b.tonCu + b.soAnDangCho) / b.weight));
        const target = availableJudges[0];
        
        if(target) {
            target.soAnDangCho += 1; 
            target.anThangNay += 1; // Nhận thêm 1 vụ thì cộng lên để vòng lặp sau tính tiếp
        }
        return { ...item, suggestedJudge: target ? target.name : "Đang tính...", isManual: false };
    });
  }, [dsChoPhanAn, schedule, listJudges]);
  // ==============================================================
  // ⚡ HÀM THU HỒI ÁN VỀ LẠI DANH SÁCH CHỜ
  // ==============================================================
  const handleHuyPhanCong = async (idVuAn) => {
    if (!window.confirm("⚠️ Bạn có chắc muốn thu hồi vụ án này về lại danh sách 'Chờ phân án' không?")) return;

    try {
      const anRef = doc(db, "schedule", idVuAn);
      
      // Xóa hẳn tên thẩm phán và nhãn phân án để nó văng ngược lại khay chờ
      await updateDoc(anRef, {
        judge: deleteField(), 
        phuongThucPhanAn: deleteField(), 
        status: "cho_phan_an" 
      });
      
      if (typeof showToast === "function") {
        showToast("Đã thu hồi án thành công!", "success");
      } else {
        alert("Đã thu hồi án thành công!");
      }
    } catch (error) {
      console.error("Lỗi khi thu hồi phân công:", error);
      alert("Lỗi hệ thống khi thu hồi án.");
    }
  };
 
  // ====================================================================
  // 3. HÀM PHÂN ÁN ĐỒNG LOẠT (ĐÃ UPDATE CHIA TỰ ĐỘNG XOAY VÒNG < 10 VỤ + TỐI ƯU TỐC ĐỘ)
  // ====================================================================
  const handlePhanAnDongLoat = async () => {
    if (!isChanHan && !isAdmin) return showToast("⛔ Chỉ Chánh án mới có quyền phê duyệt giao án!", "error");
    if (dsChoPhanAn.length === 0) return;

    if (!window.confirm(`🚀 Bạn có chắc muốn HỆ THỐNG GIAO ĐỒNG LOẠT ${dsChoPhanAn.length} hồ sơ này không?`)) return;

    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      let tempLoads = listJudges.filter(j => j.role !== "Chánh án").map(j => ({
          name: j.name,
          tonCu: parseInt(j.tonCu) || 0,
          soAnDangCho: schedule.filter(a => {
            const dateToFilter = a.assignedAt || a.ngayThuLy || a.createdAt;
            const now = moment();
            const moc01Thang10 = now.month() + 1 >= 10 
              ? moment(`${now.year()}-10-01`).startOf('day') 
              : moment(`${now.year() - 1}-10-01`).startOf('day');
            return a.judge === j.name && a.status === 'pending' && !a.datetime && dateToFilter && moment(dateToFilter).isSameOrAfter(moc01Thang10);
          }).length,
          anThangNay: countCasesThisMonth(j.name),
          weight: j.weight && j.weight > 0 ? j.weight : 1
      }));

      const promiseThucThi = []; // ⚡ Tạo mảng chứa đạn

      for (let item of dsChoPhanAn) {
          let targetJudgeName = item.judge; 

          // NẾU HỆ THỐNG AI TỰ CHỌN
          if (!targetJudgeName) { 
              let availableJudges = tempLoads.filter(j => j.anThangNay < 10);
              
              if (availableJudges.length === 0) {
                  showToast(`⚠️ Hệ thống ngừng lại giữa chừng do tất cả Thẩm phán đều đã nhận tối đa 10 vụ!`, "warning");
                  break; // Không còn ai nhận được nữa thì ngừng chia đồng loạt
              }

              availableJudges.sort((a, b) => ((a.tonCu + a.soAnDangCho) / a.weight) - ((b.tonCu + b.soAnDangCho) / b.weight));
              const targetJudge = availableJudges[0];
              
              if (targetJudge) {
                  targetJudgeName = targetJudge.name;
                  targetJudge.soAnDangCho += 1;
                  targetJudge.anThangNay += 1; // Quan trọng: Nhận vụ này xong là cộng lên, nếu đủ 10 nó sẽ bị loại ở vòng lặp sau
              }
          } else { 
              // NẾU LÃNH ĐẠO CHỌN TAY TRÊN THẺ
              const targetJudge = tempLoads.find(j => j.name === targetJudgeName);
              if(targetJudge) {
                  targetJudge.soAnDangCho += 1;
                  targetJudge.anThangNay += 1;
              }
          }

          if (!targetJudgeName) continue;

          // ⚡ Nạp lệnh updateDoc vào mảng thay vì bắn ngay lập tức
          const anRef = doc(db, "schedule", item.id);
          promiseThucThi.push(
              updateDoc(anRef, {
                  judge: targetJudgeName,
                  phuongThucPhanAn: "Hệ thống phân ngẫu nhiên",
                  status: "pending",
                  room: "Chưa phân phòng",
                  updatedAt: moment().toISOString(),
                  updatedBy: user?.email || "Hệ thống tự động"
              })
          );
      }

      // ⚡ Bắn một lượt tất cả các lệnh đã nạp trong mảng lên Firebase
      await Promise.all(promiseThucThi);

      showToast(`✅ Đã phân án đồng loạt thành công!`, "success");
      setPhanAnForm({ soThuLy: "", caseName: "", plaintiff: "", defendant: "", caseType: "Dân sự", quanHePhapLuat: "" });
      setChoPhanAnId(null);
      // layDuLieuBangTongHop();
    } catch (e) {
      showToast("Lỗi phân án đồng loạt: " + e.message, "error");
    }
  };

  // ==============================================================
  // 👥 TỔNG HỢP LỊCH XÉT XỬ THÁNG DÀNH CHO HỘI THẨM NHÂN DÂN
  // ==============================================================
  // Chuẩn hóa khóa so sánh để gộp đúng 1 người (bỏ qua hoa/thường, 2 dấu cách, dấu kiểu cũ/mới)
  const normalizeJurorKey = (str) => {
    return String(str || "")
      .normalize("NFC")
      .toLowerCase()
      .replace(/oà/g, "òa").replace(/oá/g, "óa").replace(/oả/g, "ỏa").replace(/oã/g, "õa").replace(/oạ/g, "ọa")
      .replace(/oè/g, "òe").replace(/oé/g, "óe").replace(/oẻ/g, "ỏe").replace(/oẽ/g, "õe").replace(/oẹ/g, "ọe")
      .replace(/uỳ/g, "ùy").replace(/uý/g, "úy").replace(/uỷ/g, "ủy").replace(/uỹ/g, "ũy").replace(/uỵ/g, "ụy")
      .replace(/\s+/g, " ")
      .trim();
  };

  const extractJurors = (item) => {
    const INVALID_KEYS = new Set([
      "", "-", "--", "---", "không", "khong", "chưa có", "chua co",
      "chưa phân công", "chua phan cong", "n/a", "null", "undefined"
    ]);

    const splitText = (val) =>
      String(val || "")
        .split(/[,;\n/]+|\s+[-–—]\s+/) // Cắt theo dấu phẩy, chấm phẩy, xuống dòng, dấu /, hoặc " - "
        .map(s =>
          s
            .replace(/^[-•+*.\d)]+\s*/, "") // Bỏ gạch đầu dòng, số thứ tự
            .replace(/^(ông|bà|đ\/c|đồng chí|htnd|ht)\s*[:.]?\s*/i, "") // Bỏ tiền tố Ông/Bà/Đ/c
            .replace(/\s+/g, " ")
            .trim()
        );

    const raw = [];
    if (Array.isArray(item.jurors)) item.jurors.forEach(j => raw.push(...splitText(j)));
    else if (typeof item.jurors === "string") raw.push(...splitText(item.jurors));

    if (Array.isArray(item.htnd)) item.htnd.forEach(j => raw.push(...splitText(j)));
    else if (typeof item.htnd === "string") raw.push(...splitText(item.htnd));

    ["juror1", "juror2", "juror3", "htnd1", "htnd2", "htnd3", "hoiTham1", "hoiTham2", "hoiTham3"].forEach(k => {
      if (item[k]) raw.push(...splitText(item[k]));
    });

    // Loại trùng trong cùng 1 vụ án dựa trên khóa chuẩn hóa
    const uniqueMap = new Map();
    raw.forEach(name => {
      const key = normalizeJurorKey(name);
      if (!INVALID_KEYS.has(key) && !uniqueMap.has(key)) {
        uniqueMap.set(key, name);
      }
    });

    return Array.from(uniqueMap.values());
  };

  const getHtndMonthlyData = () => {
    const trialSource = Array.isArray(schedule) ? schedule : [];

    const validMonthTrials = trialSource.filter(item => {
      if ((item.approvalStatus || "approved") !== "approved") return false;
      if (!item.datetime || !moment(item.datetime).isValid()) return false;
      if (moment(item.datetime).format("YYYY-MM") !== htndMonth) return false;
      // Bỏ qua các vụ đã hoãn / đình chỉ nếu Ní không muốn tính vào lịch HTND
      if (["postponed", "cancelled", "suspended", "hoan", "dinh_chi"].includes(item.status)) return false;
      return extractJurors(item).length > 0;
    });

    const groupedMap = {}; // key: normalizeJurorKey -> { displayName, sessions }
    validMonthTrials.forEach(item => {
      const jurors = extractJurors(item);
      const dt = moment(item.datetime);
      const thu = dt.format("dddd");
      const thuCap = thu ? thu.charAt(0).toUpperCase() + thu.slice(1) : "";

      jurors.forEach(name => {
        const key = normalizeJurorKey(name);
        if (!groupedMap[key]) {
          groupedMap[key] = { displayName: name, sessions: [] };
        }
        groupedMap[key].sessions.push({
          id: `${item.id}_${key}`,
          jurorName: groupedMap[key].displayName,
          sortKey: dt.valueOf(),
          dateLabel: `${thuCap}, ${dt.format("DD/MM/YYYY")}`,
          timeLabel: dt.format("HH[h]mm"),
          caseName: item.caseName || item.vuAn || "---",
          caseNumber: item.caseNumber || item.soThuLy || "",
          judge: item.judge || item.chuToa || item.thamPhan || "---",
          room: item.room || item.phongXu || item.location || "---",
          coJurors: jurors.filter(j => normalizeJurorKey(j) !== key).join(", ") || "---"
        });
      });
    });

    const groupedList = Object.values(groupedMap)
      .sort((a, b) => a.displayName.localeCompare(b.displayName, "vi"))
      .map((entry, idx) => ({
        stt: idx + 1,
        jurorName: entry.displayName,
        sessionCount: entry.sessions.length,
        sessions: entry.sessions.sort((a, b) => a.sortKey - b.sortKey)
      }));

    return {
      trialCount: validMonthTrials.length,
      jurorCount: groupedList.length,
      groupedList
    };
  };

  // 📋 Copy Zalo Lịch HTND theo tháng
  const handleCopyHtndZalo = async () => {
    const { groupedList } = getHtndMonthlyData();
    if (groupedList.length === 0) return showToast("❌ Tháng này chưa có lịch phân công Hội thẩm!", "error");

    const monthLabel = moment(`${htndMonth}-01`).format("MM/YYYY");
    let text = `⚖️ LỊCH XÉT XỬ THÁNG ${monthLabel} DÀNH CHO HỘI THẨM NHÂN DÂN\nTÒA ÁN NHÂN DÂN KHU VỰC 9 - CẦN THƠ\n`;

    groupedList.forEach(group => {
      text += `\n${group.stt}. Đ/c ${group.jurorName} (${group.sessionCount} phiên):\n`;
      group.sessions.forEach(s => {
        text += `• ${s.dateLabel} (${s.timeLabel}): ${s.caseName}${s.caseNumber ? ` [TL: ${s.caseNumber}]` : ""}\n`;
        text += `   - Chủ tọa: ${s.judge} | Phòng: ${s.room} | Cùng tham gia: ${s.coJurors}\n`;
      });
    });

    await navigator.clipboard.writeText(text);
    showToast(`✅ Đã sao chép lịch HTND tháng ${monthLabel} gửi Zalo!`, "success");
  };

  // 📊 Xuất Excel Lịch HTND theo tháng
  const handleExportHtndExcel = async () => {
    try {
      const { groupedList } = getHtndMonthlyData();
      if (groupedList.length === 0) return showToast("❌ Tháng này chưa có lịch Hội thẩm để xuất!", "error");

      const monthLabel = moment(`${htndMonth}-01`).format("MM/YYYY");
      const rows = [
        ["TÒA ÁN NHÂN DÂN TP. CẦN THƠ", "", "", "", "", "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "", "", ""],
        ["TÒA ÁN NHÂN DÂN KHU VỰC 9 - CẦN THƠ", "", "", "", "", "Độc lập - Tự do - Hạnh phúc", "", "", ""],
        [],
        [`LỊCH XÉT XỬ THÁNG ${monthLabel} DÀNH CHO HỘI THẨM NHÂN DÂN`, "", "", "", "", "", "", "", ""],
        [],
        ["STT", "Hội thẩm nhân dân", "Số phiên", "Ngày xét xử", "Giờ", "Vụ án", "Chủ tọa", "Phòng xử", "Cùng tham gia"]
      ];

      groupedList.forEach(g => {
        g.sessions.forEach((s, idx) => {
          rows.push([
            idx === 0 ? g.stt : "",
            idx === 0 ? g.jurorName : "",
            idx === 0 ? g.sessionCount : "",
            s.dateLabel,
            s.timeLabel,
            s.caseNumber ? `${s.caseName} (Số thụ lý: ${s.caseNumber})` : s.caseName,
            s.judge,
            s.room,
            s.coJurors
          ]);
        });
      });

      const XLSX = await import('xlsx');
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
        { s: { r: 0, c: 5 }, e: { r: 0, c: 8 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
        { s: { r: 1, c: 5 }, e: { r: 1, c: 8 } },
        { s: { r: 3, c: 0 }, e: { r: 3, c: 8 } }
      ];
      ws['!cols'] = [
        { wch: 5 }, { wch: 22 }, { wch: 9 }, { wch: 20 }, { wch: 8 },
        { wch: 40 }, { wch: 20 }, { wch: 16 }, { wch: 22 }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Lich_HTND");
      XLSX.writeFile(wb, `Lich_HTND_Thang_${htndMonth}.xlsx`);
      showToast(`✅ Đã tải Excel Lịch HTND tháng ${monthLabel}!`, "success");
    } catch (e) {
      showToast("Lỗi xuất Excel HTND: " + e.message, "error");
    }
  };

  // 🖨️ In / PDF Lịch HTND theo tháng
  const handlePrintHtndSchedule = () => {
    const { groupedList } = getHtndMonthlyData();
    if (groupedList.length === 0) return showToast("❌ Tháng này chưa có lịch Hội thẩm để in!", "error");

    const monthLabel = moment(`${htndMonth}-01`).format("MM/YYYY");
    const tbodyHtml = groupedList.map(g =>
      g.sessions.map((s, idx) => `
        <tr>
          ${idx === 0 ? `<td rowspan="${g.sessions.length}" style="text-align:center">${g.stt}</td>` : ""}
          ${idx === 0 ? `<td rowspan="${g.sessions.length}"><b>${g.jurorName}</b></td>` : ""}
          ${idx === 0 ? `<td rowspan="${g.sessions.length}" style="text-align:center"><b>${g.sessionCount}</b></td>` : ""}
          <td>${s.dateLabel}</td>
          <td style="text-align:center">${s.timeLabel}</td>
          <td>${s.caseName}${s.caseNumber ? `<br/><small>Số thụ lý: ${s.caseNumber}</small>` : ""}</td>
          <td>${s.judge}</td>
          <td>${s.room}</td>
          <td>${s.coJurors}</td>
        </tr>
      `).join("")
    ).join("");

    const win = window.open("", "_blank");
    win.document.write(`
      <html>
        <head>
          <title>Lịch xét xử tháng ${monthLabel} - Hội thẩm nhân dân</title>
          <style>
            @page { size: A4 landscape; margin: 14mm; }
            body { font-family: "Times New Roman", serif; font-size: 12pt; color: #000; }
            .top { display: flex; justify-content: space-between; text-align: center; margin-bottom: 12px; }
            h2 { text-align: center; margin: 12px 0; font-size: 15pt; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #000; padding: 6px; vertical-align: top; }
            th { background: #f3f4f6; text-align: center; }
          </style>
        </head>
        <body>
          <div class="top">
            <div>TÒA ÁN NHÂN DÂN TP. CẦN THƠ<br/><b>TÒA ÁN NHÂN DÂN KHU VỰC 9 - CẦN THƠ</b></div>
            <div><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br/><b><u>Độc lập - Tự do - Hạnh phúc</u></b></div>
          </div>
          <h2>LỊCH XÉT XỬ THÁNG ${monthLabel} DÀNH CHO HỘI THẨM NHÂN DÂN</h2>
          <table>
            <thead>
              <tr>
                <th>STT</th><th>Hội thẩm nhân dân</th><th>Số phiên</th><th>Ngày xét xử</th>
                <th>Giờ</th><th>Vụ án</th><th>Chủ tọa</th><th>Phòng xử</th><th>Cùng tham gia</th>
              </tr>
            </thead>
            <tbody>${tbodyHtml}</tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  const inputBase = "w-full border border-gray-300 rounded-md px-4 py-3 bg-white outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-[15px] font-medium text-gray-800";
  const labelStyle = "block text-center text-[13px] font-black text-teal-900 bg-teal-100 border border-teal-200 py-2.5 px-4 rounded-md mb-2 w-full uppercase tracking-widest shadow-sm"; 
  const judgeLabelStyle = "block text-center text-[13px] font-black text-red-900 bg-red-100 border border-red-200 py-2.5 px-4 rounded-md mb-2 w-full uppercase tracking-widest shadow-sm";
  const filterStyle = "border border-gray-300 rounded-md px-4 py-2.5 bg-white outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-[14px] font-medium text-gray-800 w-full md:w-auto cursor-pointer";

  const roleDisplayNames = { chanhan: "CHÁNH ÁN", admin: "QUẢN TRỊ VIÊN", thuky: "THƯ KÝ", thamphan: "THẨM PHÁN", viewer: "CHỈ XEM" };

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3500);
  };
  useEffect(() => {
  const qNews = query(collection(db, "news"), orderBy("date", "desc"));
  const qDocs = query(collection(db, "legal_docs"), orderBy("createdAt", "desc"));
  const qLinks = query(collection(db, "quick_links"), orderBy("order", "asc"));

  const unsubNews = onSnapshot(qNews, (snap) => setNewsList(snap.docs.map(d => ({id: d.id, ...d.data()}))));
  const unsubDocs = onSnapshot(qDocs, (snap) => setLegalDocs(snap.docs.map(d => ({id: d.id, ...d.data()}))));
  const unsubLinks = onSnapshot(qLinks, (snap) => setQuickLinks(snap.docs.map(d => ({id: d.id, ...d.data()}))));
  
  return () => {
    unsubNews();
    unsubDocs();
    unsubLinks();
  };
}, []);
useEffect(() => {
    const qCho = query(collection(db, "schedule"), where("status", "==", "cho_phan_an"));
    const unsubCho = onSnapshot(qCho, (snap) => {
      setDsChoPhanAn(snap.docs.map(d => ({id: d.id, ...d.data()})));
    });
    return () => unsubCho();
  }, []);
 useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'tv') {
        setIsPublicView(true);
        setShowTVMode(true);
        setActiveTab("trial"); 
      }
      setIsMounted(true);
      
      // 1. Lắng nghe Inspections
      const qIns = query(collection(db, "inspections"), orderBy("date", "asc"));
      const unsubscribeIns = onSnapshot(qIns, (snapshot) => {
        setInspections(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      });
      
      // ==============================================================
      // ⚡ 2. Lắng nghe Schedule (ĐÃ SỬA CHỖ NÀY) ⚡
      // Bỏ cái where datetime đi để nó lấy được cả những án ĐANG CHỜ phân công
      // Sắp xếp theo ngày tạo hoặc ngày cập nhật mới nhất
      // ==============================================================
      const qSchedule = query(collection(db, "schedule")); // Lấy toàn bộ để hệ thống tự lọc
      const unsubscribeSchedule = onSnapshot(qSchedule, (snapshot) => {
        setSchedule(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      });

      // 3. Lắng nghe Auth & Phân quyền
      const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
        if (currentUser) {
          setUser(currentUser);
          setViewMode("app");
          const email = currentUser.email ? currentUser.email.toLowerCase() : "";
          
          try {
            const q = query(collection(db, "users"), where("email", "==", email));
            const querySnapshot = await getDocs(q);
            
            if (!querySnapshot.empty) {
              const userData = querySnapshot.docs[0].data();
              const mangQuyen = userData.roles || [];
              setUserRoles(mangQuyen);
              setUserFullName(userData.hoTen || "");

              if (mangQuyen.includes("chanhan")) {
                setUserRole("chanhan"); 
              } else if (mangQuyen.includes("admin")) {
                setUserRole("admin"); 
              } else if (mangQuyen.includes("tham_phan")) {
                setUserRole("thamphan"); 
              } else if (mangQuyen.includes("thu_ky")) {
                setUserRole("thuky"); 
              } else {
                setUserRole("viewer"); 
              }
            } else {
              setUserRole("viewer"); 
            }
          } catch (error) {
            console.error("Lỗi đồng bộ quyền:", error);
            setUserRole("viewer");
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      });

      return () => {
        unsubscribeIns();
        unsubscribeSchedule();
        unsubscribeAuth();
      };
    }
  }, []);
  useEffect(() => {
  if (!showTVMode) return; // Chỉ chạy khi mở Tivi

  const scrollContainer = tvScrollRef.current;
  if (!scrollContainer) return;

  const scrollInterval = setInterval(() => {
    // Nếu cuộn chạm đáy thì giật ngược lại lên đầu
    if (scrollContainer.scrollTop + scrollContainer.clientHeight >= scrollContainer.scrollHeight) {
      scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      // Cuộn xuống từ từ (mỗi 50 mili-giây cuộn 1 pixel)
      scrollContainer.scrollBy({ top: 1, behavior: 'smooth' });
    }
  }, 50); 

  return () => clearInterval(scrollInterval); // Dọn dẹp khi tắt Tivi
}, [showTVMode]);
  useEffect(() => {
    // Lấy danh sách Thẩm phán & Định mức tồn cũ
    const qJudges = query(collection(db, "judges"));
    const unsubscribeJudges = onSnapshot(qJudges, (snap) => {
      setListJudges(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    return () => unsubscribeJudges();
  }, []);
  useEffect(() => {
    // Nếu đang sửa án cũ (đã có id) thì tắt radar
    if (form.id) {
      setCanhBaoTrungLap([]);
      return;
    }

    const txtND = (form.plaintiff || '').toLowerCase().trim();
    const txtBD = (form.defendant || '').toLowerCase().trim();

    // Chỉ quét khi gõ từ 4 ký tự trở lên
    if (txtND.length > 3 || txtBD.length > 3) {
      const ketQuaTrung = schedule.filter(item => {
        // Chỉ quét các án đang chờ (chưa lên lịch)
        const isPending = item.status === 'pending' || !item.datetime;
        if (!isPending) return false;

        const ndMatch = txtND && item.plaintiff?.toLowerCase().includes(txtND);
        const bdMatch = txtBD && item.defendant?.toLowerCase().includes(txtBD);

        return ndMatch || bdMatch;
      });
      
      setCanhBaoTrungLap(ketQuaTrung);
    } else {
      setCanhBaoTrungLap([]); 
    }
  }, [form.plaintiff, form.defendant, schedule]);
  // TỰ ĐỘNG ĐIỀN THÔNG TIN TỪ VỤ ÁN ĐÃ PHÂN CÔNG
  const handleSelectPendingCase = (caseId) => {
    if (!caseId) {
      setForm(initialForm);
      setEditingId(null);
      return;
    }

    // Tìm vụ án được chọn trong danh sách
    const selectedCase = schedule.find(item => item.id === caseId);
    
    if (selectedCase) {
      // 1. Lấy loại án từ Database. Nếu hồ sơ cũ không có, thử đọc tên án để nhận diện tự động
      let loaiAn = selectedCase.caseType;
      if (!loaiAn || loaiAn === "Civil" || loaiAn === "Hình sự") {
          const ten = (selectedCase.caseName || "").toLowerCase();
          if (ten.includes("ly hôn")) loaiAn = "Hôn nhân & GĐ";
          else if (ten.includes("khiếu kiện")) loaiAn = "Hành chính";
          else if (ten.includes("cai nghiện")) loaiAn = "Áp dụng biện pháp xử lý hành chính";
          else if (ten.includes("tranh chấp")) loaiAn = "Dân sự";
          else loaiAn = selectedCase.caseType || "Hình sự"; // Phán đoán cuối cùng
      }

      // 2. Tự động chỉnh thời lượng xử án tương ứng với loại án
      let thoiLuong = 60;
      if (loaiAn === 'Hình sự') thoiLuong = 120;
      if (selectedCase.room === "Dự phòng") thoiLuong = 30;
      if (selectedCase.room === "Trực tuyến") thoiLuong = 240;

      // 3. Đổ hết dữ liệu cũ vào Form
      setForm({
        ...initialForm, 
        caseName: selectedCase.caseName || "",
        caseType: loaiAn, 
        duration: thoiLuong, 
        plaintiff: selectedCase.plaintiff || "",
        defendant: selectedCase.defendant || "",
        judge: selectedCase.judge || "---",
        clerk: selectedCase.clerk || "---",
        juror1: selectedCase.juror1 || "---",
        juror2: selectedCase.juror2 || "---",
        prosecutor: selectedCase.prosecutor || "---",
        trialCount: selectedCase.trialCount || "Lần 1",
        
        // ⚡ DÁN ĐÈ DÒNG NÀY ĐỂ ÉP VỀ TRỤ SỞ NẾU CHƯA PHÂN PHÒNG ⚡
        room: (!selectedCase.room || selectedCase.room === "Chưa phân phòng") ? "Phòng xét xử 1" : selectedCase.room,
      });
      
      setEditingId(selectedCase.id);
      showToast("⚡ Đã tự động điền thông tin vụ án!", "success");
      setSearchChonNhanh("");
      setCanhBaoTrungLap([]); // Ẩn luôn bảng cảnh báo nếu đang mở
    }
  };
  // =========================================================
  // 📊 HÀM XUẤT EXCEL CHI TIẾT ÁN THEO LOẠI (BẢN ĐẸP TOÀN DIỆN)
  // =========================================================
  const handleExportChiTietAn = () => {
    const dataToExport = schedule.filter(item => {
      if (item.caseType !== selectedStatType || !item.judge || item.judge === "---") return false;
      const itemMonth = moment(item.createdAt || item.updatedAt || new Date()).format('YYYY-MM');
      if (statMonth !== "all" && itemMonth !== statMonth) return false;
      return true;
    });
    
    if (dataToExport.length === 0) {
      alert("Không có dữ liệu để xuất!");
      return;
    }

    // Thiết lập nhãn thời gian hiển thị trên tiêu đề Excel
    const formattedMonth = statMonth === "all" ? "TẤT CẢ CÁC THỜI KỲ" : `THÁNG ${moment(statMonth, 'YYYY-MM').format('MM/YYYY')}`;

    // Khởi tạo chuỗi HTML vẽ bảng Excel chuẩn .5pt viền mảnh
    let tableHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8" />
      <style>
        table { border-collapse: collapse; width: 100%; font-family: 'Times New Roman', Times, serif; font-size: 12pt; } 
        td, th { border: .5pt solid windowtext; padding: 6px; vertical-align: top; } 
        .no-border { border: none !important; } 
        .text-center { text-align: center; vertical-align: middle; } 
        .text-left { text-align: left; }
        .font-bold { font-weight: bold; }
        .bg-header { background-color: #f2f2f2; }
      </style>
    </head>
    <body>
      <table>
        {/* PHẦN TIÊU ĐỀ QUỐC HIỆU QUỐC NGỮ */}
        <tr>
          <td colspan="3" class="no-border text-center font-bold" style="font-size: 11pt;">
            TÒA ÁN NHÂN DÂN<br/>KHU VỰC 9 - CẦN THƠ
          </td>
          {/* ⚡ Đã sửa colspan="5" thành "6" để cân bằng 9 cột */}
          <td colspan="6" class="no-border text-center font-bold" style="font-size: 11pt;">
            CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br/>Độc lập - Tự do - Hạnh Phúc
          </td>
        </tr>
        <tr>
          {/* ⚡ Đã sửa colspan="8" thành "9" */}
          <td colspan="9" class="no-border text-center" style="font-size: 11pt;">
            <i>Cần Thơ, ngày ${moment().format("DD")} tháng ${moment().format("MM")} năm ${moment().format("YYYY")}</i>
          </td>
        </tr>
        <tr><td colspan="9" class="no-border"></td></tr>
        
        {/* TÊN BÁO CÁO */}
        <tr>
          <td colspan="9" class="no-border text-center font-bold" style="font-size: 15pt; text-transform: uppercase; color: #1e3a8a;">
            DANH SÁCH CHI TIẾT ÁN ${selectedStatType} ĐÃ PHÂN CÔNG
          </td>
        </tr>
        <tr>
          <td colspan="9" class="no-border text-center font-bold" style="font-size: 11pt; color: #555; text-transform: uppercase;">
            (${formattedMonth})
          </td>
        </tr>
        <tr><td colspan="9" class="no-border"></td></tr>
        
        {/* TIÊU ĐỀ CỘT BẢNG */}
        <thead>
          <tr class="bg-header">
            <th class="text-center font-bold" style="width: 50px;">STT</th>
            <th class="text-center font-bold" style="width: 140px;">SỐ THỤ LÝ</th>
            <th class="text-center font-bold" style="width: 280px;">TRÍCH YẾU VỤ ÁN</th>
            <th class="text-center font-bold" style="width: 240px;">QUAN HỆ PHÁP LUẬT / TỘI DANH</th>
            <th class="text-center font-bold" style="width: 180px;">NGUYÊN ĐƠN / BÌ HẠI</th>
            <th class="text-center font-bold" style="width: 180px;">BỊ ĐƠN / BỊ CÁO</th>
            <th class="text-center font-bold" style="width: 160px;">THẨM PHÁN THỤ LÝ</th>
            {/* ⚡ CHÈN THÊM TIÊU ĐỀ CỘT NÀY ⚡ */}
            <th class="text-center font-bold" style="width: 180px;">PHƯƠNG THỨC</th>
            <th class="text-center font-bold" style="width: 110px;">TRẠNG THÁI</th>
          </tr>
        </thead>
        
        <tbody>
    `;

    // Đổ dữ liệu vào các dòng
    dataToExport.forEach((item, index) => {
      const stt = index + 1;
      const soThuLy = item.soThuLy || "Chưa cập nhật";
      const caseName = item.caseName || "---";
      const quanHe = item.quanHePhapLuat || "---";
      const plaintiff = item.plaintiff || "---";
      const defendant = item.defendant || "---";
      const judge = item.judge || "---";
      
      // ⚡ CHÈN THÊM BIẾN LẤY DỮ LIỆU PHƯƠNG THỨC ⚡
      const phuongThuc = item.isManual ? "Chỉ định (Thủ công)" : "Hệ thống phân ngẫu nhiên";
      
      // Việt hóa trạng thái hiển thị
      let statusStr = "Chờ xếp lịch";
      if (item.status === 'completed') statusStr = "Đã giải quyết";
      else if (item.status === 'suspended') statusStr = "Tạm ngừng";
      else if (item.status === 'dinh_chi') statusStr = "Đình chỉ";
      else if (item.status === 'nghi_an') statusStr = "Nghị án";

      tableHtml += `
        <tr>
          <td class="text-center">${stt}</td>
          <td class="text-center" style="mso-number-format:'\\@';">${soThuLy}</td>
          <td><b>${caseName}</b></td>
          <td>${quanHe}</td>
          <td class="text-left">${plaintiff}</td>
          <td class="text-left">${defendant}</td>
          <td class="text-center">${judge}</td>
          <td class="text-center font-bold" style="color: ${item.isManual ? '#dc2626' : '#059669'}; font-style: italic;">
             ${phuongThuc}
          </td>
          <td class="text-center font-bold" style="color: ${item.status === 'completed' ? '#10b981' : '#4b5563'}">${statusStr}</td>
        </tr>
      `;
    });

    tableHtml += `
        </tbody>
      </table>
    </body>
    </html>`;

    // Đóng gói và tải file định dạng .xls
    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    
    const monthSuffix = statMonth === "all" ? "TatCa" : statMonth.replace('-', '');
    link.download = `Danh_Sach_Chi_Tiet_An_${selectedStatType.replace(/\s+/g, '_')}_${monthSuffix}.xls`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setLoginError("");
    try {
      await setPersistence(auth, browserSessionPersistence);
      await signInWithEmailAndPassword(auth, loginEmail, loginPass);
      showToast("Đăng nhập thành công!", "success");
      setViewMode("app"); // Tự động chuyển thẳng vào giao diện làm việc
      setShowLoginModal(false);
    } catch (err) { setLoginError("❌ Sai tài khoản hoặc mật khẩu. Vui lòng kiểm tra lại!"); 
    } finally { 
      setLoading(false); 
    }
  };

  const handleLogout = async () => {
    try { await signOut(auth); showToast("Đã đăng xuất hệ thống", "success"); } 
    catch (error) { showToast("Lỗi khi đăng xuất", "error"); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) return showToast("Mật khẩu xác nhận không khớp!", "error");
    if (newPwd.length < 6) return showToast("Mật khẩu phải từ 6 ký tự trở lên!", "error");
    try {
      await updatePassword(auth.currentUser, newPwd);
      showToast("✅ Đổi mật khẩu thành công!", "success");
      setShowPwdModal(false); setNewPwd(""); setConfirmPwd("");
    } catch (error) { showToast("Lỗi: " + error.message, "error"); }
  };
const handleSendMessage = async () => {
    const question = inputMessage.trim();
    if (!question || isChatLoading) return;

    setChatMessages((prev) => [...prev, { sender: "user", text: question }]);
    setInputMessage("");
    setIsChatLoading(true);

    try {
      // Lọc gọn tối đa 80 vụ liên quan nhất (ưu tiên khớp từ khóa hoặc án chưa xử xong) để AI trả lời nhanh & chuẩn
      const kw = question.toLowerCase();
      const matched = schedule.filter((item) =>
        [item.caseName, item.caseNumber, item.plaintiff, item.defendant, item.judge, item.clerk, item.room]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(kw))
      );

      const sourceList = (matched.length > 0 ? matched : schedule.filter((i) => i.status !== "completed")).slice(0, 80);

      const casesData = sourceList
        .map((item, idx) => {
          const timeStr =
            item.datetime && moment(item.datetime).isValid()
              ? moment(item.datetime).format("HH:mm DD/MM/YYYY")
              : "Chưa xếp lịch";
          return `${idx + 1}. [${item.caseType || "Án"}] ${item.caseName || "---"} | Số TL: ${item.caseNumber || "---"} | Thời gian: ${timeStr} | Phòng: ${item.room || "---"} | NĐ/Bị hại: ${item.plaintiff || "---"} | BĐ/Bị cáo: ${item.defendant || "---"} | TP: ${item.judge || "---"} | TK: ${item.clerk || "---"} | Trạng thái: ${item.status || "---"}`;
        })
        .join("\n");

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question, casesData }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || `Lỗi máy chủ (${res.status})`);
      }

      setChatMessages((prev) => [...prev, { sender: "bot", text: data.reply }]);
    } catch (error) {
      console.error("Chat AI Error:", error);
      setChatMessages((prev) => [
        ...prev,
        { sender: "bot", text: `⚠️ Không thể kết nối trợ lý AI: ${error.message}` },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };
  const isConflictServerSide = async (newStartStr, room, excludeId, durationMins) => {
    try {
      const startNew = moment(newStartStr);
      const endNew = moment(startNew).add(durationMins, 'minutes');
      const q = query(collection(db, "schedule"), where("room", "==", room), where("status", "==", "pending"));
      const snap = await getDocs(q);
      let hasConflict = false;
      snap.forEach(doc => {
        if (doc.id === excludeId) return;
        const data = doc.data();
        if (!data.datetime) return;
        const startEx = moment(data.datetime);
        const endEx = moment(startEx).add(data.duration || 60, 'minutes');
        if (startNew.isBefore(endEx) && startEx.isBefore(endNew)) hasConflict = true;
      });
      return hasConflict;
    } catch (error) { return true; }
  };

  const ghiNhatKy = async (hanhDong, chiTiet) => {
    try {
      const { collection, addDoc } = await import('firebase/firestore');
      const { db } = await import('./firebase');
      await addDoc(collection(db, "logs"), {
        nguoiThucHien: user?.email || "Khách vô danh",
        hanhDong: hanhDong,
        chiTiet: chiTiet,
        thoiGian: moment().toISOString()
      });
    } catch (error) {
      console.error("Lỗi ghi log:", error);
    }
  };
  
  // ==============================================================
  // 📊 XUẤT EXCEL LỊCH CÔNG TÁC TUẦN (CHUẨN QUỐC HIỆU & KÝ DUYỆT)
  // ==============================================================
  const handleExportWorkSchedule = async () => {
    try {
      if (!exportStartDate || !exportEndDate) {
        return showToast("❌ Vui lòng chọn đầy đủ Từ ngày và Đến ngày!", "error");
      }
      if (exportStartDate > exportEndDate) {
        return showToast("❌ Ngày bắt đầu không được lớn hơn ngày kết thúc!", "error");
      }

      // 1. Lọc dữ liệu: ĐÃ DUYỆT và nằm trong khoảng Từ ngày -> Đến ngày
      const dataToExport = workSchedules.filter(item =>
        item.status === 'approved' &&
        item.date &&
        item.date >= exportStartDate &&
        item.date <= exportEndDate
      );

      if (dataToExport.length === 0) {
        return showToast(
          `❌ Không có lịch nào ĐÃ DUYỆT từ ${moment(exportStartDate).format("DD/MM/YYYY")} đến ${moment(exportEndDate).format("DD/MM/YYYY")}!`,
          "error"
        );
      }

      // 2. Sắp xếp theo Ngày và Giờ tăng dần
      dataToExport.sort((a, b) => {
        if (a.date === b.date) return (a.time || "").localeCompare(b.time || "");
        return (a.date || "").localeCompare(b.date || "");
      });

      const fromFull = moment(exportStartDate).format("DD/MM/YYYY");
      const toFull = moment(exportEndDate).format("DD/MM/YYYY");
      const todayLine = `Cần Thơ, ngày ${moment().format("DD")} tháng ${moment().format("MM")} năm ${moment().format("YYYY")}`;

      // Viết hoa chữ cái đầu cho cột Thứ (VD: "Thứ hai" -> "Thứ Hai")
      const formatThu = (dateStr) => {
        const thu = moment(dateStr).format("dddd");
        return thu ? thu.charAt(0).toUpperCase() + thu.slice(1) : "";
      };

      // 3. Dựng phần đầu văn bản (8 cột: 0..4 bên trái, 5..7 bên phải)
      const headerRows = [
        ["TÒA ÁN NHÂN DÂN TP. CẦN THƠ", "", "", "", "", "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "", ""],
        ["TÒA ÁN NHÂN DÂN KHU VỰC 9 - CẦN THƠ", "", "", "", "", "Độc lập - Tự do - Hạnh phúc", "", ""],
        ["Số:       /LCT-TA", "", "", "", "", todayLine, "", ""],
        [],
        ["LỊCH CÔNG TÁC TUẦN", "", "", "", "", "", "", ""],
        [`(Từ ngày ${fromFull} đến ngày ${toFull})`, "", "", "", "", "", "", ""],
        [],
        ["STT", "Ngày", "Thứ", "Giờ", "Nội dung công việc", "Chủ trì", "Thành phần tham dự", "Địa điểm"]
      ];

      // 4. Dựng các dòng dữ liệu lịch công tác
      const bodyRows = dataToExport.map((item, index) => [
        index + 1,
        moment(item.date).format("DD/MM/YYYY"),
        formatThu(item.date),
        item.time || "",
        item.content || "",
        item.host || "",
        item.participants || "",
        item.location || ""
      ]);

      // 5. Dựng phần Nơi nhận & Ký duyệt cuối file
      const footerRows = [
        [],
        ["Nơi nhận:", "", "", "", "", "CHÁNH ÁN", "", ""], // Có thể đổi thành "TL. CHÁNH ÁN"
        ["- TAND TP. Cần Thơ (để b/c);", "", "", "", "", "(Ký tên, đóng dấu)", "", ""], // Hoặc "CHÁNH VĂN PHÒNG"
        ["- Lãnh đạo đơn vị;", "", "", "", "", "", "", ""],
        ["- Các Thẩm phán, Thư ký, công chức;", "", "", "", "", "", "", ""],
        ["- Lưu: VP.", "", "", "", "", "", "", ""]
      ];

      const sheetData = [...headerRows, ...bodyRows, ...footerRows];

      // 6. Tạo Sheet, gộp ô (merges) và căn chỉnh độ rộng cột
      const XLSX = await import('xlsx');
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

      const footerStart = headerRows.length + bodyRows.length + 1; // Dòng chứa "Nơi nhận" & "CHÁNH ÁN"

      worksheet['!merges'] = [
        // Quốc hiệu & Tên cơ quan (Trái: cột A-E, Phải: cột F-H)
        { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
        { s: { r: 0, c: 5 }, e: { r: 0, c: 7 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
        { s: { r: 1, c: 5 }, e: { r: 1, c: 7 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: 4 } },
        { s: { r: 2, c: 5 }, e: { r: 2, c: 7 } },
        // Tiêu đề LỊCH CÔNG TÁC TUẦN & Khung ngày (Gộp ngang cả 8 cột A-H)
        { s: { r: 4, c: 0 }, e: { r: 4, c: 7 } },
        { s: { r: 5, c: 0 }, e: { r: 5, c: 7 } },
        // Phần Nơi nhận (Trái: A-E) & Ký duyệt (Phải: F-H)
        { s: { r: footerStart, c: 0 }, e: { r: footerStart, c: 4 } },
        { s: { r: footerStart, c: 5 }, e: { r: footerStart, c: 7 } },
        { s: { r: footerStart + 1, c: 0 }, e: { r: footerStart + 1, c: 4 } },
        { s: { r: footerStart + 1, c: 5 }, e: { r: footerStart + 1, c: 7 } },
        { s: { r: footerStart + 2, c: 0 }, e: { r: footerStart + 2, c: 4 } },
        { s: { r: footerStart + 3, c: 0 }, e: { r: footerStart + 3, c: 4 } },
        { s: { r: footerStart + 4, c: 0 }, e: { r: footerStart + 4, c: 4 } }
      ];

      worksheet['!cols'] = [
        { wch: 6 },  // A: STT
        { wch: 13 }, // B: Ngày
        { wch: 12 }, // C: Thứ
        { wch: 10 }, // D: Giờ
        { wch: 44 }, // E: Nội dung công việc
        { wch: 22 }, // F: Chủ trì
        { wch: 25 }, // G: Thành phần tham dự
        { wch: 24 }  // H: Địa điểm
      ];

      worksheet['!rows'] = [
        { hpt: 20 }, // Dòng 1: Tên cơ quan cấp trên / Quốc hiệu
        { hpt: 20 }, // Dòng 2: Tên đơn vị / Tiêu ngữ
        { hpt: 20 }, // Dòng 3: Số hiệu / Ngày tháng
        { hpt: 10 }, // Dòng trống
        { hpt: 26 }, // Dòng 5: LỊCH CÔNG TÁC TUẦN
        { hpt: 20 }, // Dòng 6: Từ ngày ... đến ngày ...
        { hpt: 10 }, // Dòng trống
        { hpt: 24 }  // Dòng 8: Tiêu đề cột bảng
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Lịch Công Tác");

      const fromStr = moment(exportStartDate).format("DD-MM");
      const toStr = moment(exportEndDate).format("DD-MM-YYYY");
      const fileName = `Lich_Cong_Tac_TANDKV9_${fromStr}_den_${toStr}.xlsx`;
      XLSX.writeFile(workbook, fileName);

      showToast(`✅ Đã xuất ${dataToExport.length} lịch công tác (${fromFull} - ${toFull})!`, "success");
    } catch (error) {
      showToast("Lỗi khi xuất Excel: " + error.message, "error");
    }
  };

// 📋 SAO CHÉP LỊCH CÔNG TÁC ĐÃ DUYỆT ĐỂ DÁN NHANH VÀO NHÓM ZALO
  const handleCopyWorkZalo = async () => {
    const approvedList = workSchedules
      .filter(item =>
        item.status === 'approved' &&
        item.date &&
        item.date >= exportStartDate &&
        item.date <= exportEndDate
      )
      .sort((a, b) => a.date === b.date
        ? (a.time || "").localeCompare(b.time || "")
        : (a.date || "").localeCompare(b.date || "")
      );

    if (approvedList.length === 0) {
      return showToast("❌ Không có lịch ĐÃ DUYỆT trong khung ngày này để sao chép!", "error");
    }

    const fromFull = moment(exportStartDate).format("DD/MM/YYYY");
    const toFull = moment(exportEndDate).format("DD/MM/YYYY");
    let text = `🗓️ LỊCH CÔNG TÁC TUẦN - TAND KHU VỰC 9 - CẦN THƠ\n(Từ ngày ${fromFull} đến ngày ${toFull})\n`;

    let currentDate = "";
    approvedList.forEach(item => {
      if (item.date !== currentDate) {
        currentDate = item.date;
        const thu = moment(item.date).format("dddd");
        const thuCap = thu.charAt(0).toUpperCase() + thu.slice(1);
        text += `\n📌 ${thuCap}, ngày ${moment(item.date).format("DD/MM/YYYY")}:\n`;
      }
      text += `• ${item.time || "--:--"}: ${item.content}\n`;
      if (item.host) text += `   - Chủ trì: ${item.host}\n`;
      if (item.participants) text += `   - Thành phần: ${item.participants}\n`;
      if (item.location) text += `   - Địa điểm: ${item.location}\n`;
    });

    try {
      await navigator.clipboard.writeText(text);
      showToast("✅ Đã sao chép lịch chuẩn định dạng Zalo!", "success");
    } catch (err) {
      showToast("❌ Trình duyệt chặn copy tự động: " + err.message, "error");
    }
  };

  // 🖨️ IN / XUẤT PDF TRỰC TIẾP KHỔ A4 NGANG CHUẨN QUỐC HIỆU
  const handlePrintWorkSchedule = () => {
    const approvedList = workSchedules
      .filter(item =>
        item.status === 'approved' &&
        item.date &&
        item.date >= exportStartDate &&
        item.date <= exportEndDate
      )
      .sort((a, b) => a.date === b.date
        ? (a.time || "").localeCompare(b.time || "")
        : (a.date || "").localeCompare(b.date || "")
      );

    if (approvedList.length === 0) {
      return showToast("❌ Chưa có lịch ĐÃ DUYỆT trong khung ngày này để in!", "error");
    }

    const fromFull = moment(exportStartDate).format("DD/MM/YYYY");
    const toFull = moment(exportEndDate).format("DD/MM/YYYY");
    const rowsHtml = approvedList.map((item, idx) => {
      const thu = moment(item.date).format("dddd");
      const thuCap = thu.charAt(0).toUpperCase() + thu.slice(1);
      return `
        <tr>
          <td style="text-align:center">${idx + 1}</td>
          <td style="text-align:center"><b>${thuCap}</b><br/>${moment(item.date).format("DD/MM/YYYY")}</td>
          <td style="text-align:center"><b>${item.time || ""}</b></td>
          <td>${item.content || ""}</td>
          <td>${item.host || ""}</td>
          <td>${item.participants || ""}</td>
          <td>${item.location || ""}</td>
        </tr>`;
    }).join("");

    const printWin = window.open("", "_blank");
    printWin.document.write(`
      <html>
        <head>
          <title>Lịch công tác tuần (${fromFull} - ${toFull})</title>
          <style>
            @page { size: A4 landscape; margin: 15mm; }
            body { font-family: "Times New Roman", serif; font-size: 13pt; color: #000; }
            .header { display: flex; justify-content: space-between; text-align: center; margin-bottom: 16px; }
            .title { text-align: center; margin: 14px 0; }
            .title h2 { margin: 0; font-size: 16pt; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #000; padding: 6px 8px; vertical-align: top; }
            th { background: #f3f4f6; text-align: center; }
            .footer { display: flex; justify-content: space-between; margin-top: 22px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div>TÒA ÁN NHÂN DÂN TP. CẦN THƠ</div>
              <div><b>TÒA ÁN NHÂN DÂN KHU VỰC 9 - CẦN THƠ</b></div>
              <div style="margin-top:4px">Số: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;/LCT-TA</div>
            </div>
            <div>
              <div><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b></div>
              <div><b><u>Độc lập - Tự do - Hạnh phúc</u></b></div>
              <div style="font-style:italic; margin-top:4px">Cần Thơ, ngày ${moment().format("DD")} tháng ${moment().format("MM")} năm ${moment().format("YYYY")}</div>
            </div>
          </div>
          <div class="title">
            <h2>LỊCH CÔNG TÁC TUẦN</h2>
            <i>(Từ ngày ${fromFull} đến ngày ${toFull})</i>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:4%">STT</th>
                <th style="width:12%">Thứ / Ngày</th>
                <th style="width:7%">Giờ</th>
                <th style="width:33%">Nội dung công việc</th>
                <th style="width:14%">Chủ trì</th>
                <th style="width:16%">Thành phần tham dự</th>
                <th style="width:14%">Địa điểm</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div class="footer">
            <div style="font-size:11pt">
              <b><i>Nơi nhận:</i></b><br/>
              - TAND TP. Cần Thơ (để b/c);<br/>
              - Lãnh đạo đơn vị;<br/>
              - Các Thẩm phán, Thư ký, công chức;<br/>
              - Lưu: VP.
            </div>
            <div style="text-align:center; min-width:220px">
              <b>CHÁNH ÁN</b><br/>
              <i>(Ký tên, đóng dấu)</i>
            </div>
          </div>
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 300);
  };

  const handleSubmit = async () => {
    if (!canEditSchedule) return showToast("Không có quyền!", "error");
    // Chặn đăng ký mới nếu Admin đã khóa sổ
    if (!editingId && isTrialRegLocked && !isAdmin) {
      return showToast("🔒 Admin đã KHÓA SỔ đăng ký lịch xét xử! Liên hệ Admin nếu cần bổ sung gấp.", "error");
    }

    // Chặn sửa nếu vụ án đã được Admin duyệt & khóa cứng
    if (editingId && !isAdmin) {
      const targetCase = schedule.find((i) => i.id === editingId);
      if (targetCase?.isLocked) {
        return showToast("🔒 Lịch xét xử này đã được Admin duyệt và khóa cứng, không thể tự ý chỉnh sửa!", "error");
      }
    }
    if (!form.datetime || !moment(form.datetime, "YYYY-MM-DDTHH:mm", true).isValid()) {
  return showToast("❌ Vui lòng chọn đầy đủ Ngày và Giờ xét xử hợp lệ!", "error");
}
    
    if (!editingId) { 
      const duplicateCase = schedule.find(item => 
        (form.plaintiff && item.plaintiff === form.plaintiff) || 
        (form.defendant && item.defendant === form.defendant)
      );

      if (duplicateCase) {
        const trungTen = duplicateCase.plaintiff === form.plaintiff ? duplicateCase.plaintiff : duplicateCase.defendant;
        const ngayXu = duplicateCase.datetime ? moment(duplicateCase.datetime).format("DD/MM/YYYY") : "Chưa có ngày";
        
        const confirmSave = window.confirm(
          `⚠️ PHÁT HIỆN TRÙNG ĐƯƠNG SỰ!\n\n` +
          `Đương sự: ${trungTen}\n` +
          `Đã có trong vụ: "${duplicateCase.caseName}"\n` +
          `Ngày xử: ${ngayXu}\n\n` +
          `Bạn có chắc chắn đây là vụ án mới và muốn tiếp tục lưu không?`
        );
        
        if (!confirmSave) return; 
      }
    }

    // ==============================================================
    // 🛡️ 1. CHẶN THƯ KÝ SỬA NGÀY GIỜ SAI QUY TRÌNH (BYPASS NÚT HOÃN)
    // ==============================================================
    if (editingId) {
      const oldItem = schedule.find(item => item.id === editingId);
      
      // Nếu hồ sơ cũ đã có ngày, form nhập cũng có ngày, và 2 ngày này khác nhau
      // Nếu hồ sơ cũ đã có ngày, không phải đang sửa lại đơn bị Admin trả về, và 2 ngày khác nhau
      if (
        oldItem &&
        oldItem.approvalStatus !== "rejected" &&
        oldItem.datetime &&
        form.datetime &&
        oldItem.datetime !== form.datetime
      ) {
        
        // Kiểm tra xem tên vụ án hoặc Lần xử có dấu vết của việc dùng nút [🔄 Hoãn] hợp lệ không
        const laDungQuyTrinhHoan = form.caseName.includes("Hoãn từ ngày") || form.trialCount !== oldItem.trialCount;

        // Nếu không phải đang dùng nút Hoãn mà lại đi đổi ngày
        if (!laDungQuyTrinhHoan) {
          const xacNhan = window.confirm(
            `🚨 HỆ THỐNG CẢNH BÁO QUY TRÌNH!\n\n` +
            `Hệ thống phát hiện bạn đang TỰ Ý ĐỔI NGÀY XÉT XỬ (từ ${moment(oldItem.datetime).format("DD/MM/YYYY")} sang ${moment(form.datetime).format("DD/MM/YYYY")}) thông qua nút [Sửa hồ sơ] thay vì dùng tính năng Hoãn.\n\n` +
            `👉 NẾU PHIÊN TÒA BỊ HOÃN:\nBấm [Cancel / Hủy] ngay! Sau đó ra ngoài, dùng nút [🔄 Hoãn] để hệ thống tự động tăng Lần xử và ghi chú lý lịch.\n\n` +
            `👉 NẾU CHỈ LÀ NHẬP SAI/GÕ NHẦM NGÀY:\nBấm [OK] để xác nhận là lỗi đánh máy và tiếp tục lưu.`
          );
          
          if (!xacNhan) {
            // Trả về không cho lưu, bắt Thư ký làm lại
            return showToast("❌ Đã hủy cập nhật! Vui lòng dùng nút [🔄 Hoãn] ở ngoài danh sách.", "error");
          } else {
            // Bổ sung cờ đánh dấu để Lãnh đạo biết Thư ký tự đổi tay
            form.ghiChuQuyTrinh = `⚠️ Tự đổi ngày bằng nút Sửa (từ ${moment(oldItem.datetime).format("DD/MM")})`;
          }
        }
      }
    }
    // ==============================================================

    // ==============================================================
    // 🛡️ 1.5. BẮT BUỘC GIẢI TRÌNH & BẮN GOOGLE SHEETS KHI ĐỔI HỘI THẨM
    // ==============================================================
    if (editingId) {
      const oldItem = schedule.find(item => item.id === editingId);
      if (oldItem && (form.trialCount === "Lần 2" || form.trialCount === "Mở lại" || form.trialCount !== oldItem.trialCount)) {
        
        const doiHT1 = oldItem.juror1 && oldItem.juror1 !== "---" && form.juror1 !== oldItem.juror1;
        const doiHT2 = oldItem.juror2 && oldItem.juror2 !== "---" && form.juror2 !== oldItem.juror2;

        if (doiHT1 || doiHT2) {
          const lyDo = window.prompt(
            `🚨 HỆ THỐNG GIÁM SÁT TỐ TỤNG!\n\n` +
            `Theo quy định, án Hoãn xét xử thì Hội đồng xét xử phải được GIỮ NGUYÊN.\n` +
            `Hệ thống phát hiện bạn đang đổi tên Hội thẩm nhân dân so với Lần 1.\n\n` +
            `👉 BẮT BUỘC: Vui lòng nhập lý do cụ thể (Bệnh, bận họp, rút đơn...) để hệ thống ghi nhận và báo cáo Lãnh đạo phụ trách:`
          );
          
          if (!lyDo || lyDo.trim() === "") {
            // Không có lý do -> Từ chối lưu, ép về tên cũ
            setForm(prev => ({ ...prev, juror1: oldItem.juror1, juror2: oldItem.juror2 }));
            return showToast("❌ Đã hủy cập nhật! Bắt buộc phải có lý do nếu muốn đổi HTND.", "error");
          } else {
             // Cập nhật nhãn cảnh báo lên màn hình hệ thống
             form.ghiChuQuyTrinh = (form.ghiChuQuyTrinh ? form.ghiChuQuyTrinh + " | " : "") + `⚠️ Đổi HTND: ${lyDo}`;
             
             // 🚀 KÍCH HOẠT BẮN TÊN ĐẠN SANG GOOGLE SHEETS CHO SẾP NHUNG
             try {
               const GOOGLE_SHEET_WEBHOOK = "https://script.google.com/macros/s/AKfycbywnfl2GRRamSRRCD-nzOWCcZJhkRv_N5RZcWxEqKWy3J3fmzzn5tccbrwieDNHbqrp/exec";
               
               let duongSuStr = "";
               if (form.caseType?.includes("Hình sự")) {
                 duongSuStr = `Bị cáo: ${form.defendant || "---"} | Bị hại: ${form.plaintiff || "---"}`;
               } else if (form.caseType === "cainghien" || form.caseType?.includes("Cai nghiện") || form.caseType?.includes("xử lý hành chính") || form.caseType === "Hành chính") {
                 duongSuStr = `Người bị ĐN/Kiện: ${form.defendant || "---"} | CQ ĐN/Khởi kiện: ${form.plaintiff || "---"}`;
               } else {
                 duongSuStr = `NĐ: ${form.plaintiff || "---"} | BĐ: ${form.defendant || "---"}`;
               }

               // 2. Gửi đi
               fetch(GOOGLE_SHEET_WEBHOOK, {
                 method: 'POST',
                 mode: 'no-cors', 
                 headers: { 'Content-Type': 'application/json' },
                 body: JSON.stringify({
                   thuKy: user?.email || "Chưa rõ",
                   tenVuAn: `${form.caseName}\n(${duongSuStr})`, // 👈 Ghép đương sự vào đây
                   htCu: `${oldItem.juror1 || "---"} & ${oldItem.juror2 || "---"}`,
                   htMoi: `${form.juror1 || "---"} & ${form.juror2 || "---"}`,
                   lyDo: lyDo
                 })
               });
             } catch (err) {
               console.log("Không thể kết nối máy chủ Google Sheets", err);
             }
             
             // Ghi luôn vào nhật ký hệ thống nội bộ
             ghiNhatKy("Cảnh báo Tố tụng", `Thư ký thay đổi Hội thẩm vụ "${form.caseName}". Lý do: ${lyDo}`);
          }
        }
      }
    }
    // ==============================================================

    const conflicts = schedule.filter(item => {
      // Bỏ qua chính vụ án đang sửa (nếu là update)
      if (editingId && item.id === editingId) return false;
      
      // Bỏ qua nếu chưa chọn giờ
      if (!item.datetime || !form.datetime) return false; 

      // Kiểm tra xem có bị trùng cùng 1 thời điểm không (cùng ngày, cùng giờ)
      const isSameTime = item.datetime === form.datetime;

      if (isSameTime) {
        // 1. Quét trùng Thẩm phán, Thư ký, Phòng xử
        const trungTP = form.judge && form.judge !== "---" && item.judge === form.judge;
        const trungTK = form.clerk && form.clerk !== "---" && item.clerk === form.clerk;
        const trungPhong = form.room && form.room !== "---" && item.room === form.room;
        
        // 2. Quét chéo Hội thẩm 1 và Hội thẩm 2
        const formHT1 = form.juror1;
        const formHT2 = form.juror2;
        const itemHT1 = item.juror1;
        const itemHT2 = item.juror2;
        
        const trungHT1 = formHT1 && formHT1 !== "---" && (formHT1 === itemHT1 || formHT1 === itemHT2);
        const trungHT2 = formHT2 && formHT2 !== "---" && (formHT2 === itemHT1 || formHT2 === itemHT2);

        // Trả về true nếu trùng BẤT KỲ thành phần nào
        if (trungTP || trungTK || trungPhong || trungHT1 || trungHT2) {
           item.loiTrung = [];
           if (trungPhong) item.loiTrung.push(`Phòng ${form.room}`);
           if (trungTP) item.loiTrung.push(`Thẩm phán ${form.judge}`);
           if (trungTK) item.loiTrung.push(`Thư ký ${form.clerk}`);
           if (trungHT1) item.loiTrung.push(`Hội thẩm ${formHT1}`);
           if (trungHT2) item.loiTrung.push(`Hội thẩm ${formHT2}`);
           return true;
        }
      }
      return false;
    });

    // NẾU CÓ TRÙNG -> CHẶN LẠI VÀ BÁO LỖI CHI TIẾT
    if (conflicts.length > 0) {
      const canhBao = conflicts.map(c => `• Vụ "${c.caseName}": Trùng ${c.loiTrung.join(", ")}`).join("\n");
      return showToast(`⚠️ KHÔNG THỂ LƯU! Phát hiện TRÙNG LỊCH tại thời điểm này:\n\n${canhBao}`, "error"); 
    }
    
    const isConflict = await isConflictServerSide(form.datetime, form.room, editingId, form.duration);
    if(isConflict) return showToast("⚠️ Xin lỗi, phòng này vừa được đặt. Vui lòng chọn giờ khác!", "error");

    const logData = { 
      ...form, 
      approvalStatus: isAdmin ? "approved" : "pending",
      isLocked: isAdmin ? true : false,
      rejectReason: "",
      updatedAt: moment().toISOString(), 
      updatedBy: user.email 
    };

    // ==============================================================
    // 💡 2. TẨY NÃO CỜ EXCEL KHI ĐỔI NGÀY (FIX LỖI MẤT ÁN HOÃN LẦN 2)
    // ==============================================================
    if (editingId) {
      const oldItem = schedule.find(item => item.id === editingId);
      if (oldItem && oldItem.datetime !== form.datetime) {
        logData.daXuatExcel = false; // Ép về false để lần hoãn mới lọt vào danh sách xuất Excel tiếp
      }
    }
    // ==============================================================

    try {
      if (editingId) {
        await updateDoc(doc(db, "schedule", editingId), logData);
        showToast("💾 Đã cập nhật hồ sơ!", "success");
        ghiNhatKy("Cập nhật lịch", `Sửa thông tin vụ án: ${form.caseName}`);
      } else {
        await addDoc(collection(db, "schedule"), { ...logData, createdAt: moment().toISOString(), createdBy: user.email });
        showToast("✅ Lưu lịch mới thành công!", "success");
        ghiNhatKy("Thêm lịch mới", `Tạo vụ án: ${form.caseName} - Phòng: ${form.room}`);
      }
      setForm(initialForm); setEditingId(null); setSearchChonNhanh("");
    } catch (err) { showToast("Lỗi khi lưu dữ liệu", "error"); }
  };

  const toggleStatus = async (id, newStatus, caseName) => {
    try {
      const updateData = { status: newStatus, updatedBy: user.email, updatedAt: moment().toISOString() };
      if (newStatus === 'completed') updateData.completedAt = moment().toISOString();
      await updateDoc(doc(db, "schedule", id), updateData);
      
      let msg = "⏳ Đã cập nhật trạng thái!";
      if (newStatus === 'completed') msg = "✅ Đã đánh dấu xử xong (Bắt đầu tính hạn phát hành)!";
      if (newStatus === 'suspended') msg = "⏸ Phiên tòa đã tạm ngừng (Chờ báo sau)!";
      
      showToast(msg, "success");
      ghiNhatKy("Đổi trạng thái", `Chuyển vụ "${caseName}" sang: ${newStatus}`);
    } catch (err) { showToast("Lỗi cập nhật trạng thái", "error"); }
  };
 // ==============================================================
  // 🛡️ CHỐT CHẶN PHÚT 89: CẬP NHẬT ĐÚNG TÊN HTND MỚI & LƯU VẾT GỐC (ĐÃ SỬA NÚT BẤM)
  // ==============================================================
  const handleXetXuXong = async (item) => {
    // 1. Tạo hộp thoại xác nhận có sửa lại nút bấm
    const dungNguoiKhong = window.confirm(
      `⚖️ CHỐT KẾT QUẢ XÉT XỬ VỤ: ${item.caseName}\n\n` +
      `Hệ thống đang ghi nhận Hội đồng xét xử gồm:\n` +
      `👨‍⚖️ Thẩm phán: ${item.judge || "---"}\n` +
      `👥 Hội thẩm 1: ${item.juror1 || "---"}\n` +
      `👥 Hội thẩm 2: ${item.juror2 || "---"}\n\n` +
      `⚠️ LƯU Ý: Danh sách này dùng để đối soát thanh toán tiền bồi dưỡng phiên tòa.\n` +
      `❓ HÔM NAY CÁC VỊ HỘI THẨM NÀY CÓ NGỒI XỬ ĐÚNG NHƯ LỊCH KHÔNG?\n\n` +
      `👉 Bấm [OK] để GIỮ NGUYÊN (Hệ thống sẽ chốt án).\n` +
      `👉 Bấm [Cancel/Hủy] nếu CÓ THAY ĐỔI người khác phút chót.`
    );

    if (dungNguoiKhong) {
      await toggleStatus(item.id, 'completed', item.caseName);
    } else {
      // 2. Hỏi vị trí Hội thẩm bị thay đổi
      const viTriDoi = window.prompt(
        `🚨 KHAI BÁO THAY ĐỔI HỘI THẨM PHÚT CHÓT\n\n` +
        `Hiện tại: [1] ${item.juror1 || "---"}  |  [2] ${item.juror2 || "---"}\n\n` +
        `Nhập SỐ tương ứng với vị trí thay đổi:\n` +
        `1 - Chỉ đổi Hội thẩm 1 (${item.juror1 || "---"})\n` +
        `2 - Chỉ đổi Hội thẩm 2 (${item.juror2 || "---"})\n` +
        `3 - Đổi cả 2 Hội thẩm`
      );

      if (!["1", "2", "3"].includes((viTriDoi || "").trim())) {
        return showToast("❌ Đã hủy thao tác! Vui lòng nhập số 1, 2 hoặc 3.", "error");
      }

      let newJuror1 = item.juror1 || "---";
      let newJuror2 = item.juror2 || "---";
      const choice = viTriDoi.trim();

      // 3. Nhập tên chính xác của người đi xử thay
      if (choice === "1" || choice === "3") {
        const nhapHT1 = window.prompt(`👤 Nhập HỌ VÀ TÊN CHÍNH XÁC của Hội thẩm mới thay cho [${item.juror1 || "Hội thẩm 1"}]:`);
        if (!nhapHT1 || !nhapHT1.trim()) return showToast("❌ Bắt buộc phải nhập tên Hội thẩm mới!", "error");
        newJuror1 = nhapHT1.trim();
      }

      if (choice === "2" || choice === "3") {
        const nhapHT2 = window.prompt(`👤 Nhập HỌ VÀ TÊN CHÍNH XÁC của Hội thẩm mới thay cho [${item.juror2 || "Hội thẩm 2"}]:`);
        if (!nhapHT2 || !nhapHT2.trim()) return showToast("❌ Bắt buộc phải nhập tên Hội thẩm mới!", "error");
        newJuror2 = nhapHT2.trim();
      }

      // 4. Nhập lý do thay đổi
      const lyDo = window.prompt(
        `📝 Nhập LÝ DO THAY ĐỔI để báo cáo Lãnh đạo:\n` +
        `(Ví dụ: Ông ${item.juror1} báo ốm đột xuất lúc 7h00 sáng)`
      );

      if (!lyDo || !lyDo.trim()) {
        return showToast("❌ Không thể chốt án! Bắt buộc phải nhập lý do giải trình.", "error");
      }

      const htCuStr = `${item.juror1 || "---"} & ${item.juror2 || "---"}`;
      const htMoiStr = `${newJuror1} & ${newJuror2}`;

      // 5. Lưu tên mới vào hồ sơ + Bắn Webhook
      try {
        const { doc, updateDoc } = await import('firebase/firestore');
        await updateDoc(doc(db, "schedule", item.id), {
          status: 'completed',
          completedAt: moment().toISOString(),
          juror1: newJuror1, 
          juror2: newJuror2, 
          htGocTruocKhiDoi: htCuStr, 
          ghiChuQuyTrinh: (item.ghiChuQuyTrinh ? item.ghiChuQuyTrinh + " | " : "") + 
            `⚠️ Đổi HT lúc xét xử: Từ [${htCuStr}] sang [${htMoiStr}] - Lý do: ${lyDo.trim()}`,
          updatedBy: user.email,
          updatedAt: moment().toISOString()
        });

        // Bắn dữ liệu sang Google Sheets
        try {
          const GOOGLE_SHEET_WEBHOOK = "https://script.google.com/macros/s/AKfycbywnfl2GRRamSRRCD-nzOWCcZJhkRv_N5RZcWxEqKWy3J3fmzzn5tccbrwieDNHbqrp/exec";
          // 1. Tạo chuỗi đương sự tùy theo loại án trước khi gửi
          let duongSuStr = "";
          if (item.caseType?.includes("Hình sự")) {
            duongSuStr = `Bị cáo: ${item.defendant || "---"} | Bị hại: ${item.plaintiff || "---"}`;
          } else if (item.caseType === "cainghien" || item.caseType?.includes("Cai nghiện") || item.caseType?.includes("xử lý hành chính") || item.caseType === "Hành chính") {
            duongSuStr = `Người bị ĐN/Kiện: ${item.defendant || "---"} | CQ ĐN/Khởi kiện: ${item.plaintiff || "---"}`;
          } else {
            duongSuStr = `NĐ: ${item.plaintiff || "---"} | BĐ: ${item.defendant || "---"}`;
          }

          // 2. Gửi đi với dữ liệu đã ghép
          fetch(GOOGLE_SHEET_WEBHOOK, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              thuKy: user?.email || "Chưa rõ",
              tenVuAn: `${item.caseName}\n(${duongSuStr})`, // 👈 Ghép đương sự vào dòng dưới của Tên vụ án
              htCu: htCuStr,
              htMoi: htMoiStr,
              lyDo: `(Đổi lúc chốt án) - ${lyDo.trim()}`
            })
          });
        } catch (err) {
          console.log("Lỗi webhook:", err);
        }

        showToast("✅ Đã chốt án, cập nhật tên HTND mới và gửi báo cáo giải trình!", "success");
        ghiNhatKy("Đổi HT phút chót", `Vụ "${item.caseName}": Đổi từ [${htCuStr}] sang [${htMoiStr}]. Lý do: ${lyDo.trim()}`);
      } catch (e) {
        showToast("Lỗi chốt án: " + e.message, "error");
      }
    }
  };
  // HÀM XỬ LÝ ĐÌNH CHỈ VỤ ÁN / RÚT ĐƠN
  const handleDinhChi = async (item) => {
    const lyDo = window.prompt(`🛑 ĐÌNH CHỈ VỤ ÁN: ${item.caseName}\n\nNhập lý do đình chỉ (VD: Rút đơn khởi kiện, Nguyên đơn vắng mặt 2 lần...):`);
    
    // Nếu Thư ký bấm Hủy (Cancel) thì không làm gì cả
    if (lyDo === null) return; 

    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      await updateDoc(doc(db, "schedule", item.id), { 
        status: 'dinh_chi', 
        lyDoDinhChi: lyDo || "Không ghi rõ lý do", // Nếu để trống thì ghi mặc định
        ngayDinhChi: moment().toISOString(),
        updatedBy: user.email,
        updatedAt: moment().toISOString()
      });
      
      showToast("✅ Đã cập nhật trạng thái ĐÌNH CHỈ thành công!", "success");
      ghiNhatKy("Đình chỉ án", `Vụ: ${item.caseName} - Lý do: ${lyDo}`);
    } catch (e) {
      showToast("Lỗi cập nhật đình chỉ: " + e.message, "error");
    }
  };
  // HÀM CẬP NHẬT TRẠNG THÁI NGHỊ ÁN 
  const updateCaseStatus = async (id, status) => {
    let extraData = {};
    if (status === 'nghi_an') {
      const duKien = window.prompt("⚖️ Vụ án chuyển sang Nghị án.\nNhập ngày dự kiến tuyên án (VD: 30/05/2026):");
      if (duKien) {
        extraData = { duKienTuyenAn: duKien };
      } else {
        return; // Nếu Thư ký bấm Hủy thì không làm gì cả
      }
    }
    
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      await updateDoc(doc(db, "schedule", id), { 
        status: status, 
        ...extraData,
        updatedAt: new Date().toISOString()
      });
      showToast("✅ Đã cập nhật trạng thái thành công!", "success");
    } catch (e) {
      showToast("Lỗi cập nhật: " + e.message, "error");
    }
  };

  const togglePublish = async (item) => {
    try {
      const isPublishing = !item.publishedAt;
      await updateDoc(doc(db, "schedule", item.id), { 
        publishedAt: isPublishing ? moment().toISOString() : null,
        updatedBy: user.email, 
        updatedAt: moment().toISOString() 
      });
      showToast(isPublishing ? "📤 Đã ghi nhận phát hành bản án!" : "Hủy ghi nhận phát hành", "success");
    } catch (err) { showToast("Lỗi cập nhật phát hành", "error"); }
  };
// 1. HÀM NHẬN KHÁNG CÁO (Hỏi thêm người kháng cáo)
  const handleKhangCao = async (item) => {
    const inputDate = window.prompt(`⚖️ Nhập ngày nhận đơn Kháng cáo/Kháng nghị vụ: ${item.caseName}\n(Định dạng: DD/MM/YYYY. Để trống sẽ lấy hôm nay):`);
    if (inputDate === null) return;

    // HỎI THÊM NGƯỜI KHÁNG CÁO
    const nguoiKhangCao = window.prompt(`👤 Ai là người nộp đơn Kháng cáo / Cơ quan Kháng nghị?\n(VD: Bị đơn Trần Văn A kháng cáo toàn phần)`);
    if (nguoiKhangCao === null) return;

    let ngayKhangCao = moment();
    if (inputDate.trim() !== "") {
        const parsed = moment(inputDate, ["DD/MM/YYYY", "YYYY-MM-DD"], true);
        if (parsed.isValid()) ngayKhangCao = parsed;
        else return showToast("Sai định dạng ngày! Vui lòng nhập chuẩn DD/MM/YYYY", "error");
    }

    let hanChuyen = moment(ngayKhangCao).add(30, 'days');
    if (item.caseType?.includes("Hình sự")) {
        hanChuyen.add(7, 'days');
    } else {
        let daysAdded = 0;
        while (daysAdded < 5) {
            hanChuyen.add(1, 'days');
            if (hanChuyen.isoWeekday() !== 6 && hanChuyen.isoWeekday() !== 7) daysAdded++;
        }
    }

    try {
        const { doc, updateDoc } = await import('firebase/firestore');
        await updateDoc(doc(db, "schedule", item.id), {
            isKhangCao: true,
            ngayKhangCao: ngayKhangCao.toISOString(),
            hanChuyenKhangCao: hanChuyen.toISOString(),
            nguoiKhangCao: nguoiKhangCao || "Không ghi rõ", // Lưu tên người kháng cáo
            trangThaiKhangCao: "dang_cho_chuyen", // Gắn cờ đang chờ
            updatedBy: user?.email || "Hệ thống",
            updatedAt: moment().toISOString()
        });
        showToast(`✅ Đã ghi nhận! Hạn chuyển: ${hanChuyen.format("DD/MM/YYYY")}`, "success");
    } catch (e) { showToast("Lỗi cập nhật: " + e.message, "error"); }
  };

  // 2. HÀM CHỐT ĐÃ CHUYỂN PHÚC THẨM (Ngừng báo đỏ)
  const handleChuyenPhucTham = async (item) => {
    if (!window.confirm(`📦 Bạn có chắc là ĐÃ CHUYỂN hồ sơ vụ "${item.caseName}" lên Tòa Phúc thẩm chưa?`)) return;
    try {
        const { doc, updateDoc } = await import('firebase/firestore');
        await updateDoc(doc(db, "schedule", item.id), {
            trangThaiKhangCao: "da_chuyen", // Đổi cờ thành Đã chuyển
            ngayChuyenPhucTham: moment().toISOString(),
            updatedBy: user?.email || "Hệ thống",
            updatedAt: moment().toISOString()
        });
        showToast("✅ Đã chốt chuyển hồ sơ thành công!", "success");
    } catch (e) { showToast("Lỗi cập nhật: " + e.message, "error"); }
  };
  // 3. HÀM CHỐT KẾT QUẢ PHÚC THẨM VÀ ĐÁNH GIÁ LỖI CHỦ QUAN
  const handleKetQuaPhucTham = async (item) => {
    const luaChon = window.prompt(
        `🏆 CẬP NHẬT KẾT QUẢ PHÚC THẨM vụ: ${item.caseName}\n\nNhập SỐ tương ứng với kết quả:\n1 - Y án sơ thẩm\n2 - Sửa bản án\n3 - Hủy bản án\n4 - Rút đơn / Đình chỉ xét xử`
    );

    if (!luaChon) return;

    let ketQuaStr = "";
    let isLoiChuQuan = false;

    if (luaChon === "1") ketQuaStr = "Y án sơ thẩm";
    else if (luaChon === "2") {
        ketQuaStr = "Sửa bản án";
        isLoiChuQuan = window.confirm("⚠️ Việc SỬA án này có bị xem là do LỖI CHỦ QUAN của Thẩm phán không?\n(Bấm OK = Có lỗi / Bấm Cancel = Khách quan)");
    }
    else if (luaChon === "3") {
        ketQuaStr = "Hủy bản án";
        isLoiChuQuan = window.confirm("🚨 Việc HỦY án này có bị xem là do LỖI CHỦ QUAN của Thẩm phán không?\n(Bấm OK = Có lỗi / Bấm Cancel = Khách quan)");
    }
    else if (luaChon === "4") ketQuaStr = "Rút đơn / Đình chỉ";
    else return showToast("Lựa chọn không hợp lệ! Vui lòng nhập từ 1 đến 4.", "error");

    try {
        const { doc, updateDoc } = await import('firebase/firestore');
        await updateDoc(doc(db, "schedule", item.id), {
            ketQuaPhucTham: ketQuaStr,
            loiChuQuan: isLoiChuQuan,
            ngayChotPhucTham: moment().toISOString(),
            updatedBy: user?.email || "Hệ thống",
            updatedAt: moment().toISOString()
        });
        showToast(`✅ Đã chốt KQ Phúc thẩm: ${ketQuaStr}`, "success");
    } catch (e) { showToast("Lỗi cập nhật: " + e.message, "error"); }
  };
// HÀM PHÁT THANH GỌI TÊN ĐƯƠNG SỰ BẰNG GIỌNG NÓI TRÌNH DUYỆT (0 TỐN DUNG LƯỢNG)
  const docTenDuongSu = (item) => {
    if (!window.speechSynthesis) {
      return showToast("Trình duyệt trên Tivi không hỗ trợ giọng nói!", "error");
    }

    // Dừng các giọng đọc cũ (nếu có) để đọc câu mới ngay lập tức
    window.speechSynthesis.cancel();

    // Gom tên đương sự lại cho tự nhiên
    let danhSach = [];
    if (item.plaintiff && item.plaintiff !== "---") danhSach.push(item.plaintiff);
    if (item.defendant && item.defendant !== "---") danhSach.push(item.defendant);
    let chuoiTen = danhSach.join(" và ");

    // Lên kịch bản lời gọi chuẩn phong cách Tòa án
    let kichBan = `Kính mời đương sự ${chuoiTen}, vui lòng di chuyển vào phòng xử ${item.room || "phòng xét xử"} để làm việc. Xin nhắc lại, kính mời đương sự ${chuoiTen} vào phòng xét xử ${item.room || "phòng xét xử"}.`;

    // Gọi Robot ra đọc
    const ut = new SpeechSynthesisUtterance(kichBan);
    ut.lang = 'vi-VN'; // Bắt buộc đọc tiếng Việt
    ut.rate = 0.85;    // Tốc độ đọc chậm rãi, dõng dạc (1.0 là bình thường)
    ut.pitch = 1;      // Độ cao giọng chuẩn
    
    window.speechSynthesis.speak(ut);
    
    // Hiện thông báo góc màn hình
    showToast("📢 Đang phát thanh gọi đương sự...");
  };
  
  const handleDelete = async (id, caseName) => {
  const target = schedule.find((i) => i.id === id);
  if (target?.isLocked && !isAdmin) {
    return showToast("🔒 Lịch đã được Admin duyệt và khóa cứng, không thể xóa!", "error");
  }
  if (confirm("Xóa hồ sơ này?")) {
    await deleteDoc(doc(db, "schedule", id));
    ghiNhatKy("Xóa lịch (Cảnh báo)", `Đã xóa vụ án: ${caseName}`);
  }
};
 const handleDeleteIns = async (id) => {
    if (window.confirm("Bạn có chắc muốn xóa lịch thẩm định này không?")) {
      try {
        // Gọi thẳng lệnh deleteDoc luôn, không cần import lại nữa
        await deleteDoc(doc(db, "inspections", id));
        
        showToast("Đã xóa lịch thẩm định thành công!", "success");
      } catch (error) {
        console.error("Lỗi xóa:", error);
        showToast("Lỗi khi xóa: " + error.message, "error");
      }
    }
  };

  const onEventDrop = async ({ event, start, end }) => {
    if (!canEditSchedule) return showToast("Không có quyền dời lịch!", "error");
    if (event.isLocked && !isAdmin) {
      return showToast("🔒 Lịch đã được Admin duyệt và khóa cứng, không thể kéo thả dời giờ!", "error");
    }

    const newDatetime = moment(start).format('YYYY-MM-DDTHH:mm');
    const isConflict = await isConflictServerSide(newDatetime, event.room, event.id, event.duration || 60);
    if (isConflict) return showToast(`⚠️ Trùng lịch phòng ${event.room}!`, "error");

    try {
      await updateDoc(doc(db, "schedule", event.id), { 
        datetime: newDatetime, 
        daXuatExcel: false,
        approvalStatus: isAdmin ? "approved" : "pending",
        updatedAt: moment().toISOString(), 
        updatedBy: user.email 
      });
      showToast("🔄 Đã dời lịch thành công!", "success");
    } catch (err) { showToast("Lỗi dời lịch", "error"); }
  };

  const handleDragStart = (e, item) => { e.dataTransfer.setData("cardId", item.id); e.dataTransfer.setData("caseName", item.caseName); };
  const handleDragOver = (e) => e.preventDefault(); 
  const handleDrop = async (e, newStatus) => {
    e.preventDefault();
    if (!canEdit) return showToast("Không có quyền chuyển trạng thái!", "error");
    const id = e.dataTransfer.getData("cardId");
    const caseName = e.dataTransfer.getData("caseName");
    if(id) {
      const currentItem = schedule.find((i) => i.id === id);
if (currentItem?.isLocked && !isAdmin) {
  return showToast("🔒 Lịch đã được Admin duyệt và khóa cứng, không thể kéo thả đổi trạng thái!", "error");
}
      if (currentItem && currentItem.status !== newStatus) {
         if (newStatus === 'pending' && currentItem.status === 'suspended') {
            handleReschedule(currentItem);
         } else {
            await toggleStatus(id, newStatus, caseName);
         }
      }
    }
  };

  const handleReschedule = (item) => {
    if (item.isLocked && !isAdmin) {
      return showToast("🔒 Lịch đã được Admin duyệt và khóa cứng! Vui lòng báo Admin mở khóa trước khi hoãn/dời lịch.", "error");
    }

    const nextTrialCount = item.trialCount === "Lần 1" ? "Lần 2" : "Mở lại";

    // Chỉ ghi chú ngày cũ khi ngày đó thực sự hợp lệ
    const hasValidOldDate = item.datetime && moment(item.datetime).isValid();
    const oldNote = hasValidOldDate
      ? `(Hoãn từ ngày ${moment(item.datetime).format("DD/MM/YYYY")})`
      : "";

    const currentName = item.caseName || "";
    const newCaseName =
      oldNote && !currentName.includes(oldNote)
        ? `${currentName} ${oldNote}`.trim()
        : currentName;

    setForm({
      ...item,
      datetime: "",
      trialCount: nextTrialCount,
      status: "pending",
      approvalStatus: isAdmin ? "approved" : "pending",
      isLocked: false,
      daXuatExcel: false,
      caseName: newCaseName
    });

    setEditingId(item.id);
    document.getElementById('khu-vuc-len-lich')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast(
      `⚠️ Đã kích hoạt Hoãn/Mở lại${oldNote ? `. ${oldNote}` : ""}. Vui lòng CHỌN NGÀY GIỜ MỚI và bấm Cập nhật!`,
      "success"
    );
  };

  // HÀM MỚI: XỬ LÝ HOÃN ÁN NHƯNG CHƯA CÓ NGÀY XỬ LẠI
  const handleHoanChuaCoLich = async (item) => {
    if (item.isLocked && !isAdmin) {
      return showToast("🔒 Lịch đã được Admin duyệt và khóa cứng! Vui lòng báo Admin mở khóa trước khi hoãn.", "error");
    }

    let nextTrialCount = item.trialCount === "Lần 1" ? "Lần 2" : "Mở lại";
    const oldDate = item.datetime ? moment(item.datetime).format("DD/MM/YYYY") : "Chưa có";
    const oldNote = `(Hoãn từ ngày ${oldDate})`;
    const newCaseName = item.caseName.includes(oldNote) ? item.caseName : `${item.caseName} ${oldNote}`;

    if (!window.confirm(`⚠️ Bạn có chắc muốn HOÃN vụ án này?\n\nHồ sơ sẽ được cất vào danh sách "Chờ xếp lịch" cho đến khi có ngày xử cụ thể.`)) return;

    try {
      // Đẩy thẳng lên Firebase: Xóa ngày, đổi trạng thái và đặt lại chờ duyệt
      await updateDoc(doc(db, "schedule", item.id), {
        datetime: "", // Xóa ngày giờ cũ
        status: "cho_len_lich", // Đẩy về trạng thái chờ
        approvalStatus: "pending",
        isLocked: false,
        trialCount: nextTrialCount,
        caseName: newCaseName,
        daXuatExcel: false, // Tẩy não cờ Excel
        updatedAt: moment().toISOString(),
        updatedBy: user?.email || "Hệ thống"
      });
      showToast("✅ Đã hoãn và cất hồ sơ vào kho Chờ xếp lịch!", "success");
    } catch (error) {
      showToast("Lỗi khi hoãn: " + error.message, "error");
    }
  };

  const scrollToCalendar = () => { if(calendarSectionRef.current) calendarSectionRef.current.scrollIntoView({ behavior: 'smooth' }); };
  const scrollToTable = () => { if(tableSectionRef.current) tableSectionRef.current.scrollIntoView({ behavior: 'smooth' }); };

  const handleStatCardClick = (type) => {
    if (type === 'all') { setStatusFilter('all'); setShowOnlyUrgent(false); }
    if (type === 'pending') { setStatusFilter('pending'); setShowOnlyUrgent(false); }
    if (type === 'completed') { setStatusFilter('completed'); setShowOnlyUrgent(false); }
    if (type === 'suspended') { setStatusFilter('suspended'); setShowOnlyUrgent(false); }
    if (type === 'urgent') { setStatusFilter('pending'); setShowOnlyUrgent(true); }
    if (type === 'overdue_publish') { setStatusFilter('completed'); setShowOnlyUrgent(false); }
    if (type === 'effective') { setStatusFilter('completed'); setShowOnlyUrgent(false); }
    if (type === 'has_appeal') { setStatusFilter('has_appeal'); setShowOnlyUrgent(false); }
    scrollToTable();
  };

  const creatorsList = [...new Set(schedule.map(i => i.createdBy).filter(Boolean))];
  const judgesList = [...new Set(schedule.map(i => i.judge).filter(Boolean))];
  const clerksList = [...new Set(schedule.map(i => i.clerk).filter(Boolean))];
  const prosecutorsList = [...new Set(schedule.map(i => i.prosecutor).filter(Boolean))];


  const processedSchedule = useMemo(() => {
    return schedule.filter((item) => {
      const search = (debouncedSearchQuery || "").toLowerCase().trim();
      const matchSearch = search === "" || (item.caseName || "").toLowerCase().includes(search) || (item.plaintiff || "").toLowerCase().includes(search) || (item.defendant || "").toLowerCase().includes(search);
      const matchStatus = statusFilter === 'all' ? true : 
                    statusFilter === 'has_appeal' ? item.isKhangCao === true : 
                    item.status === statusFilter;
      const matchCreator = creatorFilter === 'all' ? true : (item.createdBy === creatorFilter);
      const matchJudge = judgeFilter === 'all' ? true : (item.judge === judgeFilter);
      const matchClerk = clerkFilter === 'all' ? true : (item.clerk === clerkFilter);
      const matchUrgent = showOnlyUrgent ? isUrgent(item.datetime) : true;

      // Lọc trạng thái kiểm duyệt của Admin (án cũ chưa có field mặc định tính là đã duyệt)
      const itemApproval = item.approvalStatus || "approved";
      const matchApproval =
        viewMode === "portal" || !user
          ? itemApproval === "approved"
          : trialApprovalFilter === "all"
          ? true
          : itemApproval === trialApprovalFilter;
      
      let matchDate = true;
      if (startDate || endDate) {
        const targetDate = dateFilterType === 'createdAt' ? item.createdAt : item.datetime;
        const itemDateStr = targetDate ? (targetDate.includes('T') ? targetDate.split('T')[0] : targetDate) : null;
        
        if (!itemDateStr) { 
            matchDate = false; 
        } else {
          const itemTime = moment(itemDateStr).startOf('day').valueOf();
          const start = startDate ? moment(startDate).startOf('day').valueOf() : 0;
          const end = endDate ? moment(endDate).startOf('day').valueOf() : Infinity;
          if (itemTime < start || itemTime > end) matchDate = false;
        }
      }

      // ⚡ CHỐT CHẶN: Ép buộc án lên lịch phải có ngày giờ và thẩm phán hợp lệ
      const doneStatuses = [
        'dinh_chi', 'da_xet_xu', 'tam_dinh_chi', 'tam_ngung', 'da_xong', 'hieu_luc', 'completed', 'suspended', 'cho_len_lich', 'nghi_an'
      ];
      const isDone = doneStatuses.includes(item.status);
      
      const hasDateTime = isDone ? true : Boolean(item.datetime); 
      
      // 🌟 QUAN TRỌNG: Miễn kiểm tra Thẩm phán đối với án Đã xong/Đình chỉ
      const hasValidJudge = isDone ? true : Boolean(item.judge && item.judge !== "---");

      // Gộp tất cả các điều kiện lại
      return matchSearch && matchStatus && matchDate && matchCreator && matchJudge && matchClerk && matchUrgent && hasDateTime && hasValidJudge && matchApproval;
      
    }).sort((a, b) => {
          // 1. CHẤM ĐIỂM ƯU TIÊN HIỂN THỊ TRÊN BẢNG
          const getPriority = (item) => {
            // VIP 1: Mấy vụ đang dang dở cần theo dõi sát (Cho nổi lên đầu danh sách)
            if (['cho_len_lich', 'nghi_an', 'suspended'].includes(item.status)) return 1;
            // VIP 2: Án đang chờ xử lý bình thường
            if (item.status === 'pending') return 2;
            // VIP 3: Án đã giải quyết xong, đình chỉ (Đẩy xuống cuối cùng)
            return 3;
          };

          const priA = getPriority(a);
          const priB = getPriority(b);

          if (priA !== priB) return priA - priB; // Thằng nào số nhỏ hơn (VIP hơn) thì nổi lên trên

          // 2. NẾU CÙNG NHÓM VIP (Ví dụ cùng là nhóm Hoãn/Nghị án)
          if (priA === 1) {
              // Nhóm VIP 1: Sắp xếp theo cập nhật mới nhất (Vụ nào mới bị hoãn thì nằm trên cùng)
              const updateA = new Date(a.updatedAt || a.createdAt || 0).getTime();
              const updateB = new Date(b.updatedAt || b.createdAt || 0).getTime();
              return updateB - updateA; 
          }

          // 3. NHÓM BÌNH THƯỜNG: Xếp theo ngày xử tăng dần (Xử trước hiện trước)
          const dateA = a.datetime ? new Date(a.datetime).getTime() : Infinity;
          const dateB = b.datetime ? new Date(b.datetime).getTime() : Infinity;
          return dateA - dateB; 
        });
  }, [schedule, debouncedSearchQuery, statusFilter, creatorFilter, judgeFilter, clerkFilter, showOnlyUrgent, startDate, endDate, dateFilterType, trialApprovalFilter, viewMode]);
  
  // THUẬT TOÁN ĐÁNH GIÁ CHẤT LƯỢNG XÉT XỬ (ĐÃ NÂNG CẤP LỌC THEO THÁNG)
  const chatLuongXetXu = useMemo(() => {
    const stats = {};
    schedule.filter(i => {
      if (i.status !== 'completed' || !i.judge) return false;
      
      // NẾU CÓ CHỌN THÁNG -> BẮT ĐẦU LỌC TRƯỚC KHI ĐẾM
      if (reportMonth) {
        const itemMonth = i.datetime ? moment(i.datetime).format("YYYY-MM") : "";
        if (itemMonth !== reportMonth) return false;
      }
      return true;
      
    }).forEach(item => {
      if (!stats[item.judge]) {
         stats[item.judge] = { tongAn: 0, biKhangCao: 0, biHuy: 0, biSua: 0 };
      }
      stats[item.judge].tongAn += 1;
      if (item.isKhangCao) stats[item.judge].biKhangCao += 1;
      if (item.ketQuaPhucTham === "Hủy bản án" && item.loiChuQuan) stats[item.judge].biHuy += 1;
      if (item.ketQuaPhucTham === "Sửa bản án" && item.loiChuQuan) stats[item.judge].biSua += 1;
    });
    
    return Object.keys(stats).map(judge => ({
       name: judge, ...stats[judge]
    })).sort((a,b) => b.biHuy - a.biHuy || b.biSua - a.biSua || b.tongAn - a.tongAn);
  }, [schedule, reportMonth]);
  // =========================================================
  // THUẬT TOÁN TÍNH MA TRẬN TẢI TRỌNG THẨM PHÁN
  // =========================================================
  const bangMaTranPhanAn = useMemo(() => {
    const dsLoaiAn = ["Hình sự", "Dân sự", "Hành chính", "Hôn nhân & GĐ", "Kinh tế", "Lao động", "ADBPXLHC"];
    const stats = {};

    // 1. Khởi tạo bộ đếm bằng Số án gốc cấu hình
    listJudges.forEach(judge => {
      stats[judge.name] = {};
      dsLoaiAn.forEach(type => {
        let val = 0;
        if (judge.tonCuChiTiet) {
          if (type === "ADBPXLHC") {
            val = parseInt(judge.tonCuChiTiet["ADBPXLHC"]) || parseInt(judge.tonCuChiTiet["Cai nghiện"]) || parseInt(judge.tonCuChiTiet["Áp dụng biện pháp xử lý hành chính"]) || 0;
          } else {
            val = parseInt(judge.tonCuChiTiet[type]) || 0;
          }
        }
        stats[judge.name][type] = val;
      });
    });

    // ⚡ XÁC ĐỊNH MỐC 01/10 CỦA NĂM CÔNG TÁC HIỆN TẠI
    const now = moment();
    const currentMonth = now.month() + 1;
    const currentYear = now.year();
    const moc01Thang10 = currentMonth >= 10 
      ? moment(`${currentYear}-10-01`).startOf('day') 
      : moment(`${currentYear - 1}-10-01`).startOf('day');

    // 2. CHỈ CỘNG THÊM NHỮNG ÁN MỚI PHÂN TỪ 01/10 TRỞ ĐI
    schedule.forEach(item => {
      const dateToFilter = item.assignedAt || item.ngayThuLy || item.createdAt;
      const isAnMoi = dateToFilter && moment(dateToFilter).isSameOrAfter(moc01Thang10);

      // NẾU LÀ ÁN MỚI TỪ 01/10 THÌ MỚI CỘNG VÀO (Vì án cũ đã nằm trong tonCu rồi)
      if (isAnMoi && item.status === 'pending' && !item.datetime && item.judge && stats[item.judge]) {
        let type = item.caseType;
        
        // Đồng bộ mọi từ khóa cũ về chuẩn ADBPXLHC
        if (type === "cainghien" || type === "Cai nghiện" || type === "Áp dụng biện pháp xử lý hành chính") {
           type = "ADBPXLHC";
        }
        
        if (stats[item.judge][type] !== undefined) {
          stats[item.judge][type] += 1;
        }
      }
    });

    return { dsLoaiAn, stats };
  }, [schedule, listJudges]);

  const completedByMonth = useMemo(() => {
    const stats = {};
    schedule
      .filter(i => i.status === 'completed' && i.datetime)
      .forEach(item => {
        const monthStr = moment(item.datetime).format("MM/YYYY");
        if (!stats[monthStr]) stats[monthStr] = [];
        stats[monthStr].push(item);
      });
    
    return Object.keys(stats)
      .map(month => ({ month, cases: stats[month], count: stats[month].length }))
      .sort((a, b) => moment(b.month, "MM/YYYY").valueOf() - moment(a.month, "MM/YYYY").valueOf());
  }, [schedule]);
  // ==============================================================
  // ⚡ CHỐT SỔ NĂM CÔNG TÁC TÒA ÁN (01/10 - 30/09)
  // Tự động giữ lại Tồn cũ chuyển sang + Án thụ lý mới
  // ==============================================================
  const danhSachAnNamNay = useMemo(() => {
    const now = moment();
    const currentMonth = now.month() + 1; // moment() tháng chạy từ 0-11 nên phải +1
    const currentYear = now.year();

    // Nếu hiện tại từ tháng 10 trở đi -> Năm thi đua bắt đầu từ 01/10 năm nay
    // Nếu đang từ tháng 1 đến tháng 9 -> Năm thi đua bắt đầu từ 01/10 năm ngoái
    const startOfNamCongTac = currentMonth >= 10 
      ? moment(`${currentYear}-10-01`).startOf('day') 
      : moment(`${currentYear - 1}-10-01`).startOf('day');

    return schedule.filter(item => {
      // 1. Nếu án thụ lý / phân công SAU ngày 01/10 -> Là Án mới -> LẤY
      const dateToFilter = item.assignedAt || item.ngayThuLy || item.createdAt;
      if (dateToFilter && moment(dateToFilter).isSameOrAfter(startOfNamCongTac)) {
        return true;
      }

      // 2. Nếu án thụ lý TRƯỚC ngày 01/10 (Án của năm cũ)
      // -> Đã xử xong hoặc đình chỉ XONG TRƯỚC 01/10 -> LỌC BỎ (vì đã tính cho năm ngoái)
      if (item.status === 'completed' && item.completedAt) {
        return moment(item.completedAt).isSameOrAfter(startOfNamCongTac); // Lọt qua năm nay mới lấy
      }
      if (item.status === 'dinh_chi' && item.ngayDinhChi) {
         return moment(item.ngayDinhChi).isSameOrAfter(startOfNamCongTac);
      }

      // -> Nếu đến giờ vẫn pending, suspended, nghi_an, khang_cao... -> LẤY (Tồn cũ chuyển sang)
      return true;
    });
  }, [schedule]);
    // ⚡ BỌC LẠI BỘ ĐẾM HỘI THẨM ĐỂ CHỐNG LAG KHI GÕ CHỮ VÀ CHỐNG GỌI "CẢM TÍNH"
  // ⚡ BỘ ĐẾM HỘI THẨM CHUẨN HÓA (ƯU TIÊN NGƯỜI 0 VỤ & KIỂM SOÁT TRẦN THÁNG)
  const thongKeHoiTham = useMemo(() => {
    const stats = {};
    const monthStats = {};
    const currentMonth = moment().format("YYYY-MM");

    // 1. Khởi tạo từ danh sách chuẩn (Đảm bảo người chưa có vụ nào hiện 0 vụ lên đầu)
    DANH_SACH_HTND_CHUAN.forEach(name => {
      const cleanName = name.trim();
      stats[cleanName] = 0;
      monthStats[cleanName] = 0;
    });

    // 2. Quét dữ liệu án năm nay để cộng dồn
    danhSachAnNamNay.forEach(item => {
      const itemMonth = item.datetime ? moment(item.datetime).format("YYYY-MM") : "";

      // Đếm số án đang ôm (chưa xử xong)
      if (item.status !== 'completed' && item.status !== 'dinh_chi') {
        if (item.juror1 && item.juror1 !== "---") {
          const j1 = item.juror1.trim();
          stats[j1] = (stats[j1] || 0) + 1;
        }
        if (item.juror2 && item.juror2 !== "---") {
          const j2 = item.juror2.trim();
          stats[j2] = (stats[j2] || 0) + 1;
        }
      }

      // Đếm số án xếp lịch trong tháng hiện tại (để kiểm soát trần)
      if (itemMonth === currentMonth && item.status !== 'dinh_chi') {
        if (item.juror1 && item.juror1 !== "---") {
          const j1 = item.juror1.trim();
          monthStats[j1] = (monthStats[j1] || 0) + 1;
        }
        if (item.juror2 && item.juror2 !== "---") {
          const j2 = item.juror2.trim();
          monthStats[j2] = (monthStats[j2] || 0) + 1;
        }
      }
    });

    // 3. Sắp xếp từ người ÍT VIỆC NHẤT lên đầu
    return Object.entries(stats)
      .map(([name, dangOm]) => [name, dangOm, monthStats[name] || 0])
      .sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  }, [danhSachAnNamNay]);

  const isUrgent = (datetime) => {
    if(!datetime) return false;
    const diffDays = moment(datetime).startOf('day').diff(moment().startOf('day'), 'days');
    return diffDays === 0 || diffDays === 1; 
  };

  const isOverduePublish = (item) => {
    if (item.status !== 'completed' || !item.completedAt || item.publishedAt) return false;
    const days = moment().startOf('day').diff(moment(item.completedAt).startOf('day'), 'days');
    return days >= 5; 
  };

  const isEffective = (item) => {
    // 1. Án chưa xử xong thì chắc chắn là không có hiệu lực
    if (item.status !== 'completed' || !item.completedAt) return false;

    // 2. NẾU VỤ ÁN CÓ KHÁNG CÁO / KHÁNG NGHỊ
    if (item.isKhangCao) {
      // Chỉ khi nào Lãnh đạo/Thư ký đã "Chốt Kết quả Phúc thẩm" thì án mới có hiệu lực
      if (item.ketQuaPhucTham) {
         return true; // Án phúc thẩm có hiệu lực ngay khi tuyên
      } else {
         // Đang chờ chuyển, hoặc Đã chuyển mà chưa xử phúc thẩm -> KHÔNG có hiệu lực
         return false; 
      }
    }

    // 3. NẾU KHÔNG CÓ KHÁNG CÁO: Đếm đủ 30 ngày (luật định) mới cho có hiệu lực
    const days = moment().startOf('day').diff(moment(item.completedAt).startOf('day'), 'days');
    return days >= 30;
  };

  const calculateDeadlines = (item) => {
    if (!item.completedAt) return { publish: null, effective: null };
    return {
      publish: moment(item.completedAt).add(5, 'days').format("DD/MM/YYYY"),
      effective: moment(item.completedAt).add(30, 'days').format("DD/MM/YYYY")
    };
  };

  // Đổi chữ 'schedule' thành 'danhSachAnNamNay' để nó chỉ đếm án của năm nay
  const urgentCount = danhSachAnNamNay.filter(i => i.status === 'pending' && isUrgent(i.datetime)).length;
  const overduePublishCount = danhSachAnNamNay.filter(i => isOverduePublish(i)).length;
  const effectiveCount = danhSachAnNamNay.filter(i => isEffective(i)).length;
  const pendingCases = danhSachAnNamNay.filter(i => i.status === 'pending' && i.datetime);

  const caseTypeStats = {}; danhSachAnNamNay.forEach(i => { if(i.caseType) caseTypeStats[i.caseType] = (caseTypeStats[i.caseType] || 0) + 1 });
  const caseTypeData = Object.keys(caseTypeStats).map(key => ({ name: key, value: caseTypeStats[key] }));
  const judgeStats = {}; pendingCases.forEach(i => { if(i.judge) judgeStats[i.judge] = (judgeStats[i.judge] || 0) + 1 });
  const judgeDataList = Object.keys(judgeStats).map(key => ({ name: key, value: judgeStats[key] })).sort((a,b) => b.value - a.value); 
  const CHART_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#f97316', '#ec4899'];
  const danhSachDaPhan = danhSachAnNamNay.filter(item => item.judge && item.judge !== "");

  const handleExportClick = async () => {
    // 1. GIỮ NGUYÊN KIỂM TRA DỮ LIỆU CỦA NÍ
    if (schedule.length === 0) return showToast("Không có dữ liệu hệ thống!", "error");

    // 2. KHÚC THÊM MỚI: PHÂN QUYỀN VÀ HỎI TRƯỚC KHI MỞ MODAL
    if (userRole === "admin" || canEdit) {
      const xacNhanChotSoLieu = window.confirm(
        "📊 BẠN CÓ MUỐN CHỐT SỐ LIỆU KHÔNG?\n\n" +
        "👉 Bấm [OK]: Đánh dấu các hồ sơ này là 'Đã báo cáo' vào hệ thống và mở bảng xuất file.\n" +
        "👉 Bấm [Cancel / Hủy]: Chỉ mở bảng tải file Excel để xem, KHÔNG thay đổi hệ thống."
      );

      // Nếu Cán bộ thống kê bấm OK -> Chạy vòng lặp dán nhãn Firebase
      if (xacNhanChotSoLieu) {
        try {
          const updatePromises = processedSchedule.map(item => {
             const docRef = doc(db, "schedule", item.id);
             return updateDoc(docRef, { isExported: true });
          });
          
          await Promise.all(updatePromises); // Đợi lưu xong hết
          showToast("✅ Đã chốt số liệu và đánh dấu hệ thống thành công!", "success");
          
        } catch (error) {
          console.error("Lỗi khi chốt số liệu:", error);
          showToast("❌ Có lỗi xảy ra khi cập nhật trạng thái lên máy chủ!", "error");
        }
      }
    }

    // 3. GIỮ NGUYÊN LỆNH MỞ BẢNG XUẤT FILE CỦA NÍ (Dù bấm OK hay Hủy thì vẫn mở bảng cho tải file)
    setShowExportModal(true); 
  };

  const executeExport = async () => {
    let dataToExport = schedule.filter(
  (i) => (i.approvalStatus || "approved") === "approved"
);
    
    if (exportStart || exportEnd) {
      dataToExport = dataToExport.filter(i => {
        const targetDate = exportFilterType === 'createdAt' ? i.createdAt : i.datetime;
        if (!targetDate) return false;
        
        const dateStr = targetDate.includes('T') ? targetDate.split('T')[0] : targetDate;
        const itemTime = moment(dateStr).startOf('day').valueOf();
        
        const start = exportStart ? moment(exportStart).startOf('day').valueOf() : 0;
        const end = exportEnd ? moment(exportEnd).startOf('day').valueOf() : Infinity;
        return itemTime >= start && itemTime <= end;
      });
    }

    if (exportUnexportedOnly) {
      dataToExport = dataToExport.filter(i => !i.daXuatExcel);
    }
    
    dataToExport.sort((a, b) => {
      const dateA = exportFilterType === 'createdAt' ? a.createdAt : a.datetime;
      const dateB = exportFilterType === 'createdAt' ? b.createdAt : b.datetime;
      return new Date(dateA || 0).getTime() - new Date(dateB || 0).getTime();
    });

    if (dataToExport.length === 0) {
      return showToast("Không có vụ án nào (hoặc các vụ trong kỳ này đều đã được xuất Excel từ trước)!", "error");
    }

    // --- ĐOẠN VẼ BẢNG EXCEL (VIỀN MẢNH .5pt) CỦA NÍ ---
    let tableHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8" /><style>table { border-collapse: collapse; width: 100%; font-family: 'Times New Roman', Times, serif; font-size: 13pt; } td, th { border: .5pt solid windowtext; padding: 8px; vertical-align: top; } .no-border { border: none !important; } .text-center { text-align: center; vertical-align: middle; } .font-bold { font-weight: bold; }</style></head><body><table><tr><td colspan="2" class="no-border text-center font-bold">TÒA ÁN NHÂN DÂN<br/>KHU VỰC 9 - CẦN THƠ</td><td colspan="5" class="no-border text-center font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br/>Độc lập - Tự do - Hạnh Phúc</td></tr><tr><td colspan="7" class="no-border text-center"><i>Cần Thơ, ngày ${moment().format("DD")} tháng ${moment().format("MM")} năm ${moment().format("YYYY")}</i></td></tr><tr><td colspan="7" class="no-border"></td></tr><tr><td colspan="7" class="no-border text-center font-bold" style="font-size: 16pt;">DANH SÁCH LỊCH XÉT XỬ</td></tr><tr><td colspan="7" class="no-border text-center font-bold" style="font-size: 12pt; color: #666;">(${exportFilterType === 'createdAt' ? 'Tiêu chí: Trích xuất theo ngày nhập hệ thống' : 'Tiêu chí: Trích xuất theo ngày xét xử'}<br/>Từ ngày: ${exportStart ? moment(exportStart).format("DD/MM/YYYY") : "..."} - Đến ngày: ${exportEnd ? moment(exportEnd).format("DD/MM/YYYY") : "..."})</td></tr><tr><td colspan="7" class="no-border"></td></tr><tr><th class="text-center font-bold" style="background-color: #f2f2f2; width: 50px;">STT</th><th class="text-center font-bold" style="background-color: #f2f2f2; width: 350px;">NỘI DUNG VỤ ÁN</th><th class="text-center font-bold" style="background-color: #f2f2f2; width: 150px;">NGÀY XÉT XỬ</th><th class="text-center font-bold" style="background-color: #f2f2f2; width: 220px;">CHỦ TỌA, THƯ KÝ, KSV</th><th class="text-center font-bold" style="background-color: #f2f2f2; width: 220px;">HỘI THẨM NHÂN DÂN</th><th class="text-center font-bold" style="background-color: #f2f2f2; width: 120px;">PHÒNG XỬ</th><th class="text-center font-bold" style="background-color: #f2f2f2; width: 120px;">NGƯỜI NHẬP</th></tr>`;
    
    dataToExport.forEach((item, index) => {
      let noidung = "";
      if (item.caseType?.includes("Hình sự")) {
        noidung = `<b>${item.caseName || ""}</b><br/>Bị cáo: ${item.defendant || "---"}<br/>Bị hại/NLQ: ${item.plaintiff || "---"}`;
      } else if (item.caseType?.includes("xử lý hành chính") || item.caseType?.includes("Cai nghiện") || item.caseType === "cainghien" || item.caseType?.includes("Hành chính")) {
        noidung = `<b>${item.caseName || ""}</b><br/>CQ Đề nghị: ${item.plaintiff || "---"}<br/>Người bị ĐN: ${item.defendant || "---"}`;
      } else {
        noidung = `<b>${item.caseName || ""}</b><br/>NĐ: ${item.plaintiff || "---"}<br/>BĐ: ${item.defendant || "---"}`;
      }
        
      const thoigian = item.datetime 
        ? `${moment(item.datetime).format("HH")} giờ ${moment(item.datetime).format("mm")} phút<br/>Ngày ${moment(item.datetime).format("DD/MM/YYYY")}`
        : `<span style="color: #b45309; font-weight: bold; font-style: italic;">Chờ xếp lịch lại</span>`;
      
      tableHtml += `<tr><td class="text-center">${index + 1}</td><td>${noidung}</td><td class="text-center">${thoigian}</td><td>TP: ${item.judge || ""}<br/>TK: ${item.clerk || ""}<br/>KSV: ${item.prosecutor || ""}</td><td>${item.juror1 || ""}<br/>${item.juror2 || ""}</td><td class="text-center font-bold">${item.room || ""}</td><td class="text-center">${item.createdBy ? item.createdBy.split('@')[0] : ""}</td></tr>`;
    });
    
    tableHtml += `</table></body></html>`;
    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob);
    link.download = `Bao_Cao_Lich_Xet_Xu_${exportStart ? moment(exportStart).format("DD_MM_YYYY") : "ToanBo"}.xls`;
    link.click();

    // 💡 SAU KHI TẢI FILE XONG -> CHẠY VÒNG LẶP LƯU LẠI VẾT "ĐÃ XUẤT" LÊN FIREBASE
    try {
       const { doc, updateDoc } = await import('firebase/firestore');
       for (let item of dataToExport) {
          if (!item.daXuatExcel) {
             await updateDoc(doc(db, "schedule", item.id), {
                daXuatExcel: true,
                ngayXuatExcel: moment().toISOString()
             });
          }
       }
    } catch(e) {
       console.error("Lỗi đánh dấu đã xuất:", e);
    }
    
    setShowExportModal(false); 
    showToast(`Đã xuất báo cáo ${dataToExport.length} vụ và đánh dấu vào hệ thống!`, "success");
  };

  // =========================================================
  // 📊 HÀM XUẤT EXCEL TAB: GIÁM SÁT PHÂN ÁN TỰ ĐỘNG
  // =========================================================
  const handleExportGiamSat = () => {
    if (!danhSachAnPhanTuDong || danhSachAnPhanTuDong.length === 0) {
      return showToast("Không có dữ liệu để xuất!", "error");
    }

    let tableHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8" /><style>table { border-collapse: collapse; width: 100%; font-family: 'Times New Roman', Times, serif; font-size: 11pt; } td, th { border: .5pt solid windowtext; padding: 6px; vertical-align: top; } .text-center { text-align: center; } .font-bold { font-weight: bold; }</style></head>
    <body>
      <table>
        <tr><td colspan="8" class="text-center font-bold" style="font-size: 14pt; color: #0f766e;">DANH SÁCH GIÁM SÁT PHÂN ÁN TỰ ĐỘNG</td></tr>
        <tr><td colspan="8" class="text-center italic">Thời gian: ${thangLoc ? `Tháng ${thangLoc.split('-').reverse().join('/')}` : "Tất cả các tháng"}</td></tr>
        <tr><td colspan="8"></td></tr>
        <tr>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 50px;">STT</th>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 350px;">SỐ THỤ LÝ / TRÍCH YẾU / ĐƯƠNG SỰ</th>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 150px;">LOẠI ÁN</th>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 150px;">THẨM PHÁN NHẬN</th>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 120px;">PHƯƠNG THỨC</th>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 120px;">NGÀY THỤ LÝ</th>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 120px;">NGÀY PHÂN</th>
          <th class="font-bold text-center" style="background-color: #ccfbf1; width: 120px;">TRẠNG THÁI</th>
        </tr>
    `;

    danhSachAnPhanTuDong.forEach((an, index) => {
      // 1. Dịch trạng thái
      let statusText = an.status;
      if (an.status === "pending") statusText = "Đang giải quyết";
      else if (an.status === "completed" || an.status === "done") statusText = "Đã giải quyết";
      else if (an.status === "cho_len_lich") statusText = "Chờ xếp lịch";
      else if (an.status === "cho_phan_an") statusText = "Chờ phân án";
      else if (an.status === "nghi_an") statusText = "Đang nghị án";
      else if (an.status === "suspended") statusText = "Tạm ngừng";
      else if (an.status === "dinh_chi") statusText = "Đình chỉ";

      // 2. Gom thông tin đương sự
      let duongSu = "";
      if (an.caseType?.includes("Hình sự")) {
        duongSu = `Bị cáo: ${an.defendant || "---"} | Bị hại: ${an.plaintiff || "---"}`;
      } else if (an.caseType === "cainghien" || an.caseType?.includes("Cai nghiện") || an.caseType?.includes("xử lý hành chính") || an.caseType?.includes("Hành chính")) {
        duongSu = `Người bị ĐN: ${an.defendant || "---"} | CQ ĐN: ${an.plaintiff || "---"}`;
      } else {
        duongSu = `NĐ: ${an.plaintiff || "---"} | BĐ: ${an.defendant || "---"}`;
      }

      // 3. Phân biệt AI hay Chỉ định
      const phuongThucStr = an.isManual ? "Chỉ định thủ công" : "Hệ thống ngẫu nhiên";
      const phuongThucColor = an.isManual ? "#dc2626" : "#059669";

      tableHtml += `
        <tr>
          <td class="text-center">${index + 1}</td>
          <td><b style="color: #1d4ed8;">${an.soThuLy || "Chưa có STL"}</b><br/><b>${an.caseName}</b><br/><i>${duongSu}</i></td>
          <td class="text-center">${an.caseType}</td>
          <td class="font-bold text-center" style="color: #b91c1c;">${an.judge}</td>
          <td class="font-bold text-center" style="color: ${phuongThucColor}; font-style: italic;">${phuongThucStr}</td>
          <td class="text-center" style="mso-number-format:'\\@';">${an.ngayThuLy ? moment(an.ngayThuLy).format("DD/MM/YYYY") : "---"}</td>
          <td class="text-center">${an.updatedAt ? moment(an.updatedAt).format("DD/MM/YYYY HH:mm") : "---"}</td>
          <td class="text-center font-bold">${statusText}</td>
        </tr>
      `;
    });

    tableHtml += `</table></body></html>`;

    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Giam_Sat_Phan_An_${thangLoc ? thangLoc : 'ToanBo'}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    
    showToast("Đã xuất danh sách thành công!", "success");
  };
  // =========================================================
  // 📊 HÀM XUẤT EXCEL: THỐNG KÊ HOẠT ĐỘNG HỘI THẨM NHÂN DÂN
  // =========================================================
  const handleExportThongKeHTND = () => {
    if (danhSachAnNamNay.length === 0) return showToast("Không có dữ liệu án năm nay!", "error");

    // 1. Quét và gom nhóm số liệu của từng Hội thẩm
    const statsHT = {};
    const dsDoiPhutChot = []; // Chứa danh sách các vụ bị đổi người phút chót

    danhSachAnNamNay.forEach(item => {
      // Đếm án cho HT1 và HT2
      const demHT = (tenHT) => {
        if (!tenHT || tenHT === "---") return;
        if (!statsHT[tenHT]) {
          statsHT[tenHT] = { tongPhanCong: 0, daXetXuXong: 0, dangChoXu: 0 };
        }
        statsHT[tenHT].tongPhanCong += 1;
        if (item.status === 'completed' || item.status === 'done') {
          statsHT[tenHT].daXetXuXong += 1;
        } else if (item.status === 'pending' || item.status === 'nghi_an' || item.status === 'cho_len_lich') {
          statsHT[tenHT].dangChoXu += 1;
        }
      };

      demHT(item.juror1);
      demHT(item.juror2);

      // Quét tìm vết tội chứng "Đổi HT phút chót" trong ghiChuQuyTrinh
      if (item.ghiChuQuyTrinh && item.ghiChuQuyTrinh.includes("Đổi HT lúc xét xử")) {
        dsDoiPhutChot.push(item);
      }
    });

    // Chuyển Object thành mảng và sắp xếp người đi xử nhiều nhất lên đầu
    const mangHT = Object.keys(statsHT).map(name => ({
      name,
      ...statsHT[name]
    })).sort((a, b) => b.tongPhanCong - a.tongPhanCong);

    if (mangHT.length === 0) return showToast("Chưa có dữ liệu Hội thẩm nào!", "error");

    // 2. Bắt đầu vẽ khung Excel chuẩn Tòa án
    let tableHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8" />
      <style>
        table { border-collapse: collapse; width: 100%; font-family: 'Times New Roman', Times, serif; font-size: 12pt; } 
        td, th { border: .5pt solid windowtext; padding: 8px; vertical-align: top; } 
        .no-border { border: none !important; } 
        .text-center { text-align: center; vertical-align: middle; } 
        .text-left { text-align: left; }
        .font-bold { font-weight: bold; }
        .bg-header { background-color: #fce4ec; color: #880e4f; }
        .bg-warning { background-color: #fff3e0; }
      </style>
    </head>
    <body>
      <table>
        <tr>
          <td colspan="2" class="no-border text-center font-bold" style="font-size: 11pt;">TÒA ÁN NHÂN DÂN<br/>KHU VỰC 9 - CẦN THƠ</td>
          <td colspan="3" class="no-border text-center font-bold" style="font-size: 11pt;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br/>Độc lập - Tự do - Hạnh Phúc</td>
        </tr>
        <tr><td colspan="5" class="no-border"></td></tr>
        <tr>
          <td colspan="5" class="no-border text-center font-bold" style="font-size: 15pt; text-transform: uppercase; color: #880e4f;">
            BÁO CÁO THỐNG KÊ HOẠT ĐỘNG HỘI THẨM NHÂN DÂN
          </td>
        </tr>
        <tr>
          <td colspan="5" class="no-border text-center italic" style="font-size: 11pt; color: #555;">
            (Trích xuất từ dữ liệu năm công tác ${moment().format('YYYY')})
          </td>
        </tr>
        <tr><td colspan="5" class="no-border"></td></tr>
        
        <thead>
          <tr class="bg-header">
            <th class="text-center font-bold" style="width: 60px;">STT</th>
            <th class="text-center font-bold" style="width: 250px;">HỌ VÀ TÊN HỘI THẨM</th>
            <th class="text-center font-bold" style="width: 150px;">TỔNG SỐ ÁN ĐƯỢC PHÂN</th>
            <th class="text-center font-bold" style="width: 150px;">ĐÃ XÉT XỬ XONG</th>
            <th class="text-center font-bold" style="width: 150px;">ĐANG CHỜ XỬ</th>
          </tr>
        </thead>
        <tbody>
    `;

    // 3. Đổ danh sách Hội thẩm vào
    mangHT.forEach((ht, idx) => {
      tableHtml += `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="font-bold uppercase text-blue-900">${ht.name}</td>
          <td class="text-center font-bold">${ht.tongPhanCong}</td>
          <td class="text-center font-bold" style="color: #059669;">${ht.daXetXuXong}</td>
          <td class="text-center font-bold" style="color: #d97706;">${ht.dangChoXu}</td>
        </tr>
      `;
    });

    tableHtml += `</tbody></table><br/><br/>`;

    // 4. KẸP THÊM BẢNG "PHONG THẦN" CÁC VỤ ÁN ĐỔI NGƯỜI PHÚT CHÓT LÊN THỚT
    if (dsDoiPhutChot.length > 0) {
      tableHtml += `
        <table>
          <tr>
            <td colspan="5" class="no-border font-bold text-left" style="font-size: 13pt; color: #b91c1c; padding-top: 20px;">
              🚨 DANH SÁCH CÁC VỤ ÁN BỊ THAY ĐỔI HỘI THẨM VÀO PHÚT CHÓT (SAI QUY TRÌNH)
            </td>
          </tr>
          <tr style="background-color: #fee2e2; color: #991b1b;">
            <th class="text-center font-bold" style="width: 60px;">STT</th>
            <th class="text-center font-bold" style="width: 250px;">TÊN VỤ ÁN / SỐ THỤ LÝ</th>
            <th class="text-center font-bold" style="width: 150px;">THẨM PHÁN / THƯ KÝ</th>
            <th class="text-center font-bold" style="width: 150px;">NGÀY CHỐT ÁN</th>
            <th class="text-center font-bold" style="width: 300px;">NỘI DUNG GIẢI TRÌNH (LÝ DO ĐỔI)</th>
          </tr>
      `;
      dsDoiPhutChot.forEach((v, idx) => {
        // Tách lấy đoạn lý do từ chuỗi ghiChuQuyTrinh
        const lyDo = v.ghiChuQuyTrinh.split('⚠️ Đổi HT lúc xét xử:')[1] || v.ghiChuQuyTrinh;
        
        tableHtml += `
          <tr class="bg-warning">
            <td class="text-center">${idx + 1}</td>
            <td><b>${v.caseName}</b><br/><i>${v.soThuLy || "Chưa có STL"}</i></td>
            <td class="text-center">TP: ${v.judge}<br/>TK: ${v.clerk}</td>
            <td class="text-center">${moment(v.completedAt).format("DD/MM/YYYY")}</td>
            <td style="color: #b91c1c;">${lyDo.trim()}</td>
          </tr>
        `;
      });
      tableHtml += `</table>`;
    }

    tableHtml += `</body></html>`;

    // 5. Nén và tải file
    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Bao_Cao_Thong_Ke_Hoi_Tham_${moment().format('MM_YYYY')}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    
    showToast("✅ Đã xuất báo cáo Hội thẩm thành công!", "success");
  };
  
  const calendarEvents = useMemo(() => {
  return schedule.filter(i => i.datetime && i.status !== 'suspended').map(i => ({ 
    ...i,
    title: `${i.approvalStatus === 'pending' ? '⏳ ' : i.status === 'completed' ? '✅ ' : ''}[${i.room}] ${i.caseName || 'Chưa có tên'}`,
    start: new Date(i.datetime),
    end: new Date(new Date(i.datetime).getTime() + (i.duration || 60) * 60000)
  }));
}, [schedule]);
 const CourtPortal = () => {
  // =========================================================
  // 1. PHẦN MẶT TIỀN: CHUYÊN TRANG LỊCH XÉT XỬ TRỰC TUYẾN
  // =========================================================
  return (
    <div className="animate-fadeIn pb-20 max-w-7xl mx-auto px-4 py-2 bg-transparent">
      <div className="space-y-6">
        
        {/* THANH HIỂN THỊ LIÊN KẾT NHANH */}
        {quickLinks && quickLinks.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex flex-wrap gap-3 items-center shadow-sm">
            <span className="text-xs font-black text-amber-800 uppercase tracking-wider mr-2">🔗 Liên kết nhanh:</span>
            {quickLinks.map(link => (
              <a 
                key={link.id} 
                href={link.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-colors"
              >
                {link.title}
              </a>
            ))}
          </div>
        )}

      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-4 md:p-6 mb-6 w-full">
        
        <h2 className="text-xl font-black text-gray-800 uppercase mb-1">🔍 Tra cứu Lịch Xét Xử & Hòa Giải</h2>
        <p className="text-sm text-gray-500 italic mb-5">Dành cho Đương sự, Người tham gia tố tụng và Luật sư</p>
        
        {/* Thanh Search liền khối kéo dài 100% */}
        <div className="flex shadow-sm rounded-xl overflow-hidden border-2 border-gray-200 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100 transition-all w-full">
          <input 
            type="text" 
            placeholder="Nhập tên Đương sự, số thụ lý hoặc tên vụ án..." 
            className="flex-1 px-5 py-3.5 outline-none font-bold text-gray-700 text-sm md:text-base"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && tuKhoa.trim().length > 2) {
                const res = schedule.filter(i => 
  (i.approvalStatus || "approved") === "approved" && (
    (i.plaintiff && i.plaintiff.toLowerCase().includes(tuKhoa.toLowerCase())) ||
    (i.defendant && i.defendant.toLowerCase().includes(tuKhoa.toLowerCase())) ||
    (i.caseName && i.caseName.toLowerCase().includes(tuKhoa.toLowerCase()))
  )
);
                setKetQuaTraCuu(res);
              }
            }}
          />
          <button 
            onClick={() => {
               if(tuKhoa.trim().length < 2) return showToast("Vui lòng nhập ít nhất 2 ký tự!", "error");
               const res = schedule.filter(i => 
  (i.approvalStatus || "approved") === "approved" && (
    (i.plaintiff && i.plaintiff.toLowerCase().includes(tuKhoa.toLowerCase())) ||
    (i.defendant && i.defendant.toLowerCase().includes(tuKhoa.toLowerCase())) ||
    (i.caseName && i.caseName.toLowerCase().includes(tuKhoa.toLowerCase()))
  )
);
                setKetQuaTraCuu(res);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white px-8 md:px-16 py-3.5 font-black text-sm uppercase tracking-wider transition-colors whitespace-nowrap"
          >
            TÌM KIẾM
          </button>
        </div>

        {/* HIỂN THỊ KẾT QUẢ CỦA CỔNG TRA CỨU */}
        {ketQuaTraCuu !== null && (
          <div className="mt-6 border-t border-dashed border-gray-200 pt-6">
            <h3 className="font-bold text-gray-600 mb-4 text-sm">Tìm thấy <span className="text-blue-600 text-xl">{ketQuaTraCuu.length}</span> kết quả phù hợp:</h3>
            
            {ketQuaTraCuu.length === 0 ? (
              <div className="bg-orange-50 text-orange-700 p-4 rounded-xl text-center font-bold text-sm border border-orange-100">
                Không tìm thấy lịch xét xử nào khớp với từ khóa "{tuKhoa}". Vui lòng kiểm tra lại.
              </div>
            ) : (
              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                {ketQuaTraCuu.map((item, index) => (
                  <div key={index} className="bg-gray-50 border border-gray-200 rounded-xl p-4 hover:border-blue-300 transition-all shadow-sm">
                    <div className="flex justify-between items-start mb-2">
                       <span className="bg-blue-100 text-blue-800 text-[10px] font-black px-2 py-1 uppercase rounded tracking-wider">
                         {item.caseType || "Vụ việc"}
                       </span>
                       {item.datetime ? (
                         <span className="text-green-700 font-black text-xs flex items-center gap-1 bg-green-100 px-3 py-1 rounded-full">
                           ⏰ {moment(item.datetime).format("HH:mm - DD/MM/YYYY")}
                         </span>
                       ) : (
                         <span className="text-orange-600 font-bold text-xs italic">Đang chờ xếp lịch</span>
                       )}
                    </div>
                    
                    <h4 className="font-bold text-gray-800 text-base mb-3 leading-tight">{item.caseName}</h4>

                    <div className="flex flex-col gap-1 mb-4 text-[13px] text-gray-700">
  {item.plaintiff && (
    <div className="flex items-start">
      <span className="font-bold w-[70px] flex-shrink-0">NĐ/Bị hại:</span>
      <span className="uppercase">{item.plaintiff}</span>
    </div>
  )}
  {item.defendant && (
    <div className="flex items-start">
      <span className="font-bold w-[70px] flex-shrink-0">BĐ/Bị cáo:</span>
      <span className="uppercase">{item.defendant}</span>
    </div>
  )}
</div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs mt-2">
                       <div className="bg-white p-2.5 rounded-lg border border-gray-100 col-span-2">
                         <span className="text-gray-400 text-[10px] font-bold uppercase block mb-1">Thẩm phán</span>
                         <span className="font-semibold text-gray-700">{item.judge || "Chưa phân công"}</span>
                       </div>
                       <div className="bg-white p-2.5 rounded-lg border border-gray-100 col-span-2">
                         <span className="text-gray-400 text-[10px] font-bold uppercase block mb-1">Phòng xử / Chi nhánh</span>
                         <span className="font-bold text-blue-900">{item.room || "Chưa xác định"}</span>
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 2. BẢNG LỊCH XÉT XỬ MẶC ĐỊNH CHO NGƯỜI DÂN (ĐOẠN CODE CỦA NÍ) */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-4 overflow-hidden">
         <div className="flex justify-between items-center mb-4 pb-2 border-b">
           <h2 className="font-black text-blue-900 text-lg uppercase flex items-center gap-2">
             <span className="text-2xl">📅</span> Danh sách vụ án xét xử
           </h2>
           
           {/* BỘ LỌC TÌM KIẾM CHO NGƯỜI DÂN */}
           <div className="flex gap-2">
              <input type="text" placeholder="Tìm tên đương sự..." onChange={e => setSearchQuery(e.target.value)} className="border border-gray-300 rounded-md px-3 py-1.5 text-xs outline-none focus:border-blue-500 min-w-[150px]" />
           </div>
         </div>

           {/* BẢNG HIỂN THỊ DỮ LIỆU ÁN */}
           <div className="overflow-x-auto bg-gray-50/50 rounded-lg custom-scrollbar">
              <table className="w-full border-collapse table-fixed min-w-[900px] border border-gray-300 text-[11px]">
                <thead className="bg-gray-100 text-[11px] font-black uppercase text-gray-500 border-b border-gray-200">
                  <tr>
                    <th className="px-2 py-2 border border-gray-300 w-[15%] text-center">Thời gian</th>
                    <th className="px-2 py-2 border border-gray-300 w-[45%] text-left">Nội dung Vụ án</th>
                    <th className="px-2 py-2 border border-gray-300 w-[20%] text-left">Hội đồng Xét xử</th>
                    <th className="px-2 py-2 border border-gray-300 w-[20%] text-center">Phòng / Tình trạng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
        {processedSchedule.map((item, index) => {
          const isRowUrgent = item.status === 'pending' && isUrgent(item.datetime);
          const isForgotten = item.status === 'pending' && 
                              moment(item.datetime).isBefore(moment().subtract(4, 'hours'));
          const overduePublish = isOverduePublish(item);
          const effective = isEffective(item);

          let rowBgClass = isForgotten ? "bg-orange-50 animate-pulse" : 
                           isRowUrgent ? "bg-red-50 hover:bg-red-100" : 
                           index % 2 === 0 ? "bg-white hover:bg-blue-50/30" : "bg-slate-50 hover:bg-blue-50/30";
          
          return (
            <tr key={item.id} className={`transition-all ${rowBgClass}`}>
                          {/* CỘT 1: THỜI GIAN */}
                          <td className="px-2 py-2 border border-gray-300 text-center">
                            <div className="font-bold text-[12px] text-gray-900">{item.datetime ? moment(item.datetime).format("DD/MM/YYYY") : "---"}</div>
                            <div className={`font-black mt-0.5 text-[11px] ${isRowUrgent ? 'text-red-600 animate-pulse' : 'text-blue-600'}`}>
                               🕒 {item.datetime ? moment(item.datetime).format("HH:mm") : "---"}
                            </div>
                          </td>

                          {/* CỘT 2: NỘI DUNG VỤ ÁN */}
                          <td className="px-2 py-2 border border-gray-300 text-left">
                            <div className="font-bold uppercase text-blue-900 text-[12px] mb-1.5 leading-tight line-clamp-2">
                              {item.caseName || "Vụ án chưa có tên"}
                            </div>
                            <div className="text-gray-500 font-bold text-[11px]">
                               {item.caseType?.includes("Hình sự") ? (
  <div className="space-y-1">
    <p><span className="text-red-600 uppercase text-[9px]">Bị cáo:</span> <span className="font-bold text-gray-800">{item.defendant || "---"}</span></p>
    <p><span className="text-gray-500 uppercase text-[9px]">Bị hại / NLQ:</span> <span className="font-bold text-gray-800">{item.plaintiff || "---"}</span></p>
  </div>
) : (item.caseType?.includes("xử lý hành chính") || item.caseType?.includes("Cai nghiện") || item.caseType === "cainghien" || item.caseType?.includes("Hành chính")) ? (
  <div className="flex gap-4">
    <p><span className="text-teal-600 uppercase text-[9px]">CQ ĐN:</span> <span className="font-bold text-gray-800">{item.plaintiff || "---"}</span></p>
    <p><span className="text-teal-600 uppercase text-[9px]">Người bị ĐN:</span> <span className="font-bold text-gray-800">{item.defendant || "---"}</span></p>
  </div>
) : (
  <div className="flex gap-4">
    <p><span className="text-gray-500 uppercase text-[9px]">NĐ:</span> <span className="font-bold text-gray-800">{item.plaintiff || "---"}</span></p>
    <p><span className="text-gray-500 uppercase text-[9px]">BĐ:</span> <span className="font-bold text-gray-800">{item.defendant || "---"}</span></p>
  </div>
)}
                            </div>
                          </td>

                          {/* CỘT 3: HỘI ĐỒNG XÉT XỬ */}
                          <td className="px-2 py-2 border border-gray-300 text-left space-y-1">
                            <div className="flex items-center gap-1"><span className="text-red-600 font-bold text-[10px]">TP:</span> <span className="text-[11px] font-bold text-gray-800 uppercase">{item.judge || "---"}</span></div>
                            <div className="flex items-center gap-1"><span className="text-gray-500 font-bold text-[10px]">TK:</span> <span className="text-[11px] font-bold text-gray-800">{item.clerk || "---"}</span></div>
                            <div className="flex items-center gap-1"><span className="text-red-400 font-bold text-[10px]">KSV:</span> <span className="text-[11px] font-bold text-red-700">{item.prosecutor || "---"}</span></div>
                          </td>

                          {/* CỘT 4: PHÒNG / TÌNH TRẠNG */}
                          <td className="px-2 py-2 border border-gray-300 text-center">
                            <div className="font-black text-gray-800 uppercase text-[11px] mb-1.5">{item.room || "---"}</div>
                            {isRowUrgent ? (
                              <span className="bg-red-600 text-white text-[9px] px-2 py-1 rounded font-black uppercase animate-pulse shadow-sm">SẮP XỬ</span>
                            ) : (
                              <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded font-black text-[9px] uppercase">Đã lên lịch</span>
                            )}
                          </td>
                        </tr>
                      );
                  })}
                </tbody>
              </table>
              
              {processedSchedule.filter(i => i.status !== 'completed' && i.status !== 'suspended').length === 0 && (
                 <div className="text-center py-10 text-gray-400 font-bold italic">Hiện chưa có lịch xét xử nào sắp diễn ra</div>
              )}
           </div>
        </div>
      </div>
      {/* ============================================================== */}
      {/* 3. NÚT CHATBOT HOẠT HỌA FLOATING BÊN GÓC PHẢI MÀN HÌNH         */}
      {/* ============================================================== */}
      <div className="fixed bottom-6 right-6 z-[300]">
        {!showChatModal ? (
          <button
            onClick={() => setShowChatModal(true)}
            className="bg-blue-700 hover:bg-blue-800 text-white p-3 md:p-4 rounded-full shadow-2xl transition-all duration-300 transform hover:scale-110 flex items-center gap-2 border-2 border-yellow-400 group"
            title="Trợ lý AI Tra Cứu Lịch"
          >
            {/* THAY ICON ROBOT BẰNG HÌNH ẢNH */}
            <img 
              src="/ai-avatar.png" 
              alt="AI Assistant" 
              className="w-8 h-8 md:w-10 md:h-10 rounded-full object-cover border-2 border-white shadow-sm animate-bounce"
            />
            <span className="font-black text-xs uppercase tracking-wider hidden md:inline pr-1">Tra Cứu</span>
          </button>
        ) : (
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-300 w-[350px] md:w-[400px] h-[500px] flex flex-col overflow-hidden animate-fadeIn">
            {/* Header Khung Chat */}
            <div className="bg-blue-900 text-white p-4 flex justify-between items-center shrink-0 border-b-2 border-yellow-500">
              <div className="flex items-center gap-3">
                {/* THAY ICON ROBOT BẰNG HÌNH ẢNH Ở HEADER */}
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-md overflow-hidden border-2 border-yellow-400 shrink-0">
                  <img src="/ai-avatar.png" alt="AI" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h4 className="font-black text-xs uppercase tracking-wider text-yellow-300">Chuyên viên AI Tòa án</h4>
                  <p className="text-[10px] text-blue-200 flex items-center gap-1 mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse shadow-[0_0_5px_#4ade80]"></span> Sẵn sàng hỗ trợ
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowChatModal(false)}
                className="text-gray-300 hover:text-white font-black text-lg px-2 hover:scale-110 transition-transform"
              >
                ✕
              </button>
            </div>

            {/* Thân Khung Chat (Đoạn hội thoại) */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50 text-xs custom-scrollbar">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start items-end gap-2'}`}
                >
                  {/* THÊM AVATAR NHỎ KẾ BÊN TIN NHẮN CỦA AI */}
                  {msg.sender === 'bot' && (
                    <img src="/ai-avatar.png" alt="AI" className="w-6 h-6 rounded-full object-cover border border-gray-200 shadow-sm mb-1 shrink-0" />
                  )}
                  <div
                    className={`max-w-[80%] p-3 rounded-2xl shadow-sm leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-blue-600 text-white rounded-br-none font-medium shadow-blue-500/20'
                        : 'bg-white text-gray-800 border border-gray-200 rounded-bl-none font-medium'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {isChatLoading && (
                <div className="flex justify-start items-end gap-2">
                  <img src="/ai-avatar.png" alt="AI" className="w-6 h-6 rounded-full object-cover border border-gray-200 shadow-sm mb-1 shrink-0" />
                  <div className="bg-white border border-gray-200 p-3 rounded-2xl rounded-bl-none text-blue-600 font-bold italic flex items-center gap-2 shadow-sm">
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    <span className="ml-1 text-[11px] text-gray-500">Đang tra cứu dữ liệu...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Ô Nhập Tin Nhắn */}
            <div className="p-3 bg-white border-t border-gray-200 flex gap-2 shrink-0">
              <input
                type="text"
                placeholder="Hỏi thông tin đương sự, số thụ lý..."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-bold text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all shadow-inner"
              />
              <button
                onClick={handleSendMessage}
                disabled={isChatLoading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-black px-4 py-2 rounded-xl text-xs uppercase transition-all shadow-md shrink-0 active:scale-95 flex items-center gap-1"
              >
                <span>Gửi</span>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
  }
  const thongKeLoaiAn = schedule.reduce((acc, item) => {
    if (item.judge && item.judge !== "---" && item.judge !== "") {
      // Lấy ngày phân án (ưu tiên ngày tạo, nếu không có lấy ngày cập nhật)
      const itemMonth = moment(item.createdAt || item.updatedAt || new Date()).format('YYYY-MM');
      
      // Chỉ đếm những vụ nằm trong tháng được chọn (hoặc nếu chọn 'all' thì đếm hết)
      if (statMonth === "all" || itemMonth === statMonth) {
        let loai = item.caseType || 'Chưa xác định';
        
        // ⚡ GOM NHÓM TÊN ÁN TẠI ĐÂY ⚡
        if (
          loai === "cainghien" || 
          loai === "CAINGHIEN" || 
          loai === "Cai nghiện" || 
          loai === "ADBPXLHC"
        ) {
          loai = "Áp dụng biện pháp xử lý hành chính"; // Ép về đúng cái tên chuẩn trong danhSachCacLoaiAn
        }

        acc[loai] = (acc[loai] || 0) + 1;
        acc.tongSo = (acc.tongSo || 0) + 1;
      }
    }
    return acc;
  }, { tongSo: 0 });

  const danhSachCacLoaiAn = ["Hình sự", "Dân sự", "Hành chính", "Hôn nhân & GĐ", "Kinh tế", "Lao động", "Áp dụng biện pháp xử lý hành chính"];
  const myCases = useMemo(() => schedule.filter(item => 
    item.judge === userFullName || item.clerk === userFullName || item.createdBy === user?.email
  ), [schedule, userFullName, user?.email]);

  const myPendingCases = useMemo(() => myCases.filter(item => item.status === 'pending' || !item.datetime), [myCases]);
  
  const myUpcomingTrials = useMemo(() => myCases.filter(item => item.datetime && item.status !== 'completed' && item.status !== 'done')
                                  .sort((a, b) => new Date(a.datetime) - new Date(b.datetime))
                                  .slice(0, 5), [myCases]);
  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-blue-950 font-sans">
      <div className="relative mb-8">
        <div className="absolute inset-0 bg-blue-500 rounded-full blur-2xl opacity-20 animate-pulse"></div>
        <img 
          src="/lgtoaan1.png" 
          alt="Loading..." 
          className="w-24 h-24 relative z-10 animate-bounce" 
          style={{ animationDuration: '2s' }}
        />
      </div>

      <div className="text-center">
        <h2 className="text-white font-black text-xl uppercase tracking-[0.3em] mb-2 animate-pulse">
          Hệ Thống Đang Khởi Chạy
        </h2>
        <div className="w-48 h-1 bg-white/10 rounded-full mx-auto overflow-hidden">
          <div className="h-full bg-blue-500 animate-loading-bar"></div>
        </div>
        <p className="text-blue-400 text-[10px] font-bold mt-4 uppercase tracking-widest opacity-60">
          Vui lòng đợi trong giây lát...
        </p>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes loading-bar {
          0% { width: 0%; transform: translateX(-100%); }
          50% { width: 100%; transform: translateX(0); }
          100% { width: 0%; transform: translateX(100%); }
        }
        .animate-loading-bar {
          animation: loading-bar 2s infinite ease-in-out;
        }
      `}} />
    </div>
  );

  const isScanningQR = typeof window !== 'undefined' && window.location.search.includes('mode=tv');
  // =========================================================
  // 🛡️ MA TRẬN PHÂN QUYỀN (ROLE-BASED ACCESS CONTROL)
  // =========================================================
  const isChanHan = userRoles.includes("chanhan");
  const isThamPhan = userRoles.includes("tham_phan");
  const isThuKy = userRoles.includes("thu_ky");

  // Định nghĩa các nút thắt hành động
  const canEditSchedule = isAdmin || isChanHan || isThuKy; // Quản lý lịch
  const canAssignCases = isAdmin || isChanHan || isThuKy; // Cho phép Thư ký, Chánh án, Admin thấy tab Phân án
  const canManagePortal = isAdmin || isChanHan; // Đăng tin tức, văn bản pháp luật
  const canManageUsers = isAdmin; // Phân quyền cán bộ, cấu hình hệ thống
  const canViewReports = isAdmin || isChanHan || isThamPhan || isThuKy; // Xem thống kê
 // Quyền duyệt Lịch công tác (Admin, Chánh án, Chánh văn phòng)
const canApproveWork =
  isAdmin ||
  isChanHan ||
  userRole === 'chanhvanphong' ||
  ['ttsthe@thamphan.vn'].includes((user?.email || '').toLowerCase());
  
  const canEdit = canEditSchedule; // Khai báo thêm dòng này để tránh lỗi canEdit is not defined
  // =========================================================
  // HÀM TÍNH TOÁN THỐNG KÊ ÁN ĐÃ PHÂN CÔNG

  return (
    <div className="min-h-screen bg-gray-100 flex font-sans antialiased tracking-tight relative">
      {/* ========================================================= */}
      {/* 🌐 NỀN CHÌM CÔNG NGHỆ CHUYỂN ĐỔI SỐ (BẢN XUYÊN KÍNH MỜ) */}
      {/* ========================================================= */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-gradient-to-br from-[#eef3fa] via-[#f4f7fc] to-[#e6eef8]">
        {/* 1. Lưới tọa độ công nghệ */}
        <div
          className="absolute inset-0 opacity-[0.65]"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(30, 58, 138, 0.065) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(30, 58, 138, 0.065) 1px, transparent 1px)
            `,
            backgroundSize: "34px 34px",
          }}
        />

        {/* 2. Ma trận chấm số */}
        <div
          className="absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage: "radial-gradient(rgba(30, 64, 175, 0.2) 1px, transparent 1px)",
            backgroundSize: "17px 17px",
          }}
        />

        {/* 3. Quầng sáng công nghệ mờ */}
        <div className="absolute top-16 -right-20 w-[520px] h-[520px] rounded-full bg-blue-500/[0.11] blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 w-[480px] h-[480px] rounded-full bg-indigo-500/[0.08] blur-3xl" />
        <div className="absolute bottom-10 right-1/4 w-[360px] h-[360px] rounded-full bg-red-500/[0.05] blur-3xl" />

        {/* 4. Cụm Radar & Mạch PCB (Đặt dưới Header đỏ ở top-20 để không bị che) */}
        <svg
          className="absolute top-20 right-0 w-[640px] h-[640px] text-blue-900 opacity-[0.18]"
          viewBox="0 0 600 600"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="470" cy="140" r="220" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 8" />
          <circle cx="470" cy="140" r="155" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="470" cy="140" r="90" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 5" />

          <path d="M600 95 H485 L435 145 H310 L270 185 H150" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M600 185 H505 L455 235 H350 L315 270 H210" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M600 280 H470 L420 330 H320" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M470 0 V75 L430 115" stroke="currentColor" strokeWidth="1.4" />

          <circle cx="150" cy="185" r="5" fill="currentColor" />
          <circle cx="210" cy="270" r="4.5" fill="currentColor" />
          <circle cx="320" cy="330" r="4.5" fill="currentColor" />
          <circle cx="435" cy="145" r="4" stroke="currentColor" strokeWidth="1.8" fill="#fff" />
          <circle cx="455" cy="235" r="4" stroke="currentColor" strokeWidth="1.8" fill="#fff" />
          <polygon points="470,92 512,116 512,164 470,188 428,164 428,116" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        {/* 5. Mạng lưới kết nối số ở CHÍNH GIỮA (Xuyên mờ qua các ô lớn) */}
        <svg
          className="absolute top-1/2 left-[55%] -translate-x-1/2 -translate-y-1/2 w-[920px] h-[560px] text-blue-800 opacity-[0.13]"
          viewBox="0 0 920 560"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M80 280 L230 150 L430 210 L620 120 L820 240 L670 390 L460 350 L250 430 Z" stroke="currentColor" strokeWidth="1.4" />
          <path d="M230 150 L250 430 M430 210 L460 350 M620 120 L670 390 M230 150 L460 350 M430 210 L670 390" stroke="currentColor" strokeWidth="1" strokeDasharray="5 6" />
          <circle cx="80" cy="280" r="5" fill="currentColor" />
          <circle cx="230" cy="150" r="6" fill="currentColor" />
          <circle cx="430" cy="210" r="7" stroke="currentColor" strokeWidth="2" fill="#fff" />
          <circle cx="620" cy="120" r="5.5" fill="currentColor" />
          <circle cx="820" cy="240" r="5" fill="currentColor" />
          <circle cx="670" cy="390" r="6" stroke="currentColor" strokeWidth="2" fill="#fff" />
          <circle cx="460" cy="350" r="5.5" fill="currentColor" />
          <circle cx="250" cy="430" r="5" fill="currentColor" />
          <polygon points="430,165 469,187 469,232 430,255 391,232 391,187" stroke="currentColor" strokeWidth="1.2" />
        </svg>

        {/* 6. Cụm mạch PCB góc dưới trái (Dịch ra left-48 để không bị Sidebar che kín) */}
        <svg
          className="absolute bottom-0 left-48 w-[580px] h-[460px] text-slate-800 opacity-[0.15]"
          viewBox="0 0 580 460"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M0 390 H150 L205 335 H340 L390 285 H490" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M0 320 H115 L165 270 H265 L305 230" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M0 440 H230 L275 395 H410" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="490" cy="285" r="5" fill="currentColor" />
          <circle cx="305" cy="230" r="4.5" fill="currentColor" />
          <circle cx="410" cy="395" r="4.5" fill="currentColor" />
          <circle cx="205" cy="335" r="4" stroke="currentColor" strokeWidth="1.8" fill="#fff" />
          <polygon points="130,200 168,222 168,266 130,288 92,266 92,222" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </div>
      <datalist id="judges-list">{judgesList.map((name, i) => <option key={i} value={name} />)}</datalist>
      <datalist id="clerks-list">{clerksList.map((name, i) => <option key={i} value={name} />)}</datalist>
      <datalist id="prosecutors-list">{prosecutorsList.map((name, i) => <option key={i} value={name} />)}</datalist>

      <style dangerouslySetInnerHTML={{__html: `
        .rbc-event { background-color: rgba(59, 130, 246, 0.15) !important; backdrop-filter: blur(4px) !important; -webkit-backdrop-filter: blur(4px) !important; border: 1px solid rgba(59, 130, 246, 0.4) !important; border-radius: 6px !important; padding: 3px 6px !important; font-size: 11px !important; font-weight: 700 !important; color: #1e3a8a !important; box-shadow: 0 2px 4px rgba(0,0,0,0.05) !important; transition: all 0.2s ease-in-out; }
        .rbc-event:hover { background-color: rgba(59, 130, 246, 0.25) !important; }
        .rbc-event.rbc-selected { background-color: #1e3a8a !important; color: #ffffff !important; box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #1e3a8a !important; z-index: 10 !important; }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
        @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@100;300;400;700&display=swap');

        body {
          font-family: 'Be Vietnam Pro', sans-serif !important;
        }

        .font-thin-strong {
          font-weight: 100;
          text-transform: uppercase;
          letter-spacing: 0.2em; 
          color: #1e293b;
        }

        .btn-delete-thin {
          transition: all 0.3s ease;
          border: 1px solid transparent;
          color: #94a3b8;
        }

        .btn-delete-thin:hover {
          color: #ef4444;
          background: #fef2f2;
          border-radius: 99px;
        }

        /* ✨ HIỆU ỨNG KÍNH MỜ XUYÊN NỀN CÔNG NGHỆ */
        main .bg-white.rounded-2xl,
        main .bg-white.rounded-3xl,
        main .bg-white.rounded-xl {
          background-color: rgba(255, 255, 255, 0.72) !important;
          backdrop-filter: blur(6px) !important;
          -webkit-backdrop-filter: blur(6px) !important;
        }

        main [class*="bg-[#FAF8F6]"] {
          background-color: rgba(250, 248, 246, 0.58) !important;
          backdrop-filter: blur(4px) !important;
          -webkit-backdrop-filter: blur(4px) !important;
        }

        /* Giữ nguyên nền trắng đặc cho các cửa sổ Modal bật lên */
        main .fixed .bg-white,
        .fixed .bg-white {
          background-color: #ffffff !important;
        }
      `}} />

      <aside
        // 💡 Giữ nguyên nền trong mờ (Glassmorphism) và vị trí fixed z-20 của Ní
        className={`bg-white/80 backdrop-blur-md border-r border-slate-200 text-slate-700 flex flex-col h-screen fixed z-20 overflow-y-auto transition-all duration-300 ease-in-out ${
          user ? 'xl:flex' : 'hidden'
        } ${isCollapsed ? 'w-[70px]' : 'w-64'}`}
        style={{ fontFamily: "'Be Vietnam Pro', sans-serif", boxShadow: '2px 0 20px rgba(0,0,0,0.05)' }}
      >
        {/* ======================================= */}
        {/* LOGO & NÚT THU GỌN */}
        {/* ======================================= */}
        <div className="flex items-center justify-between h-24 px-4 border-b border-red-800 bg-red-700 sticky top-0 z-30 shrink-0">
          {!isCollapsed && (
            <div className="flex items-center gap-3 overflow-hidden">
              <img src="/lgtoaan1.png" alt="Logo" className="w-10 h-10 flex-shrink-0 drop-shadow-md" />
              <div className="flex flex-col">
                <span className="font-bold text-yellow-100 text-[11px] uppercase tracking-widest">Tòa Án Nhân Dân</span>
                <span className="font-black text-yellow-400 text-[13px] uppercase tracking-wider truncate">KV9-Cần Thơ</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={`p-2 hover:bg-red-800 rounded-lg text-red-100 transition-colors flex-shrink-0 ${isCollapsed ? 'mx-auto' : ''}`}
            title={isCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
          >
            {isCollapsed ? (
              <img src="/lgtoaan1.png" alt="Logo" className="w-8 h-8 drop-shadow-md hover:scale-110 transition-transform" />
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* ======================================= */}
        {/* DANH SÁCH MENU PHÂN KHU VỰC RÕ RÀNG */}
        {/* ======================================= */}
        <div className="p-3 space-y-4 mt-1 flex-1">

          {/* NHÓM 1: ĐIỀU HÀNH */}
          <div>
            {!isCollapsed ? (
              <div className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                Điều hành
              </div>
            ) : (
              <div className="border-t border-slate-200/70 my-2" />
            )}
            <div className="space-y-1">
              {/* TRANG CHỦ PORTAL */}
              <div
                onClick={() => setViewMode("portal")}
                title="Trang chủ Portal"
                className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'portal' ? 'bg-slate-100 text-slate-900 font-extrabold border-l-4 border-slate-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-semibold'}`}
              >
                <span className="text-[17px]">🏠</span>
                {!isCollapsed && <span className="ml-3 text-[13.5px]">Trang chủ Portal</span>}
              </div>

              {/* LỊCH CÔNG TÁC TUẦN & LỊCH THÁNG */}
              {(!isPublicView || userRole === 'thuky' || userRole === 'admin' || userRole === 'chanhan' || canApproveWork) && (
                <>
                  <div
                    onClick={() => { setActiveTab("work_schedule"); setWorkViewMode("list"); setViewMode("app"); }}
                    title="Lịch công tác tuần"
                    className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'work_schedule' && workViewMode === 'list' ? 'bg-red-50 text-red-800 font-extrabold border-l-4 border-red-700' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                  >
                    <span className="text-[17px]">🗓️</span>
                    {!isCollapsed && <span className="ml-3 text-[13.5px]">Lịch công tác</span>}
                  </div>

                  <div
                    onClick={() => { setActiveTab("work_schedule"); setWorkViewMode("month"); setViewMode("app"); }}
                    title="Lịch tháng"
                    className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'work_schedule' && workViewMode === 'month' ? 'bg-red-50 text-red-800 font-extrabold border-l-4 border-red-700' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                  >
                    <span className="text-[17px]">📆</span>
                    {!isCollapsed && <span className="ml-3 text-[13.5px]">Lịch tháng</span>}
                  </div>
                </>
              )}

              {/* QUẢN LÝ CÔNG VIỆC */}
              {(!isPublicView || userRole === 'thuky' || userRole === 'admin' || userRole === 'chanhan') && (
                <div
                  onClick={() => { setActiveTab("tasks"); setViewMode("app"); }}
                  title="Quản lý công việc"
                  className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'tasks' ? 'bg-blue-50 text-blue-800 font-extrabold border-l-4 border-blue-600' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                >
                  <span className="text-[17px]">📋</span>
                  {!isCollapsed && <span className="ml-3 text-[13.5px]">Quản lý công việc</span>}
                </div>
                
              )}
              {(!isPublicView || userRole === 'thuky' || userRole === 'admin' || userRole === 'chanhan') && (
                <div
                  onClick={() => { setActiveTab("tiepdan"); setViewMode("app"); }}
                  title="Quét CCCD tiếp dân"
                  className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'tiepdan' ? 'bg-blue-50 text-blue-800 font-extrabold border-l-4 border-blue-600' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                >
                  <span className="text-[17px]">🪪</span>
                  {!isCollapsed && <span className="ml-3 text-[13.5px]">Quét CCCD tiếp dân</span>}
                </div>
              )}
            </div>
          </div>

          {/* NHÓM 2: XÉT XỬ */}
          <div className="pt-3 border-t border-slate-200/70">
            {!isCollapsed && (
              <div className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                Xét xử
              </div>
            )}
            <div className="space-y-1">
              {/* LỊCH XÉT XỬ */}
              <div
                onClick={() => { setActiveTab("trial"); setViewMode("app"); }}
                title="Lịch xét xử"
                className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'trial' ? 'bg-blue-50 text-blue-800 font-extrabold border-l-4 border-blue-600' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
              >
                <span className="text-[17px]">📅</span>
                {!isCollapsed && <span className="ml-3 text-[13.5px]">Lịch xét xử</span>}
              </div>

              {/* HỘI THẨM NHÂN DÂN (MỞ MODAL LỊCH THÁNG) */}
              <div
                onClick={() => setHtndModalOpen(true)}
                title="Lịch Hội thẩm nhân dân"
                className="flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold"
              >
                <span className="text-[17px]">👥</span>
                {!isCollapsed && <span className="ml-3 text-[13.5px]">Hội thẩm nhân dân</span>}
              </div>

              {/* PHÂN ÁN TỰ ĐỘNG */}
              {canAssignCases && (
                <div
                  onClick={() => { setActiveTab("nhap_an"); setViewMode("app"); }}
                  title="Phân án tự động"
                  className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'nhap_an' ? 'bg-indigo-50 text-indigo-800 font-extrabold border-l-4 border-indigo-600' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                >
                  <span className="text-[17px]">🔄</span>
                  {!isCollapsed && <span className="ml-3 text-[13.5px]">Phân án tự động</span>}
                </div>
              )}

              {/* GIÁM SÁT PHÂN ÁN */}
              {(!isPublicView || userRole === 'thuky' || userRole === 'admin' || userRole === 'chanhan') && (
                <div
                  onClick={() => { setActiveTab("giam_sat"); setViewMode("app"); }}
                  title="Giám sát phân án"
                  className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'giam_sat' ? 'bg-amber-50 text-amber-800 font-extrabold border-l-4 border-amber-500' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                >
                  <span className="text-[17px]">📝</span>
                  {!isCollapsed && <span className="ml-3 text-[13.5px]">Giám sát phân án</span>}
                </div>
              )}

              {/* LỊCH THẨM ĐỊNH */}
              {(!isPublicView || userRole === 'thuky' || userRole === 'admin' || userRole === 'chanhan') && (
                <div
                  onClick={() => { setActiveTab("inspection"); setViewMode("app"); }}
                  title="Lịch thẩm định"
                  className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'inspection' ? 'bg-teal-50 text-teal-800 font-extrabold border-l-4 border-teal-600' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                >
                  <span className="text-[17px]">🌍</span>
                  {!isCollapsed && <span className="ml-3 text-[13.5px]">Lịch thẩm định</span>}
                </div>
              )}
            </div>
          </div>

          {/* NHÓM 3: VĂN BẢN & BÁO CÁO */}
          {(!isPublicView || userRole === 'thuky' || userRole === 'admin' || userRole === 'chanhan' || canApproveWork) && (
            <div className="pt-3 border-t border-slate-200/70">
              {!isCollapsed && (
                <div className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                  Văn bản & Báo cáo
                </div>
              )}
              <div className="space-y-1">
                {/* XUẤT LỊCH TUẦN */}
                <div
                  onClick={() => { setActiveTab("work_schedule"); setWorkPreviewOpen(true); setViewMode("app"); }}
                  title="Xuất lịch tuần"
                  className="flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold"
                >
                  <span className="text-[17px]">🖨️</span>
                  {!isCollapsed && <span className="ml-3 text-[13.5px]">Xuất lịch tuần</span>}
                </div>

                {/* BÁO CÁO THỐNG KÊ */}
                {(!isPublicView || userRole === 'thuky' || userRole === 'admin' || userRole === 'chanhan') && (
                  <div
                    onClick={() => { setActiveTab("report"); setViewMode("app"); }}
                    title="Báo cáo thống kê"
                    className={`flex items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'report' ? 'bg-blue-50 text-blue-800 font-extrabold border-l-4 border-blue-600' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950 font-semibold'}`}
                  >
                    <span className="text-[17px]">📊</span>
                    {!isCollapsed && <span className="ml-3 text-[13.5px]">Báo cáo thống kê</span>}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* NHÓM 4: HỆ THỐNG (QUẢN TRỊ) */}
          {canManageUsers && !isPublicView && (
            <div className="pt-3 border-t border-slate-200/70">
              {!isCollapsed && (
                <div className="px-3 mb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                  Hệ thống
                </div>
              )}
              <div
                onClick={() => !isCollapsed && setIsSystemMenuOpen(!isSystemMenuOpen)}
                title="Cấu hình chung"
                className="flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-semibold transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="text-[17px]">⚙️</span>
                  {!isCollapsed && <span className="text-[13px] font-bold">Cấu hình chung</span>}
                </div>
                {!isCollapsed && (
                  <span className="text-[10px] text-slate-400">{isSystemMenuOpen ? "▼" : "▶"}</span>
                )}
              </div>

              {isSystemMenuOpen && !isCollapsed && (
                <div className="pl-9 mt-1 space-y-1">
                  <div
                    onClick={() => { setActiveTab("roles"); setViewMode("app"); }}
                    className={`px-3 py-2 rounded-md text-[13px] cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'roles' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-700'}`}
                  >
                    Phân Quyền
                  </div>
                  <div
                    onClick={() => { setActiveTab("config_judges"); setViewMode("app"); }}
                    className={`px-3 py-2 rounded-md text-[13px] cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'config_judges' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-700'}`}
                  >
                    Thẩm phán
                  </div>
                  <div
                    onClick={() => { setActiveTab("logs"); setViewMode("app"); }}
                    className={`px-3 py-2 rounded-md text-[13px] cursor-pointer transition-colors ${viewMode === 'app' && activeTab === 'logs' ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-700'}`}
                  >
                    Nhật ký thao tác
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* KHU VỰC THÔNG TIN TÀI KHOẢN & ĐĂNG XUẤT (DƯỚI CÙNG MENU) */}
        {/* ========================================================= */}
        {user && (
          <div className="p-3 border-t border-gray-200 mt-auto bg-gray-50/50 shrink-0">
            <div className={`flex items-center ${isCollapsed ? 'justify-center mb-2' : 'gap-2.5 mb-2.5'}`}>
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                {userFullName ? userFullName.charAt(0).toUpperCase() : user?.email?.charAt(0).toUpperCase() || "U"}
              </div>
              {!isCollapsed && (
                <div className="overflow-hidden flex-1">
                  <p className="text-[13px] font-semibold text-gray-700 truncate leading-tight" title={userFullName || "Cán bộ Tòa án"}>
                    {userFullName || "Cán bộ Tòa án"}
                  </p>
                  <p className="text-[11px] text-gray-500 truncate mt-0.5" title={user.email}>
                    {user.email}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (window.confirm("👋 Bạn có chắc chắn muốn đăng xuất khỏi hệ thống?")) {
                  signOut(auth).then(() => {
                    showToast("Đã đăng xuất thành công!", "success");
                    setIsPublicView(true);
                  }).catch((error) => {
                    showToast("Lỗi đăng xuất: " + error.message, "error");
                  });
                }
              }}
              title="Đăng xuất"
              className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[12px] font-medium text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 hover:text-red-700 rounded transition-all duration-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5 shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
              </svg>
              {!isCollapsed && <span>Đăng xuất</span>}
            </button>
          </div>
        )}
      </aside>

      <main className={`${user ? (isCollapsed ? 'xl:ml-[70px]' : 'xl:ml-64') : ''} transition-all duration-300 ease-in-out flex flex-col h-screen relative z-10 flex-1 w-full overflow-hidden bg-transparent`}>
        
        {/* ============================================================== */}
        {/* 1. HEADER (Đứng im cứng ngắc bằng flex-shrink-0) */}
        {/* ============================================================== */}
        <header className="flex-shrink-0 bg-red-700 h-24 shadow-md flex items-center justify-between px-4 md:px-8 xl:px-12 border-b border-red-800 w-full z-30 relative">
          <div className="flex-1 flex justify-start items-center gap-2">
            {!user ? (
              <button onClick={() => setShowLoginModal(true)} className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 text-[10px] md:text-xs font-black uppercase shadow-md rounded-lg transition-all">
                🔑 Đăng nhập Cán bộ
              </button>
            ) : (
              <div className="flex xl:hidden gap-2">
                <button onClick={() => setShowPwdModal(true)} className="bg-white/20 hover:bg-white/30 text-white px-3 py-2 text-[10px] font-black uppercase shadow-sm border border-white/30 rounded-md backdrop-blur-sm transition-all">🔑 MK</button>
                <button onClick={handleLogout} className="bg-black/20 hover:bg-black/30 text-white border border-black/30 px-3 py-2 text-[10px] font-black uppercase shadow-sm rounded-md backdrop-blur-sm transition-all">🚪 THOÁT</button>
              </div>
            )}
            {!user && viewMode !== 'portal' && (
               <button onClick={() => setViewMode('portal')} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 text-[10px] md:text-xs font-black uppercase shadow-md rounded-lg transition-all ml-1">
                 🏠 TRANG CHỦ
               </button>
            )}
          </div>

          <div className="flex-[2] text-center px-2 flex justify-center">
            <h1 className="font-black text-[14px] sm:text-[16px] md:text-xl xl:text-2xl uppercase text-yellow-300 truncate tracking-widest drop-shadow-md">
              HỆ THỐNG QUẢN LÝ LỊCH TRỰC TUYẾN
            </h1>
          </div>

          <div className="flex-1 flex items-center justify-end gap-3">
            
            {/* BƯỚC 4: GẮN CHUÔNG VÀO ĐÂY NÈ NÍ! */}
            {user && <NotificationBell currentUser={user} />}

            <div className="bg-yellow-400 text-red-800 px-3 py-2 md:px-6 md:py-3 font-black text-[10px] md:text-sm border border-yellow-500 uppercase tracking-widest text-center w-max rounded-lg shadow-md">
              Cần Thơ: {moment().format("DD/MM/YYYY")}
            </div>
            
          </div>
        </header>

        {/* ============================================================== */}
        {/* 2. DẢI BÁO CÁO CỐ ĐỊNH (ÉP 1 DÒNG TUYỆT ĐỐI - TRƯỢT NGANG NẾU HẸP) */}
        {/* ============================================================== */}
        {viewMode !== "portal" && activeTab === "trial" && (
          <div className="flex-shrink-0 w-full z-20 relative px-4 md:px-8 xl:px-12 pt-4 pb-2 bg-slate-50">
            {/* 💡 Flexbox trượt ngang: Ẩn thanh cuộn nhưng vẫn cho vuốt mượt mà */}
            <div className="flex flex-row gap-3 w-full overflow-x-auto hide-scrollbar pb-1">
              
              {/* min-w-[120px] giúp các thẻ không bị bóp méo quá đà khi màn hình nhỏ */}
              <div onClick={() => handleStatCardClick('pending')} className="flex-1 min-w-[120px] bg-white hover:bg-blue-50 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-gray-200 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-wider whitespace-nowrap">Chờ xử</span>
                  <span className="text-blue-500 text-sm">⏳</span>
                </div>
                <p className="text-xl font-black text-blue-600">{pendingCases.length}</p>
              </div>

              <div onClick={() => handleStatCardClick('urgent')} className="flex-1 min-w-[120px] bg-red-50 hover:bg-red-100 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-red-100 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-red-700 uppercase tracking-wider whitespace-nowrap">Sắp xử</span>
                  <span className="text-red-500 text-sm">🔥</span>
                </div>
                <p className={`text-xl font-black text-red-600 ${urgentCount > 0 ? 'animate-pulse' : ''}`}>{urgentCount}</p>
              </div>

              <div onClick={() => handleStatCardClick('suspended')} className="flex-1 min-w-[120px] bg-amber-50 hover:bg-amber-100 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-amber-100 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider whitespace-nowrap">Tạm ngừng</span>
                  <span className="text-amber-500 text-sm">⏸️</span>
                </div>
                <p className="text-xl font-black text-amber-600">{danhSachAnNamNay.filter(i => i.status === 'suspended').length}</p>
              </div>

              <div onClick={() => handleStatCardClick('completed')} className="flex-1 min-w-[120px] bg-green-50 hover:bg-green-100 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-green-100 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-green-700 uppercase tracking-wider whitespace-nowrap">Đã xong</span>
                  <span className="text-green-500 text-sm">✅</span>
                </div>
                <p className="text-xl font-black text-green-600">{danhSachAnNamNay.filter(i => i.status === 'completed').length}</p>
              </div>

              <div onClick={() => handleStatCardClick('overdue_publish')} className="flex-1 min-w-[120px] bg-rose-50 hover:bg-rose-100 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-rose-100 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-rose-700 uppercase tracking-wider whitespace-nowrap">Chưa PH</span>
                  <span className="text-rose-500 text-sm">📜</span>
                </div>
                <p className="text-xl font-black text-rose-600">{overduePublishCount}</p>
              </div>

              <div onClick={() => handleStatCardClick('has_appeal')} className="flex-1 min-w-[120px] bg-orange-50 hover:bg-orange-100 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-orange-200 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-orange-800 uppercase tracking-wider whitespace-nowrap">Phúc thẩm</span>
                  <span className="text-orange-500 text-sm">📜</span>
                </div>
                <p className="text-xl font-black text-orange-600">
                  {danhSachAnNamNay.filter(i => i.isKhangCao).length}
                </p>
              </div>

              <div onClick={() => handleStatCardClick('effective')} className="flex-1 min-w-[120px] bg-teal-50 hover:bg-teal-100 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-teal-100 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-teal-700 uppercase tracking-wider whitespace-nowrap"> Án Hiệu lực</span>
                  <span className="text-teal-500 text-sm">⚖️</span>
                </div>
                <p className="text-xl font-black text-teal-600">{effectiveCount}</p>
              </div>

              <div onClick={() => handleStatCardClick('all')} className="flex-1 min-w-[120px] bg-gray-100 hover:bg-gray-200 cursor-pointer rounded-xl px-3 py-2 shadow-sm border border-gray-200 flex flex-col justify-between transition-all">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black text-gray-600 uppercase tracking-wider whitespace-nowrap">Tổng số vụ</span>
                  <span className="text-gray-500 text-sm">📁</span>
                </div>
                <p className="text-xl font-black text-gray-700">{danhSachAnNamNay.length}</p>
              </div>

            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 3. KHU VỰC CUỘN ĐỘC LẬP TỰ ĐỘNG (Là 1 thẻ div bao bọc toàn bộ nội dung) */}
        {/* ============================================================== */}
        <div className="flex-1 overflow-y-auto custom-scrollbar w-full relative z-0 p-4 md:p-8 pb-24">
          
          {/* --- CHỈ HIỆN PORTAL KHI VIEWMODE LÀ PORTAL --- */}
          {viewMode === "portal" ? (
            <>
              {readingLink ? (
                /* GIAO DIỆN ĐỌC TIN TẠI CHỖ */
                <div className="animate-fadeIn flex flex-col h-[80vh] bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
                  <div className="p-4 bg-gray-100 border-b flex justify-between items-center">
                    <button onClick={() => setReadingLink(null)} className="bg-white border px-4 py-2 rounded-lg font-bold text-sm text-red-600 hover:bg-red-50 transition-all flex items-center gap-2">
                      ⬅️ TRỞ VỀ DANH SÁCH
                    </button>
                    <p className="text-xs font-bold text-gray-500 truncate max-w-md italic">Đang xem: {readingLink}</p>
                  </div>
                  <div className="flex-1 w-full bg-white">
                    <iframe src={readingLink} className="w-full h-full border-none" title="News Reader" 
                    />
                  </div>
                </div>
              ) : (
                    CourtPortal()
              )}
            </>
          ) : (
            /* --- NẾU KHÔNG PHẢI PORTAL THÌ HIỆN CÁC TAB NGHIỆP VỤ --- */
            <>
              {activeTab === "trial" && (
                <div className="animate-fadeIn">

          {user && (
        <div id="khu-vuc-len-lich" className="bg-white p-6 rounded-2xl shadow-xl border border-gray-200 animate-fadeIn relative z-10 mb-8">
          <div className="flex items-center justify-center mb-8">
            <h2 className="text-xl md:text-2xl font-black text-blue-900 uppercase tracking-widest border-l-8 border-red-600 pl-4">
               ĐĂNG KÝ LỊCH XÉT XỬ
            </h2>
          </div>
          {isTrialRegLocked && !isAdmin && (
            <div className="mb-6 bg-red-50 border-2 border-red-300 text-red-800 px-4 py-3 rounded-xl text-xs font-black text-center uppercase tracking-wide">
              🔒 Hệ thống đang KHÓA SỔ đăng ký lịch xét xử theo thông báo của Quản trị viên. Vui lòng liên hệ Admin nếu cần bổ sung gấp!
            </div>
          )}
              <div className="max-w-5xl mx-auto space-y-8">
              {/* THÀNH PHẦN CHỌN NHANH VỤ ÁN ĐÃ PHÂN CÔNG */}
{/* THÀNH PHẦN CHỌN NHANH VỤ ÁN ĐÃ PHÂN CÔNG (CÓ TÌM KIẾM) */}
<div className="mb-6 bg-blue-50 p-4 rounded-xl border border-blue-100 shadow-sm">
  <label className="block text-xs font-black text-blue-900 uppercase mb-2">
    ⚡ Chọn nhanh vụ án đã phân công:
  </label>
  
  {/* 1. Ô NHẬP TỪ KHÓA TÌM KIẾM THÔNG MINH */}
  <input 
    type="text"
    placeholder="🔍 Gõ tên đương sự, số thụ lý hoặc trích yếu để lọc nhanh danh sách..."
    value={searchChonNhanh}
    onChange={(e) => setSearchChonNhanh(e.target.value)}
    className="w-full mb-3 border border-blue-300 p-2.5 bg-white text-gray-800 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-[13px] font-bold shadow-inner placeholder-gray-400"
  />

  {/* 2. DANH SÁCH XỔ XUỐNG TỰ ĐỘNG LỌC */}
  <select 
    onChange={(e) => handleSelectPendingCase(e.target.value)}
    className="w-full border border-blue-200 p-3 bg-white text-gray-800 font-bold rounded-lg outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer text-sm shadow-sm"
  >
    <option value="">--- Chọn vụ án chờ lên lịch ---</option>
    
    {schedule
      .filter(item => 
        item.judge && item.judge.trim() !== "" && 
        item.status !== "cho_phan_an" &&          
        (!item.datetime || ['cho_len_lich', 'nghi_an', 'suspended'].includes(item.status)) 
      )
      // ⚡ BỘ LỌC TÌM KIẾM ĐƯỢC CHÈN VÀO ĐÂY ⚡
      .filter(item => {
        if (!debouncedSearchChonNhanh) return true; // Không gõ gì thì hiện tất cả
        const keyword = debouncedSearchChonNhanh.toLowerCase();
        return (item.caseName || "").toLowerCase().includes(keyword) ||
               (item.soThuLy || "").toLowerCase().includes(keyword) ||
               (item.plaintiff || "").toLowerCase().includes(keyword) ||
               (item.defendant || "").toLowerCase().includes(keyword);
      })
      .sort((a, b) => {
        const getPriority = (status) => {
          if (status === 'cho_len_lich') return 3; 
          if (status === 'nghi_an') return 2;      
          if (status === 'suspended') return 1;    
          return 0;                                
        };
        const priA = getPriority(a.status);
        const priB = getPriority(b.status);
        if (priA !== priB) return priB - priA; 
        const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return timeB - timeA;
      })
      .map(item => {
        let prefix = "";
        if (item.status === 'cho_len_lich') prefix = "⚠️ [HOÃN CHỜ LỊCH] - ";
        else if (item.status === 'nghi_an') prefix = "⚖️ [ĐANG NGHỊ ÁN] - ";
        else if (item.status === 'suspended') prefix = "⏸️ [TẠM NGỪNG] - ";

        return (
          <option key={item.id} value={item.id}>
            {prefix}
            {item.soThuLy ? `Số ${item.soThuLy} | ` : ""} {item.caseName} 
            {item.caseType?.includes("Hình sự") 
              ? ` - Bị cáo: ${item.defendant || "---"} | Bị hại: ${item.plaintiff || "---"}` 
              : (item.caseType?.includes("xử lý hành chính") || item.caseType?.includes("Cai nghiện") || item.caseType === "cainghien" || item.caseType?.includes("Hành chính")) 
                ? ` - Người bị ĐN: ${item.defendant || "---"} | CQ ĐN: ${item.plaintiff || "---"}` 
                : ` - NĐ: ${item.plaintiff || "---"} | BĐ: ${item.defendant || "---"}`
            }
          </option>
        );
      })
    }
  </select>
</div>
{/* ========================================== */}
        {/* ⚡ BƯỚC 3: CẢNH BÁO GHIM NỔI GÓC MÀN HÌNH ⚡ */}
        {/* ========================================== */}
        {canhBaoTrungLap.length > 0 && (
          <div className="fixed bottom-8 right-8 z-[9999] w-[450px] max-w-[90vw] bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded-lg shadow-2xl border-y border-r border-yellow-300 transition-all duration-300">
            <div className="flex">
              <div className="flex-shrink-0 mt-0.5">
                <span className="text-xl animate-pulse">⚠️</span>
              </div>
              <div className="ml-3 w-full">
                
                {/* Header cảnh báo + Nút tắt */}
                <div className="flex justify-between items-start mb-1">
                  <h3 className="text-sm text-yellow-800 font-black uppercase tracking-wide">
                    Lưu ý !!! ({canhBaoTrungLap.length} kết quả)
                  </h3>
                  <button 
                    type="button" 
                    onClick={() => setCanhBaoTrungLap([])} 
                    className="text-yellow-600 hover:text-red-600 text-lg leading-none font-bold ml-2 outline-none"
                    title="Bỏ qua cảnh báo"
                  >
                    ✕
                  </button>
                </div>

                <p className="text-xs text-yellow-700 mb-2 font-medium">
                  Hình như vụ án này đang chờ lên lịch, vui lòng kiểm tra:
                </p>

                {/* Danh sách án trùng */}
                <ul className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
                  {canhBaoTrungLap.slice(0, 3).map(an => (
                    <li key={an.id} className="text-sm text-yellow-900 bg-yellow-100 p-2.5 rounded shadow-sm border border-yellow-200">
                      <div className="font-bold mb-1">{an.soThuLy || 'Chưa số TL'} {an.caseName ? ` | ${an.caseName}` : ""}</div> 
                      
                      <div className="font-medium text-xs mb-2 text-gray-700">
                        {an.caseType?.includes("Hình sự") 
                          ? `Bị cáo: ${an.defendant || "---"} | Bị hại: ${an.plaintiff || "---"}` 
                          : (an.caseType?.includes("xử lý hành chính") || an.caseType?.includes("Cai nghiện") || an.caseType === "cainghien" || an.caseType?.includes("Hành chính")) 
                            ? `Người bị ĐN: ${an.defendant || "---"} | CQ ĐN: ${an.plaintiff || "---"}` 
                            : `NĐ: ${an.plaintiff || "---"} | BĐ: ${an.defendant || "---"}`
                        }
                      </div>
                      
                      <button 
                        type="button" 
                        onClick={() => {
                          handleSelectPendingCase(an.id); 
                          setCanhBaoTrungLap([]); 
                        }} 
                        className="w-full inline-flex justify-center items-center gap-1 text-xs font-black bg-yellow-500 text-white px-3 py-1.5 rounded hover:bg-yellow-600 transition-colors shadow-sm"
                      >
                        👉 NHẤP CHỌN ĐỂ LÊN LỊCH
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
        {/* ========================================== */}
        {/* ⚡ KẾT THÚC BƯỚC 3 ⚡ */}
        {/* ========================================== */}                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <label className={labelStyle}>Thời gian xét xử <span className="text-red-500">*</span></label>
                    <div className="flex gap-4 w-full">
                      <input
  type="date"
  value={form.datetime && /^\d{4}-\d{2}-\d{2}/.test(form.datetime) ? form.datetime.split('T')[0] : ""}
  onChange={e => {
    const newDate = e.target.value;
    // Nếu người dùng xóa trắng ô ngày thì reset rỗng, tuyệt đối không ghép "T07:30"
    if (!newDate) {
      setForm({ ...form, datetime: "" });
      return;
    }
    const rawTime = form.datetime && form.datetime.includes('T')
      ? form.datetime.split('T')[1].slice(0, 5)
      : '07:30';
    setForm({ ...form, datetime: `${newDate}T${rawTime || '07:30'}` });
  }}
  className="w-[65%] border border-gray-300 rounded-md px-4 py-3 bg-white outline-none focus:border-blue-500 text-[15px] font-medium"
/>

<select
  value={form.datetime && form.datetime.includes('T') ? form.datetime.split('T')[1].slice(0, 5) : "07:30"}
  onChange={e => {
    const rawDate = form.datetime ? form.datetime.split('T')[0] : "";
    // Chỉ giữ lại phần ngày nếu đúng dạng YYYY-MM-DD, sai thì tự lấy ngày hôm nay
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : moment().format('YYYY-MM-DD');
    setForm({ ...form, datetime: `${validDate}T${e.target.value}` });
  }}
  className="w-[35%] border border-gray-300 rounded-md px-4 py-3 bg-white outline-none focus:border-blue-500 text-[15px] font-medium"
>
  <option value="07:00">07:00</option>
  <option value="07:30">07:30</option>
  <option value="08:00">08:00</option>
  <option value="08:30">08:30</option>
  <option value="09:00">09:00</option>
  <option value="09:30">09:30</option>
  <option value="10:00">10:00</option>
  <option value="10:30">10:30</option>
  <option value="11:00">11:00</option>
  <option value="13:00">13:00</option>
  <option value="13:30">13:30</option>
  <option value="14:00">14:00</option>
  <option value="14:30">14:30</option>
  <option value="15:00">15:00</option>
  <option value="15:30">15:30</option>
  <option value="16:00">16:00</option>
  <option value="16:30">16:30</option>
  <option value="17:00">17:00</option>
</select>
                    </div>
                  </div>
                  <div>
                  <label className={labelStyle}>Phòng xử / Địa điểm <span className="text-red-500">*</span></label>
    <select 
      value={form.room} 
      onChange={e => {
        const newRoom = e.target.value;
        let newDuration = form.duration;
        
        if (newRoom === "Dự phòng") {
          newDuration = 30;
        } else if (newRoom === "Trực tuyến") {
          newDuration = 240; 
          newDuration = form.caseType === 'Hình sự' ? 120 : 60;
        }
        
        setForm({...form, room: newRoom, duration: newDuration});
      }} 
      className={inputBase}
    >
      <option value="Phòng xét xử 1">🏢 Phòng xét xử 1</option>
      <option value="Phòng xét xử 2">🏢 Phòng xét xử 2</option>
      <option value="Phòng xét xử 3">🏢 Phòng xét xử 3</option>
      <option value="Cơ sở cai nghiện">🏢 Cơ sở cai nghiện</option>
      <option value="Trực tuyến">💻 TRỰC TUYẾN (Mặc định 1 buổi)</option>
      <option value="Lưu động">🚚 LƯU ĐỘNG</option>
    </select>
  </div>
</div>

<div className="grid grid-cols-1 md:grid-cols-3 gap-8">
  <div>
    <label className={labelStyle}>Loại án <span className="text-red-500">*</span></label>
    <select 
      value={form.caseType} 
      onChange={e => {
       const newType = e.target.value;
       let newDuration = 60; 
       
       if (newType === 'Hình sự') {
         newDuration = 120; 
       }
        if (form.room === "Dự phòng") newDuration = 30;
        if (form.room === "Trực tuyến") newDuration = 240;
        
        setForm({...form, caseType: newType, duration: newDuration});
      }} 
      className={inputBase}
    >
      <option value="Hình sự">Hình sự</option>
      <option value="Dân sự">Dân sự</option>
      <option value="Hành chính">Hành chính</option>
      <option value="Hôn nhân & GĐ">Hôn nhân & GĐ</option>
      <option value="Kinh tế">Kinh tế</option>
      <option value="Lao động">Lao động</option> {/* NÍ THÊM DÒNG NÀY VÀO ĐÂY */}
      <option value="Áp dụng biện pháp xử lý hành chính">Áp dụng BP xử lý hành chính</option>
    </select>
  </div>
  <div>
    <label className={labelStyle}>Thời lượng <span className="text-red-500">*</span></label>
    <select 
      value={form.duration} 
      onChange={e => setForm({...form, duration: parseInt(e.target.value)})} 
      className={inputBase}
    >
      <option value={30}>⏱ 30 phút (Xử nhanh / Dự phòng)</option>
      <option value={60}>⏱ 1 giờ (Bổ sung)</option>
      <option value={120}>⏱ 2 giờ (Án hình sự)</option>
      <option value={240}>⏱ 1 buổi (4 giờ / Trực tuyến)</option>
      <option value={480}>⏱ 1 ngày (8 giờ)</option>
    </select>
  </div>
                  <div>
                    <label className={labelStyle}>Lần xử <span className="text-red-500">*</span></label>
                    <select value={form.trialCount} onChange={e => setForm({...form, trialCount: e.target.value})} className={inputBase}><option value="Lần 1">Lần 1</option><option value="Lần 2">Lần 2</option><option value="Mở lại">Mở lại</option></select>
                  </div>
                </div>

                <div><label className={labelStyle}>Trích yếu vụ án <span className="text-red-500">*</span></label><textarea value={form.caseName} onChange={e => setForm({...form, caseName: e.target.value})} className={inputBase} rows="2" /></div>
                {/* ĐẢO VỊ TRÍ HIỂN THỊ BẰNG REACT (Đảm bảo 100% chạy mượt và chuẩn phím Tab) */}
{(form.caseType === 'Hình sự' || form.caseType === 'cainghien' || form.caseType?.includes('Cai nghiện') || form.caseType === 'Hành chính') ? (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
    {/* CỘT TRÁI: BỊ CÁO / NGƯỜI BỊ ĐỀ NGHỊ (Lưu vào defendant) */}
    <div>
      <label className={labelStyle}>{getLabelBenBi(form.caseType)}</label>
      <input 
        value={form.defendant} 
        onChange={e => setForm({...form, defendant: e.target.value})} 
        className={inputBase} 
        placeholder="Nhập thông tin..." 
      />
    </div>
    {/* CỘT PHẢI: BỊ HẠI / CƠ QUAN ĐỀ NGHỊ (Lưu vào plaintiff) */}
    <div>
      <label className={labelStyle}>{getLabelBenKien(form.caseType)}</label>
      <input 
        value={form.plaintiff} 
        onChange={e => setForm({...form, plaintiff: e.target.value})} 
        className={inputBase} 
        placeholder="Nhập thông tin..." 
      />
    </div>
  </div>
) : (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
    {/* CỘT TRÁI: NGUYÊN ĐƠN (Lưu vào plaintiff) */}
    <div>
      <label className={labelStyle}>{getLabelBenKien(form.caseType)}</label>
      <input 
        value={form.plaintiff} 
        onChange={e => setForm({...form, plaintiff: e.target.value})} 
        className={inputBase} 
        placeholder="Nhập thông tin..." 
      />
    </div>
    {/* CỘT PHẢI: BỊ ĐƠN (Lưu vào defendant) */}
    <div>
      <label className={labelStyle}>{getLabelBenBi(form.caseType)}</label>
      <input 
        value={form.defendant} 
        onChange={e => setForm({...form, defendant: e.target.value})} 
        className={inputBase} 
        placeholder="Nhập thông tin..." 
      />
    </div>
  </div>
)}
                <div className="pt-6 border-t-2 border-dashed border-gray-200 mt-8 bg-red-50 p-6 rounded-lg border border-red-200 shadow-inner">
                   <h3 className="text-[14px] font-medium text-white bg-red-600 border border-red-700 py-3 rounded-md mb-6 text-center uppercase shadow-md">Thành phần Hội đồng xét xử</h3>
                   <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                      <div><label className={judgeLabelStyle}>Thẩm phán</label><input list="judges-list" value={form.judge} onChange={e => setForm({...form, judge: e.target.value})} className={inputBase} /></div>
                      <div><label className={judgeLabelStyle}>Thư ký</label><input list="clerks-list" value={form.clerk} onChange={e => setForm({...form, clerk: e.target.value})} className={inputBase} /></div>
                      <div><label className={judgeLabelStyle}>Kiểm sát viên</label><input list="prosecutors-list" value={form.prosecutor} onChange={e => setForm({...form, prosecutor: e.target.value})} className={inputBase} /></div>
                      <div>
            <label className={judgeLabelStyle}>Hội thẩm 1</label>
            <input list="jurors-list" value={form.juror1} onChange={e => setForm({...form, juror1: e.target.value})} className={inputBase} placeholder="Chọn hoặc gõ tên..." />
          </div>

          {/* CỘT HỘI THẨM 2 VÀ BẢNG PHONG THẦN */}
          <div>
            <label className={judgeLabelStyle}>Hội thẩm 2</label>
            <input list="jurors-list" value={form.juror2} onChange={e => setForm({...form, juror2: e.target.value})} className={inputBase} placeholder="Chọn hoặc gõ tên..." />
            
            {/* ⚡ DANH SÁCH XOAY VÒNG HỘI THẨM (NGƯỜI ÍT ÁN NỔI LÊN TRÊN) */}
            <datalist id="jurors-list">
              {thongKeHoiTham.map(([name, dangOm, trongThang]) => (
                <option key={name} value={name}>
                  {trongThang >= TRAN_HTND_MOI_THANG 
                    ? `⛔ Đã chạm trần tháng (${trongThang} vụ) | Đang chờ xử: ${dangOm} vụ` 
                    : `Đang chờ xử: ${dangOm} vụ | Tháng này: ${trongThang}/${TRAN_HTND_MOI_THANG} vụ`}
                </option>
              ))}
            </datalist>
          </div>
                   </div>
                </div>

                <div className="pt-10 pb-4 mt-6 border-t-2 border-dashed border-gray-300">
                   <button onClick={handleSubmit} className={`w-full block text-white font-bold py-4 rounded-md uppercase text-lg shadow-lg active:scale-95 bg-blue-600 hover:bg-blue-700`}>{editingId ? "Cập nhật thông tin" : "Lưu vào hệ thống"}</button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-12" ref={calendarSectionRef}>
            <div className="bg-white p-4 md:p-8 border shadow-xl rounded-xl h-[700px] w-full overflow-x-auto">
              {isMounted && localizer ? (
                <DnDCalendar localizer={localizer} events={calendarEvents} style={{ height: "100%", minWidth: "800px" }} onSelectEvent={e => setSelectedEvent(e)} onEventDrop={onEventDrop} resizable={false} />
              ) : <div className="font-bold text-gray-400 text-center mt-20">Đang tải bộ lịch...</div>}
            </div>
            
            <div className="bg-white border border-gray-200 shadow-xl rounded-xl flex flex-col h-auto min-h-[850px] w-full" ref={tableSectionRef}>
              <div className="p-6 md:p-8 border-b border-gray-200 flex flex-col gap-6 bg-white z-10 rounded-t-xl">
                <div className="flex justify-between items-center w-full">
                   <h3 className="font-black uppercase text-xl md:text-2xl text-blue-950 flex items-center gap-4"><span className="w-1.5 h-8 bg-blue-950 rounded-full"></span>Sổ tổng hợp lịch </h3>
                   <div className="flex bg-gray-100 p-1.5 rounded-lg border border-gray-200 shadow-inner">
                     <button onClick={() => setDisplayMode('table')} className={`px-4 py-2 text-xs font-black uppercase rounded-md transition-all ${viewMode === 'table' ? 'bg-white text-blue-700 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}>Danh sách</button>
                     <button onClick={() => setDisplayMode('kanban')} className={`px-4 py-2 text-xs font-black uppercase rounded-md transition-all ${viewMode === 'kanban' ? 'bg-white text-blue-700 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}>Bảng Kéo Thả</button>
                   </div>
                </div>
                {/* THANH KIỂM DUYỆT & KHÓA SỔ LỊCH XÉT XỬ */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setTrialApprovalFilter("all")}
                      className={`px-3 py-1.5 rounded-lg font-black transition-all ${
                        trialApprovalFilter === "all"
                          ? "bg-blue-950 text-white shadow-xs"
                          : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      Tất cả ({schedule.filter((s) => s.datetime).length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setTrialApprovalFilter("pending")}
                      className={`px-3 py-1.5 rounded-lg font-black transition-all ${
                        trialApprovalFilter === "pending"
                          ? "bg-amber-600 text-white shadow-xs"
                          : "bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      ⏳ Chờ duyệt ({schedule.filter((s) => s.datetime && s.approvalStatus === "pending").length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setTrialApprovalFilter("approved")}
                      className={`px-3 py-1.5 rounded-lg font-black transition-all ${
                        trialApprovalFilter === "approved"
                          ? "bg-emerald-700 text-white shadow-xs"
                          : "bg-emerald-50 border border-emerald-300 text-emerald-900 hover:bg-emerald-100"
                      }`}
                    >
                      🔒 Đã duyệt & Khóa ({schedule.filter((s) => s.datetime && (s.approvalStatus || "approved") === "approved").length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setTrialApprovalFilter("rejected")}
                      className={`px-3 py-1.5 rounded-lg font-black transition-all ${
                        trialApprovalFilter === "rejected"
                          ? "bg-red-700 text-white shadow-xs"
                          : "bg-red-50 border border-red-300 text-red-900 hover:bg-red-100"
                      }`}
                    >
                      ❌ Trả lại sửa ({schedule.filter((s) => s.approvalStatus === "rejected").length})
                    </button>
                  </div>

                  {/* Cụm điều khiển chỉ hiển thị cho Admin */}
                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2">
                      {schedule.filter((s) => s.datetime && s.approvalStatus === "pending").length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleApproveAllPendingTrials(
                              schedule.filter((s) => s.datetime && s.approvalStatus === "pending")
                            )
                          }
                          className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-black uppercase shadow-xs"
                        >
                          ✓ Duyệt tất cả chờ duyệt
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleToggleTrialRegLock}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-black uppercase shadow-xs transition-all ${
                          isTrialRegLocked
                            ? "bg-red-700 hover:bg-red-800 text-white animate-pulse"
                            : "bg-slate-800 hover:bg-black text-white"
                        }`}
                      >
                        {isTrialRegLocked ? "🔒 Đang KHÓA sổ (Bấm mở)" : "🔓 Khóa sổ đăng ký"}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col xl:flex-row flex-wrap gap-4 w-full items-center">
                  <div className="flex items-center gap-2 border border-gray-300 rounded-md px-3 py-2 bg-white w-full md:w-auto shadow-sm">
           {/* MENU CHỌN KIỂU LỌC */}
           <select 
             value={dateFilterType} 
             onChange={e => setDateFilterType(e.target.value)} 
             className="text-[11px] font-black text-blue-800 bg-blue-50 outline-none border border-blue-200 rounded py-1.5 px-2 cursor-pointer uppercase shadow-inner"
           >
             <option value="datetime">📅 Lọc Ngày Xử</option>
             <option value="createdAt">📥 Lọc Ngày Nhập</option>
           </select>

           <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="outline-none text-sm bg-transparent font-bold text-gray-700 ml-1" title="Từ ngày" />
           <span className="text-xs font-bold text-gray-300">-</span>
           <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="outline-none text-sm bg-transparent font-bold text-gray-700" title="Đến ngày" />
           
           {(startDate || endDate) && <button onClick={() => {setStartDate(""); setEndDate("")}} className="text-white bg-red-500 rounded-full w-5 h-5 flex items-center justify-center font-bold text-[10px] ml-1 hover:bg-red-600 transition-all shadow-sm">✕</button>}
        </div>
                  <select value={judgeFilter} onChange={e => setJudgeFilter(e.target.value)} className={filterStyle}><option value="all">👨‍⚖️ Thẩm phán (Tất cả)</option>{judgesList.map(name => <option key={name} value={name}>{name}</option>)}</select>
                  <select value={clerkFilter} onChange={e => setClerkFilter(e.target.value)} className={filterStyle}><option value="all">📝 Thư ký (Tất cả)</option>{clerksList.map(name => <option key={name} value={name}>{name}</option>)}</select>
                  <select value={statusFilter} onChange={e => {setStatusFilter(e.target.value); setShowOnlyUrgent(false);}} className={filterStyle}>
                     <option value="all">📁 Tất cả Trạng thái</option>
                     <option value="pending">⏳ Đang chờ xử</option>
                     <option value="nghi_an">📁 Đang nghị án</option>
                     <option value="suspended">⏸ Tạm ngừng</option>
                     <option value="completed">✅ Đã xử xong</option>
                     <option value="has_appeal">📜 Án có Kháng cáo</option>
                  </select>
                  <label className="flex items-center gap-2 text-sm font-bold text-red-600 bg-red-50 px-4 py-2.5 rounded-md border border-red-200 cursor-pointer">
                    <input type="checkbox" checked={showOnlyUrgent} onChange={e => setShowOnlyUrgent(e.target.checked)} className="w-4 h-4 accent-red-600" /> Sắp xử
                  </label>
                  <input type="text" placeholder="Tìm kiếm tự do..." onChange={e => setSearchQuery(e.target.value)} className={`${filterStyle} flex-1 min-w-[150px]`} />
                  <button onClick={handleExportClick} className="bg-green-600 text-white px-6 py-2.5 font-bold uppercase rounded-md shadow-sm hover:bg-green-700 text-[14px]">📊 Xuất Excel</button>
                  <button onClick={() => setShowTVMode(true)} className="bg-blue-900 text-white px-6 py-2.5 font-bold uppercase rounded-md shadow-sm hover:bg-black text-[14px]">📺 Chế độ Tivi</button>
                </div>
              </div>

             <div className="flex-1 overflow-x-auto bg-gray-50/50 rounded-b-xl custom-scrollbar">
  {displayMode === 'table' ? (
    <table className="w-full border-collapse table-fixed min-w-[1100px] border border-gray-300 text-[11px]">
      <thead className="bg-gray-100 text-[11px] font-black uppercase text-gray-500 sticky top-0 z-10 border-b border-gray-200">
        <tr>
          <th className="px-2 py-2 border border-gray-300 w-[15%] text-center">Lịch & Cập nhật</th>
          <th className="px-2 py-2 border border-gray-300 w-[45%] text-left">Nội dung & Cảnh báo</th>
          <th className="px-2 py-2 border border-gray-300 w-[25%] text-left">Thành phần HĐXX</th>
          {(canEdit || userRole === 'thamphan') && (
  <th className="px-2 py-2 border border-gray-300 w-[15%] text-center">Tác vụ</th>
)}
        </tr>
      </thead>

      <tbody className="divide-y divide-gray-200 bg-white">
        {processedSchedule.map((item, index) => {
          const now = moment();
          const startTime = item.datetime ? moment(item.datetime) : null;
          const endTime = startTime ? moment(startTime).add(item.duration || 60, 'minutes') : null;

          // 2. CHIA LÀM 3 TRẠNG THÁI ĐỘC QUYỀN (Không cho hiện trùng nhau)
          const isHappening = item.status === 'pending' && startTime && now.isSameOrAfter(startTime) && now.isBefore(endTime);
          const isForgotten = item.status === 'pending' && endTime && now.isSameOrAfter(endTime);
          const isRowUrgent = item.status === 'pending' && startTime && now.isBefore(startTime) && isUrgent(item.datetime);

          const overduePublish = isOverduePublish(item);
          const effective = isEffective(item);

          // 3. TỰ ĐỘNG ĐỔI MÀU NỀN THEO TRẠNG THÁI ĐỂ VIP THẬT SỰ NỔI BẬT
          let rowBgClass = isForgotten ? "bg-orange-50" : 
                           isHappening ? "bg-yellow-50" :
                           isRowUrgent ? "bg-red-50 hover:bg-red-100" : 
                           item.status === 'cho_len_lich' ? "bg-amber-50 hover:bg-amber-100" :
                           item.status === 'nghi_an' ? "bg-indigo-50 hover:bg-indigo-100" :
                           item.status === 'suspended' ? "bg-purple-50 hover:bg-purple-100" :
                           index % 2 === 0 ? "bg-white hover:bg-blue-50/30" : "bg-slate-50 hover:bg-blue-50/30";
          
          return (
            <tr key={item.id} className={`transition-all ${rowBgClass}`}>
              
              {/* ============================================================== */}
              {/* CỘT 1: LỊCH & CẬP NHẬT */}
              <td className={`px-2 py-2 w-[15%] align-top text-center border-r border-gray-300 ${isRowUrgent ? 'border-l-4 border-l-red-500' : isForgotten ? 'border-l-4 border-l-orange-500' : isHappening ? 'border-l-4 border-l-yellow-400' : ''}`}>
                
                {item.status === 'suspended' ? (
                  <div className="text-purple-600 font-bold uppercase text-[10px] mt-1 mb-1">⏸ TẠM NGỪNG</div>
                ) : item.status === 'dinh_chi' ? (  
                  <div className="text-red-600 font-bold uppercase text-[10px] mt-1 mb-1">🛑 ĐÌNH CHỈ</div>
                ) : item.status === 'cho_len_lich' ? (
                  <div className="text-orange-600 font-bold uppercase text-[10px] mt-1 mb-1 animate-pulse">⚠️ CHỜ XẾP LỊCH</div>
                ) : item.status === 'nghi_an' ? (
                  <div className="text-indigo-600 font-bold uppercase text-[10px] mt-1 mb-1 animate-pulse">⚖️ NGHỊ ÁN</div>
                ) : (
                  <>
                    <div className="font-bold text-[12px] text-gray-900">
  {item.datetime && moment(item.datetime).isValid()
    ? moment(item.datetime).format("DD/MM/YYYY")
    : "Chưa có ngày"}
</div>
<div className={`font-bold mt-0.5 text-[11px] ${isHappening ? 'text-yellow-600 animate-pulse' : 'text-blue-600'}`}>
  🕒 {item.datetime && moment(item.datetime).isValid()
    ? moment(item.datetime).format("HH:mm")
    : "---"}
</div>
</>
                )}
                
                {/* Ẩn chữ phòng xử nếu là án Chưa có lịch */}
                {item.status !== 'cho_len_lich' && (
                  <div className="font-bold text-gray-500 uppercase text-[10px] mt-1.5">{item.room || "---"}</div>
                )}
                
                <div className="border-t border-gray-200 border-dashed pt-1 mt-1.5 text-[9px] text-gray-400 italic">
                  Nhập: {item.createdBy ? item.createdBy.split('@')[0] : "---"}
                </div>
              </td>

              {/* CỘT 2: NỘI DUNG & CẢNH BÁO */}
              <td className="px-2 py-2 w-[45%] align-top border border-gray-300">
                <div className="font-bold uppercase text-blue-900 text-[12px] mb-1.5 leading-tight line-clamp-2 break-words">
                  {item.caseName || "Vụ án chưa có tên"}
                </div>
                {/* NHÃN TRẠNG THÁI KIỂM DUYỆT & NÚT DUYỆT CỦA ADMIN */}
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {item.approvalStatus === "pending" ? (
                    <span className="bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded text-[9px] font-black uppercase">
                      ⏳ Chờ Admin duyệt
                    </span>
                  ) : item.approvalStatus === "rejected" ? (
                    <span className="bg-red-100 text-red-800 border border-red-300 px-2 py-0.5 rounded text-[9px] font-black">
                      ❌ Trả lại: {item.rejectReason || "Cần chỉnh sửa"}
                    </span>
                  ) : (
                    <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded text-[9px] font-black uppercase">
                      🔒 Đã duyệt & Khóa
                    </span>
                  )}

                  {isAdmin && (
                    <>
                      {(item.approvalStatus === "pending" || item.approvalStatus === "rejected") && (
                        <button
                          type="button"
                          onClick={() => handleApproveTrial(item)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded text-[9px] font-black uppercase shadow-xs"
                        >
                          ✓ Duyệt & Khóa
                        </button>
                      )}
                      {item.approvalStatus !== "rejected" && (
                        <button
                          type="button"
                          onClick={() => handleRejectTrial(item)}
                          className="bg-red-600 hover:bg-red-700 text-white px-2 py-0.5 rounded text-[9px] font-black uppercase shadow-xs"
                        >
                          ✕ Trả lại
                        </button>
                      )}
                      {item.isLocked && (
                        <button
                          type="button"
                          onClick={() => handleUnlockTrial(item)}
                          className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-2 py-0.5 rounded text-[9px] font-bold"
                        >
                          🔓 Mở khóa
                        </button>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap gap-1 mb-2">
                  {isForgotten && (
                    <span className="bg-orange-600 text-white text-[9px] px-2 py-1 rounded font-black uppercase animate-pulse shadow-sm">
                      ⚠️ QUÊN CẬP NHẬT
                    </span>
                  )}
                  {isHappening && (
                    <span className="bg-yellow-500 text-yellow-900 text-[9px] px-2 py-1 rounded font-black uppercase animate-pulse shadow-sm">
                      ⚡ ĐANG XỬ
                    </span>
                  )}
                  {isRowUrgent && (
                    <span className="bg-red-600 text-white text-[9px] px-2 py-1 rounded font-black uppercase animate-pulse shadow-sm">
                      🔥 SẮP XỬ (24H)
                    </span>
                  )}
                  {overduePublish && (
                    <span className="bg-red-600 text-white text-[9px] font-black px-2 py-1 rounded border border-red-700 animate-pulse uppercase">
                      🚨 CHẬM PHÁT HÀNH
                    </span>
                  )}
                  {effective && (
                    <span className="bg-teal-100 text-teal-800 text-[9px] font-black px-2 py-1 rounded border border-teal-200 uppercase">
                      ⚖️ ÁN CÓ HIỆU LỰC
                    </span>
                  )}
                  {/* HIỂN THỊ THẺ KHÁNG CÁO SIÊU XỊN (BẢN CÓ KẾT QUẢ) */}
                  {item.isKhangCao && (
                    <div className={`mt-2 p-2 rounded border shadow-sm w-max ${item.ketQuaPhucTham ? 'bg-blue-50 border-blue-300' : item.trangThaiKhangCao === 'da_chuyen' ? 'bg-gray-100 border-gray-300' : 'bg-orange-50 border-orange-300'}`}>
                        <div className={`text-[10px] font-black uppercase mb-1 ${item.ketQuaPhucTham ? 'text-blue-800' : item.trangThaiKhangCao === 'da_chuyen' ? 'text-gray-500' : 'text-orange-800 animate-pulse'}`}>
                           {item.ketQuaPhucTham ? `🏆 KQPT: ${item.ketQuaPhucTham}` : item.trangThaiKhangCao === 'da_chuyen' ? '📦 ĐÃ CHUYỂN PHÚC THẨM' : `📜 HẠN CHUYỂN: ${item.hanChuyenKhangCao ? moment(item.hanChuyenKhangCao).format("DD/MM/YYYY") : "---"}`}
                        </div>
                        <p className="text-[10px] font-bold text-gray-700 italic border-t border-dashed border-gray-300 pt-1">
                           {item.ketQuaPhucTham && item.loiChuQuan ? <span className="text-white bg-red-600 px-1 rounded mr-1 not-italic">LỖI CHỦ QUAN</span> : ""}
                           ND: {item.nguoiKhangCao}
                        </p>
                    </div>
                  )}
                  {/* TUI ĐÃ CHUYỂN THẺ NGHỊ ÁN VÀO ĐÂY CHO ĐÚNG LUẬT HTML */}
                  {item.status === 'nghi_an' && (
                    <span className="bg-purple-600 text-white text-[9px] px-2 py-1 rounded font-black uppercase animate-pulse shadow-sm">
                      ⚖️ ĐANG NGHỊ ÁN
                    </span>
                  )}
                </div>

                <div className="text-gray-500 font-bold text-[11px]">
                  <p className="mb-2 italic opacity-70">{item.caseType} / {item.trialCount}</p>
                  
                  <div className="space-y-0.5 bg-gray-50/50 p-1.5 rounded-md border border-gray-100">
  {item.caseType?.includes("Hình sự") ? (
    <div className="space-y-1">
      <div className="flex flex-col">
         <span className="text-red-600 uppercase text-[9px]">Bị cáo:</span>
         <span className="text-[11px] font-bold text-gray-800 uppercase">{item.defendant || "---"}</span>
      </div>
      <div className="flex flex-col">
         <span className="text-gray-500 uppercase text-[9px]">Bị hại / NLQ:</span>
         <span className="text-[11px] font-bold text-gray-800 uppercase">{item.plaintiff || "---"}</span>
      </div>
    </div>
  ) : (item.caseType?.includes("xử lý hành chính") || item.caseType?.includes("Cai nghiện") || item.caseType === "cainghien" || item.caseType?.includes("Hành chính")) ? (
    <div className="space-y-1">
      <div className="flex flex-col">
         <span className="text-teal-600 uppercase text-[9px]">Cơ quan đề nghị:</span>
         <span className="text-[11px] font-bold text-gray-800 uppercase">{item.plaintiff || "---"}</span>
      </div>
      <div className="flex flex-col">
         <span className="text-teal-600 uppercase text-[9px]">Người bị đề nghị:</span>
         <span className="text-[11px] font-bold text-gray-800 uppercase">{item.defendant || "---"}</span>
      </div>
    </div>
  ) : (
    <div className="space-y-1">
      <div className="flex flex-col">
        <span className="text-gray-500 uppercase text-[9px]">NĐ:</span>
        <span className="text-[11px] font-bold text-gray-800 uppercase">{item.plaintiff || "---"}</span>
      </div>
      <div className="flex flex-col">
        <span className="text-gray-500 uppercase text-[9px]">BĐ:</span>
        <span className="text-[11px] font-bold text-gray-800 uppercase">{item.defendant || "---"}</span>
      </div>
    </div>
  )}
              </div>
                </div>

                {item.status === 'completed' && !item.publishedAt && (
                  <div className="mt-2 text-[10px] font-black px-2 py-1 rounded border bg-amber-50 text-amber-700 border-amber-200 inline-block">
                    HẠN PHÁT HÀNH: {calculateDeadlines(item).publish}
                  </div>
                )}
              </td>

              {/* CỘT 3: THÀNH PHẦN HĐXX */}
              <td className="px-2 py-2 w-[25%] align-top space-y-1.5 border border-gray-300">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1">
                    <span className="text-red-600 w-6 flex-shrink-0 font-bold text-[10px]">TP:</span> 
                    <span className="text-[11px] font-bold text-gray-800 uppercase">{item.judge || "---"}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-gray-500 font-bold w-6 flex-shrink-0 text-[10px]">TK:</span> 
                    <span className="text-[11px] font-bold text-gray-800">{item.clerk || "---"}</span>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-gray-100 mt-1">
                  <div className="flex gap-1">
                    <span className="text-gray-400 font-bold w-6 flex-shrink-0 text-[10px]">HT:</span>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] font-medium text-gray-700 leading-tight">{item.juror1 || "---"}</span>
                      <span className="text-[11px] font-medium text-gray-700 leading-tight">{item.juror2 || "---"}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-1.5 flex items-center gap-1">
                  <span className="w-6 font-bold text-red-400 flex-shrink-0 text-[10px]">KSV:</span> 
                  <span className="text-[11px] font-bold text-red-700">{item.prosecutor || "---"}</span>
                </div>
              </td>

              {/* BẮT ĐẦU CỘT THAO TÁC (DẠNG DROPDOWN MENU) */}
{(canEdit || userRole === 'thamphan') && (
  <td className="px-2 py-2 w-[15%] align-top text-center border border-gray-300">
    
    <details className="w-full max-w-[130px] mx-auto group [&_summary::-webkit-details-marker]:hidden">
      {/* NÚT CHÍNH: Bấm vào để mở */}
      <summary className="bg-slate-800 hover:bg-black text-white px-2 py-2 rounded-md text-[10px] font-black uppercase shadow-sm transition-all flex justify-center items-center gap-1 cursor-pointer list-none outline-none border border-slate-700 active:scale-95">
        ⚙️ THAO TÁC <span className="group-open:rotate-180 transition-transform text-[8px] ml-1">▼</span>
      </summary>

      {/* DANH SÁCH NÚT: Đẩy hàng xuống để hiện ra, không lo bị che */}
      <div className="mt-1.5 flex flex-col gap-1 bg-gray-100/80 p-1 border border-gray-200 rounded-md shadow-inner text-left animate-fadeIn">
        
        {/* 1. KHI ÁN CHỜ XỬ HOẶC CHƯA CÓ TRẠNG THÁI */}
        {canEdit && (item.status === 'pending' || !item.status) && (
          <>
            <button onClick={() => handleXetXuXong(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-green-100 text-green-700 font-bold uppercase text-[9px] rounded border border-gray-100 shadow-sm transition-all flex items-center gap-1.5">✅ Xét xử xong</button>
            <button onClick={() => handleReschedule(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-blue-50 text-blue-700 font-bold uppercase text-[9px] rounded border border-blue-100 shadow-sm transition-all flex items-center gap-1.5">🔄 Hoãn (Có ngày ngay)</button>
            <button onClick={() => handleHoanChuaCoLich(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-orange-100 text-orange-700 font-bold uppercase text-[9px] rounded border border-orange-100 shadow-sm transition-all flex items-center gap-1.5">⏳ Hoãn (Chưa có ngày)</button>
            <button onClick={() => toggleStatus(item.id, 'suspended', item.caseName)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-purple-100 text-purple-700 font-bold uppercase text-[9px] rounded border border-gray-100 shadow-sm transition-all flex items-center gap-1.5">⏸ Tạm ngừng</button>
            <button onClick={() => handleDinhChi(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-red-100 text-red-700 font-bold uppercase text-[9px] rounded border border-red-100 shadow-sm transition-all flex items-center gap-1.5">🛑 Đình chỉ (Rút đơn)</button>
            <button onClick={() => updateCaseStatus(item.id, 'nghi_an')} className="w-full text-left px-2 py-1.5 bg-white hover:bg-indigo-100 text-indigo-700 font-bold uppercase text-[9px] rounded border border-gray-100 shadow-sm transition-all flex items-center gap-1.5 animate-pulse">⚖️ Nghị án</button>
          </>
        )}

        {/* 2. HIỂN THỊ NÚT MỞ LẠI KHI ĐANG NGHỊ ÁN */}
        {item.status === 'nghi_an' && canEdit && (
          <button onClick={() => toggleStatus(item.id, 'pending', item.caseName)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-indigo-100 text-indigo-700 font-bold uppercase text-[9px] rounded border border-indigo-100 shadow-sm transition-all flex items-center gap-1.5">🔓 Mở lại án</button>
        )}

        {/* 3. KHI ÁN ĐÃ XONG */}
        {item.status === 'completed' && (
          <>
             <button onClick={() => togglePublish(item)} className={`w-full text-left px-2 py-1.5 font-bold uppercase text-[9px] rounded border shadow-sm transition-all flex items-center gap-1.5 ${item.publishedAt ? 'bg-green-50 text-green-700 border-green-200' : 'bg-amber-100 hover:bg-amber-200 text-amber-700 border-amber-300 animate-pulse'}`}>
               {item.publishedAt ? "✅ Đã phát hành" : "📢 Chốt PH"}
             </button>
             {canEdit && <button onClick={() => toggleStatus(item.id, 'pending', item.caseName)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-gray-200 text-gray-700 font-bold uppercase text-[9px] rounded border border-gray-100 shadow-sm transition-all flex items-center gap-1.5">🔓 Mở lại án</button>}
             
             {/* NÚT KHÁNG CÁO & CHUYỂN PHÚC THẨM */}
             {canEdit && !item.isKhangCao && (
                <button onClick={() => handleKhangCao(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-orange-100 text-orange-700 font-bold uppercase text-[9px] rounded border border-orange-200 shadow-sm transition-all flex items-center gap-1.5">📜 Nhận Kháng Cáo</button>
             )}
             {canEdit && item.isKhangCao && item.trangThaiKhangCao !== 'da_chuyen' && (
                <button onClick={() => handleChuyenPhucTham(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-teal-100 text-teal-700 font-bold uppercase text-[9px] rounded border border-teal-200 shadow-sm transition-all flex items-center gap-1.5">📦 Đã chuyển Phúc thẩm</button>
             )}
             {/* NÚT CHỐT KẾT QUẢ PHÚC THẨM (Chỉ hiện khi án đã chuyển PT) */}
             {canEdit && item.trangThaiKhangCao === 'da_chuyen' && !item.ketQuaPhucTham && (
                <button onClick={() => handleKetQuaPhucTham(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-blue-100 text-blue-700 font-bold uppercase text-[9px] rounded border border-blue-200 shadow-sm transition-all flex items-center gap-1.5 animate-pulse">🏆 Chốt KQ Phúc thẩm</button>
             )}
          </>
        )}

        {/* 4. NÚT LÊN LỊCH LẠI */}
        {canEdit && item.status !== 'completed' && item.status !== 'nghi_an' && item.status !== 'pending' && (
          <button onClick={() => handleReschedule(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-blue-100 text-blue-700 font-bold uppercase text-[9px] rounded border border-gray-100 shadow-sm transition-all flex items-center gap-1.5">📅 Lên lịch lại</button>
        )}

        <button onClick={() => docTenDuongSu(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-amber-100 text-amber-700 font-bold uppercase text-[9px] rounded border border-amber-200 shadow-sm transition-all flex items-center gap-1.5">
           📢 Gọi tên đương sự
        </button>
        {canEdit && <div className="h-[1px] bg-gray-300 my-0.5 mx-1"></div>}

        {/* 5. NHÓM NÚT SỬA / LOG / XÓA */}
        {canEdit && (
          <>
            {(!item.isLocked || isAdmin) && (
              <button onClick={() => {setForm({ ...initialForm, ...item }); setEditingId(item.id); document.getElementById('khu-vuc-len-lich')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}} className="w-full text-left px-2 py-1.5 bg-white hover:bg-blue-50 text-blue-600 font-bold uppercase text-[9px] rounded border border-gray-100 shadow-sm transition-all flex items-center gap-1.5">✏️ Sửa hồ sơ</button>
            )}
            <button onClick={() => setSelectedEvent(item)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-gray-100 text-gray-600 font-bold uppercase text-[9px] rounded border border-gray-100 shadow-sm transition-all flex items-center gap-1.5">🕒 Xem Log</button>
            {canManagePortal && (!item.isLocked || isAdmin) && <button onClick={() => handleDelete(item.id, item.caseName)} className="w-full text-left px-2 py-1.5 bg-white hover:bg-red-100 text-red-600 font-bold uppercase text-[9px] rounded border border-red-100 shadow-sm transition-all flex items-center gap-1.5">🗑️ Xóa hồ sơ</button>}
          </>
        )}
      </div>
    </details>

  </td>
)}
{/* KẾT THÚC CỘT THAO TÁC */}
            </tr>
          );
        })}
      </tbody>
    </table>
  
                ) : (
                  <div className="flex gap-6 p-6 h-full overflow-x-auto min-h-[700px] items-start">
                    {[
                      { id: 'pending', title: '⏳ ĐANG CHỜ XỬ', color: 'bg-blue-100 text-blue-900 border-blue-200' },
                      { id: 'suspended', title: '⏸ TẠM NGỪNG', color: 'bg-purple-100 text-purple-900 border-purple-200' },
                      { id: 'completed', title: '✅ ĐÃ XỬ XONG', color: 'bg-green-100 text-green-900 border-green-200' }
                    ].map(col => (
                      <div key={col.id} className="flex-1 min-w-[340px] max-w-[400px] bg-gray-100/80 rounded-xl border border-gray-200 shadow-inner flex flex-col max-h-[800px]" onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, col.id)}>
                        <div className={`p-4 font-black text-center border-b rounded-t-xl shadow-sm sticky top-0 z-10 ${col.color}`}>
                          {col.title} <span className="bg-white/50 px-2 py-0.5 rounded-full ml-1">{processedSchedule.filter(i => i.status === col.id).length}</span>
                        </div>
                        <div className="p-4 flex-1 overflow-y-auto space-y-4">
                           {processedSchedule.filter(i => i.status === col.id).map(item => {
                             const urgent = item.status === 'pending' && isUrgent(item.datetime);
                             const overduePublish = isOverduePublish(item);
                             const effective = isEffective(item);

                             return (
                               <div key={item.id} draggable={canEdit} onDragStart={(e) => handleDragStart(e, item)} className={`bg-white p-4 rounded-xl border-l-4 shadow-sm transition-all relative group ${canEdit ? 'cursor-grab active:cursor-grabbing hover:shadow-lg hover:-translate-y-1' : ''} ${urgent || overduePublish ? 'border-l-red-500' : effective ? 'border-l-teal-500' : col.id === 'suspended' ? 'border-l-purple-500' : 'border-l-blue-500'} border-y border-r border-gray-200`}>
                                 <h4 className="font-bold text-[12px] text-blue-900 mb-2 leading-tight line-clamp-2">{item.caseName || "Chưa có tên"}</h4>
                                 
                                 {overduePublish && <div className="mb-2 text-[9px] font-black text-red-600 bg-red-50 p-2 rounded border border-red-100 animate-pulse">CHẬM PHÁT HÀNH BẢN ÁN</div>}
                                 {effective && <div className="mb-2 text-[9px] font-black text-teal-700 bg-teal-50 p-2 rounded border border-teal-100">ÁN ĐÃ CÓ HIỆU LỰC</div>}

                                 <div className="space-y-1.5 text-[10px] font-bold text-gray-700 bg-gray-50 p-2 rounded-md border border-gray-100">
                                   <div className="flex items-center gap-2"><span className="text-lg">🕒</span> {item.status === 'suspended' 
? <span className="text-purple-600 italic">Chờ báo sau</span> 
    : item.datetime 
      ? moment(item.datetime).format("HH:mm | DD/MM/YY") 
      : <span className="text-red-500 font-black italic">CHƯA LÊN LỊCH</span>
  }
</div>
                                   <div className="flex items-center gap-2"><span className="text-lg">👨‍⚖️</span> TP: {item.judge || "---"}</div>
                                   <div className="flex items-center gap-2"><span className="text-lg">🛡️</span> KSV: <span className="text-red-600">{item.prosecutor || "---"}</span></div>
                                 </div>
                                 
                                 {canEdit && item.status === 'completed' && (
                                   <div className="mt-4 pt-3 border-t border-gray-100 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                                     <button onClick={() => togglePublish(item)} className={`flex-1 py-2.5 rounded-md text-[9px] font-bold uppercase transition-all shadow-sm ${item.publishedAt ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-blue-100 text-blue-700 hover:bg-blue-200'}`}>
                                       {item.publishedAt ? "✅ ĐÃ PH" : "📤 PHÁT HÀNH"}
                                     </button>
                                     <button onClick={() => {setForm(item); setEditingId(item.id); document.getElementById('khu-vuc-len-lich')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}} className="flex-1 bg-gray-100 text-gray-700 hover:bg-gray-200 py-2.5 rounded-md text-[9px] font-bold uppercase transition-all shadow-sm">✏️ SỬA</button>
                                   </div>
                                 )}
                                 
                                 {canEdit && item.status !== 'completed' && (
                                   <div className="mt-4 pt-3 border-t border-gray-100 opacity-0 group-hover:opacity-100 transition-opacity">
                                     <button onClick={() => {setForm(item); setEditingId(item.id); document.getElementById('khu-vuc-len-lich')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}} className="w-full bg-blue-500/20 hover:bg-blue-500/30 backdrop-blur-md text-gray-900 py-2.5 rounded-md text-[10px] font-medium uppercase transition-all shadow-sm">CẬP NHẬT & SỬA</button>
                                   </div>
                                 )}
                               </div>
                             )
                           })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
                </div>
              </div>
            </div> 
          )}

      {activeTab === "inspection" && (
    <div className="animate-fadeIn space-y-10">
        <div className="bg-teal-700 p-10 rounded-xl text-white shadow-2xl flex flex-col items-center">
          <h2 className="text-3xl font-black uppercase italic mb-2 text-center">Quản Lý Lịch Xem Xét, Thẩm Định Tại Chỗ</h2>
          <p className="opacity-80 font-bold uppercase text-[11px] tracking-widest">Địa bàn Khu vực 9</p>
        </div>

      <div className="bg-white p-8 rounded-xl shadow-xl border grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
  
  <div className="md:col-span-3 flex flex-col gap-2">
    <label className="block text-[11px] font-black uppercase text-teal-700">Thời gian đi</label>
    <div className="flex gap-2">
      <input type="date" value={insForm.date} onChange={e => setInsForm({...insForm, date: e.target.value})} className={inputBase} />
      <select 
  value={insForm.time} 
  onChange={e => setInsForm({...insForm, time: e.target.value})} 
  className="border border-gray-300 rounded-md px-2 py-3 bg-white outline-none focus:border-blue-500 text-sm font-bold w-full">
        <option value="07:30">07:30</option>
        <option value="09:30">09:30</option>
        <option value="13:30">13:30</option>
        <option value="15:00">15:00</option>
        </select>
    </div>
  </div>

  <div className="md:col-span-2">
    <label className="block text-[11px] font-black uppercase text-teal-700">Địa bàn</label>
    <input 
      list="communes-list" 
      value={insForm.commune} 
      onChange={e => setInsForm({...insForm, commune: e.target.value})} 
      className={inputBase} 
      placeholder="Chọn hoặc gõ xã khác..."
    />
    {/* Datalist chứa các xã mặc định để gợi ý */}
    <datalist id="communes-list">
      {communes.map(c => <option key={c} value={c} />)}
    </datalist>
  </div>

  <div className="md:col-span-2">
    <label className="block text-[11px] font-black uppercase text-teal-700">Thẩm phán</label>
    <input list="judges-list" value={insForm.judge} onChange={e => setInsForm({...insForm, judge: e.target.value})} className={inputBase} placeholder="Chọn TP..."/>
  </div>

  <div className="md:col-span-3">
    <label className="block text-[11px] font-black uppercase text-teal-700">Ghi chú vụ việc</label>
    <input type="text" value={insForm.content} onChange={e => setInsForm({...insForm, content: e.target.value})} className={inputBase} placeholder="Nhập nhanh nội dung..."/>
  </div>

  <button onClick={handleInsSubmit} className="md:col-span-2 bg-teal-600 hover:bg-teal-700 text-white font-black py-4 rounded-lg uppercase shadow-lg transition-all h-[50px]">
    Lên lịch
  </button>
</div>

        <div className="bg-white rounded-xl shadow-2xl overflow-hidden border">
          <table className="w-full text-left table-fixed border-collapse border border-gray-300 text-[12px]">
            <thead className="bg-teal-50 text-teal-900 text-[11px] font-black uppercase">
              <tr>
                <th className="px-2 py-2 border border-gray-300 w-[20%] text-center">Ngày đi</th>
                <th className="px-2 py-2 border border-gray-300 w-[20%] text-center">Địa bàn</th>
                <th className="px-2 py-2 border border-gray-300 w-[25%] text-center">Thẩm phán</th>
                <th className="px-2 py-2 border border-gray-300 w-[35%]">Ghi chú vụ việc</th>
                <th className="px-2 py-2 border border-gray-300 text-center text-xs font-black uppercase text-gray-500 w-20">Xóa</th>
              </tr>
            </thead>
           <tbody className="divide-y divide-gray-100 bg-white">
            {inspections
              .filter(item => moment(item.date).isSameOrAfter(moment().startOf('day'))) // DÒNG NÀY SẼ LỌC ẨN NGÀY CŨ NÈ
              .map(item => (
                <tr key={item.id} className="hover:bg-teal-50/50 transition-all font-bold">
      <td className="px-2 py-2 border border-gray-300 text-center text-teal-900">
  <div className="flex flex-col items-center">
    <span className="text-blue-600 font-black flex items-center gap-1">
      🕒 {item.time || "08:00"} 
    </span>
    <span className="text-gray-600 font-bold">
      {moment(item.date).format("DD/MM/YYYY")}
    </span>
  </div>
</td>
                  <td className="px-2 py-2 border border-gray-300 text-center"><span className="bg-teal-100 text-teal-800 px-3 py-1 rounded-full text-[11px] font-black border border-teal-200">📍 {item.commune}</span></td>
                  <td className="px-2 py-2 border border-gray-300 text-center uppercase text-blue-800 italic">{item.judge}</td>
                  <td className="px-2 py-2 border border-gray-300 text-gray-500 italic text-sm">{item.content || "---"}</td>
                  <td className="px-2 py-2 border border-gray-300 text-center">
        <button 
          onClick={() => handleDeleteIns(item.id)} 
          className="p-1 hover:bg-red-100 rounded-full transition-colors group"
          title="Xóa lịch này"
        >
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            className="h-5 w-5 text-red-400 group-hover:text-red-600" 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </td>
    </tr>
  ))}
</tbody>
          </table>
          {inspections.filter(item => moment(item.date).isSameOrAfter(moment().startOf('day'))).length === 0 && (
            <div className="p-20 text-center text-gray-300 font-bold uppercase italic">Chưa có lịch thẩm định nào sắp tới</div>
          )}
        </div>
      </div>
      
    )}

{activeTab === "tiepdan" && (
  <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6 animate-fadeIn">
    {/* 1. KHUNG QUÉT MÃ QR CCCD */}
    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-5 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b">
        <div>
          <h2 className="text-lg md:text-xl font-black text-blue-950 uppercase flex items-center gap-2">
            🪪 Quét CCCD Tiếp Công Dân & Báo Zalo Thư Ký
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Đưa mã QR góc trên bên phải thẻ CCCD vào đầu đọc — Hệ thống tự dò Thẩm phán, Thư ký và gửi thông báo qua Zalo
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => cccdInputRef.current?.focus()}
            className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg text-xs font-bold"
          >
            🎯 Sẵn sàng quét
          </button>
          <button
            type="button"
            onClick={() => setShowClerkZaloModal(true)}
            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-bold"
          >
            ⚙️ Danh bạ Zalo Thư ký ({Object.keys(clerkZaloMap).length})
          </button>
        </div>
      </div>

      {/* Ô nhận dữ liệu từ máy quét QR */}
      <div className="flex gap-2">
        <input
          ref={cccdInputRef}
          type="text"
          autoFocus
          value={qrRawInput}
          onChange={(e) => setQrRawInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleScanCccd(qrRawInput);
            }
          }}
          placeholder="Đặt con trỏ tại đây và quét mã QR trên CCCD (hoặc dán chuỗi QR rồi bấm Enter)..."
          className="flex-1 border-2 border-blue-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 rounded-xl px-4 py-3 text-sm font-bold text-slate-800 outline-none bg-blue-50/30"
        />
        <button
          type="button"
          onClick={() => handleScanCccd(qrRawInput)}
          className="bg-blue-700 hover:bg-blue-800 text-white px-6 py-3 rounded-xl font-black text-xs uppercase tracking-wider shadow-md"
        >
          Tra cứu
        </button>
      </div>

      {/* KẾT QUẢ SAU KHI QUÉT CCCD */}
      {scannedCitizen && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 pt-5 border-t border-dashed border-slate-200">
          {/* Cột trái (5 phần): Thông tin công dân & Chọn Thư ký gửi Zalo */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between border-b pb-2">
              <span className="text-[11px] font-black uppercase text-blue-800 tracking-wider">
                Thông tin định danh CCCD
              </span>
              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                ✓ Hợp lệ
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Họ và tên công dân</span>
              <span className="text-base font-black text-slate-900">{scannedCitizen.fullName}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Số CCCD</span>
                <span className="font-black text-blue-700">{scannedCitizen.cccd}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Số CMND cũ</span>
                <span className="font-semibold text-slate-700">{scannedCitizen.oldCmnd}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Ngày sinh</span>
                <span className="font-bold text-slate-800">{scannedCitizen.dob}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Giới tính / Ngày cấp</span>
                <span className="font-bold text-slate-800">{scannedCitizen.gender} • {scannedCitizen.issueDate}</span>
              </div>
            </div>

            <div className="text-xs">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Nơi thường trú</span>
              <span className="font-semibold text-slate-700">{scannedCitizen.address}</span>
            </div>

            {/* Form ghi nhận mục đích & Chọn Thư ký báo Zalo */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                  Mục đích đến làm việc
                </label>
                <select
                  value={visitPurpose}
                  onChange={(e) => {
                    const val = e.target.value;
                    setVisitPurpose(val);
                    if (val.includes("Trung tâm hòa giải")) {
                      setVisitJudge("Trung tâm hòa giải, đối thoại");
                      setSelectedClerk("");
                      setClerkError(false);
                    } else if (
                      String(visitJudge || "").normalize("NFC").toLowerCase().includes("trung tâm hòa giải")
                    ) {
                      setVisitJudge(
                        val.includes("Nộp đơn khởi kiện")
                          ? "Bộ phận Hành chính - Tư pháp"
                          : ""
                      );
                    }
                  }}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 bg-white"
                >
                  <option>Gặp Thẩm phán / Thư ký giải quyết án</option>
                  <option>Tham gia phiên tòa / Phiên hòa giải</option>
                  <option>Trung tâm hòa giải, đối thoại tại Tòa án</option>
                  <option>Nộp đơn khởi kiện / Yêu cầu giải quyết</option>
                  <option>Nộp tài liệu, chứng cứ bổ sung</option>
                  <option>Nhận văn bản tố tụng / Sao lục bản án</option>
                  <option>Liên hệ công tác khác</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                  Thẩm phán / Bộ phận tiếp nhận
                </label>
                <input
                  type="text"
                  list="tiepdan-targets-list"
                  value={visitJudge}
                  onChange={(e) => {
                    const val = e.target.value;
                    setVisitJudge(val);
                    if (String(val).normalize("NFC").toLowerCase().includes("trung tâm hòa giải")) {
                      setClerkError(false);
                    }
                  }}
                  placeholder="Tự động điền nếu khớp án hoặc chọn Thẩm phán / Bộ phận..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-red-700 bg-white"
                />
                <datalist id="tiepdan-targets-list">
                  <option value="Bộ phận Hành chính - Tư pháp" />
                  <option value="Trung tâm hòa giải, đối thoại" />
                  {(Array.isArray(judgesList) ? judgesList : []).map((name, i) => (
                    <option key={i} value={name} />
                  ))}
                </datalist>

                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setVisitJudge("Bộ phận Hành chính - Tư pháp");
                      if (visitPurpose.includes("Trung tâm hòa giải")) {
                        setVisitPurpose("Nộp đơn khởi kiện / Yêu cầu giải quyết");
                      }
                    }}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border transition-colors ${
                      visitJudge === "Bộ phận Hành chính - Tư pháp"
                        ? "bg-red-700 text-white border-red-700"
                        : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    Hành chính - Tư pháp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVisitJudge("Trung tâm hòa giải, đối thoại");
                      setVisitPurpose("Trung tâm hòa giải, đối thoại tại Tòa án");
                      setSelectedClerk("");
                      setClerkError(false);
                    }}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border transition-colors ${
                      isMediationCenter
                        ? "bg-red-700 text-white border-red-700"
                        : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    Trung tâm hòa giải, đối thoại
                  </button>
                </div>

                <p className="text-[10px] text-slate-500 mt-1 italic">
                  * Mục này chỉ ghi nhận vào sổ — không gửi tin Zalo.
                </p>
              </div>

              {/* CHỌN THƯ KÝ CẦN GẶP -> BẮT BUỘC TRỪ TRUNG TÂM HÒA GIẢI, ĐỐI THOẠI */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-black uppercase text-slate-600">
                    Chọn Thư ký cần gặp{" "}
                    {isMediationCenter ? (
                      <span className="text-emerald-700">(Không bắt buộc)</span>
                    ) : (
                      <span className="text-red-600">(Bắt buộc *)</span>
                    )}
                  </label>
                  {selectedClerk && (
                    selectedClerkZaloInfo ? (
                      <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                        🟢 Đã gắn Zalo
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNewClerkNameInput(selectedClerk);
                          setShowClerkZaloModal(true);
                        }}
                        className="text-[10px] font-black text-amber-800 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded-full"
                      >
                        ⚠️ Chưa gắn Zalo (Bấm cài)
                      </button>
                    )
                  )}
                </div>

                <div className="flex gap-1.5">
                  <select
                    ref={clerkSelectRef}
                    value={selectedClerk}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedClerk(val);
                      if (val) setClerkError(false);
                    }}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-black text-blue-950 outline-none border-2 transition-colors ${
                      clerkError && !selectedClerk && !isMediationCenter
                        ? "border-red-500 bg-red-50 ring-2 ring-red-200"
                        : "border-blue-300 focus:border-blue-600 bg-white"
                    }`}
                  >
                    <option value="">
                      {isMediationCenter
                        ? "-- Không bắt buộc (bỏ trống nếu chỉ đến Trung tâm HG-ĐT) --"
                        : "-- Bắt buộc chọn Thư ký nhận tin Zalo --"}
                    </option>
                    {allClerksList.map((ck) => (
                      <option key={ck} value={ck}>
                        {ck} {clerkZaloMap[ck] ? "✓ (Có Zalo)" : "(Chưa gắn Zalo)"}
                      </option>
                    ))}
                  </select>

                  {selectedClerk && (
                    <button
                      type="button"
                      disabled={isSendingZalo}
                      onClick={async () => {
                        const res = await sendZaloAlertToClerk(selectedClerk, scannedCitizen, matchedCitizenCases);
                        if (res.ok) {
                          showToast(`✅ Đã bắn tin Zalo cho Thư ký ${selectedClerk}!`, "success");
                        } else {
                          showToast(res.reason, "error");
                        }
                      }}
                      className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-[11px] px-3 py-2 rounded-lg shadow whitespace-nowrap"
                    >
                      {isSendingZalo ? "Đang gửi..." : "📨 Gửi Zalo"}
                    </button>
                  )}
                </div>

                {clerkError && !selectedClerk && !isMediationCenter && (
                  <p className="text-[11px] font-bold text-red-600 mt-1">
                    ⚠ Bạn chưa chọn Thư ký — hệ thống không gửi thông báo Zalo cho Thẩm phán.
                  </p>
                )}
              </div>
              
              <div>
                <input
                  type="text"
                  value={visitNote}
                  onChange={(e) => setVisitNote(e.target.value)}
                  placeholder="Ghi chú thêm (nếu có)..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-700 bg-white"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveReception}
                  className={`flex-1 font-black text-xs uppercase py-2.5 rounded-lg shadow transition-colors ${
                    selectedClerk || isMediationCenter
                      ? "bg-red-700 hover:bg-red-800 text-white"
                      : "bg-slate-400 hover:bg-red-600 text-white"
                  }`}
                >
                  {selectedClerk
                    ? "💾 Lưu & Gửi Zalo báo Thư ký"
                    : isMediationCenter
                    ? "💾 Lưu lượt tiếp dân (Trung tâm HG-ĐT)"
                    : "⚠ Chọn Thư ký để Lưu & Gửi Zalo"}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyZaloNotify(scannedCitizen, matchedCitizenCases)}
                  className="bg-slate-700 hover:bg-slate-800 text-white font-black text-xs px-3 py-2.5 rounded-lg shadow"
                  title="Chép nội dung gửi Zalo thủ công"
                >
                  📋 Copy
                </button>
              </div>
            </div>
          </div>

          {/* Cột phải (7 phần): Kết quả đối chiếu Thẩm phán & Vụ án */}
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-xs font-black uppercase text-slate-700 tracking-wider">
              ⚖️ Kết quả đối chiếu hồ sơ án ({matchedCitizenCases.length} vụ khớp tên)
            </h3>

            {matchedCitizenCases.length === 0 ? (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-center space-y-1">
                <p className="text-sm font-black text-amber-900">
                  Chưa tìm thấy vụ án nào mang tên "{scannedCitizen.fullName}" trên lịch
                </p>
                <p className="text-xs text-amber-700">
                  Có thể công dân đến nộp đơn khởi kiện mới, nhận trích lục hoặc án chưa nhập lên hệ thống.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
                {matchedCitizenCases.map((c, idx) => (
                  <div
                    key={c.id || idx}
                    className="bg-blue-50/70 border-2 border-blue-200 rounded-xl p-4 shadow-sm space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="bg-red-700 text-white text-[11px] font-black px-2.5 py-1 rounded-md uppercase">
                        👨‍⚖️ Thẩm phán: {c.judge || "Chưa phân công"}
                      </span>
                      <span className="bg-white border border-blue-200 text-blue-900 text-[11px] font-bold px-2.5 py-1 rounded-md">
                        📝 Thư ký: {c.clerk || "---"}
                      </span>
                    </div>

                    <div className="text-sm font-black text-blue-950 uppercase leading-snug">
                      {c.caseName || "Vụ án chưa cập nhật tên"}
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs bg-white p-2.5 rounded-lg border border-blue-100">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Tư cách tố tụng</span>
                        <span className="font-bold text-emerald-700">{c.roleLabel}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Thời gian lịch</span>
                        <span className="font-black text-slate-800">
                          {c.datetime && moment(c.datetime).isValid()
                            ? moment(c.datetime).format("HH:mm - DD/MM/YYYY")
                            : "Chưa xếp lịch xử"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Phòng / Địa điểm</span>
                        <span className="font-black text-blue-800">{c.room || "---"}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>

    {/* 2. NHẬT KÝ CÔNG DÂN ĐẾN LÀM VIỆC & XUẤT BÁO CÁO EXCEL */}
    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h3 className="text-sm md:text-base font-black text-blue-950 uppercase flex items-center gap-2">
            📋 Nhật ký Công dân đến liên hệ làm việc ({filteredReceptions.length} lượt)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Dữ liệu tự động lưu trữ theo từng ngày — Chọn ngày hoặc tháng bên cạnh để tra cứu và xuất file báo cáo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={receptionFilterMode}
            onChange={(e) => setReceptionFilterMode(e.target.value)}
            className="border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-bold text-slate-700 bg-slate-50 outline-none focus:border-blue-500"
          >
            <option value="day">Xem theo ngày</option>
            <option value="month">Tổng hợp tháng</option>
          </select>

          {receptionFilterMode === "day" ? (
            <input
              type="date"
              value={receptionFilterDate}
              onChange={(e) => setReceptionFilterDate(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 bg-white outline-none focus:border-blue-500"
            />
          ) : (
            <input
              type="month"
              value={receptionFilterMonth}
              onChange={(e) => setReceptionFilterMonth(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 bg-white outline-none focus:border-blue-500"
            />
          )}

          <button
            type="button"
            onClick={handleExportReceptionExcel}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-black text-xs uppercase tracking-wider shadow-sm flex items-center gap-1.5 transition-colors"
          >
            <span>📊</span> Xuất Excel báo cáo
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-slate-200 text-xs">
          <thead className="bg-slate-100 text-[11px] font-black uppercase text-slate-600">
            <tr>
              <th className="p-2 border border-slate-200 w-[6%]">STT</th>
              <th className="p-2 border border-slate-200 w-[12%]">Thời gian</th>
              <th className="p-2 border border-slate-200 w-[23%] text-left">Công dân / CCCD</th>
              <th className="p-2 border border-slate-200 w-[25%] text-left">Nội dung liên hệ</th>
              <th className="p-2 border border-slate-200 w-[18%] text-left">Thẩm phán / Thư ký</th>
              <th className="p-2 border border-slate-200 w-[16%]">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {filteredReceptions.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400 font-bold italic">
                  Không có lượt công dân nào được ghi nhận trong khoảng thời gian này
                </td>
              </tr>
            ) : (
              filteredReceptions.map((rec, index) => (
                <tr key={rec.id} className="hover:bg-blue-50/40">
                  <td className="p-2 border border-slate-200 text-center font-bold text-slate-500">
                    {index + 1}
                  </td>
                  <td className="p-2 border border-slate-200 text-center">
                    <div className="font-black text-slate-800">{moment(rec.createdAt).format("HH:mm")}</div>
                    <div className="text-[10px] text-slate-500">{moment(rec.createdAt).format("DD/MM/YYYY")}</div>
                  </td>
                  <td className="p-2 border border-slate-200">
                    <div className="font-black text-slate-900">{rec.fullName}</div>
                    <div className="text-[11px] text-blue-700 font-semibold">CCCD: {rec.cccd}</div>
                  </td>
                  <td className="p-2 border border-slate-200">
                    <div className="font-bold text-slate-800">{rec.purpose}</div>
                    {rec.note && <div className="text-[11px] text-slate-500 italic">{rec.note}</div>}
                  </td>
                  <td className="p-2 border border-slate-200">
                    <div className="font-black text-red-700">{rec.targetJudge || "---"}</div>
                    {rec.targetClerk && (
                      <div className="text-[11px] text-slate-600 font-semibold">
                        TK: {rec.targetClerk} {rec.zaloSent ? "✅" : ""}
                      </div>
                    )}
                  </td>
                  <td className="p-2 border border-slate-200 text-center">
                    {rec.status === "done" ? (
                      <span className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full font-black text-[10px] uppercase">
                        ✓ Đã tiếp xong
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateDoc(doc(db, "citizen_receptions", rec.id), { status: "done" })}
                        className="bg-amber-100 hover:bg-emerald-600 hover:text-white text-amber-900 px-2.5 py-1 rounded-full font-black text-[10px] uppercase transition-colors"
                      >
                        ⏳ Đang chờ (Bấm xong)
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  </div>
)}

    {activeTab === "config_judges" && (
  <QuanLyThamPhan db={db} showToast={showToast} />
)}

{activeTab === "work_schedule" && (() => {
  // 1. Lọc danh sách trong khung ngày đang chọn để tính 4 thẻ KPI
  const rangeSchedules = workSchedules.filter(item =>
    item.date &&
    (!exportStartDate || item.date >= exportStartDate) &&
    (!exportEndDate || item.date <= exportEndDate)
  );
  const totalCount = rangeSchedules.length;
  const approvedCount = rangeSchedules.filter(i => i.status === 'approved').length;
  const pendingCount = rangeSchedules.filter(i => i.status === 'pending').length;
  const approvedRate = totalCount > 0 ? Math.round((approvedCount / totalCount) * 100) : 0;

  // 2. Lọc thêm theo trạng thái thẻ KPI đang chọn và gom nhóm theo Ngày
  const filteredSchedules = rangeSchedules.filter(item =>
    workStatusFilter === "all" || item.status === workStatusFilter
  );
  const groupedByDate = Object.entries(
    filteredSchedules.reduce((acc, item) => {
      if (!acc[item.date]) acc[item.date] = [];
      acc[item.date].push(item);
      return acc;
    }, {})
  ).sort(([d1], [d2]) => d1.localeCompare(d2));

  // Danh sách đã duyệt dành riêng cho Modal Xem trước / Xuất lịch
  const approvedPreviewList = rangeSchedules
    .filter(i => i.status === 'approved')
    .sort((a, b) => a.date === b.date
      ? (a.time || "").localeCompare(b.time || "")
      : (a.date || "").localeCompare(b.date || "")
    );

  // Điều hướng nhanh lùi / tiến 1 tuần
  const shiftWeek = (delta) => {
    setExportStartDate(moment(exportStartDate).add(delta, 'weeks').startOf('isoWeek').format("YYYY-MM-DD"));
    setExportEndDate(moment(exportStartDate).add(delta, 'weeks').endOf('isoWeek').format("YYYY-MM-DD"));
  };

  const openCreateModal = () => {
    setEditingWorkId(null);
    setWorkForm({
      date: moment().format("YYYY-MM-DD"),
      time: "07:30",
      content: "",
      host: "",
      participants: "Toàn thể cơ quan",
      location: "Phòng họp"
    });
    setWorkModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingWorkId(item.id);
    setWorkForm({
      date: item.date || moment().format("YYYY-MM-DD"),
      time: item.time || "07:30",
      content: item.content || "",
      host: item.host || "",
      participants: item.participants || "",
      location: item.location || ""
    });
    setWorkModalOpen(true);
  };

  return (
    <div className="animate-fadeIn space-y-5 max-w-7xl mx-auto bg-[#FAF8F6] p-5 rounded-2xl border border-[#EFEAE6]">

      {/* THANH TIÊU ĐỀ TRÊN CÙNG GIỐNG MẪU */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[#E9E2DC]">
        <div>
          <h2 className="text-2xl font-extrabold text-[#1F1A17] tracking-tight">Lịch công tác đơn vị</h2>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#7A6F67] mt-0.5">
            TÒA ÁN NHÂN DÂN KHU VỰC 9 - CẦN THƠ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Nhãn trạng thái đồng bộ */}
          <span className="inline-flex items-center gap-1.5 bg-white border border-[#E7E1DC] text-emerald-700 text-xs font-semibold px-3 py-2 rounded-xl shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Đã đồng bộ {moment().format("HH:mm")}
          </span>

          {/* Nút mở Modal Xem trước / Xuất lịch */}
          <button
            type="button"
            onClick={() => setWorkPreviewOpen(true)}
            className="bg-white hover:bg-[#F5F0EC] text-[#3B2E2A] border border-[#DFD6CF] text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
          >
            📄 Xuất lịch tuần
          </button>

          {/* Nút + Thêm lịch màu đỏ đô */}
          {(canApproveWork || userRole === 'thuky') && (
            <button
              type="button"
              onClick={openCreateModal}
              className="bg-[#8B1A1A] hover:bg-[#701313] text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm active:scale-95 transition-all flex items-center gap-1.5"
            >
              <span className="text-sm leading-none">+</span> Thêm lịch
            </button>
          )}
        </div>
      </div>

      {/* THANH CHỌN KHUNG THỜI GIAN & TUẦN */}
      <div className="bg-white p-3 rounded-2xl border border-[#EFE9E4] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => shiftWeek(-1)}
            className="px-2.5 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-xs font-bold"
            title="Tuần trước"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => {
              setExportStartDate(moment().startOf('isoWeek').format("YYYY-MM-DD"));
              setExportEndDate(moment().endOf('isoWeek').format("YYYY-MM-DD"));
            }}
            className="px-3 py-1.5 rounded-lg bg-[#FDF2F2] hover:bg-[#FCE4E4] text-[#8B1A1A] text-xs font-bold border border-[#F3D1D1] transition-colors"
          >
            Tuần này
          </button>
          <button
            type="button"
            onClick={() => {
              setExportStartDate(moment().add(1, 'weeks').startOf('isoWeek').format("YYYY-MM-DD"));
              setExportEndDate(moment().add(1, 'weeks').endOf('isoWeek').format("YYYY-MM-DD"));
            }}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold border border-gray-200 transition-colors"
          >
            Tuần sau
          </button>
          <button
            type="button"
            onClick={() => shiftWeek(1)}
            className="px-2.5 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 text-xs font-bold"
            title="Tuần kế tiếp"
          >
            ▶
          </button>
        </div>
        {/* CHUYỂN ĐỔI CHẾ ĐỘ DANH SÁCH / LỊCH THÁNG */}
<div className="inline-flex bg-[#F3ECE7] p-1 rounded-xl border border-[#E5DBD4]">
  <button
    type="button"
    onClick={() => setWorkViewMode("list")}
    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${workViewMode === "list" ? "bg-white text-[#8B1A1A] shadow-xs" : "text-gray-600 hover:text-gray-900"}`}
  >
    📋 Danh sách
  </button>
  <button
    type="button"
    onClick={() => setWorkViewMode("month")}
    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${workViewMode === "month" ? "bg-white text-[#8B1A1A] shadow-xs" : "text-gray-600 hover:text-gray-900"}`}
  >
    📆 Lịch tháng
  </button>
</div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#FAF8F6] px-3 py-1.5 rounded-xl border border-[#E7E1DC]">
            <span className="text-[11px] font-bold text-gray-500">Từ:</span>
            <input
              type="date"
              value={exportStartDate}
              onChange={e => setExportStartDate(e.target.value)}
              className="bg-transparent text-xs font-bold text-gray-800 outline-none cursor-pointer"
            />
            <span className="text-[11px] font-bold text-gray-500 ml-1">Đến:</span>
            <input
              type="date"
              value={exportEndDate}
              onChange={e => setExportEndDate(e.target.value)}
              className="bg-transparent text-xs font-bold text-gray-800 outline-none cursor-pointer"
            />
          </div>
          <button
            type="button"
            onClick={handleCopyWorkZalo}
            className="bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors"
          >
            📋 Copy Zalo
          </button>
        </div>
      </div>

      {/* 4 THẺ KPI THỐNG KÊ (BẤM ĐỂ LỌC BẢNG) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setWorkStatusFilter("all")}
          className={`bg-white p-4 rounded-2xl border cursor-pointer transition-all flex items-center gap-3.5 ${workStatusFilter === "all" ? "border-[#8B1A1A] ring-2 ring-[#8B1A1A]/10 shadow-sm" : "border-[#EFE9E4] hover:border-gray-300"}`}
        >
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg shrink-0">🗓️</div>
          <div>
            <div className="text-2xl font-black text-gray-900 leading-none">{totalCount}</div>
            <div className="text-xs text-gray-500 font-medium mt-1">Tổng lịch công tác</div>
          </div>
        </div>

        <div
          onClick={() => setWorkStatusFilter("approved")}
          className={`bg-white p-4 rounded-2xl border cursor-pointer transition-all flex items-center gap-3.5 ${workStatusFilter === "approved" ? "border-emerald-600 ring-2 ring-emerald-500/10 shadow-sm" : "border-[#EFE9E4] hover:border-gray-300"}`}
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg shrink-0">✅</div>
          <div>
            <div className="text-2xl font-black text-gray-900 leading-none">{approvedCount}/{totalCount}</div>
            <div className="text-xs text-gray-500 font-medium mt-1">Lịch đã phê duyệt</div>
          </div>
        </div>

        <div
          onClick={() => setWorkStatusFilter("pending")}
          className={`bg-white p-4 rounded-2xl border cursor-pointer transition-all flex items-center gap-3.5 ${workStatusFilter === "pending" ? "border-amber-500 ring-2 ring-amber-500/10 shadow-sm" : "border-[#EFE9E4] hover:border-gray-300"}`}
        >
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg shrink-0">⏳</div>
          <div>
            <div className="text-2xl font-black text-gray-900 leading-none">{pendingCount}</div>
            <div className="text-xs text-gray-500 font-medium mt-1">Lịch đang chờ duyệt</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#EFE9E4] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-[#8B1A1A] flex items-center justify-center text-lg shrink-0">📊</div>
          <div>
            <div className="text-2xl font-black text-gray-900 leading-none">{approvedRate}%</div>
            <div className="text-xs text-gray-500 font-medium mt-1">Tỷ lệ hoàn tất phê duyệt</div>
          </div>
        </div>
      </div>

      {/* BẢNG DANH SÁCH GOM NHÓM THEO NGÀY */}
      {workViewMode === "list" ? (
        <div className="bg-white rounded-2xl border border-[#EFE9E4] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#FAF8F6] text-[#6B5F57] text-[11px] font-bold border-b border-[#EFE9E4]">
                  <th className="py-3.5 px-4 w-[13%]">Giờ & Trạng thái</th>
                  <th className="py-3.5 px-4 w-[34%]">Nội dung công việc</th>
                  <th className="py-3.5 px-4 w-[15%]">Chủ trì</th>
                  <th className="py-3.5 px-4 w-[16%]">Thành phần tham dự</th>
                  <th className="py-3.5 px-4 w-[12%]">Địa điểm</th>
                  <th className="py-3.5 px-4 w-[10%] text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEEA]">
                {groupedByDate.map(([dateKey, items]) => {
                  const thu = moment(dateKey).format("dddd");
                  const thuCap = thu ? thu.charAt(0).toUpperCase() + thu.slice(1) : "";
                  return (
                    <React.Fragment key={dateKey}>
                      {/* DÒNG TIÊU ĐỀ GOM NHÓM NGÀY */}
                      <tr className="bg-[#FDF8F6]">
                        <td colSpan="6" className="py-2.5 px-4 border-y border-[#F2E7E3]">
                          <span className="font-extrabold text-[#8B1A1A] text-[13px]">
                            {thuCap}, ngày {moment(dateKey).format("DD/MM/YYYY")}
                          </span>
                          <span className="text-[#8C7F77] text-xs font-semibold ml-2">
                            • {items.length} sự kiện
                          </span>
                        </td>
                      </tr>

                      {/* CÁC DÒNG SỰ KIỆN TRONG NGÀY */}
                      {items.map(item => (
                        <tr key={item.id} className="hover:bg-[#FCF9F7] transition-colors">
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-bold text-gray-900 text-[14px]">{item.time || "--:--"}</div>
                            {item.status === 'pending' ? (
                              <span className="inline-block mt-1.5 bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-md">
                                Chờ phê duyệt
                              </span>
                            ) : (
                              <span className="inline-block mt-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-md">
                                ✓ Đã duyệt
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 align-top">
                            <div className="font-semibold text-gray-900 leading-snug">{item.content}</div>
                            <div className="text-[11px] text-gray-400 mt-1 space-x-2">
                              <span>Đăng ký: {item.createdBy?.split('@')[0] || "---"}</span>
                              {item.approvedBy && (
                                <span className="text-emerald-600">• Duyệt: {item.approvedBy.split('@')[0]}</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 align-top text-gray-700 font-medium">
                            {item.host || "---"}
                          </td>

                          <td className="py-3.5 px-4 align-top">
                            <span className="inline-block bg-slate-50 text-slate-700 border border-slate-200/80 text-xs px-2.5 py-1 rounded-lg">
                              {item.participants || "---"}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 align-top text-gray-700">
                            {item.location || "---"}
                          </td>

                          <td className="py-3.5 px-4 align-top text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {/* Nút Phê duyệt nhanh */}
                              {canApproveWork && item.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const { doc, updateDoc } = await import('firebase/firestore');
                                    await updateDoc(doc(db, "work_schedules", item.id), {
                                      status: 'approved',
                                      approvedBy: user?.email,
                                      approvedAt: moment().toISOString()
                                    });
                                    showToast("✅ Đã phê duyệt lịch!", "success");
                                  }}
                                  title="Phê duyệt lịch"
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                                >
                                  Duyệt
                                </button>
                              )}

                              {/* Nút Sửa (Admin/Chánh VP hoặc Thư ký khi còn pending) */}
                              {(canApproveWork || (item.createdBy === user?.email && item.status === 'pending')) && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  title="Sửa lịch"
                                  className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-600 text-xs"
                                >
                                  ✏️
                                </button>
                              )}

                              {/* Nút Xóa */}
                              {(canApproveWork || (item.createdBy === user?.email && item.status === 'pending')) && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (confirm("⚠️ Xác nhận xóa lịch công tác này?")) {
                                      const { doc, deleteDoc } = await import('firebase/firestore');
                                      await deleteDoc(doc(db, "work_schedules", item.id));
                                      showToast("Đã xóa lịch!", "success");
                                    }
                                  }}
                                  title="Xóa lịch"
                                  className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 text-xs"
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}

                {groupedByDate.length === 0 && (
                  <tr>
                    <td colSpan="6" className="py-14 text-center text-gray-400 font-medium">
                      Không có lịch công tác nào từ {moment(exportStartDate).format("DD/MM/YYYY")} đến {moment(exportEndDate).format("DD/MM/YYYY")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CHẾ ĐỘ XEM LỊCH THÁNG DẠNG Ô LƯỚI */
        (() => {
          const monthStart = moment(`${workCalendarMonth}-01`, "YYYY-MM-DD").startOf('month');
          const gridStart = monthStart.clone().startOf('isoWeek');
          const gridEnd = monthStart.clone().endOf('month').endOf('isoWeek');
          const calendarDays = [];
          const cursor = gridStart.clone();
          while (cursor.isSameOrBefore(gridEnd, 'day')) {
            calendarDays.push(cursor.clone());
            cursor.add(1, 'day');
          }

          const monthEventsByDate = workSchedules
            .filter(i => workStatusFilter === "all" || i.status === workStatusFilter)
            .reduce((acc, item) => {
              if (!item.date) return acc;
              if (!acc[item.date]) acc[item.date] = [];
              acc[item.date].push(item);
              return acc;
            }, {});

          return (
            <div className="bg-white rounded-2xl border border-[#EFE9E4] shadow-xs overflow-hidden">
              {/* Thanh điều hướng tháng */}
              <div className="px-5 py-3.5 bg-[#FAF8F6] border-b border-[#EFE9E4] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWorkCalendarMonth(moment(`${workCalendarMonth}-01`).subtract(1, 'month').format("YYYY-MM"))}
                    className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-bold"
                  >
                    ◀
                  </button>
                  <h4 className="text-sm font-extrabold text-[#1F1A17] min-w-[140px] text-center uppercase">
                    Tháng {monthStart.format("MM / YYYY")}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setWorkCalendarMonth(moment(`${workCalendarMonth}-01`).add(1, 'month').format("YYYY-MM"))}
                    className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-bold"
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkCalendarMonth(moment().format("YYYY-MM"))}
                    className="ml-2 px-3 py-1.5 rounded-lg bg-[#FDF2F2] text-[#8B1A1A] border border-[#F3D1D1] text-xs font-bold"
                  >
                    Tháng này
                  </button>
                </div>
                <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-gray-500">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Đã duyệt</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" /> Chờ duyệt</span>
                </div>
              </div>

              {/* Hàng tiêu đề Thứ 2 -> Chủ nhật */}
              <div className="grid grid-cols-7 bg-[#FAF8F6] border-b border-[#EFE9E4] text-center text-[11px] font-extrabold text-[#6B5F57] uppercase">
                {["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ Nhật"].map(dayLabel => (
                  <div key={dayLabel} className="py-2.5 border-r last:border-r-0 border-[#EFE9E4]">{dayLabel}</div>
                ))}
              </div>

              {/* Lưới các ngày trong tháng */}
              <div className="grid grid-cols-7">
                {calendarDays.map(dayObj => {
                  const dateStr = dayObj.format("YYYY-MM-DD");
                  const isCurrentMonth = dayObj.month() === monthStart.month();
                  const isToday = dateStr === moment().format("YYYY-MM-DD");
                  const dayEvents = (monthEventsByDate[dateStr] || []).sort((a, b) => (a.time || "").localeCompare(b.time || ""));

                  return (
                    <div
                      key={dateStr}
                      className={`min-h-[118px] p-2 border-r border-b border-[#F1EAE5] flex flex-col gap-1 transition-colors ${isCurrentMonth ? "bg-white" : "bg-[#FAF8F6]/70 text-gray-400"}`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className={`text-xs font-extrabold w-6 h-6 rounded-full flex items-center justify-center ${isToday ? "bg-[#8B1A1A] text-white" : (isCurrentMonth ? "text-gray-800" : "text-gray-400")}`}>
                          {dayObj.date()}
                        </span>
                        {(canApproveWork || userRole === 'thuky') && isCurrentMonth && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingWorkId(null);
                              setWorkForm({
                                date: dateStr,
                                time: "07:30",
                                content: "",
                                host: "",
                                participants: "Toàn thể cơ quan",
                                location: "Phòng họp"
                              });
                              setWorkModalOpen(true);
                            }}
                            title={`Thêm lịch ngày ${dayObj.format("DD/MM/YYYY")}`}
                            className="text-[11px] text-gray-400 hover:text-[#8B1A1A] font-bold px-1 rounded hover:bg-[#FDF2F2]"
                          >
                            +
                          </button>
                        )}
                      </div>

                      {/* Các sự kiện trong ô ngày */}
                      <div className="space-y-1 overflow-y-auto max-h-[86px]">
                        {dayEvents.map(ev => (
                          <div
                            key={ev.id}
                            onClick={() => {
                              if (canApproveWork || (ev.createdBy === user?.email && ev.status === 'pending')) {
                                openEditModal(ev);
                              }
                            }}
                            title={`${ev.time || ""} - ${ev.content}${ev.location ? ` (${ev.location})` : ""}`}
                            className={`text-[10px] leading-tight px-1.5 py-1 rounded-md border cursor-pointer truncate ${
                              ev.status === 'approved'
                                ? "bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100"
                                : "bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100"
                            }`}
                          >
                            <span className="font-extrabold mr-1">{ev.time || ""}</span>
                            <span>{ev.content}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()
      )}
    

      {/* MODAL 1: THÊM / SỬA LỊCH CÔNG TÁC */}
      {workModalOpen && (
        <div className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900">
                  {editingWorkId ? "Cập nhật lịch công tác" : "Đăng ký lịch công tác mới"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {canApproveWork ? "Lịch do lãnh đạo/quản trị tạo sẽ được duyệt ngay." : "Lịch sau khi gửi sẽ chuyển sang trạng thái chờ duyệt."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-gray-200/70 flex items-center justify-center text-gray-500 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Ngày công tác <span className="text-red-500">*</span></label>
                <input type="date" value={workForm.date} onChange={e => setWorkForm({ ...workForm, date: e.target.value })} className={inputBase} />
              </div>

              <div className="md:col-span-6">
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Giờ bắt đầu</label>
                <input type="time" value={workForm.time} onChange={e => setWorkForm({ ...workForm, time: e.target.value })} className={inputBase} />
              </div>

              <div className="md:col-span-12">
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Nội dung công việc <span className="text-red-500">*</span></label>
                <textarea
                  rows="3"
                  placeholder="VD: Họp giao ban đầu tuần, đánh giá tiến độ giải quyết án..."
                  value={workForm.content}
                  onChange={e => setWorkForm({ ...workForm, content: e.target.value })}
                  className={inputBase}
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Chủ trì</label>
                <input type="text" placeholder="VD: Đ/c Nhung - Chánh án" value={workForm.host} onChange={e => setWorkForm({ ...workForm, host: e.target.value })} className={inputBase} />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Thành phần tham dự</label>
                <input type="text" placeholder="VD: Toàn thể đơn vị" value={workForm.participants} onChange={e => setWorkForm({ ...workForm, participants: e.target.value })} className={inputBase} />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Địa điểm</label>
                <input type="text" placeholder="VD: Hội trường 1" value={workForm.location} onChange={e => setWorkForm({ ...workForm, location: e.target.value })} className={inputBase} />
              </div>
            </div>

            <div className="px-6 py-4 bg-[#FAF8F6] border-t border-gray-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setWorkModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!workForm.date || !workForm.content.trim()) {
                    return showToast("Vui lòng nhập đầy đủ Ngày và Nội dung công việc!", "error");
                  }
                  try {
                    const { collection, addDoc, doc, updateDoc } = await import('firebase/firestore');
                    if (editingWorkId) {
                      await updateDoc(doc(db, "work_schedules", editingWorkId), {
                        ...workForm,
                        updatedAt: moment().toISOString(),
                        updatedBy: user?.email
                      });
                      showToast("✅ Đã cập nhật lịch công tác!", "success");
                    } else {
                      const isAutoApprove = canApproveWork;
                      await addDoc(collection(db, "work_schedules"), {
                        ...workForm,
                        status: isAutoApprove ? 'approved' : 'pending',
                        approvedBy: isAutoApprove ? user?.email : null,
                        createdAt: moment().toISOString(),
                        createdBy: user?.email
                      });
                      showToast(isAutoApprove ? "✅ Đã lưu lịch (Đã duyệt)!" : "⏳ Đã gửi đăng ký, chờ phê duyệt!", "success");
                    }
                    setWorkModalOpen(false);
                    setEditingWorkId(null);
                  } catch (e) {
                    showToast("Lỗi lưu lịch: " + e.message, "error");
                  }
                }}
                className="px-5 py-2 rounded-xl bg-[#8B1A1A] hover:bg-[#701313] text-white text-xs font-bold shadow-sm"
              >
                {editingWorkId ? "Lưu thay đổi" : (canApproveWork ? "Lưu & Duyệt ngay" : "Gửi đăng ký")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: XEM TRƯỚC & XUẤT LỊCH TUẦN GIỐNG HÌNH MẪU */}
      {workPreviewOpen && (
        <div className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900">Lịch công tác tuần đã phê duyệt</h3>
              <button
                type="button"
                onClick={() => setWorkPreviewOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-500 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="px-6 py-3 bg-[#FAF8F6] border-b border-gray-200 flex items-center gap-4">
              <button type="button" onClick={() => shiftWeek(-1)} className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-bold">◀</button>
              <div>
                <div className="font-extrabold text-gray-900 text-sm">
                  Từ {moment(exportStartDate).format("DD/MM/YYYY")} đến {moment(exportEndDate).format("DD/MM/YYYY")}
                </div>
                <div className="text-xs text-gray-500">{approvedPreviewList.length} sự kiện đã được phê duyệt</div>
              </div>
              <button type="button" onClick={() => shiftWeek(1)} className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-bold">▶</button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-3">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-600 font-bold">
                    <th className="py-2.5 px-2 w-[5%] text-center">STT</th>
                    <th className="py-2.5 px-2 w-[16%]">Ngày</th>
                    <th className="py-2.5 px-2 w-[8%]">Giờ</th>
                    <th className="py-2.5 px-2 w-[33%]">Nội dung công việc</th>
                    <th className="py-2.5 px-2 w-[13%]">Chủ trì</th>
                    <th className="py-2.5 px-2 w-[13%]">Thành phần</th>
                    <th className="py-2.5 px-2 w-[12%]">Địa điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {approvedPreviewList.map((item, idx) => {
                    const thu = moment(item.date).format("dddd");
                    const thuCap = thu ? thu.charAt(0).toUpperCase() + thu.slice(1) : "";
                    return (
                      <tr key={item.id}>
                        <td className="py-3 px-2 text-center font-semibold text-gray-500">{idx + 1}</td>
                        <td className="py-3 px-2 font-semibold text-gray-800">{thuCap}, {moment(item.date).format("DD/MM/YYYY")}</td>
                        <td className="py-3 px-2 font-bold text-gray-900">{item.time}</td>
                        <td className="py-3 px-2 text-gray-900 font-medium">{item.content}</td>
                        <td className="py-3 px-2 text-gray-700">{item.host || "---"}</td>
                        <td className="py-3 px-2 text-gray-700">{item.participants || "---"}</td>
                        <td className="py-3 px-2 text-gray-700">{item.location || "---"}</td>
                      </tr>
                    );
                  })}
                  {approvedPreviewList.length === 0 && (
                    <tr>
                      <td colSpan="7" className="py-10 text-center text-gray-400">Chưa có lịch nào được duyệt trong tuần này</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* CHÂN MODAL: SAO CHÉP GỬI ZALO - ĐÓNG - IN / PDF - TẢI EXCEL */}
            <div className="px-6 py-3.5 border-t border-gray-200 bg-[#FAF8F6] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCopyWorkZalo}
                className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold flex items-center gap-1.5"
              >
                📋 Sao chép gửi Zalo
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWorkPreviewOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handlePrintWorkSchedule}
                  className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-bold flex items-center gap-1.5"
                >
                  🖨️ In / PDF
                </button>
                <button
                  type="button"
                  onClick={handleExportWorkSchedule}
                  className="px-4 py-2 rounded-xl bg-[#8B1A1A] hover:bg-[#701313] text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
                >
                  📊 Tải Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
})()}

{activeTab === "dashboard" && (
  <div className="bg-white p-8 rounded-2xl shadow-xl border-t-8 border-blue-600 max-w-6xl mx-auto animate-fadeIn relative overflow-hidden">
    
    {/* TRANG TRÍ BACKGROUND NHẸ NHÀNG */}
    <div className="absolute top-[-50px] right-[-50px] text-[200px] opacity-5">👋</div>

    {/* LỜI CHÀO & TÓM TẮT TRẠNG THÁI */}
    <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 relative z-10 border-b border-gray-100 pb-6">
      <div>
        <h2 className="text-3xl md:text-4xl font-black text-blue-900 tracking-tight mb-2">
          Chào ngày mới, <span className="text-blue-600">{userFullName || user?.email?.split('@')[0]}</span>!
        </h2>
        <p className="text-gray-500 font-medium text-sm">
          Hôm nay bạn có <span className="text-red-600 font-black text-lg mx-1">{myPendingCases.length}</span> vụ án đang chờ xử lý. Chúc một ngày làm việc hiệu quả!
        </p>
      </div>
      <div className="mt-4 md:mt-0 text-right">
        <p className="text-3xl font-black text-gray-800 tracking-tighter">{moment().format('HH:mm')}</p>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{moment().format('dddd, DD/MM/YYYY')}</p>
      </div>
    </div>

    {/* 3 THẺ SỐ LIỆU TỔNG QUAN (METRICS) */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10 relative z-10">
      
      <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-2xl border border-blue-200 shadow-sm hover:-translate-y-1 transition-transform">
        <div className="flex justify-between items-start">
          <p className="text-xs font-black text-blue-800 uppercase tracking-widest">Tổng án đang ôm</p>
          <span className="p-2 bg-blue-200 text-blue-700 rounded-lg text-xl">📁</span>
        </div>
        <p className="text-5xl font-black text-blue-900 mt-4">{myCases.length}</p>
      </div>

      <div className="bg-gradient-to-br from-amber-50 to-amber-100 p-6 rounded-2xl border border-amber-200 shadow-sm hover:-translate-y-1 transition-transform">
        <div className="flex justify-between items-start">
          <p className="text-xs font-black text-amber-800 uppercase tracking-widest">Chờ xếp lịch</p>
          <span className="p-2 bg-amber-200 text-amber-700 rounded-lg text-xl">⏳</span>
        </div>
        <p className="text-5xl font-black text-amber-600 mt-4">{myPendingCases.length}</p>
      </div>

      <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 p-6 rounded-2xl border border-emerald-200 shadow-sm hover:-translate-y-1 transition-transform">
        <div className="flex justify-between items-start">
          <p className="text-xs font-black text-emerald-800 uppercase tracking-widest">Sắp xét xử (Sắp tới)</p>
          <span className="p-2 bg-emerald-200 text-emerald-700 rounded-lg text-xl">⚖️</span>
        </div>
        <p className="text-5xl font-black text-emerald-600 mt-4">{myUpcomingTrials.length}</p>
      </div>

    </div>

    {/* DANH SÁCH LỊCH SẮP XỬ CỦA RIÊNG MÌNH */}
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 relative z-10">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span>📅</span> Lịch xét xử sắp tới của bạn
        </h3>
        <button onClick={() => setActiveTab("trial")} className="text-xs font-bold text-blue-600 hover:text-blue-800 underline">
          Xem toàn bộ lịch &rarr;
        </button>
      </div>

      <div className="space-y-4">
        {myUpcomingTrials.length > 0 ? (
          myUpcomingTrials.map(item => (
            <div key={item.id} className="flex flex-col md:flex-row md:items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm gap-4 hover:border-blue-300 transition-colors">
              
              {/* Lốc ngày giờ nổi bật */}
              <div className="bg-blue-600 text-white rounded-lg p-3 text-center shrink-0 w-24">
                <p className="text-[10px] font-black uppercase mb-1 opacity-80">{moment(item.datetime).format('MMM')}</p>
                <p className="text-2xl font-black leading-none mb-1">{moment(item.datetime).format('DD')}</p>
                <p className="text-[11px] font-bold bg-blue-800 rounded py-0.5">{moment(item.datetime).format('HH:mm')}</p>
              </div>

              {/* Thông tin án */}
              <div className="flex-1">
                <div className="flex gap-2 items-center mb-1.5">
                  <span className="text-[10px] font-black uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                    {item.caseType}
                  </span>
                  <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-700 px-2 py-0.5 rounded border border-amber-200">
                    Phòng: {item.room}
                  </span>
                </div>
                <p className="font-bold text-blue-900 text-sm uppercase leading-tight mb-1">{item.caseName}</p>
                <p className="text-xs text-gray-500 font-medium">
                  👥 Đương sự: {item.plaintiff || "---"} {item.defendant ? ` - ${item.defendant}` : ""}
                </p>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-10 bg-white rounded-xl border border-dashed border-slate-300">
            <p className="text-3xl mb-2">🏝️</p>
            <p className="text-slate-500 font-bold text-sm">Bạn chưa có lịch xét xử nào sắp tới. Thật thảnh thơi!</p>
          </div>
        )}
      </div>
    </div>
  </div>
)}
    {activeTab === "nhap_an" && (
  <div className="bg-white p-8 rounded-2xl shadow-2xl border-t-8 border-indigo-900 animate-fadeIn max-w-6xl mx-auto">
    <div className="flex justify-between items-center mb-6">
      <h2 className="text-2xl font-black text-indigo-900 uppercase flex items-center gap-2">
        <span className="text-3xl">🔄</span> Tiếp Nhận & Phân Án Tự Động
      </h2>
      {choPhanAnId && (
        <button onClick={() => {setPhanAnForm({ caseName: "", plaintiff: "", defendant: "", caseType: "Dân sự" }); setChoPhanAnId(null);}} className="text-sm font-bold text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-all border border-red-200">
          ✕ Hủy chọn hồ sơ
        </button>
      )}
    </div>
    
    {/* 1. KHAY CHỨA DANH SÁCH CHỜ PHÂN ÁN */}
    {dsChoPhanAn.length > 0 && (
      <div className="mb-8 bg-amber-50 p-5 rounded-xl border border-amber-200 shadow-inner relative">
        <div className="flex justify-between items-center mb-4 border-b border-amber-200 pb-3">
           <h3 className="text-sm font-black text-amber-800 uppercase flex items-center gap-2">
             <span className="text-xl">📁</span> Danh sách hồ sơ chờ phân án ({dsChoPhanAn.length})
           </h3>
           
           {/* NÚT PHÂN ÁN ĐỒNG LOẠT THẦN THÁNH */}
           {(isChanHan || isAdmin) && (
             <button onClick={handlePhanAnDongLoat} className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg text-[11px] font-black uppercase shadow-md transition-all flex items-center gap-2 active:scale-95">
               <span>🚀 Phân Án Đồng Loạt</span>
             </button>
           )}
        </div>
        
        <div className="flex gap-4 overflow-x-auto pb-2 custom-scrollbar">
          {dsDuKienPhanAn.map(item => (
            <div key={item.id} onClick={() => { setPhanAnForm(item); setChoPhanAnId(item.id); }} className={`min-w-[260px] max-w-[260px] p-4 bg-white border-2 rounded-xl cursor-pointer transition-all hover:border-indigo-400 hover:-translate-y-1 hover:shadow-md ${choPhanAnId === item.id ? 'border-indigo-600 shadow-lg bg-indigo-50/50' : 'border-gray-200'}`}>
              <p className="font-bold text-[13px] text-blue-900 line-clamp-2 mb-3 leading-tight" title={item.caseName}>{item.caseName}</p>
              
             {/* KHUNG HIỂN THỊ VÀ CHO PHÉP ĐỔI TRỰC TIẾP THẨM PHÁN */}
<div className="p-2.5 rounded-lg border mb-3 shadow-sm transition-all bg-indigo-50 border-indigo-100">
   
   {/* Ép chữ và màu chữ về chung 1 kiểu ngẫu nhiên */}
   <p className="text-[9px] uppercase font-black mb-1.5 tracking-wider text-indigo-500">
     🤖 PHÂN CÔNG NGẪU NHIÊN:
   </p>

   <select 
      value={item.judge || ""} 
      onChange={(e) => {
          e.stopPropagation(); // Rất quan trọng: Ngăn không cho click nhầm sang việc chọn hồ sơ sửa
          handleChangeJudgeDirectly(item.id, e.target.value);
      }}
      className={`w-full text-xs font-black p-2 rounded outline-none border cursor-pointer ${item.isManual ? 'bg-green-100 text-green-800 border-green-300' : 'bg-white text-indigo-800 border-indigo-200 shadow-inner'}`}
   >
      <option value="">🤖 Tự động (Đề xuất: {item.suggestedJudge})</option>
      {listJudges.map(j => (
         <option key={j.id} value={j.name}>👨‍⚖️ {j.name}</option>
      ))}
   </select>
</div>

              <div className="flex justify-between items-center text-[10px] text-gray-500 pt-2 border-t border-gray-100">
                 <p>Loại án: <span className="font-black text-gray-700">{item.caseType}</span></p>
                 <p className="italic font-medium">Nhập: {item.createdBy?.split('@')[0]}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}

    {/* 2. BẢNG THỐNG KÊ CHI TIẾT (DẠNG EXCEL) */}
      <div className="mb-8 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="bg-indigo-50 px-4 py-3 border-b border-indigo-100 flex items-center justify-between">
          <h3 className="text-[12px] font-black text-indigo-900 uppercase flex items-center gap-2">
            📊 Tổng hợp
          </h3>
          <span className="text-[10px] text-indigo-500 font-bold italic">* Số liệu án đang thụ lý</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-gray-50 text-gray-500 font-black uppercase">
                <th className="p-3 border-b border-r border-gray-200 text-left w-40">Thẩm phán</th>
                {bangMaTranPhanAn.dsLoaiAn.map(type => (
                  <th key={type} className="p-3 border-b border-r border-gray-200 text-center">{type}</th>
                ))}
                {/* ⚡ ĐÃ XÓA 2 CỘT ÁN TỒN VÀ GIẢI QUYẾT, CHỈ GIỮ LẠI TỔNG CỘNG ⚡ */}
                <th className="p-3 border-b border-gray-200 text-center bg-indigo-100 text-indigo-900">Tổng cộng</th>
              </tr>
            </thead>
            
            <tbody>
            {listJudges.map(judge => {
              const statsCuaJudge = bangMaTranPhanAn.stats[judge.name] || {};

              // 1. Kéo số liệu án thực tế (Cộng dồn ngang từ các cột Hình sự, Dân sự...)
              const tongTatCa = Object.values(statsCuaJudge).reduce((acc, val) => acc + (val || 0), 0);
              
              return (
                <tr key={judge.id} className="hover:bg-gray-50 transition-colors">
                  <td 
                    className={`p-3 border-b border-r border-gray-200 font-bold uppercase cursor-pointer transition-all ${manualJudge?.name === judge.name ? 'bg-indigo-600 text-white shadow-inner scale-95' : 'text-blue-900 hover:bg-indigo-50'}`}
                    onClick={() => {
                      setManualJudge(manualJudge?.name === judge.name ? null : judge);
                      showToast(manualJudge?.name === judge.name ? "Đã quay lại AI tự động" : `Đã chọn đích danh Thẩm phán: ${judge.name}`);
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span>{judge.name}</span>
                      {manualJudge?.name === judge.name && <span className="text-[10px] bg-white text-indigo-700 px-1.5 py-0.5 rounded shadow-sm">📍 CHỌN</span>}
                    </div>
                    <p className={`text-[9px] font-normal mt-0.5 ${manualJudge?.name === judge.name ? 'text-indigo-200' : 'text-gray-400'}`}>{judge.role}</p>
                  </td>
                  
                  {bangMaTranPhanAn.dsLoaiAn.map(type => (
                    <td key={type} className="p-3 border-b border-r border-gray-200 text-center font-bold text-gray-600">
                      {statsCuaJudge[type] > 0 ? statsCuaJudge[type] : <span className="text-gray-300">0</span>}
                    </td>
                  ))}

                  {/* CỘT TỔNG CỘNG TỪNG NGƯỜI */}
                  <td className="p-3 border-b border-gray-200 text-center font-black text-red-600 bg-red-50/20 text-[13px]">
                    {tongTatCa > 0 ? tongTatCa : <span className="text-gray-300">0</span>}
                  </td>
                </tr>
              );
            })}
            
            {/* DÒNG TỔNG CỘNG HÀNG DƯỚI CÙNG CỦA CẢ HỆ THỐNG */}
            <tr className="bg-emerald-50 border-t-2 border-emerald-600 font-black text-gray-800">
              <td className="p-3 border-b border-r border-gray-200 text-center uppercase tracking-widest text-emerald-800">
                TỔNG CỘNG
              </td>
              
              {bangMaTranPhanAn.dsLoaiAn.map(type => {
                const tongCungLoai = listJudges.reduce((sum, judge) => sum + (bangMaTranPhanAn.stats[judge.name]?.[type] || 0), 0);
                return (
                  <td key={type} className="p-3 border-b border-r border-gray-200 text-center">
                    {tongCungLoai > 0 ? tongCungLoai : <span className="text-gray-300">0</span>}
                  </td>
                );
              })}

              <td className="p-3 border-b border-gray-200 text-center text-red-600 text-[14px] bg-red-100/50">
                {listJudges.reduce((tongHeThong, judge) => {
                  const statsCuaJudge = bangMaTranPhanAn.stats[judge.name] || {};
                  const tongCuaTP = Object.values(statsCuaJudge).reduce((acc, val) => acc + (val || 0), 0);
                  return tongHeThong + tongCuaTP;
                }, 0)}
              </td>
            </tr>
          </tbody>
          </table>
        </div>
      </div>

   {/* CỘT TRÁI: NHẬP LIỆU */}
      <div className="space-y-4">
        {/* 1. CHIA ĐÔI CỘT: SỐ THỤ LÝ & NGÀY THỤ LÝ */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-black text-gray-500 mb-2 uppercase">Số thụ lý vụ án <span className="text-red-500">*</span></label>
            <input 
              type="text"
              value={phanAnForm.soThuLy || ""}
              onChange={e => setPhanAnForm({...phanAnForm, soThuLy: e.target.value})}
              className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all border-indigo-100 focus:ring-4 focus:ring-indigo-100"
              placeholder="VD: 123/2026/TLST-DS..."
            />
          </div>
          <div>
            <label className="block text-xs font-black text-gray-500 mb-2 uppercase">Ngày thụ lý <span className="text-red-500">*</span></label>
            <input 
              type="date"
              value={phanAnForm.ngayThuLy || ""}
              onChange={e => setPhanAnForm({...phanAnForm, ngayThuLy: e.target.value})}
              className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all border-indigo-100 focus:ring-4 focus:ring-indigo-100"
            />
          </div>
        </div>

        {/* 2. Ô NHẬP TRÍCH YẾU VỤ ÁN */}
        <div>
          <label className="block text-xs font-black text-gray-500 mb-2 uppercase">Trích yếu vụ án <span className="text-red-500">*</span></label>
          <input 
            type="text"
            value={phanAnForm.caseName}
            onChange={e => setPhanAnForm({...phanAnForm, caseName: e.target.value})}
            className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all"
            placeholder="VD: Tranh chấp hợp đồng vay tài sản..."
          />
        </div>

        {/* 3. ĐƯA CHỌN LOẠI ÁN LÊN TRÊN VÀ ĐỔI TÊN MỚI */}
        <div>
          <label className="block text-xs font-black text-gray-500 mb-2 uppercase">Loại án <span className="text-red-500">*</span></label>
          <select 
            value={phanAnForm.caseType}
            onChange={e => setPhanAnForm({...phanAnForm, caseType: e.target.value})}
            className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all"
          >
            <option value="Dân sự">Dân sự</option>
            <option value="Hình sự">Hình sự</option>
            <option value="Hành chính">Hành chính</option>
            <option value="Lao động">Lao động</option>
            <option value="Kinh tế">Kinh tế</option>
            <option value="Hôn nhân & GĐ">Hôn nhân & Gia đình</option>
            <option value="Áp dụng biện pháp xử lý hành chính">Áp dụng BP Xử lý hành chính</option>
          </select>
        </div>

        {/* 4. TỰ ĐỘNG NHẬN DIỆN VAI VẾ ĐƯƠNG SỰ ĐỂ LƯU VÀO ĐÚNG TRƯỜNG DỮ LIỆU */}
        {(phanAnForm.caseType === 'Hình sự' || phanAnForm.caseType === 'cainghien' || phanAnForm.caseType?.includes('Cai nghiện') || phanAnForm.caseType === 'Hành chính') ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Cột trái: BỊ CÁO / NGƯỜI BỊ ĐỀ NGHỊ -> Bắt buộc lưu vào defendant */}
            <div>
              <label className="block text-xs font-black text-gray-500 mb-2 uppercase">{getLabelBenBi(phanAnForm.caseType)}</label>
              <input 
                type="text"
                value={phanAnForm.defendant}
                onChange={e => setPhanAnForm({...phanAnForm, defendant: e.target.value})}
                className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all"
                placeholder="Nhập thông tin..."
              />
            </div>
            {/* Cột phải: BỊ HẠI / CƠ QUAN ĐỀ NGHỊ -> Bắt buộc lưu vào plaintiff */}
            <div>
              <label className="block text-xs font-black text-gray-500 mb-2 uppercase">{getLabelBenKien(phanAnForm.caseType)}</label>
              <input 
                type="text"
                value={phanAnForm.plaintiff}
                onChange={e => setPhanAnForm({...phanAnForm, plaintiff: e.target.value})}
                className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all"
                placeholder="Nhập thông tin..."
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Cột trái: NGUYÊN ĐƠN -> Bắt buộc lưu vào plaintiff */}
            <div>
              <label className="block text-xs font-black text-gray-500 mb-2 uppercase">{getLabelBenKien(phanAnForm.caseType)}</label>
              <input 
                type="text"
                value={phanAnForm.plaintiff}
                onChange={e => setPhanAnForm({...phanAnForm, plaintiff: e.target.value})}
                className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all"
                placeholder="Nhập thông tin..."
              />
            </div>
            {/* Cột phải: BỊ ĐƠN -> Bắt buộc lưu vào defendant */}
            <div>
              <label className="block text-xs font-black text-gray-500 mb-2 uppercase">{getLabelBenBi(phanAnForm.caseType)}</label>
              <input 
                type="text"
                value={phanAnForm.defendant}
                onChange={e => setPhanAnForm({...phanAnForm, defendant: e.target.value})}
                className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all"
                placeholder="Nhập thông tin..."
              />
            </div>
          </div>
        )}

        {/* 5. QUAN HỆ PHÁP LUẬT */}
        <div>
          <label className="block text-xs font-black text-gray-500 mb-2 uppercase">
            Quan hệ pháp luật / Tội danh <span className="text-red-500">*</span>
          </label>
          <input 
            list="quan-he-goy-list" 
            type="text"
            value={phanAnForm.quanHePhapLuat || ""}
            onChange={e => setPhanAnForm({...phanAnForm, quanHePhapLuat: e.target.value})}
            className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-xl font-bold focus:border-indigo-500 outline-none transition-all"
            placeholder="Gõ hoặc chọn từ danh sách gợi ý..."
          />
          
          {/* Datalist tự động thay đổi danh mục dựa vào Loại án đang chọn */}
          <datalist id="quan-he-goy-list">
            {(DANH_MUC_QUAN_HE[phanAnForm.caseType] || []).map((qh, idx) => (
              <option key={idx} value={qh} />
            ))}
          </datalist>
        </div>
        
     {/* ========================================================================= */}
        {/* ĐÃ ÉP CÂN CHO NÚT LÙN LẠI BẰNG LỆNH max-h-[56px]                        */}
        {/* ========================================================================= */}
        <div className="flex gap-3 mt-6">
          <button 
            onClick={handleLuuChoPhanAn}
            className={`flex-1 text-white font-black py-4 rounded-xl shadow-md transition-all active:scale-95 uppercase tracking-widest text-sm max-h-[56px] flex items-center justify-center ${choPhanAnId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-gray-800 hover:bg-black'}`}
          >
            {choPhanAnId ? "✏️ CẬP NHẬT HỒ SƠ" : "LƯU VÀO CHỜ PHÂN ÁN"}
          </button>

          {/* NÚT XÓA CŨNG PHẢI ÉP CÂN CHO BẰNG NHAU */}
          {choPhanAnId && (
            <button   
              onClick={async () => {
                if (window.confirm("⚠️ Bạn có chắc muốn xóa vĩnh viễn hồ sơ này khỏi danh sách chờ không?")) {
                  try {
                    await deleteDoc(doc(db, "schedule", choPhanAnId));
                    showToast("Đã xóa hồ sơ chờ thành công!", "success");
                    
                    setPhanAnForm({ soThuLy: "", caseName: "", plaintiff: "", defendant: "", caseType: "Dân sự", quanHePhapLuat: "" });
                    setChoPhanAnId(null);
                  } catch(e) {
                    showToast("Lỗi xóa: " + e.message, "error");
                  }
                }
              }}
              className="bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border-2 border-red-200 hover:border-red-500 font-black px-5 rounded-xl shadow-sm transition-all active:scale-95 flex items-center justify-center shrink-0 max-h-[56px]"
              title="Xóa hồ sơ khỏi danh sách chờ"
            >
              🗑️ XÓA
            </button>
          )}
        </div>
        {/* ========================================================================= */}

      {/* CỘT PHẢI: KẾT QUẢ PHÂN ÁN BẰNG AI HOẶC CHỌN TAY */}
      <div className="bg-slate-900 p-8 rounded-2xl text-white shadow-2xl relative overflow-hidden border-2 border-indigo-500/30">
        <div className="absolute top-0 right-0 p-4 opacity-10 text-8xl">⚖️</div>
        
        <h3 className="text-indigo-400 font-black uppercase tracking-tighter text-sm mb-4 flex items-center gap-2">
          <span className={`text-2xl font-black ${manualJudge ? 'text-green-300' : 'text-indigo-300'}`}>
                    {manualJudge 
                      ? (parseInt(manualJudge.tonCu) || 0) + schedule.filter(a => {
                          // ⚡ RÀO CHẶN TẠI ĐÂY: Chỉ cộng án mới từ 01/10
                          const dateToFilter = a.assignedAt || a.ngayThuLy || a.createdAt;
                          const now = moment();
                          const moc01Thang10 = now.month() + 1 >= 10 
                            ? moment(`${now.year()}-10-01`).startOf('day') 
                            : moment(`${now.year() - 1}-10-01`).startOf('day');
                            
                          return a.judge === manualJudge.name && 
                                 a.status === 'pending' && 
                                 !a.datetime &&
                                 dateToFilter && 
                                 moment(dateToFilter).isSameOrAfter(moc01Thang10);
                        }).length 
                      : goiYThamPhan()?.tongAnThucTe}
                  </span>
        </h3>

        {/* BỘ LỌC TỰ CHỌN BỔ SUNG (GHI ĐÈ AI) */}
        <div className="mb-6 relative z-10 bg-slate-800/50 p-4 rounded-xl border border-slate-700">
          <label className="block text-[11px] uppercase font-black text-gray-400 mb-2 tracking-widest">
            Thay đổi Thẩm phán:
          </label>
          <select 
            value={manualJudge ? manualJudge.name : ""} 
            onChange={(e) => {
              const selectedName = e.target.value;
              if (!selectedName) {
                setManualJudge(null); // Trả lại quyền phân án cho AI
              } else {
                const judgeObj = listJudges.find(j => j.name === selectedName);
                setManualJudge(judgeObj);
              }
            }}
            className="w-full bg-slate-800 border border-slate-600 text-yellow-400 text-sm font-black p-3 rounded-lg outline-none focus:border-indigo-500 transition-all cursor-pointer shadow-inner"
          >
            <option value="" className="text-white">Hệ thống AI tự tính toán</option>
            {listJudges.map(j => (
              <option key={j.id} value={j.name} className="text-white">
                👨‍⚖️ {j.name} (Đang thụ lý: {parseInt(j.tonCu) || 0} vụ)
              </option>
            ))}
          </select>
        </div>

        {/* HIỂN THỊ THÔNG TIN THẨM PHÁN SẼ ĐƯỢC GIAO */}
        {goiYThamPhan() || manualJudge ? (
          <div className="space-y-6 relative z-10">
            <div className="text-center">
              <p className="text-gray-400 text-xs uppercase font-bold mb-1">
                {manualJudge ? "Thẩm phán được đích danh chọn:" : "Đề xuất Thẩm phán giải quyết:"}
              </p>
              <h4 className={`text-3xl md:text-4xl font-black tracking-tight ${manualJudge ? 'text-green-400' : 'text-yellow-400'}`}>
                {manualJudge ? manualJudge.name : goiYThamPhan()?.name}
              </h4>
              <span className="inline-block mt-2 px-4 py-1 bg-indigo-500/20 border border-indigo-500/40 rounded-full text-[10px] font-black uppercase">
                {manualJudge ? manualJudge.role : goiYThamPhan()?.role}
              </span>
            </div>

            {/* BẢNG THỐNG KÊ SỐ LIỆU ĐANG ÔM */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-center shadow-inner">
                <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Tổng số án</p>
                <div className="flex items-end justify-center gap-1">
                  <span className={`text-2xl font-black ${manualJudge ? 'text-green-300' : 'text-indigo-300'}`}>
                    {manualJudge 
                      ? (parseInt(manualJudge.tonCu) || 0) + schedule.filter(a => a.judge === manualJudge.name && a.status === 'pending' && !a.datetime).length 
                      : goiYThamPhan()?.tongAnThucTe}
                  </span>
                  <span className="text-[10px] mb-1.5 text-gray-400">vụ</span>
                </div>
              </div>

              <div className="bg-white/5 p-4 rounded-xl border border-white/10 text-center shadow-inner">
                <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Định mức</p>
                <div className="flex items-end justify-center gap-1">
                  <span className="text-2xl font-black text-gray-300">
                    {manualJudge ? (manualJudge.weight || 1) * 100 : (goiYThamPhan()?.weight || 1) * 100}
                  </span>
                  <span className="text-[10px] mb-1.5 text-gray-400">%</span>
                </div>
              </div>
            </div>

            {/* NÚT XÁC NHẬN GIAO ÁN ĐƠN LẺ */}
            {(isChanHan || isAdmin) ? (
              choPhanAnId ? (
                <button 
                  onClick={handleLuuPhanAn} 
                  className={`w-full font-black py-4 rounded-xl shadow-xl transition-all active:scale-95 uppercase tracking-widest text-sm ${manualJudge ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}`}
                >
                  XÁC NHẬN GIAO CHO VỤ NÀY
                </button>
              ) : (
                <div className="w-full bg-gray-800/80 border border-gray-700 text-gray-400 font-bold py-4 rounded-xl text-center text-xs px-2 italic">
                  👈 Chọn 1 hồ sơ bên trái để giao lẻ, hoặc bấm "Phân án đồng loạt" ở trên
                </div>
              )
            ) : (
              <div className="w-full bg-gray-800 border border-gray-700 text-gray-500 font-black py-4 rounded-xl text-center uppercase tracking-widest text-sm cursor-not-allowed">
                ⛔ CHỈ CHÁNH ÁN ĐƯỢC PHÊ DUYỆT
              </div>
            )}

          </div>
        ) : (
          <div className="text-center py-10 opacity-50 italic relative z-10">Đang tính toán hoặc chưa có Thẩm phán hợp lệ...</div>
        )}
      </div>

    </div>
    <div className="mt-8 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <div className="bg-emerald-50 px-5 py-4 border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h3 className="text-[14px] font-black text-emerald-900 uppercase flex items-center gap-2">
          ✅ Danh sách án đã phân công ({filteredAssignedCases.length} vụ)
        </h3>
        
        {/* Ô TÌM KIẾM MỚI ĐƯỢC THÊM VÀO ĐÂY */}
        <div className="relative w-full sm:w-72">
          <input 
            type="text" 
            placeholder="🔍 Tìm số thụ lý, trích yếu, thẩm phán..." 
            className="w-full text-[13px] border border-emerald-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
            value={searchAssigned}
            onChange={(e) => setSearchAssigned(e.target.value)}
          />
        </div>
      </div>
      
      <div className="overflow-x-auto max-h-[500px] custom-scrollbar">
        <table className="w-full border-collapse text-[12px]">
          <thead className="sticky top-0 z-10 bg-gray-50 shadow-sm">
            <tr className="text-gray-500 font-black uppercase tracking-wider text-left">
              <th className="p-4 border-b border-gray-200 w-16 text-center">STT</th>
              <th className="p-4 border-b border-gray-200">Số thụ lý / Trích yếu</th>
              <th className="p-4 border-b border-gray-200 w-40">Loại án</th>
              <th className="p-4 border-b border-gray-200">Người giải quyết (Thẩm phán)</th>
              <th className="p-4 border-b border-gray-200 text-center w-40">Trạng thái</th>
              <th className="p-4 border-b border-gray-200 text-center w-32">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {/* SỬ DỤNG MẢNG ĐÃ LỌC filteredAssignedCases THAY VÌ filter TRỰC TIẾP */}
            {filteredAssignedCases.length > 0 ? (
              filteredAssignedCases.map((an, index) => (
                <tr key={an.id} className="hover:bg-emerald-50/50 transition-colors border-b border-gray-100 last:border-0">
                  <td className="p-4 text-center font-bold text-gray-400">{index + 1}</td>
                  <td className="p-4">
                    <p className="font-black text-blue-900 text-[13px]">{an.soThuLy || "Chưa có số thụ lý"}</p>
                    <p className="text-gray-600 font-medium mt-1 line-clamp-2" title={an.caseName}>{an.caseName}</p>
                  </td>
                  <td className="p-4 font-bold text-gray-700">
                    <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[10px] uppercase">
                      {an.caseType}
                    </span>
                  </td>
                  <td className="p-4 font-black text-emerald-700">
                    👨‍⚖️ {an.judge}
                  </td>
                  <td className="p-4 text-center">
                    <span className="inline-block bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold px-3 py-1 rounded-full text-[10px] uppercase">
                       Đã phân án 🎲
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    {(isChanHan || isAdmin) && (
                      <button 
                        onClick={() => handleHuyPhanCong(an.id)}
                        className="bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border border-red-200 font-bold px-3 py-1.5 rounded-lg transition-all text-[10px] uppercase shadow-sm flex items-center justify-center gap-1 mx-auto active:scale-95"
                        title="Thu hồi vụ án này về danh sách chờ"
                      >
                        ↩️ THU HỒI
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6" className="p-8 text-center text-gray-400 font-medium italic">
                  Không tìm thấy vụ án nào phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
    {/* ========================================================= */}
    {/* KHU VỰC BÁO CÁO THỐNG KÊ NHANH                            */}
    {/* ========================================================= */}
    <div className="mt-10 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden relative">
      <div className="absolute top-0 right-0 p-2 opacity-5 text-6xl">📈</div>
      
     {/* HEADER CỦA KHU VỰC THỐNG KÊ KÈM BỘ LỌC THÁNG */}
      <div className="bg-emerald-50 px-5 py-4 border-b border-emerald-100 flex flex-col md:flex-row justify-between md:items-center gap-3">
        <h3 className="text-sm font-black text-emerald-900 uppercase flex items-center gap-2">
          📊 Thống kê nhanh: Án đã phân công theo loại
        </h3>
        
        {/* THANH CÔNG CỤ CHỌN THÁNG */}
        <div className="flex items-center gap-2 relative z-10">
          <label className="text-[11px] font-black uppercase text-emerald-700 tracking-widest">Thời gian:</label>
          <input 
            type="month" 
            value={statMonth !== "all" ? statMonth : ""}
            onChange={(e) => setStatMonth(e.target.value || "all")}
            disabled={statMonth === "all"}
            className="px-3 py-1.5 border-2 border-emerald-200 rounded-lg text-sm font-bold text-emerald-900 outline-none focus:border-emerald-500 bg-white shadow-sm disabled:bg-gray-100 disabled:text-gray-400"
          />
          <button 
            onClick={() => setStatMonth(statMonth === "all" ? moment().format('YYYY-MM') : "all")}
            className={`px-3 py-1.5 text-[11px] uppercase font-black tracking-widest rounded-lg border-2 shadow-sm transition-all active:scale-95 ${statMonth === "all" ? "bg-emerald-600 text-white border-emerald-700" : "bg-white text-emerald-600 border-emerald-200 hover:bg-emerald-50"}`}
          >
            {statMonth === "all" ? "Trở về từng tháng" : "Xem tất cả"}
          </button>
        <button 
      onClick={handleExportChiTietAn}
      className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase font-black tracking-widest rounded-lg border-2 border-emerald-600 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 transition-all active:scale-95 ml-2"
      title="Xuất danh sách ra file Excel"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
        <polyline points="14 2 14 8 20 8"></polyline>
        <line x1="8" y1="13" x2="16" y2="13"></line>
        <line x1="8" y1="17" x2="16" y2="17"></line>
        <polyline points="10 9 9 9 8 9"></polyline>
      </svg>
      XUẤT EXCEL
    </button>
</div>
      </div>
      
      <div className="p-6">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
          
          {/* Ô Tổng số án */}
          <div className="col-span-2 bg-slate-800 rounded-xl p-5 border border-slate-700 text-center shadow-lg transition-transform hover:scale-105">
            <p className="text-xs font-bold text-slate-400 uppercase mb-2">Tổng số đã phân</p>
            <div className="flex items-end justify-center gap-1">
               <p className="text-4xl font-black text-white">{thongKeLoaiAn.tongSo || 0}</p>
               <p className="text-sm text-slate-400 mb-1">vụ</p>
            </div>
          </div>

          {/* Render linh động các loại án */}
          {danhSachCacLoaiAn.map(type => (
            <div 
              key={type} 
              onClick={() => setSelectedStatType(type)} // <--- THÊM DÒNG NÀY
              className="bg-emerald-50/50 rounded-xl p-4 border border-emerald-100 text-center transition-all hover:-translate-y-1 hover:shadow-md cursor-pointer hover:bg-emerald-100 active:scale-95" // <--- THÊM cursor-pointer VÀ hover:bg-emerald-100
            >
              <p className="text-[10px] font-black text-emerald-800 uppercase mb-2 line-clamp-1" title={type}>{type}</p>
              <p className="text-2xl font-black text-emerald-600">{thongKeLoaiAn?.[type] || 0}</p>
            </div>
          ))}

        </div>
      </div>
    </div>
  </div>
)}
{/* ========================================================= */}
{/* MODAL HIỂN THỊ CHI TIẾT DANH SÁCH ÁN THEO LOẠI            */}
{/* ========================================================= */}
{selectedStatType && (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4" onClick={() => setSelectedStatType(null)}>
    <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
      
      {/* HEADER */}
      <div className="p-5 bg-emerald-700 text-white flex justify-between items-center shrink-0">
        <h3 className="font-black uppercase text-lg tracking-widest flex items-center gap-2">
          <span>📑</span> DANH SÁCH ÁN {selectedStatType} ĐÃ PHÂN CÔNG
        </h3>
        <button onClick={() => setSelectedStatType(null)} className="text-white/70 hover:text-white font-black text-xl transition-colors">✕</button>
      </div>
      
      {/* NỘI DUNG DANH SÁCH (Có thanh cuộn) */}
      <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-slate-50">
        <div className="space-y-4">
          {schedule
            .filter(item => {
               if (item.caseType !== selectedStatType || !item.judge || item.judge === "---") return false;
               const itemMonth = moment(item.createdAt || item.updatedAt || new Date()).format('YYYY-MM');
               return statMonth === "all" || itemMonth === statMonth;
            })
            .map((item, index) => {
              // ==============================================================
              // ⚡ LOGIC TỰ ĐỘNG NHẬN DIỆN TRẠNG THÁI VỤ ÁN (REAL-TIME)
              // ==============================================================
              let trangThaiBadge = <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-[10px] font-black uppercase shadow-sm whitespace-nowrap">⏳ Chờ xếp lịch</span>;
              
              if (item.status === 'completed' || item.status === 'done') {
                  trangThaiBadge = <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-[10px] font-black uppercase shadow-sm whitespace-nowrap">✅ Đã giải quyết</span>;
              } else if (item.status === 'dinh_chi') {
                  trangThaiBadge = <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded text-[10px] font-black uppercase shadow-sm whitespace-nowrap">🛑 Đình chỉ</span>;
              } else if (item.status === 'suspended') {
                  trangThaiBadge = <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded text-[10px] font-black uppercase shadow-sm whitespace-nowrap">⏸️ Tạm ngừng</span>;
              } else if (item.status === 'nghi_an') {
                  trangThaiBadge = <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-[10px] font-black uppercase shadow-sm whitespace-nowrap">⚖️ Đang nghị án</span>;
              } else if (item.datetime) {
                  trangThaiBadge = <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-[10px] font-black uppercase shadow-sm border border-blue-200 whitespace-nowrap">
                      ⏰ Đã lên lịch: {moment(item.datetime).format("DD/MM/YYYY")}
                  </span>;
              }
              // ==============================================================

             return (
                <div key={item.id} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:justify-between md:items-center gap-4 hover:border-emerald-300 transition-colors">
                  <div className="flex-1">
                    
                    {/* HÀNG 1: SỐ THỤ LÝ + NHÃN TRẠNG THÁI */}
                    <div className="flex gap-3 items-center mb-2 flex-wrap">
                      <span className="bg-slate-100 text-slate-700 text-[10px] font-black px-2 py-0.5 rounded border border-slate-200">
                        Số TL: {item.soThuLy || "Chưa cập nhật"}
                      </span>
                      {trangThaiBadge}
                    </div>
                    
                    {/* HÀNG 2: TÊN VỤ ÁN */}
                    <p className="font-bold text-blue-900 text-sm uppercase leading-tight mb-1">
                      {index + 1}. {item.caseName}
                    </p>
                    
                    {/* HÀNG 3: ĐƯƠNG SỰ */}
                    <p className="text-xs text-gray-600 font-medium ml-1">
                      👥 Đương sự: <span className="font-bold">{item.plaintiff || "---"}</span> {item.defendant ? ` - ${item.defendant}` : ""}
                    </p>
                  </div>

                  {/* CỘT BÊN PHẢI: THÔNG TIN THẨM PHÁN */}
                  <div className="text-left md:text-right shrink-0 bg-slate-50 md:bg-transparent p-3 md:p-0 rounded-lg">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Thẩm phán thụ lý</p>
                    <p className="text-sm font-black text-teal-800">🧑‍⚖️ {item.judge || "---"}</p>
                    
                    {/* ⚡ ĐÂY NÈ NÍ: MÁC HỆ THỐNG PHÂN NGẪU NHIÊN ⚡ */}
                    {item.phuongThucPhanAn && (
                      <div className="mt-1.5">
                        <span className="bg-emerald-50 text-emerald-700 text-[9px] font-black uppercase px-2 py-1 rounded-md border border-emerald-200 shadow-sm inline-block">
                          🎲 {item.phuongThucPhanAn}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

          {/* Báo lỗi nếu trống */}
          {schedule.filter(item => item.caseType === selectedStatType && item.judge && item.judge !== "---").length === 0 && (
            <div className="text-center py-12">
              <p className="text-4xl mb-3">📭</p>
              <p className="text-gray-500 font-bold">Chưa có vụ án nào thuộc loại này được phân công.</p>
            </div>
          )}
        </div>
      </div>

      {/* FOOTER: THÊM NÚT XUẤT EXCEL */}
      <div className="p-4 bg-white border-t border-gray-100 shrink-0 flex gap-4">
         <button 
           onClick={handleExportChiTietAn} 
           className="w-1/3 bg-green-600 hover:bg-green-700 text-white py-3 font-black uppercase rounded-xl transition-colors shadow-md flex justify-center items-center gap-2"
         >
           <span>📥 XUẤT EXCEL</span>
         </button>
         
         <button 
           onClick={() => setSelectedStatType(null)} 
           className="w-2/3 bg-slate-200 hover:bg-slate-300 text-slate-700 py-3 font-black uppercase rounded-xl transition-colors shadow-sm"
         >
           ĐÓNG DANH SÁCH
         </button>
      </div>

    </div>
  </div>
)}

{/* TAB GIÁM SÁT: Chỉ hiển thị khi activeTab là 'giam_sat' */}
{activeTab === 'giam_sat' && (
  <div className="animate-fadeIn mt-4 bg-white p-6 rounded-xl shadow-md border border-gray-100">
    
    {/* HEADER CÓ THÊM BỘ LỌC THÁNG VÀ NÚT XUẤT EXCEL */}
    <div className="flex flex-col md:flex-row justify-between md:items-center mb-6 gap-4">
      <h2 className="text-xl font-bold text-teal-800 uppercase flex items-center gap-2">
        🤖 Danh sách án phân tự động 
        <span className="bg-red-100 text-red-700 text-sm py-1 px-3 rounded-full font-bold">
          {danhSachAnPhanTuDong?.length || 0} vụ
        </span>
      </h2>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-sm font-semibold text-gray-600">Lọc theo tháng:</label>
          <input 
            type="month" 
            value={thangLoc}
            onChange={(e) => setThangLoc(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-sm"
          />
          {thangLoc && (
            <button 
              onClick={() => setThangLoc("")} 
              className="text-xs text-red-500 hover:text-red-700 font-medium underline"
            >
              Bỏ lọc
            </button>
          )}
        </div>

        {/* ⚡ NÚT XUẤT EXCEL NÈ NÍ */}
        <button 
          onClick={handleExportGiamSat}
          className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg font-bold text-xs uppercase shadow-md transition-all active:scale-95 border border-green-700"
          title="Xuất Excel danh sách đang hiển thị"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="8" y1="13" x2="16" y2="13"></line>
            <line x1="8" y1="17" x2="16" y2="17"></line>
            <polyline points="10 9 9 9 8 9"></polyline>
          </svg>
          XUẤT EXCEL
        </button>
      </div>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-teal-50 text-teal-900 text-[14px]">
            <th className="border-b border-teal-200 p-3 font-bold text-center">STT</th>
            <th className="border-b border-teal-200 p-3 font-bold w-1/3">Số thụ lý / Trích yếu</th>
            <th className="border-b border-teal-200 p-3 font-bold">Loại án</th>
            <th className="border-b border-teal-200 p-3 font-bold">Thẩm phán nhận</th>
            {/* ⚡ CỘT PHƯƠNG THỨC ⚡ */}
            <th className="border-b border-teal-200 p-3 font-bold text-center">Phương thức</th>
            {/* ⚡ CỘT NGÀY THỤ LÝ ⚡ */}
            <th className="border-b border-teal-200 p-3 font-bold text-center">Ngày thụ lý</th>
            <th className="border-b border-teal-200 p-3 font-bold text-center">Ngày phân</th>
            <th className="border-b border-teal-200 p-3 font-bold text-center">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {danhSachAnPhanTuDong && danhSachAnPhanTuDong.length > 0 ? (
            danhSachAnPhanTuDong.map((an, index) => {
              
              // DỊCH TRẠNG THÁI SANG TIẾNG VIỆT
              let statusText = an.status;
              let statusColor = "bg-gray-100 text-gray-800"; 

              if (an.status === "pending") { statusText = "Đang giải quyết"; statusColor = "bg-yellow-100 text-yellow-800"; }
              else if (an.status === "completed" || an.status === "done") { statusText = "Đã giải quyết"; statusColor = "bg-green-100 text-green-800"; }
              else if (an.status === "cho_len_lich") { statusText = "Chờ xếp lịch"; statusColor = "bg-orange-100 text-orange-800"; }
              else if (an.status === "cho_phan_an") { statusText = "Chờ phân án"; statusColor = "bg-slate-100 text-slate-800"; }
              else if (an.status === "nghi_an") { statusText = "Đang nghị án"; statusColor = "bg-purple-100 text-purple-800"; }
              else if (an.status === "suspended") { statusText = "Tạm ngừng"; statusColor = "bg-pink-100 text-pink-800"; }
              else if (an.status === "dinh_chi") { statusText = "Đình chỉ"; statusColor = "bg-red-100 text-red-800"; }

              return (
              <tr key={an.id} className="hover:bg-gray-50 transition-colors border-b border-gray-100 text-[14px]">
                <td className="p-3 text-center font-medium text-gray-600 align-top">{index + 1}</td>
                
                <td className="p-3 align-top">
                  {editingSoThuLy === an.id ? (
                    <div className="flex items-center gap-2 mb-1">
                      <input
                        type="text"
                        value={tempSoThuLy}
                        onChange={(e) => setTempSoThuLy(e.target.value)}
                        className="border border-blue-400 p-1.5 rounded-md text-sm w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
                        placeholder="Nhập số thụ lý..."
                        autoFocus
                      />
                      <button onClick={() => handleLuuSoThuLy(an.id)} className="text-xl hover:scale-110 transition-transform" title="Lưu">✅</button>
                      <button onClick={() => setEditingSoThuLy(null)} className="text-xl hover:scale-110 transition-transform" title="Hủy">❌</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 mb-1 group">
                      <span className={`font-bold ${an.soThuLy ? "text-blue-700" : "text-gray-400 italic"}`}>
                        {an.soThuLy || "Chưa có STL"}
                      </span>
                      <button
                        onClick={() => {
                          setEditingSoThuLy(an.id);
                          setTempSoThuLy(an.soThuLy || "");
                        }}
                        className="text-gray-400 hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Bấm để sửa Số thụ lý"
                      >
                        ✏️
                      </button>
                    </div>
                  )}
                  <div className="text-gray-800 text-sm font-bold mb-1 leading-tight">{an.caseName}</div>
                  <div className="text-[11px] text-gray-500 font-medium">
                    {an.caseType?.includes("Hình sự") ? (
                      <span><span className="text-red-600">Bị cáo:</span> {an.defendant || "---"} <span className="mx-1">|</span> <span className="text-gray-500">Bị hại:</span> {an.plaintiff || "---"}</span>
                    ) : (an.caseType === "cainghien" || an.caseType?.includes("Cai nghiện") || an.caseType?.includes("xử lý hành chính") || an.caseType?.includes("Hành chính")) ? (
                      <span><span className="text-teal-600">Người bị ĐN:</span> {an.defendant || "---"} <span className="mx-1">|</span> <span className="text-gray-500">CQ ĐN:</span> {an.plaintiff || "---"}</span>
                    ) : (
                      <span><span className="text-gray-500">NĐ:</span> {an.plaintiff || "---"} <span className="mx-1">|</span> <span className="text-gray-500">BĐ:</span> {an.defendant || "---"}</span>
                    )}
                  </div>
                </td>

                <td className="p-3 font-medium text-gray-700 align-top">{an.caseType}</td>
                <td className="p-3 font-bold text-red-700 align-top">{an.judge}</td>

                {/* ⚡ CỘT PHƯƠNG THỨC (CÓ THỂ ĐIỀU CHỈNH BẰNG TAY) ⚡ */}
                <td className="p-3 text-center align-top">
                  <select
                    value={an.isManual ? "true" : "false"}
                    onChange={async (e) => {
                      const isManualValue = e.target.value === "true";
                      try {
                        const { doc, updateDoc } = await import('firebase/firestore');
                        await updateDoc(doc(db, "schedule", an.id), { 
                          isManual: isManualValue,
                          updatedAt: moment().toISOString(),
                          updatedBy: user?.email || "Hệ thống"
                        });
                        showToast("✅ Đã cập nhật phương thức phân án!", "success");
                      } catch (error) {
                        console.error("Lỗi cập nhật:", error);
                        alert("Lỗi cập nhật phương thức!");
                      }
                    }}
                    className={`px-1 py-1.5 rounded-md text-[10px] font-black uppercase border shadow-sm outline-none cursor-pointer transition-all w-full min-w-[105px] ${an.isManual ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'}`}
                    style={{ textAlignLast: "center" }}
                    title="Bấm để thay đổi phương thức"
                  >
                    <option value="false" className="font-bold text-emerald-700 bg-white">🎲 Ngẫu nhiên</option>
                    <option value="true" className="font-bold text-red-700 bg-white">✍️ Chỉ định</option>
                  </select>
                </td>
                
                {/* ⚡ CỘT NGÀY THỤ LÝ ⚡ */}
                <td className="p-3 text-center text-gray-500 align-top font-bold">
                  {an.ngayThuLy ? moment(an.ngayThuLy).format("DD/MM/YYYY") : "---"}
                </td>

                <td className="p-3 text-center text-gray-500 align-top">
  {/* ✅ Lấy đúng ngày phân công ban đầu (ưu tiên assignedAt -> ngayPhan -> createdAt) */}
  {an.assignedAt 
    ? moment(an.assignedAt).format("DD/MM/YYYY HH:mm") 
    : (an.ngayPhan 
        ? moment(an.ngayPhan).format("DD/MM/YYYY HH:mm") 
        : (an.createdAt ? moment(an.createdAt).format("DD/MM/YYYY HH:mm") : "---")
      )
  }
</td>
                
                <td className="p-3 text-center align-top">
                  <span className={`${statusColor} py-1 px-2 rounded-md text-xs font-bold whitespace-nowrap border shadow-sm`}>
                    {statusText}
                  </span>
                </td>
              </tr>
            )})
          ) : (
            <tr>
              {/* Đã tăng colSpan lên 8 cho khớp số lượng cột */}
              <td colSpan="8" className="text-center p-8 text-gray-500 font-medium italic">
                Không tìm thấy vụ án nào trong khoảng thời gian này.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
)}

{/* ========================================================= */} 
 {activeTab === "report" && (
    <div className="animate-fadeIn space-y-8">
      <div className="bg-blue-900 p-8 rounded-2xl text-white shadow-lg flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-black uppercase tracking-tighter">Báo Cáo Kết Quả Xét Xử</h2>
          <p className="opacity-70 font-bold uppercase text-[11px] mt-1 tracking-[0.2em]">Thống kê tổng hợp</p>
        </div>
        <div className="flex items-center gap-3 bg-white/20 p-3 rounded-xl border border-white/30 backdrop-blur-sm shadow-inner">
           <span className="text-[11px] font-black uppercase tracking-widest text-blue-100 hidden sm:block">Chọn tháng:</span>
           <input 
              type="month" 
              value={reportMonth} 
              onChange={e => setReportMonth(e.target.value)} 
              className="bg-white text-blue-900 font-black px-4 py-2 rounded-lg outline-none cursor-pointer shadow-sm" 
           />
           {reportMonth && (
              <button onClick={() => setReportMonth("")} className="text-[10px] bg-red-500 hover:bg-red-600 text-white px-3 py-2.5 rounded-lg font-black uppercase transition-all shadow-md active:scale-95">
                 Toàn thời gian
              </button>
           )}
           
           {/* ⚡ NÚT TẢI BÁO CÁO HỘI THẨM ĐƯỢC RÁP VÀO ĐÂY ⚡ */}
           <button 
             onClick={handleExportThongKeHTND}
             className="ml-2 flex items-center gap-2 bg-pink-600 hover:bg-pink-700 text-white px-4 py-2.5 rounded-lg font-black uppercase text-[10px] tracking-widest shadow-md transition-all active:scale-95 border border-pink-400"
             title="Xuất thống kê số lượng án của Hội thẩm và phát hiện án đổi người sai quy định"
           >
             <span className="text-base">👩‍⚖️</span> Tải B/C Hội Thẩm
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-xl border-l-8 border-l-green-500">
          <h3 className="text-gray-500 font-black text-[11px] uppercase mb-4">✅ Tổng án đã xét xử</h3>
          <p className="text-4xl font-black text-green-600">
            {schedule.filter(i => i.status === 'completed' && (!reportMonth || moment(i.datetime || i.createdAt).format("YYYY-MM") === reportMonth)).length}
          </p>
          <p className="text-[10px] text-gray-400 mt-2 italic font-bold">Toàn bộ án đã giải quyết xong</p>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-xl border-l-8 border-l-blue-500">
          <h3 className="text-gray-500 font-black text-[11px] uppercase mb-4">📁 Án đang chờ xử</h3>
          <p className="text-4xl font-black text-blue-900">
            {schedule.filter(i => i.status === 'pending' && (!reportMonth || moment(i.datetime || i.createdAt).format("YYYY-MM") === reportMonth)).length}
          </p>
          <p className="text-[10px] text-gray-400 mt-2 italic font-bold">Tổng số vụ việc đang thụ lý</p>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-xl border-l-8 border-l-teal-500">
          <h3 className="text-gray-500 font-black text-[11px] uppercase mb-4">🏆 Tỷ lệ giải quyết</h3>
          <p className="text-4xl font-black text-teal-600">
            {(() => {
               const filtered = schedule.filter(i => !reportMonth || moment(i.datetime || i.createdAt).format("YYYY-MM") === reportMonth);
               const completed = filtered.filter(i => i.status === 'completed').length;
               return filtered.length > 0 ? Math.round((completed / filtered.length) * 100) : 0;
            })()}%
          </p>
          <p className="text-[10px] text-gray-400 mt-2 italic font-bold">Dựa trên tổng số án đã nhập</p>
        </div>
      </div>
      {/* TỰ ĐỘNG TÍNH TOÁN VÀ VẼ BIỂU ĐỒ THEO THÁNG ĐƯỢC CHỌN */}
      {(() => {
        const filteredReport = schedule.filter(i => !reportMonth || moment(i.datetime || i.createdAt).format("YYYY-MM") === reportMonth);
        if (filteredReport.length === 0) return null; 
        
        // Dữ liệu Biểu đồ tròn
        const ctStats = {};
        filteredReport.forEach(i => { if(i.caseType) ctStats[i.caseType] = (ctStats[i.caseType] || 0) + 1 });
        const ctData = Object.keys(ctStats).map(key => ({ name: key, value: ctStats[key] }));
        
        // Dữ liệu Danh sách Thẩm phán án chờ
        const jStats = {};
        filteredReport.filter(i => i.status === 'pending').forEach(i => { if(i.judge) jStats[i.judge] = (jStats[i.judge] || 0) + 1 });
        const jData = Object.keys(jStats).map(key => ({ name: key, value: jStats[key] })).sort((a,b) => b.value - a.value);

        return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
               <div className="bg-white shadow-xl rounded-xl p-6 border border-gray-200">
                  <h3 className="text-center font-black text-[13px] text-gray-500 uppercase tracking-widest mb-4">Tỷ lệ theo Loại án</h3>
                  <div className="h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart 
                        data={ctData} 
                        layout="vertical" 
                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" />
                        <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 11}} />
                        <Tooltip />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                          {ctData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
               </div>

               <div className="bg-white shadow-xl rounded-xl p-6 border border-gray-200 flex flex-col">
                  <h3 className="text-center font-black text-[13px] text-gray-500 uppercase tracking-widest mb-4">Án đang chờ xử theo Thẩm phán</h3>
                  <div className="h-[320px] w-full overflow-y-auto pr-2 custom-scrollbar">
                    {jData.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-2">
                        {jData.map((item, index) => (
                          <div key={index} className="flex justify-between items-center border-b border-gray-100 pb-2">
                            <span className="text-[14px] font-bold text-gray-700 truncate pr-2" title={item.name}>
                              <span className="text-gray-400 mr-1.5">{index + 1}.</span>{item.name}
                            </span>
                            <span className="text-[14px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded shadow-sm">{item.value}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-full text-sm font-bold text-gray-400 italic">Không có án chờ xử</div>
                    )}
                  </div>
               </div>
            </div>
        );
      })()}
      <div className="bg-white rounded-2xl shadow-2xl border p-6 mt-8">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-black text-blue-900 uppercase text-lg flex items-center gap-2">
            <span className="text-2xl">📅</span> Chi tiết án đã xét xử theo tháng
          </h3>
        </div>
{/* BẢNG ĐÁNH GIÁ CHẤT LƯỢNG XÉT XỬ CỦA THẨM PHÁN */}
      <div className="bg-white rounded-2xl shadow-2xl border p-6 mt-8 border-t-8 border-t-red-600">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-black text-red-800 uppercase text-lg flex items-center gap-2">
            <span className="text-2xl">⚖️</span> Đánh giá Chất lượng Xét xử (Tỷ lệ Hủy/Sửa án)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse border border-gray-300 text-[12px]">
            <thead className="bg-red-50 text-red-900 text-[11px] font-black uppercase">
              <tr>
                <th className="px-2 py-3 border border-gray-300 text-left">Thẩm phán</th>
                <th className="px-2 py-3 border border-gray-300">Án đã giải quyết</th>
                <th className="px-2 py-3 border border-gray-300 text-orange-700">Bị Kháng cáo/Kháng nghị</th>
                <th className="px-2 py-3 border border-gray-300 text-red-600 bg-red-100">Bị HỦY (Lỗi chủ quan)</th>
                <th className="px-2 py-3 border border-gray-300 text-amber-600 bg-amber-100">Bị SỬA (Lỗi chủ quan)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {chatLuongXetXu.map((tp, idx) => (
                <tr key={idx} className="hover:bg-red-50/30 transition-all">
                   <td className="px-2 py-2 border border-gray-300 font-black text-blue-900 text-left">{tp.name}</td>
                   <td className="px-2 py-2 border border-gray-300 font-bold text-gray-700">{tp.tongAn}</td>
                   <td className="px-2 py-2 border border-gray-300 font-bold text-orange-600">{tp.biKhangCao}</td>
                   <td className="px-2 py-2 border border-gray-300 font-black text-red-600 text-lg bg-red-50/50">{tp.biHuy}</td>
                   <td className="px-2 py-2 border border-gray-300 font-black text-amber-600 text-lg bg-amber-50/50">{tp.biSua}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[10px] text-gray-500 italic font-bold mt-2">* Lưu ý: Bảng thống kê này chỉ tính những vụ án bị Hủy/Sửa do <b>Lỗi chủ quan</b> của Thẩm phán để làm cơ sở bình xét thi đua.</p>
        </div>
      </div>

        <div className="space-y-6">
          {completedByMonth.map((monthData, idx) => (
            <div key={idx} className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
               <div className="bg-gray-50 p-4 border-b border-gray-200 flex justify-between items-center">
                  <h4 className="font-black text-blue-950 text-sm uppercase">Tháng {monthData.month}</h4>
                  <span className="bg-green-100 text-green-800 px-4 py-1.5 rounded-full text-[11px] font-black uppercase tracking-wider border border-green-200">
                     Hoàn thành: {monthData.count} vụ
                  </span>
               </div>
               
               <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse border border-gray-300 text-[12px]">
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {monthData.cases.map(item => (
                        <tr key={item.id} className="hover:bg-blue-50/30 transition-all">
                           <td className="px-2 py-2 border border-gray-300 text-[13px] font-bold text-blue-900 uppercase w-[40%] leading-tight">{item.caseName}</td>
                           <td className="px-2 py-2 border border-gray-300 text-[12px] text-gray-600 font-bold w-[20%]">{item.caseType} / {item.trialCount}</td>
                           <td className="px-2 py-2 border border-gray-300 text-[12px] text-gray-500 italic font-medium w-[25%]">👨‍⚖️ TP: {item.judge}</td>
                           <td className="px-2 py-2 border border-gray-300 text-[12px] text-right text-gray-500 font-bold w-[15%]">Ngày xử: {moment(item.datetime).format("DD/MM/YYYY")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
               </div>
            </div>
          ))}
          
          {completedByMonth.length === 0 && (
            <div className="text-center py-16">
              <p className="text-gray-300 font-black text-2xl uppercase tracking-widest mb-2">Chưa có dữ liệu</p>
              <p className="text-gray-400 text-sm italic">Hệ thống sẽ tự động tổng hợp khi có vụ án được đánh dấu "Đã xử xong"</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )}
  {activeTab === "news_admin" && (
        <QuanLyTinTuc />
      )}
      {activeTab === "post_news" && (
  <div className="animate-fadeIn space-y-6 max-w-4xl mx-auto">
    <div className="bg-white p-8 rounded-xl shadow-xl border border-gray-200">
      <h2 className="text-2xl font-black text-blue-900 uppercase mb-6 flex items-center gap-2">
        <span className="text-3xl">✍️</span> Đăng Tin Tức Mới
      </h2>
      <div className="space-y-5">
        <div>
          <label className="block text-xs font-black uppercase text-gray-600 mb-2">Tiêu đề bản tin</label>
          <input type="text" value={newsForm.title} onChange={e => setNewsForm({...newsForm, title: e.target.value})} className={inputBase} placeholder="Nhập tiêu đề..." />
        </div>
        <div className="flex gap-4">
          <div className="w-1/3">
            <label className="block text-xs font-black uppercase text-gray-600 mb-2">Ngày đăng</label>
            <input type="date" value={newsForm.date} onChange={e => setNewsForm({...newsForm, date: e.target.value})} className={inputBase} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-black uppercase text-gray-600 mb-2">Nội dung</label>
          <textarea rows="5" value={newsForm.content} onChange={e => setNewsForm({...newsForm, content: e.target.value})} className={inputBase} placeholder="Nhập nội dung bản tin..." />
        </div>
        <button onClick={handlePostNews} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-4 rounded-lg uppercase shadow-lg transition-all">
          Đăng lên Cổng thông tin
        </button>
      </div>
    </div>
  </div>
)}

{activeTab === "manage_portal" && (
  <div className="space-y-10 max-w-5xl mx-auto animate-fadeIn">
    {/* FORM ĐĂNG VĂN BẢN */}
    <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-200">
      <h3 className="font-black text-blue-900 uppercase mb-4 flex items-center gap-2">⚖️ Cập nhật Văn bản mới</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input type="text" id="docTitle" placeholder="Tên văn bản/nghị quyết..." className={inputBase} />
        <input type="text" id="docUrl" placeholder="Đường dẫn tải file (PDF/Drive)..." className={inputBase} />
        <button 
          onClick={async () => {
            const title = document.getElementById('docTitle').value;
            const fileUrl = document.getElementById('docUrl').value;
            if(title && fileUrl) {
              await addDoc(collection(db, "legal_docs"), { title, fileUrl, createdAt: moment().toISOString() });
              showToast("Đã thêm văn bản!");
            }
          }}
          className="md:col-span-2 bg-blue-600 text-white font-black py-3 rounded-lg uppercase"
        >
          Thêm vào danh sách
        </button>
      </div>
    </div>

    {/* FORM ĐĂNG LIÊN KẾT NHANH */}
    <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-200">
      <h3 className="font-black text-gray-700 uppercase mb-4 flex items-center gap-2">🔗 Quản lý Liên kết nhanh</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input type="text" id="linkTitle" placeholder="Tên nút (VD: Án lệ điện tử)..." className={inputBase} />
        <input type="text" id="linkUrl" placeholder="Link web liên kết..." className={inputBase} />
        <button 
          onClick={async () => {
            const title = document.getElementById('linkTitle').value;
            const url = document.getElementById('linkUrl').value;
            if(title && url) {
              await addDoc(collection(db, "quick_links"), { title, url, order: quickLinks.length + 1 });
              showToast("Đã tạo liên kết!");
            }
          }}
          className="md:col-span-2 bg-gray-800 text-white font-black py-3 rounded-lg uppercase"
        >
          Tạo nút liên kết
        </button>
      </div>
    </div>
  </div>
)}
      {activeTab === "roles" && (
        <QuanLyPhanQuyen />
      )}
      {/* QUẢN LÝ CÔNG VIỆC THƯ KÝ */}
{activeTab === "tasks" && (
  <QuanLyCongViec 
     db={db} 
     userEmail={user?.email} 
     userRole={userRole} 
     clerksList={clerksList} 
     showToast={showToast} 
  />
)}
      
      {activeTab === "manage_portal" && (
  <QuanLyPortal db={db} userEmail={user?.email} showToast={showToast} />
)}
      {activeTab === "logs" && (
        <NhatKyThaoTac />
      )}
      {user && ( <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around items-center h-[70px] z-[100] shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.1)] pb-safe">
        
        <button 
          onClick={() => {
    setActiveTab("trial"); setViewMode("app"); // Dòng này cực kỳ quan trọng để ẩn Portal nè Ní
  }} 
          className={`flex flex-col items-center justify-center w-full h-full transition-all ${activeTab === 'trial' ? 'text-red-700 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
        >
          <span className="text-2xl mb-1">{activeTab === 'trial' ? '⚖️' : '⚖️'}</span>
          <span className="text-[10px] font-black uppercase tracking-wider">Xét xử</span>
        </button>
        
        <button 
          onClick={() => {
    setActiveTab("inspection"); setViewMode("app");
  }} 
          className={`flex flex-col items-center justify-center w-full h-full transition-all ${activeTab === 'inspection' ? 'text-red-700 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
        >
          <span className="text-2xl mb-1">{activeTab === 'inspection' ? '📍' : '📍'}</span>
          <span className="text-[10px] font-black uppercase tracking-wider">Thẩm định</span>
        </button>
        
        <button 
          onClick={() => {
    setActiveTab("report"); setViewMode("app");
  }} 
          className={`flex flex-col items-center justify-center w-full h-full transition-all ${activeTab === 'report' ? 'text-red-700 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
        >
          <span className="text-2xl mb-1">{activeTab === 'report' ? '📊' : '📊'}</span>
          <span className="text-[10px] font-black uppercase tracking-wider">Báo cáo</span>
        </button>
        <button 
  onClick={() => {
    setActiveTab("news_admin"); 
    setViewMode("app"); 
  }} 
  className={`flex flex-col items-center justify-center w-full h-full transition-all ${activeTab === 'news_admin' ? 'text-red-700 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
>
  <span className="text-2xl mb-1">✍️</span> 
  <span className="text-[10px] font-black uppercase tracking-wider">Tin tức</span>
</button>

      </div> 
      )}
    </> /* Đóng thẻ Fragment của nhánh App */
  )} 
</div>
</main>

      {selectedEvent && (
  <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4 py-10" onClick={() => setSelectedEvent(null)}>
     
     {/* KHUNG MODAL CHÍNH - Ép max-h-full để nó không bao giờ chui ra khỏi màn hình */}
     <div className="w-full max-w-lg flex flex-col bg-white rounded-[28px] shadow-2xl max-h-full overflow-hidden" onClick={e => e.stopPropagation()}>
        
        {/* ========================================= */}
        {/* 1. HEADER (Màu đỏ) - Đứng im (shrink-0) */}
        {/* ========================================= */}
        <div className="p-6 md:p-8 bg-red-600 text-white shrink-0">
          <p className="text-xs font-black uppercase opacity-80 mb-2 tracking-widest">{selectedEvent.caseType} - {selectedEvent.trialCount}</p>
          <h3 className="text-xl md:text-2xl font-black uppercase leading-tight">{selectedEvent.caseName}</h3>
        </div>
        
        {/* ========================================= */}
        {/* 2. NỘI DUNG (Khúc này sẽ được cuộn) */}
        {/* ========================================= */}
        <div className="p-6 md:p-8 space-y-5 text-gray-900 font-bold overflow-y-auto custom-scrollbar flex-1">
          
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-2xl shrink-0">🕒</div>
            <p className="text-lg font-black text-blue-950">{moment(selectedEvent.datetime).format("HH:mm - DD/MM/YYYY")}</p>
          </div>
          
          <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="w-12 h-12 rounded-full bg-teal-100 flex items-center justify-center text-2xl shrink-0">👥</div>
            <div>
              <p className="text-xs text-gray-500 uppercase mb-1">Thông tin đương sự:</p>
              {selectedEvent.caseType?.includes("Hình sự") ? (
                <div className="space-y-1">
                  <p className="text-base text-red-700 font-black">Bị cáo: {selectedEvent.defendant || "---"}</p>
                  <p className="text-sm font-black text-gray-800">Bị hại / NLQ: {selectedEvent.plaintiff || "---"}</p>
                </div>
              ) : (selectedEvent.caseType?.includes("xử lý hành chính") || selectedEvent.caseType?.includes("Cai nghiện") || selectedEvent.caseType === "cainghien" || selectedEvent.caseType?.includes("Hành chính")) ? (
                <div className="space-y-1">
                  <p className="text-base text-teal-700 font-black">Người bị ĐN: {selectedEvent.defendant || "---"}</p>
                  <p className="text-sm font-black text-gray-800">CQ ĐN: {selectedEvent.plaintiff || "---"}</p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-black text-gray-800">NĐ: {selectedEvent.plaintiff || "---"}</p>
                  <p className="text-sm font-black text-gray-800">BĐ: {selectedEvent.defendant || "---"}</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-2xl shrink-0">👨‍⚖️</div>
            <p className="text-lg">Thẩm phán: {selectedEvent.judge}</p>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-2xl shrink-0">📝</div>
            <p className="text-lg">Thư ký: {selectedEvent.clerk}</p>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center text-2xl shrink-0">🛡️</div>
            <p className="text-lg text-red-700">KSV: {selectedEvent.prosecutor}</p>
          </div>
          
          {/* KHUNG DẤU VẾT VỤ ÁN DẠNG TIMELINE */}
          <div className="p-6 bg-slate-50 rounded-2xl border border-gray-200 mt-6">
            <p className="text-blue-900 font-black uppercase text-xs mb-4 tracking-widest flex items-center gap-2">
              <span className="text-lg">🕵️‍♂️</span> Diễn biến hồ sơ
            </p>
            <div className="relative border-l-2 border-blue-200 ml-3 space-y-5">
               
               <div className="relative pl-6">
                  <span className="absolute -left-[7px] top-1 bg-green-500 w-3 h-3 rounded-full shadow-[0_0_0_4px_#f8fafc]"></span>
                  <p className="text-xs font-black text-gray-800 uppercase">Khởi tạo lịch xét xử</p>
                  <p className="text-[10px] text-gray-500 mt-1">🕒 {selectedEvent.createdAt ? moment(selectedEvent.createdAt).format("HH:mm - DD/MM/YYYY") : "---"} • 👤 {selectedEvent.createdBy}</p>
               </div>

               {selectedEvent.isKhangCao && (
                 <div className="relative pl-6">
                    <span className="absolute -left-[7px] top-1 bg-orange-500 w-3 h-3 rounded-full shadow-[0_0_0_4px_#f8fafc]"></span>
                    <p className="text-xs font-black text-gray-800 uppercase">Ghi nhận Kháng cáo</p>
                    <p className="text-[10px] text-gray-500 mt-1">👤 Hệ thống • {selectedEvent.nguoiKhangCao}</p>
                 </div>
               )}

               {selectedEvent.status === 'completed' && (
                 <div className="relative pl-6">
                    <span className="absolute -left-[7px] top-1 bg-blue-600 w-3 h-3 rounded-full shadow-[0_0_0_4px_#f8fafc]"></span>
                    <p className="text-xs font-black text-blue-700 uppercase">Đã xét xử xong</p>
                    <p className="text-[10px] text-gray-500 mt-1">🕒 {selectedEvent.completedAt ? moment(selectedEvent.completedAt).format("HH:mm - DD/MM/YYYY") : "---"}</p>
                 </div>
               )}

               {selectedEvent.status === 'dinh_chi' && (
                 <div className="relative pl-6">
                    <span className="absolute -left-[7px] top-1 bg-red-600 w-3 h-3 rounded-full shadow-[0_0_0_4px_#f8fafc]"></span>
                    <p className="text-xs font-black text-red-700 uppercase">Đã Đình chỉ vụ án</p>
                    <p className="text-[10px] text-gray-500 mt-1">Lý do: {selectedEvent.lyDoDinhChi}</p>
                 </div>
               )}
               
               <div className="relative pl-6">
                  <span className="absolute -left-[7px] top-1 bg-gray-400 w-3 h-3 rounded-full shadow-[0_0_0_4px_#f8fafc]"></span>
                  <p className="text-xs font-black text-gray-600 uppercase">Cập nhật cuối</p>
                  <p className="text-[10px] text-gray-500 mt-1">🕒 {selectedEvent.updatedAt ? moment(selectedEvent.updatedAt).format("HH:mm - DD/MM/YYYY") : "---"} • 👤 {selectedEvent.updatedBy || "Chưa có thay đổi"}</p>
               </div>
            </div>
          </div>

        </div>

        {/* ========================================= */}
        {/* 3. FOOTER (Nút Đóng) - Đứng im dưới cùng */}
        {/* ========================================= */}
        <div className="p-4 bg-white border-t border-gray-100 shrink-0">
           <button onClick={() => setSelectedEvent(null)} className="w-full bg-blue-900 hover:bg-black text-white py-4 font-black uppercase rounded-xl transition-colors">ĐÓNG</button>
        </div>
        
     </div>
  </div>
)}
      {showLoginModal && !user && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="relative z-10 w-full max-w-[480px] p-8 md:p-10 text-center animate-popIn" style={{ background: 'rgba(20, 30, 70, 0.95)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: '16px', boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.5)' }}>
            <button onClick={() => setShowLoginModal(false)} className="absolute top-4 right-5 text-white/50 hover:text-red-500 text-2xl font-black transition-colors">✕</button>
            <img src="/lgtoaan1.png" alt="Logo" className="mx-auto mb-4 drop-shadow-2xl w-24 h-24 object-contain" />
            <p className="text-[14px] md:text-base font-black uppercase mb-1 tracking-tight text-red-500 drop-shadow-md">HỆ THỐNG NỘI BỘ</p>
            <h1 className="text-[18px] md:text-xl font-black uppercase mb-8 tracking-tight text-yellow-400 drop-shadow-md">ĐĂNG NHẬP CÁN BỘ</h1>
            <form onSubmit={handleLogin} className="space-y-5 flex flex-col items-center">
              <input type="email" placeholder="Email cán bộ..." value={loginEmail} onChange={e => setLoginEmail(e.target.value)} className="w-[90%] px-5 py-3 outline-none text-sm font-bold placeholder-gray-400 text-center transition-all focus:border-blue-400 bg-white text-blue-900 rounded-lg shadow-inner" required />
              <input type="password" placeholder="Mật khẩu..." value={loginPass} onChange={e => setLoginPass(e.target.value)} className="w-[90%] px-5 py-3 outline-none text-sm font-bold placeholder-gray-400 text-center transition-all focus:border-blue-400 bg-white text-blue-900 rounded-lg shadow-inner" required />
              {loginError && (<p className="text-red-400 text-xs font-bold mt-2 bg-red-900/20 py-2 px-4 rounded border border-red-500/30 animate-shake">{loginError}</p>)}
              <button type="submit" onClick={() => setTimeout(() => setShowLoginModal(false), 1500)} className="w-[90%] py-3 mt-4 font-black uppercase text-sm transition-all bg-blue-600 hover:bg-blue-500 text-white rounded-lg shadow-lg active:scale-95">{loading ? "ĐANG KIỂM TRA..." : "ĐĂNG NHẬP"}</button>
            </form>
          </div>
        </div>
      )}

      {showPwdModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4" onClick={() => setShowPwdModal(false)}>
           <div className="w-full max-md bg-white rounded-[28px] shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="p-8 bg-blue-900 text-white text-center font-black uppercase tracking-widest">🔑 ĐỔI MẬT KHẨU</div>
              <form onSubmit={handleChangePassword} className="p-8 space-y-6">
                <div><label className="block text-xs font-black text-gray-600 uppercase mb-2">Mật khẩu mới</label><input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} required className="w-full border-2 border-gray-100 p-4 bg-gray-50 outline-none focus:border-blue-500 font-bold text-gray-900 rounded-xl" minLength={6} /></div>
                <div><label className="block text-xs font-black text-gray-600 uppercase mb-2">Xác nhận mật khẩu</label><input type="password" value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} required className="w-full border-2 border-gray-100 p-4 bg-gray-50 outline-none focus:border-blue-500 font-bold text-gray-900 rounded-xl" minLength={6} /></div>
                <div className="flex gap-4 pt-4"><button type="button" onClick={() => setShowPwdModal(false)} className="w-1/2 bg-gray-200 text-gray-700 font-black py-4 uppercase rounded-xl">HỦY</button><button type="submit" className="w-1/2 bg-blue-600 text-white font-black py-4 uppercase rounded-xl">LƯU</button></div>
              </form>
           </div>
        </div>
      )}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[200] p-4" onClick={() => setShowExportModal(false)}>
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="p-6 bg-green-700 text-white text-center">
                  <h3 className="font-black uppercase text-xl tracking-widest">📊 Tùy Chọn Xuất Excel</h3>
                  <p className="text-[11px] font-medium mt-1 opacity-80 uppercase">Chọn khoảng thời gian xét xử cần trích xuất</p>
              </div>
              <div className="p-8 space-y-6">
                  <div>
                    <label className="block text-xs font-black text-gray-600 uppercase mb-2">Tiêu chí lọc</label>
                    <select 
                      value={exportFilterType} 
                      onChange={e => setExportFilterType(e.target.value)} 
                      className="w-full border-2 border-green-100 p-3 bg-green-50 outline-none focus:border-green-500 font-bold text-green-900 rounded-xl cursor-pointer"
                    >
                      <option value="datetime">📌 Lọc theo Ngày Xét Xử (Án đã đem ra xử)</option>
                      <option value="createdAt">📥 Lọc theo Ngày Nhập Lịch (Án mới thụ lý)</option>
                    </select>
                  </div>
                    <div>
                    <label className="block text-xs font-black text-gray-600 uppercase mb-2">Từ ngày</label>
                    <input type="date" value={exportStart} onChange={e => setExportStart(e.target.value)} className="w-full border-2 border-gray-200 p-3 bg-gray-50 outline-none focus:border-green-500 font-bold text-gray-900 rounded-xl" />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-gray-600 uppercase mb-2">Đến ngày</label>
                    <input type="date" value={exportEnd} onChange={e => setExportEnd(e.target.value)} className="w-full border-2 border-gray-200 p-3 bg-gray-50 outline-none focus:border-green-500 font-bold text-gray-900 rounded-xl" />
                  </div>
                  <div className="pt-2">
                    <label className="flex items-center gap-3 cursor-pointer bg-green-50 p-3 rounded-lg border border-green-200">
                      <input 
                        type="checkbox" 
                        checked={exportUnexportedOnly} 
                        onChange={e => setExportUnexportedOnly(e.target.checked)} 
                        className="w-5 h-5 accent-green-600" 
                      />
                      <span className="text-[11px] font-black text-green-800 uppercase tracking-wide">
                        Lọc bỏ những vụ án đã từng xuất Excel
                      </span>
                    </label>
                  </div>
                  <div className="flex gap-4 pt-2">
                    <button type="button" onClick={() => setShowExportModal(false)} className="w-1/2 bg-gray-200 text-gray-700 font-black py-4 uppercase rounded-xl hover:bg-gray-300 transition-colors">HỦY BỎ</button>
                    <button type="button" onClick={executeExport} className="w-1/2 bg-green-600 text-white font-black py-4 uppercase rounded-xl hover:bg-green-700 transition-colors shadow-lg shadow-green-600/30">XUẤT FILE</button>
                  </div>
              </div>
            </div>
        </div>
      )}
      {showTVMode && (
  <div className="fixed inset-0 bg-slate-950 z-[1000] flex flex-col text-white overflow-hidden font-sans">
    <div className="p-4 md:p-10 border-b border-white/10 flex items-center justify-between">
      <div className="flex items-center gap-4 md:gap-6">
        <img src="/lgtoaan1.png" className="w-12 h-12 md:w-24 md:h-24 object-contain" />
        <div>
          <h1 className="text-lg md:text-4xl font-extralight uppercase tracking-[0.2em] leading-none mb-1 md:mb-3">Lịch Xét Xử</h1>
          <p className="text-[10px] md:text-2xl text-blue-400 font-light uppercase tracking-widest">
            {moment().locale('vi').format("dddd, [Ngày] DD [Tháng] MM [Năm] YYYY")}
          </p>
        </div>
      </div>
      <button onClick={() => setShowTVMode(false)} className="w-10 h-10 md:w-auto md:px-8 md:py-4 bg-red-600/20 md:bg-red-600 rounded-full md:rounded-xl text-red-500 md:text-white font-black hover:bg-red-700 transition-all flex items-center justify-center">
        <span className="md:hidden text-xl">✕</span>
        <span className="hidden md:inline">THOÁT X</span>
      </button>
    </div>

    <div ref={tvScrollRef} className="flex-1 overflow-y-auto p-4 md:p-10 space-y-4 custom-scrollbar">
      {schedule
        .filter(
          (i) =>
            (i.approvalStatus || "approved") === "approved" &&
            i.datetime &&
            moment(i.datetime).isSame(moment(), "day")
        )
        .sort((a, b) => moment(a.datetime).diff(moment(b.datetime)))
        .map((item) => (
          <div key={item.id} className="bg-white/5 border border-white/10 rounded-2xl p-5 md:p-8 space-y-3 md:grid md:grid-cols-4 md:gap-6 md:items-center">
           <div className="flex justify-between items-center md:block md:text-center">
  <span className="text-2xl md:text-5xl font-bold text-blue-500">{moment(item.datetime).format("HH:mm")}</span>
  
  <span className={`md:mt-4 block px-3 py-1 rounded-full text-[10px] md:text-sm font-bold uppercase ${
    item.status === 'completed' 
      ? 'bg-green-500/20 text-green-400' 
      : moment().isBefore(moment(item.datetime)) 
        ? 'bg-blue-500/20 text-blue-400' 
        : 'bg-amber-500/20 text-amber-400 animate-pulse' 
  }`}>
    {item.status === 'completed' 
      ? 'Đã xong' 
      : moment().isBefore(moment(item.datetime)) 
        ? 'Đang chờ' 
        : 'Đang xử'}
  </span>
</div>
            
            <div className="md:col-span-2">
  <h3 className="text-sm md:text-3xl font-bold uppercase leading-tight text-gray-100 mb-2">
    {item.caseName}
  </h3>
  
  <div className="text-[10px] md:text-lg text-blue-300 font-medium mb-3">
    {item.caseType?.includes("Hình sự") ? (
  <>
    <span className="opacity-70">Bị cáo:</span> {item.plaintiff || item.defendant || "---"}
  </>
) : (item.caseType?.includes("xử lý hành chính") || item.caseType?.includes("Cai nghiện") || item.caseType === "cainghien" || item.caseType?.includes("Hành chính")) ? (
  <>
    <span className="opacity-70">Cơ quan ĐN:</span> {item.plaintiff || "---"} 
    <span className="mx-2 opacity-50">|</span> 
    <span className="opacity-70">Người bị ĐN:</span> {item.defendant || "---"}
  </>
) : (
  <>
    <span className="opacity-70">NĐ:</span> {item.plaintiff || "---"} 
    <span className="mx-2 opacity-50">|</span> 
    <span className="opacity-70">BĐ:</span> {item.defendant || "---"}
  </>
)}
  </div>

  <div className="flex flex-wrap gap-x-6 gap-y-2 mt-2 text-[11px] md:text-xl text-gray-400 font-light italic">
    <span>👨‍⚖️ TP: {item.judge}</span>
    <span>📝 TK: {item.clerk}</span>
    <span className="hidden md:inline">|</span>
    <span>📍 Phòng: {item.room}</span>
  </div>
</div>
            
            {/* CỘT BÊN PHẢI CỦA GIAO DIỆN TIVI: THƯ KÝ VÀ NÚT GỌI LOA */}
            <div className="hidden md:flex flex-col items-end gap-3 w-max">
               <span className="bg-white/10 px-6 py-3 rounded-lg text-xl uppercase font-black tracking-widest text-blue-200 border border-blue-500/30">
                  {item.clerk}
               </span>
               
               {/* NÚT BẤM GỌI LOA ĐƯƠNG SỰ */}
               <button 
                  onClick={() => docTenDuongSu(item)} 
                  className="bg-amber-600/30 hover:bg-amber-500 text-amber-300 hover:text-white border border-amber-500/50 px-6 py-3 rounded-lg uppercase font-black tracking-widest transition-all flex items-center gap-2 active:scale-95 cursor-pointer shadow-lg"
                  title="Phát thanh gọi tên đương sự"
               >
                  <span className="text-2xl animate-pulse">📢</span> GỌI ĐƯƠNG SỰ
               </button>
            </div>
          </div>
        ))}

      {schedule.filter(i => i.datetime && moment(i.datetime).isSame(moment(), 'day')).length === 0 && (
        <div className="h-full flex items-center justify-center opacity-20">
          <p className="text-2xl md:text-6xl font-black uppercase tracking-[0.5em] text-center">Hôm nay không có lịch xét xử</p>
        </div>
      )}
    </div>

    <div className="p-4 md:p-8 text-center border-t border-white/5">
      <p className="text-[9px] md:text-xl text-gray-600 font-light uppercase tracking-widest animate-pulse">Hệ thống cập nhật dữ liệu tự động...</p>
    </div>
  </div>
)}
{/* MODAL LỊCH XÉT XỬ THÁNG DÀNH CHO HỘI THẨM NHÂN DÂN */}
{htndModalOpen && (() => {
  const { trialCount, jurorCount, groupedList } = getHtndMonthlyData();
  const monthText = moment(`${htndMonth}-01`).format("MM/YYYY");

  return (
    <div className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header Modal */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-gray-900">Lịch xét xử tháng dành cho Hội thẩm nhân dân</h3>
          <button
            type="button"
            onClick={() => setHtndModalOpen(false)}
            className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-500 font-bold"
          >
            ✕
          </button>
        </div>

        {/* Thanh chọn tháng & thống kê nhanh */}
        <div className="px-6 py-3 bg-[#FAF8F6] border-b border-gray-200 flex items-center gap-4">
          <button
            type="button"
            onClick={() => setHtndMonth(moment(`${htndMonth}-01`).subtract(1, 'month').format("YYYY-MM"))}
            className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-bold"
          >
            ◀
          </button>
          <div>
            <div className="font-extrabold text-gray-900 text-base">Tháng {monthText}</div>
            <div className="text-xs text-gray-500">
              {trialCount} phiên tòa có Hội thẩm • {jurorCount} Hội thẩm được phân công
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHtndMonth(moment(`${htndMonth}-01`).add(1, 'month').format("YYYY-MM"))}
            className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-xs font-bold"
          >
            ▶
          </button>
        </div>

        {/* Bảng chi tiết theo Hội thẩm */}
        <div className="flex-1 overflow-y-auto px-6 py-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 text-gray-600 font-bold">
                <th className="py-2.5 px-2 w-[4%] text-center">STT</th>
                <th className="py-2.5 px-2 w-[14%]">Hội thẩm nhân dân</th>
                <th className="py-2.5 px-2 w-[7%] text-center">Số phiên</th>
                <th className="py-2.5 px-2 w-[14%]">Ngày xét xử</th>
                <th className="py-2.5 px-2 w-[6%]">Giờ</th>
                <th className="py-2.5 px-2 w-[25%]">Vụ án</th>
                <th className="py-2.5 px-2 w-[10%]">Chủ tọa</th>
                <th className="py-2.5 px-2 w-[10%]">Phòng xử</th>
                <th className="py-2.5 px-2 w-[10%]">Cùng tham gia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {groupedList.map(g => (
                <React.Fragment key={g.jurorName}>
                  {g.sessions.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-[#FCF9F7]">
                      {idx === 0 && (
                        <>
                          <td rowSpan={g.sessions.length} className="py-3 px-2 text-center align-top font-semibold text-gray-500">
                            {g.stt}
                          </td>
                          <td rowSpan={g.sessions.length} className="py-3 px-2 align-top font-bold text-gray-900">
                            {g.jurorName}
                          </td>
                          <td rowSpan={g.sessions.length} className="py-3 px-2 text-center align-top font-bold text-gray-800">
                            {g.sessionCount}
                          </td>
                        </>
                      )}
                      <td className="py-3 px-2 align-top text-gray-800">{s.dateLabel}</td>
                      <td className="py-3 px-2 align-top font-semibold text-gray-900">{s.timeLabel}</td>
                      <td className="py-3 px-2 align-top">
                        <div className="font-medium text-gray-900">{s.caseName}</div>
                        {s.caseNumber && <div className="text-[11px] text-gray-500 mt-0.5">Số thụ lý: {s.caseNumber}</div>}
                      </td>
                      <td className="py-3 px-2 align-top text-gray-700">{s.judge}</td>
                      <td className="py-3 px-2 align-top text-gray-700">{s.room}</td>
                      <td className="py-3 px-2 align-top text-gray-600">{s.coJurors}</td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}

              {groupedList.length === 0 && (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-gray-400">
                    Chưa có lịch phân công Hội thẩm nhân dân trong tháng {monthText}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Chân Modal: Sao chép gửi Zalo - Đóng - In/PDF - Tải Excel */}
        <div className="px-6 py-3.5 border-t border-gray-200 bg-[#FAF8F6] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleCopyHtndZalo}
            className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold flex items-center gap-1.5"
          >
            📋 Sao chép gửi Zalo
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHtndModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handlePrintHtndSchedule}
              className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-xs font-bold flex items-center gap-1.5"
            >
              🖨️ In / PDF
            </button>
            <button
              type="button"
              onClick={handleExportHtndExcel}
              className="px-4 py-2 rounded-xl bg-[#8B1A1A] hover:bg-[#701313] text-white text-xs font-bold shadow-sm flex items-center gap-1.5"
            >
              📊 Tải Excel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
})()}
{/* ========================================================= */}
      {/* ⚙️ MODAL GẮN ZALO USER ID CHO TỪNG THƯ KÝ */}
      {/* ========================================================= */}
      {showClerkZaloModal && (
        <div className="fixed inset-0 z-[460] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="bg-blue-950 text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h3 className="font-black text-xs md:text-sm uppercase">
                  ⚙️ Liên kết Tài khoản Zalo Thư ký (Qua Zalo OA)
                </h3>
                <p className="text-[11px] text-blue-200">
                  Mỗi Thư ký chỉ cần nhắn 1 tin bất kỳ vào Zalo OA của Tòa án để lấy mã User ID gắn 1 lần duy nhất
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowClerkZaloModal(false)}
                className="text-slate-300 hover:text-white font-black text-lg px-2"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-2">
                <span className="text-blue-900 font-semibold">
                  Bấm nút bên cạnh để lấy danh sách User ID những người đã quan tâm Zalo OA:
                </span>
                <button
                  type="button"
                  onClick={handleFetchOaFollowers}
                  disabled={isLoadingFollowers}
                  className="bg-blue-700 hover:bg-blue-800 text-white font-black text-[11px] px-3.5 py-2 rounded-lg whitespace-nowrap"
                >
                  {isLoadingFollowers ? "Đang tải..." : "🔄 Lấy danh sách từ Zalo OA"}
                </button>
              </div>

              {oaFollowers.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 max-h-40 overflow-y-auto">
                  <div className="text-[10px] font-black uppercase text-slate-500">
                    Bấm vào tên bên dưới để điền nhanh mã Zalo ID:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {oaFollowers.map((f) => (
                      <button
                        key={f.user_id}
                        type="button"
                        onClick={() => setNewClerkZaloIdInput(f.user_id)}
                        className="bg-white hover:bg-blue-100 border border-slate-300 rounded-lg px-2.5 py-1 text-[11px] font-bold text-slate-800"
                      >
                        {f.display_name} ({f.user_id.slice(0, 8)}...)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-1">
                <div className="md:col-span-5">
                  <input
                    type="text"
                    list="all-clerks-datalist"
                    value={newClerkNameInput}
                    onChange={(e) => setNewClerkNameInput(e.target.value)}
                    placeholder="Họ tên Thư ký (VD: Lê Thị Nghị)"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-bold"
                  />
                  <datalist id="all-clerks-datalist">
                    {allClerksList.map((ck) => (
                      <option key={ck} value={ck} />
                    ))}
                  </datalist>
                </div>
                <div className="md:col-span-5">
                  <input
                    type="text"
                    value={newClerkZaloIdInput}
                    onChange={(e) => setNewClerkZaloIdInput(e.target.value)}
                    placeholder="Dán Zalo User ID vào đây..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-[11px]"
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={() => handleSaveClerkZaloContact(newClerkNameInput, newClerkZaloIdInput)}
                    className="w-full h-full bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-lg py-2"
                  >
                    Lưu
                  </button>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-200 text-xs">
                <thead className="bg-slate-100 font-black uppercase text-[10px] text-slate-600">
                  <tr>
                    <th className="p-2 border border-slate-200 text-left">Họ tên Thư ký</th>
                    <th className="p-2 border border-slate-200 text-left">Zalo User ID</th>
                    <th className="p-2 border border-slate-200 w-20">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(clerkZaloMap).length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-4 text-center text-slate-400 italic">
                        Chưa có Thư ký nào được liên kết Zalo ID
                      </td>
                    </tr>
                  ) : (
                    Object.values(clerkZaloMap).map((item) => (
                      <tr key={item.id}>
                        <td className="p-2 border border-slate-200 font-bold text-slate-900">
                          {item.clerkName}
                        </td>
                        <td className="p-2 border border-slate-200 font-mono text-[11px] text-blue-700">
                          {item.zaloUserId}
                        </td>
                        <td className="p-2 border border-slate-200 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setNewClerkNameInput(item.clerkName);
                              setNewClerkZaloIdInput(item.zaloUserId);
                            }}
                            className="text-blue-600 hover:underline font-bold"
                          >
                            Sửa
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {toast.show && (
        <div className={`fixed bottom-6 right-6 z-[200] px-8 py-4 shadow-2xl font-black text-white rounded-xl ${toast.type === 'error' ? 'bg-red-600' : 'bg-blue-950'}`}>
          {toast.message}
        </div>
      )}
      </div> 
  ); 
}

function QuanLyPhanQuyen() {
  const [users, React_useState] = React.useState([]);
  const [loading, React_setLoading] = React.useState(true);
  const [showAddModal, setShowAddModal] = React.useState(false); 

  const [newInfo, setNewInfo] = React.useState({ hoTen: "", email: "", password: "" });
  const [editingUserId, setEditingUserId] = React.useState(null); 
  const [editingName, setEditingName] = React.useState("");
  const DANH_SACH_QUYEN = [
    { maQuyen: "chanhan", tenQuyen: "Chánh án" }, 
    { maQuyen: "thu_ky", tenQuyen: "Thư ký" },
    { maQuyen: "tham_phan", tenQuyen: "Thẩm phán" },
    { maQuyen: "admin", tenQuyen: "Quản trị viên" }
  ];

  const taiDuLieu = async () => {
    const { collection, getDocs } = await import('firebase/firestore');
    const { db } = await import('./firebase');
    const snapshot = await getDocs(collection(db, "users"));
    React_useState(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    React_setLoading(false);
  };

  React.useEffect(() => { taiDuLieu(); }, []);

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newInfo.email || !newInfo.hoTen) return alert("Điền đủ tên và email nhé bạn!");

    try {
      const { setDoc, doc } = await import('firebase/firestore');
      const { db, auth } = await import('./firebase');
      const { createUserWithEmailAndPassword } = await import('firebase/auth');

      try {
        await createUserWithEmailAndPassword(auth, newInfo.email, newInfo.password || "Toaan@123");
      } catch (authError) {
        if (authError.code === 'auth/email-already-in-use') {
          console.log("Tài khoản đã có trên Auth, chỉ tiến hành tạo hồ sơ quyền.");
        }
      }

      const docId = newInfo.email.replace(/\./g, '_'); 
      await setDoc(doc(db, "users", docId), {
        hoTen: newInfo.hoTen,
        email: newInfo.email.toLowerCase(),
        roles: ["thu_ky"], 
        createdAt: new Date().toISOString()
      });

      alert("✅ Đã đồng bộ cán bộ thành công!");
      setShowAddModal(false);
      setNewInfo({ hoTen: "", email: "", password: "" });
      taiDuLieu(); 
    } catch (error) {
      alert("❌ Lỗi: " + error.message);
    }
  };

  const xuLyDoiQuyen = async (idNhanVien, danhSachQuyenHienTai, maQuyenVuaBam, laDangTick) => {
    let rolesMoi = laDangTick ? [...(danhSachQuyenHienTai || []), maQuyenVuaBam] : (danhSachQuyenHienTai || []).filter(r => r !== maQuyenVuaBam);
    React_useState(users.map(u => u.id === idNhanVien ? { ...u, roles: rolesMoi } : u));
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const { db } = await import('./firebase');
      await updateDoc(doc(db, "users", idNhanVien), { roles: rolesMoi });
    } catch (e) { alert("Lưu thất bại!"); }
  };

  const handleSaveName = async (idNhanVien) => {
    if (!editingName.trim()) return alert("Tên không được để trống bạn ơi!");
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const { db } = await import('./firebase');
      
      await updateDoc(doc(db, "users", idNhanVien), { hoTen: editingName });
      
      React_useState(users.map(u => u.id === idNhanVien ? { ...u, hoTen: editingName } : u));
      
      setEditingUserId(null); 
    } catch (error) {
      alert("❌ Lưu thất bại: " + error.message);
    }
  };
  if (loading) return <div className="p-10 text-center text-blue-600 font-bold">⏳ Đang đồng bộ...</div>;

const handleResetUserPassword = async (emailCanBo) => {
    const xacNhan = window.confirm(`Bạn có chắc muốn gửi Email đặt lại mật khẩu cho tài khoản: ${emailCanBo} không?`);
    if (!xacNhan) return;

    try {
      const { sendPasswordResetEmail } = await import('firebase/auth');
      const { auth } = await import('./firebase');
      
      await sendPasswordResetEmail(auth, emailCanBo);
      alert(`✅ Đã gửi Link đặt lại mật khẩu thành công!\n\nCán bộ vui lòng mở hộp thư email (${emailCanBo}) để nhập mật khẩu mới.`);
    } catch (error) {
      alert("❌ Lỗi gửi email: " + error.message);
    }
  };
  return (
    <div className="animate-fadeIn space-y-6">
      <div className="bg-slate-800 p-6 rounded-2xl text-white shadow-lg flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black uppercase">Cán bộ hệ thống</h2>
          <p className="opacity-70 text-[10px] font-bold uppercase tracking-widest">Danh sách nhân sự & Phân quyền</p>
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-black text-xs uppercase shadow-lg transition-all active:scale-95"
        >
          ➕ THÊM CÁN BỘ
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-200">
        <table className="min-w-full text-left border-collapse border border-gray-300 text-[12px]">
          <thead className="bg-slate-50 text-[11px] font-black uppercase text-slate-500 border-b border-gray-300">
            <tr>
              <th className="px-2 py-2 border border-gray-300">Cán bộ</th>
              <th className="px-2 py-2 border border-gray-300">Quyền hạn (Tick để cấp quyền)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-2 py-2 border border-gray-300">
                  {editingUserId === u.id ? (
                    <div className="flex items-center gap-2 mb-2">
                      <input 
                        type="text" 
                        value={editingName} 
                        onChange={(e) => setEditingName(e.target.value)}
                        className="border-2 border-blue-400 rounded-md px-2 py-1 text-sm font-bold text-blue-900 outline-none w-full shadow-inner"
                        autoFocus
                      />
                      <button onClick={() => handleSaveName(u.id)} className="bg-green-500 hover:bg-green-600 text-white p-1 rounded-sm text-[10px] shadow-sm" title="Lưu">💾</button>
                      <button onClick={() => setEditingUserId(null)} className="bg-gray-300 hover:bg-gray-400 text-gray-700 p-1 rounded-sm text-[10px] shadow-sm" title="Hủy">❌</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 group mb-1">
                      <p className="font-black text-blue-950 capitalize text-[13px]">{u.hoTen}</p>
                      <button 
                        onClick={() => { setEditingUserId(u.id); setEditingName(u.hoTen); }} 
                        className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-blue-500 transition-all cursor-pointer"
                        title="Sửa tên cán bộ"
                      >
                        ✏️
                      </button>
                    </div>
                  )}
                  
                  <p className="text-[11px] text-gray-500 font-bold mb-2">{u.email}</p>
                  <button 
                    onClick={() => handleResetUserPassword(u.email)}
                    className="bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 px-2 py-1 rounded-sm text-[9px] font-black uppercase transition-all shadow-sm flex items-center gap-1 w-max"
                    title="Gửi link khôi phục mật khẩu vào email này"
                  >
                    🔄 Khôi phục MK
                  </button>
                </td>
                <td className="px-2 py-2 border border-gray-300">
                  <div className="flex gap-4">
                    {DANH_SACH_QUYEN.map((q) => {
                      const isActive = (u.roles || []).includes(q.maQuyen);
                      return (
                        <label key={q.maQuyen} className="flex items-center gap-2 cursor-pointer bg-white border px-2 py-1.5 rounded-sm hover:shadow-sm">
                          <input type="checkbox" checked={isActive} onChange={(e) => xuLyDoiQuyen(u.id, u.roles, q.maQuyen, e.target.checked)} className="w-3 h-3 accent-blue-600" />
                          <span className={`text-[10px] font-black uppercase ${isActive ? 'text-blue-700' : 'text-gray-400'}`}>{q.tenQuyen}</span>
                        </label>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-popIn">
            <div className="bg-blue-900 p-6 text-white text-center">
              <h3 className="font-black uppercase tracking-widest">Thêm Cán Bộ Mới</h3>
            </div>
            <form onSubmit={handleAddUser} className="p-8 space-y-5">
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-400 mb-2">Họ và Tên</label>
                <input type="text" value={newInfo.hoTen} onChange={e => setNewInfo({...newInfo, hoTen: e.target.value})} className="w-full border-2 border-gray-100 p-4 rounded-xl outline-none focus:border-blue-500 font-bold" placeholder="VD: Nguyễn Văn A" />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-400 mb-2">Email đăng nhập</label>
                <input type="email" value={newInfo.email} onChange={e => setNewInfo({...newInfo, email: e.target.value})} className="w-full border-2 border-gray-100 p-4 rounded-xl outline-none focus:border-blue-500 font-bold" placeholder="email@toaan.gov.vn" />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-400 mb-2">Mật khẩu (Mặc định)</label>
                <input type="text" value={newInfo.password} onChange={e => setNewInfo({...newInfo, password: e.target.value})} className="w-full border-2 border-gray-100 p-4 rounded-xl outline-none focus:border-blue-500 font-bold" placeholder="Toaan@123" />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setShowAddModal(false)} className="w-1/2 py-4 font-black uppercase text-xs text-gray-400 bg-gray-100 rounded-xl">Hủy</button>
                <button type="submit" className="w-1/2 py-4 font-black uppercase text-xs text-white bg-blue-600 rounded-xl shadow-lg">Lưu hồ sơ</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
// =========================================================================
// COMPONENT: NHẬT KÝ THAO TÁC HỆ THỐNG
// =========================================================================
function NhatKyThaoTac() {
  const [logs, React_useState] = React.useState([]);
  const [loading, React_setLoading] = React.useState(true);

  React.useEffect(() => {
    const taiNhatKy = async () => {
      try {
        const { collection, query, orderBy, limit, getDocs } = await import('firebase/firestore');
        const { db } = await import('./firebase');
        const q = query(collection(db, "logs"), orderBy("thoiGian", "desc"), limit(100));
        const dataSnapshot = await getDocs(q);
        React_useState(dataSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        React_setLoading(false);
      } catch (error) {
        console.error("Lỗi tải nhật ký:", error);
        React_setLoading(false);
      }
    };
    taiNhatKy();
  }, []);

  if (loading) return <div className="p-10 text-center font-bold text-xl text-blue-600 animate-pulse">⏳ Đang trích xuất nhật ký...</div>;

  return (
    <div className="animate-fadeIn space-y-6">
      <div className="bg-amber-800 p-6 rounded-2xl text-white shadow-lg flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black uppercase">Nhật Ký Hệ Thống</h2>
          <p className="opacity-70 text-[10px] font-bold uppercase tracking-widest">Lưu vết 100 thao tác gần nhất</p>
        </div>
        <div className="text-3xl">🕵️‍♂️</div>
      </div>

      <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-200">
        <table className="min-w-full text-left border-collapse border border-gray-300 text-[12px]">
          <thead className="bg-amber-50 text-[11px] font-black uppercase text-amber-900 border-b border-gray-300">
            <tr>
              <th className="px-2 py-2 border border-gray-300 w-[20%] text-center">Thời gian</th>
              <th className="px-2 py-2 border border-gray-300 w-[20%]">Người thực hiện</th>
              <th className="px-2 py-2 border border-gray-300 w-[20%] text-center">Thao tác</th>
              <th className="px-2 py-2 border border-gray-300 w-[40%]">Chi tiết vụ việc</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {logs.map((log) => {
              const thoiGianStr = log.thoiGian ? new Date(log.thoiGian).toLocaleString('vi-VN') : "---";
              return (
                <tr key={log.id} className="hover:bg-amber-50/30 transition-colors">
                  <td className="px-2 py-2 border border-gray-300 text-center text-xs font-bold text-gray-500">{thoiGianStr}</td>
                  <td className="px-2 py-2 border border-gray-300 text-xs font-black text-blue-800">{log.nguoiThucHien}</td>
                  <td className="px-2 py-2 border border-gray-300 text-center">
                    <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-sm border ${
                      log.hanhDong.includes('Xóa') ? 'bg-red-100 text-red-700 border-red-200' :
                      log.hanhDong.includes('Thêm') ? 'bg-green-100 text-green-700 border-green-200' :
                      log.hanhDong.includes('Cập nhật') ? 'bg-blue-100 text-blue-700 border-blue-200' :
                      'bg-gray-100 text-gray-700 border-gray-200'
                    }`}>
                      {log.hanhDong}
                    </span>
                  </td>
                  <td className="px-2 py-2 border border-gray-300 text-[11px] font-bold text-gray-700">{log.chiTiet}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {logs.length === 0 && <div className="p-10 text-center text-gray-400 font-bold uppercase italic">Hệ thống chưa ghi nhận thao tác nào</div>}
      </div>
    </div>
  );
}

// =========================================================================
// COMPONENT: QUẢN TRỊ TRANG CHỦ PORTAL (ĐĂNG & XÓA)
// =========================================================================
function QuanLyPortal({ db, userEmail, showToast }) {
  // State Form Văn Bản & Liên Kết Nhanh
  const [docTitle, setDocTitle] = React.useState("");
  const [docUrl, setDocUrl] = React.useState("");
  const [linkTitle, setLinkTitle] = React.useState("");
  const [linkUrl, setLinkUrl] = React.useState("");
  
  // State Danh sách hiển thị để xóa
  const [listDocs, setListDocs] = React.useState([]);
  const [listLinks, setListLinks] = React.useState([]);

  const inputStyle = "w-full border border-gray-300 rounded-md px-4 py-3 bg-gray-50 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-sm font-bold text-gray-800";

  // Tải dữ liệu Real-time hệ thống văn bản và liên kết ngoài
  React.useEffect(() => {
    let unsubDocs, unsubLinks;
    const loadData = async () => {
      const { collection, query, orderBy, onSnapshot } = await import('firebase/firestore');
      
      // Tải danh sách văn bản tố tụng
      unsubDocs = onSnapshot(query(collection(db, "legal_docs"), orderBy("createdAt", "desc")), (snap) => {
        setListDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
      // Tải danh sách liên kết nhanh
      unsubLinks = onSnapshot(query(collection(db, "quick_links"), orderBy("order", "asc")), (snap) => {
        setListLinks(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
    };
    loadData();
    return () => { if(unsubDocs) unsubDocs(); if(unsubLinks) unsubLinks(); }
  }, [db]);

  // HÀM XÓA DỮ LIỆU CHUNG
  const handleDelete = async (collectionName, id) => {
    if (window.confirm("⚠️ Bạn có chắc chắn muốn xóa mục này không? Xóa xong không lấy lại được đâu nhé!")) {
      try {
        const { doc, deleteDoc } = await import('firebase/firestore');
        await deleteDoc(doc(db, collectionName, id));
        showToast("🗑️ Đã xóa thành công!");
      } catch (e) {
        showToast("Lỗi khi xóa: " + e.message, "error");
      }
    }
  };

  // HÀM THÊM VĂN BẢN MỚI
  const handleAddDoc = async () => {
    if (!docTitle || !docUrl) return showToast("Vui lòng nhập Tên văn bản và Link tải!", "error");
    try {
      const { collection, addDoc } = await import('firebase/firestore');
      await addDoc(collection(db, "legal_docs"), { title: docTitle, fileUrl: docUrl, createdAt: moment().toISOString() });
      showToast("✅ Đã thêm văn bản thành công!");
      setDocTitle(""); setDocUrl(""); 
    } catch (e) { showToast("Lỗi thêm văn bản: " + e.message, "error"); }
  };

  // HÀM THÊM NÚT LIÊN KẾT NHANH
  const handleAddLink = async () => {
    if (!linkTitle || !linkUrl) return showToast("Vui lòng nhập Tên nút và Link web!", "error");
    try {
      const { collection, addDoc } = await import('firebase/firestore');
      await addDoc(collection(db, "quick_links"), { title: linkTitle, url: linkUrl, order: listLinks.length + 1 });
      showToast("✅ Đã tạo nút liên kết thành công!");
      setLinkTitle(""); setLinkUrl(""); 
    } catch (e) { showToast("Lỗi tạo liên kết: " + e.message, "error"); }
  };

  return (
    <div className="animate-fadeIn space-y-8 max-w-6xl mx-auto pb-10">
      {/* THANH TIÊU ĐỀ KHU VỰC QUẢN TRỊ NỘI BỘ */}
      <div className="bg-red-800 p-6 rounded-2xl text-white shadow-lg flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black uppercase">Hệ Thống Quản Trị Nội Bộ</h2>
          <p className="opacity-70 text-[10px] font-bold uppercase tracking-widest">Thiết lập văn bản & Tiện ích liên kết nhanh cho cán bộ</p>
        </div>
        <div className="text-3xl">🛡️</div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* 1. QUẢN LÝ VĂN BẢN PHÁP LUẬT */}
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-gray-200 flex flex-col">
          <h3 className="font-black text-blue-900 uppercase mb-6 flex items-center gap-2 border-b pb-3"><span className="text-2xl">⚖️</span> Quản Lý Văn Bản Ngành</h3>
          <div className="space-y-4 mb-6">
            <input type="text" value={docTitle} onChange={e => setDocTitle(e.target.value)} className={inputStyle} placeholder="Tên văn bản (VD: Nghị quyết 04/2016...)" />
            <input type="url" value={docUrl} onChange={e => setDocUrl(e.target.value)} className={inputStyle} placeholder="Link liên kết hoặc link tải file..." />
            <button onClick={handleAddDoc} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-3 rounded-xl uppercase shadow-md active:scale-95 transition-all">Thêm Văn Bản</button>
          </div>
          <div className="flex-1 bg-gray-50 p-4 rounded-xl border border-gray-200 max-h-60 overflow-y-auto">
            <p className="text-xs font-bold text-gray-500 uppercase mb-2">Văn bản hiện có ({listDocs.length})</p>
            {listDocs.map(item => (
              <div key={item.id} className="flex justify-between items-center p-2 mb-2 bg-white border border-gray-200 rounded-lg shadow-sm">
                <p className="text-xs font-bold text-gray-800 truncate pr-2">{item.title}</p>
                <button onClick={() => handleDelete("legal_docs", item.id)} className="text-red-500 hover:bg-red-100 p-1 rounded">❌</button>
              </div>
            ))}
          </div>
        </div>

        {/* 2. QUẢN LÝ LIÊN KẾT NHANH */}
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-gray-200 flex flex-col">
          <h3 className="font-black text-gray-700 uppercase mb-6 flex items-center gap-2 border-b pb-3"><span className="text-2xl">🔗</span> Liên Kết Nhanh Hệ Thống</h3>
          <div className="space-y-4 mb-6">
            <input type="text" value={linkTitle} onChange={e => setLinkTitle(e.target.value)} className={inputStyle} placeholder="Tên nút (VD: Án lệ điện tử...)" />
            <input type="url" value={linkUrl} onChange={e => setLinkUrl(e.target.value)} className={inputStyle} placeholder="Đường dẫn trang web..." />
            <button onClick={handleAddLink} className="w-full bg-gray-800 hover:bg-black text-white font-black py-3 rounded-xl uppercase shadow-md active:scale-95 transition-all">Tạo Nút Liên Kết</button>
          </div>
          <div className="flex-1 bg-gray-50 p-4 rounded-xl border border-gray-200 max-h-60 overflow-y-auto">
            <p className="text-xs font-bold text-gray-500 uppercase mb-2">Nút liên kết hiện có ({listLinks.length})</p>
             {listLinks.map(item => (
              <div key={item.id} className="flex justify-between items-center p-2 mb-2 bg-white border border-gray-200 rounded-lg shadow-sm">
                <p className="text-xs font-bold text-gray-800 truncate pr-2">{item.title}</p>
                <button onClick={() => handleDelete("quick_links", item.id)} className="text-red-500 hover:bg-red-100 p-1 rounded">❌</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
// =========================================================================
// COMPONENT: QUẢN LÝ THẨM PHÁN (THÊM, SỬA, XÓA & TÙY CHỈNH ĐỊNH MỨC %)
// =========================================================================
function QuanLyThamPhan({ db, showToast }) {
  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState("Thẩm phán");
  const [weight, setWeight] = React.useState(100); // Thêm state quản lý % định mức
  const [tonCu, setTonCu] = useState(0);
  const [daGiaiQuyet, setDaGiaiQuyet] = useState(0);
  const [listJudges, setListJudges] = React.useState([]);
  const [editingJudgeId, setEditingJudgeId] = React.useState(null); 

  const [tonCuChiTiet, setTonCuChiTiet] = React.useState({
    "Hình sự": 0, "Dân sự": 0, "Hành chính": 0, "Hôn nhân & GĐ": 0, "Kinh tế": 0, "Lao động": 0, "ADBPXLHC": 0
  });

  React.useEffect(() => {
    const loadJudges = async () => {
      const { collection, onSnapshot, query, orderBy } = await import('firebase/firestore');
      const q = query(collection(db, "judges"), orderBy("createdAt", "desc"));
      onSnapshot(q, (snap) => {
        setListJudges(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
    };
    loadJudges();
  }, [db]);

  // Tự động nhảy % mặc định khi chọn chức vụ (nhưng vẫn cho phép sửa lại bằng tay)
  const handleRoleChange = (e) => {
    const newRole = e.target.value;
    setRole(newRole);
    if (newRole === "Chánh án") setWeight(30);
    else if (newRole === "Phó Chánh án") setWeight(60);
    else setWeight(100);
  };

  const handleEditClick = (judge) => {
    setEditingJudgeId(judge.id);
    setName(judge.name);
    setRole(judge.role || "Thẩm phán");
    setWeight(judge.weight ? Math.round(judge.weight * 100) : 100); 
    setTonCu(judge.tonCu || 0);
    setDaGiaiQuyet(judge.daGiaiQuyet || 0);
    
    // Đã thay oldTC thành số 0 chuẩn chỉnh:
    setTonCuChiTiet(judge.tonCuChiTiet || {
      "Hình sự": 0, "Dân sự": 0, "Hành chính": 0, "Hôn nhân & GĐ": 0, "Kinh tế": 0, "Lao động": 0, "ADBPXLHC": 0
    });
    window.scrollTo({ top: 0, behavior: 'smooth' }); 
  };

  const handleCancelEdit = () => {
    setEditingJudgeId(null);
    setName("");
    setRole("Thẩm phán");
    setWeight(100); // Trả về mặc định
    setTonCu(0);
    setDaGiaiQuyet(0);
    setTonCuChiTiet({ "Hình sự": 0, "Dân sự": 0, "Hành chính": 0, "Hôn nhân & GĐ": 0, "Kinh tế": 0, "Lao động": 0, "ADBPXLHC": 0 });
  };

  const handleSaveJudge = async () => {
    if (!name) return showToast("Nhập tên Thẩm phán bạn ơi!", "error");
    if (weight <= 0 || weight > 100) return showToast("Định mức phải từ 1 đến 100%!", "error");

    const tongTonCu = Object.values(tonCuChiTiet).reduce((acc, val) => acc + (parseInt(val) || 0), 0);

    try {
      const { collection, addDoc, doc, updateDoc } = await import('firebase/firestore');
      
      const data = {
        name,
        role,
        weight: parseFloat(weight) / 100,
        tonCuChiTiet,
        tonCu: tongTonCu, // ⚡ Tự động lấy số tổng từ các ô chi tiết bên dưới
        updatedAt: new Date().toISOString()
      };

      if (editingJudgeId) {
        await updateDoc(doc(db, "judges", editingJudgeId), data);
        showToast("✅ Đã cập nhật thông tin Thẩm phán!");
      } else {
        await addDoc(collection(db, "judges"), { ...data, createdAt: new Date().toISOString() });
        showToast("✅ Đã thêm Thẩm phán mới!");
      }

      handleCancelEdit(); 
    } catch (e) { showToast("Lỗi: " + e.message, "error"); }
  };

  const handleDeleteJudge = async (id, judgeName) => {
    if (window.confirm(`⚠️ Bạn có chắc muốn xóa Thẩm phán ${judgeName} không?`)) {
      try {
        const { doc, deleteDoc } = await import('firebase/firestore');
        await deleteDoc(doc(db, "judges", id));
        showToast("🗑️ Đã xóa Thẩm phán!");
      } catch (e) { showToast("Lỗi xóa: " + e.message, "error"); }
    }
  };

  const handleTonCuChange = (type, value) => {
    setTonCuChiTiet(prev => ({ ...prev, [type]: parseInt(value) || 0 }));
  };

  const currentTotal = Object.values(tonCuChiTiet).reduce((acc, val) => acc + (parseInt(val) || 0), 0);

  return (
    <div className="bg-white p-6 rounded-2xl shadow-xl border border-gray-200 animate-fadeIn max-w-5xl mx-auto">
      <h3 className="font-black text-blue-900 uppercase mb-6 flex items-center gap-2">
        {editingJudgeId ? "✏️ Chỉnh sửa thông tin Thẩm phán" : "⚖️ Cấu hình Thẩm phán & Án thụ lý"}
      </h3>
      
      <div className={`mb-8 p-6 rounded-xl border shadow-inner transition-all ${editingJudgeId ? 'bg-amber-50 border-amber-200' : 'bg-blue-50 border-blue-100'}`}>
        
       {/* ĐÃ CHUYỂN THÀNH grid-cols-3 VÀ BỎ 2 Ô DƯ THỪA */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          {/* Ô 1: Tên Thẩm phán */}
          <div>
            <label className="block text-xs font-black uppercase text-blue-800 mb-2">Tên Thẩm phán</label>
            <input type="text" placeholder="Nhập họ tên..." value={name} onChange={e => setName(e.target.value)} className="w-full border p-3 rounded-lg font-bold outline-none focus:border-blue-500" />
          </div>

          {/* Ô 2: Chức vụ */}
          <div>
            <label className="block text-xs font-black uppercase text-blue-800 mb-2">Chức vụ</label>
            <select value={role} onChange={handleRoleChange} className="w-full border p-3 rounded-lg font-bold outline-none focus:border-blue-500">
              <option value="Chánh án">Chánh án</option>
              <option value="Phó Chánh án">Phó Chánh án</option>
              <option value="Thẩm phán">Thẩm phán</option>
            </select>
          </div>

          {/* Ô 3: Định mức giải quyết */}
          <div>
            <label className="block text-xs font-black uppercase text-blue-800 mb-2">Định mức giải quyết (%)</label>
            <div className="flex items-center gap-2">
              <input type="number" min="1" max="100" value={weight} onChange={e => setWeight(e.target.value)} className="w-full border p-3 rounded-lg font-black text-blue-900 outline-none focus:border-blue-500 text-center" />
              <span className="font-black text-blue-800">%</span>
            </div>
          </div>
        </div>

        {/* GIỮ NGUYÊN KHUNG NHẬP SỐ LIỆU CHI TIẾT TỪNG LOẠI ÁN */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex justify-between items-center mb-4">
            <label className="text-xs font-black uppercase text-red-600">Số lượng án đang thụ lý (Cập nhật chuẩn nhất)</label>
            <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-black">Tổng: {currentTotal} vụ</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.keys(tonCuChiTiet).map(type => {
              
              // ⚡ ĐỔI TÊN HIỂN THỊ TRÊN GIAO DIỆN THÀNH ADBPXLHC
              let tenHienThi = type;
              if (type === "Cai nghiện" || type.toLowerCase().includes("hành chính")) {
                // Tùy database của Ní đang lưu key là gì, nó sẽ tự map sang chữ này
                if (type === "Cai nghiện") tenHienThi = "ADBPXLHC";
              }

              return (
                <div key={type} className="flex flex-col bg-gray-50 border rounded-md px-3 py-2 shadow-sm">
                  <span className="text-[10px] font-bold text-gray-500 uppercase mb-1">{tenHienThi}</span>
                  <input 
                    type="number" 
                    min="0" 
                    value={tonCuChiTiet[type] === 0 ? '' : tonCuChiTiet[type]} 
                    onChange={e => handleTonCuChange(type, e.target.value)} 
                    className="w-full bg-transparent font-black text-blue-900 outline-none text-right text-lg" 
                    placeholder="0" 
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex gap-4 mt-6">
          {editingJudgeId && (
            <button onClick={handleCancelEdit} className="flex-1 bg-gray-200 text-gray-700 font-black py-4 rounded-lg uppercase tracking-widest text-sm">Hủy bỏ</button>
          )}
          <button onClick={handleSaveJudge} className={`flex-[2] text-white font-black py-4 rounded-lg uppercase tracking-widest shadow-lg transition-all ${editingJudgeId ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
            {editingJudgeId ? "Cập nhật dữ liệu" : "Lưu cấu hình thẩm phán"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {listJudges.map(j => {
          // ⚡ ĐẾM ÁN THỰC TẾ CHỈ LẤY ÁN TỪ 01/10 TRỞ ĐI
          const anThucTeHeThong = schedule.filter(a => {
            const dateToFilter = a.assignedAt || a.ngayThuLy || a.createdAt;
            const now = moment();
            const moc01Thang10 = now.month() + 1 >= 10 
              ? moment(`${now.year()}-10-01`).startOf('day') 
              : moment(`${now.year() - 1}-10-01`).startOf('day');

            const isAnMoi = dateToFilter && moment(dateToFilter).isSameOrAfter(moc01Thang10);

            return a.judge === j.name && 
                   a.status === 'pending' && 
                   !a.datetime &&
                   isAnMoi; // Chỉ đếm án mới cộng thêm vào
          }).length;
          
          const tongTonCu = parseInt(j.tonCu) || 0;
          const tongAnGiaiQuyet = tongTonCu + anThucTeHeThong;

          return (
            <div key={j.id} className="p-4 border border-gray-200 rounded-xl flex justify-between items-center bg-gray-50 group hover:border-blue-300 transition-all">
              <div className="flex-1">
                <p className="font-black text-blue-900 text-sm uppercase">{j.name}</p>
                <p className="text-[10px] uppercase font-bold text-gray-500">{j.role} - Định mức: {j.weight ? Math.round(j.weight * 100) : 100}%</p>
                <div className="mt-2 flex gap-2 items-center">
                   <span className="text-[10px] bg-red-50 text-red-600 px-2 py-0.5 rounded border border-red-100 font-bold">
                     Tổng: {tongAnGiaiQuyet} vụ
                   </span>
                   <span className="text-[9px] text-gray-400 font-medium italic">
                     (Tồn cũ: {tongTonCu} + Mới: {anThucTeHeThong})
                   </span>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleEditClick(j)} className="p-2 bg-white border border-amber-200 text-amber-600 rounded-lg hover:bg-amber-50 shadow-sm" title="Sửa thông tin">✏️</button>
                <button onClick={() => handleDeleteJudge(j.id, j.name)} className="p-2 bg-white border border-red-200 text-red-500 rounded-lg hover:bg-red-50 shadow-sm" title="Xóa Thẩm phán">🗑️</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
// =========================================================================
// COMPONENT: QUẢN LÝ CÔNG VIỆC THƯ KÝ (TASK MANAGER)
// =========================================================================
function QuanLyCongViec({ db, userEmail, userRole, clerksList, showToast }) {
  const [tasks, setTasks] = React.useState([]);
  const [taskForm, setTaskForm] = React.useState({ title: "", assignee: "", deadline: moment().format("YYYY-MM-DD"), priority: "Bình thường", note: "" });
  const [filterAssignee, setFilterAssignee] = React.useState("all");

  const inputBase = "w-full border border-gray-300 rounded-md px-4 py-3 bg-white outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-medium text-gray-800";

  React.useEffect(() => {
    const loadTasks = async () => {
      const { collection, query, orderBy, onSnapshot } = await import('firebase/firestore');
      const q = query(collection(db, "tasks"), orderBy("createdAt", "desc"));
      onSnapshot(q, (snap) => {
        setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
    };
    loadTasks();
  }, [db]);

  const handleAddTask = async () => {
    if (!taskForm.title || !taskForm.assignee) return showToast("Vui lòng nhập Tên công việc và Chọn thư ký!", "error");
    try {
      const { collection, addDoc } = await import('firebase/firestore');
      await addDoc(collection(db, "tasks"), {
        ...taskForm,
        status: "todo", // Mặc định là Chưa làm
        createdAt: moment().toISOString(),
        createdBy: userEmail
      });
      showToast("✅ Đã giao việc thành công!");
      setTaskForm({ ...taskForm, title: "", note: "" });
    } catch (e) { showToast("Lỗi giao việc: " + e.message, "error"); }
  };

  const updateTaskStatus = async (id, newStatus) => {
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      await updateDoc(doc(db, "tasks", id), { status: newStatus, updatedAt: moment().toISOString() });
      showToast("🔄 Đã chuyển trạng thái công việc!");
    } catch (e) { showToast("Lỗi: " + e.message, "error"); }
  };

  const deleteTask = async (id) => {
    if (window.confirm("Xóa công việc này?")) {
      try {
        const { doc, deleteDoc } = await import('firebase/firestore');
        await deleteDoc(doc(db, "tasks", id));
        showToast("🗑️ Đã xóa công việc!");
      } catch (e) { showToast("Lỗi: " + e.message, "error"); }
    }
  };

  // Nếu là Thư ký, chỉ thấy việc của mình. Nếu là Admin/Chánh án/Thẩm phán, thấy hết.
  const isManager = ["chanhan", "admin", "thamphan"].includes(userRole);
  
  const displayedTasks = tasks.filter(t => {
    if (!isManager && t.assignee !== userEmail && !t.assignee.includes(userEmail.split('@')[0])) return false;
    if (filterAssignee !== "all" && t.assignee !== filterAssignee) return false;
    return true;
  });

  const COLUMNS = [
    { id: "todo", title: "📝 CHƯA LÀM", color: "border-gray-300 bg-gray-50", textColor: "text-gray-700" },
    { id: "doing", title: "⏳ ĐANG LÀM", color: "border-blue-300 bg-blue-50", textColor: "text-blue-700" },
    { id: "done", title: "✅ ĐÃ XONG", color: "border-green-300 bg-green-50", textColor: "text-green-700" }
  ];

  return (
    <div className="animate-fadeIn space-y-8 max-w-7xl mx-auto">
      {/* HEADER QUẢN LÝ */}
      <div className="bg-orange-800 p-8 rounded-2xl text-white shadow-xl flex justify-between items-center bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]">
        <div>
          <h2 className="text-3xl font-black uppercase tracking-widest text-orange-100">Sổ Giao Việc Điện Tử</h2>
          <p className="opacity-80 font-bold uppercase text-[11px] mt-1 tracking-[0.2em]">Theo dõi tiến độ hàng ngày / tuần</p>
        </div>
        <div className="text-5xl">📋</div>
      </div>

      {/* FORM GIAO VIỆC (CHỈ QUẢN LÝ HOẶC TỰ MÌNH LÊN LỊCH) */}
      <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-200">
        <h3 className="font-black text-orange-900 uppercase mb-4 border-b pb-2 flex items-center gap-2">✍️ Giao việc mới</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <input type="text" placeholder="Tên công việc (VD: Tống đạt bản án số 12)..." value={taskForm.title} onChange={e => setTaskForm({...taskForm, title: e.target.value})} className={`md:col-span-2 ${inputBase}`} />
          
          <select value={taskForm.assignee} onChange={e => setTaskForm({...taskForm, assignee: e.target.value})} className={inputBase}>
            <option value="">-- Giao cho Thư ký --</option>
            <option value={userEmail}>Tự giao cho mình</option>
            {clerksList && clerksList.map(name => <option key={name} value={name}>{name}</option>)}
          </select>

          <select value={taskForm.priority} onChange={e => setTaskForm({...taskForm, priority: e.target.value})} className={inputBase}>
            <option value="Bình thường">🔵 Bình thường</option>
            <option value="Khẩn cấp">🔴 Khẩn cấp</option>
          </select>

          <input type="date" value={taskForm.deadline} onChange={e => setTaskForm({...taskForm, deadline: e.target.value})} className={inputBase} title="Hạn chót" />
          
          <input type="text" placeholder="Ghi chú thêm..." value={taskForm.note} onChange={e => setTaskForm({...taskForm, note: e.target.value})} className={`md:col-span-2 ${inputBase}`} />

          <button onClick={handleAddTask} className="bg-orange-600 hover:bg-orange-700 text-white font-black py-3 rounded-md uppercase shadow-md active:scale-95 transition-all">
            LÊN LỊCH
          </button>
        </div>
      </div>

      {/* BỘ LỌC DÀNH CHO LÃNH ĐẠO */}
      {isManager && (
        <div className="flex items-center gap-3 bg-white p-4 rounded-xl border shadow-sm">
          <span className="text-xs font-bold text-gray-500 uppercase">Lọc theo Thư ký:</span>
          <select value={filterAssignee} onChange={e => setFilterAssignee(e.target.value)} className="border border-gray-300 rounded px-3 py-1.5 text-sm font-bold text-orange-900 outline-none">
            <option value="all">Tất cả Thư ký</option>
            {clerksList && clerksList.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      )}

      {/* KANBAN BOARD - BẢNG KÉO THẢ TRẠNG THÁI */}
      <div className="flex flex-col md:flex-row gap-6 min-h-[600px]">
        {COLUMNS.map(col => (
          <div key={col.id} className={`flex-1 rounded-2xl border-2 ${col.color} flex flex-col overflow-hidden shadow-sm`}>
            <div className={`p-4 font-black text-center border-b-2 bg-white ${col.textColor}`}>
              {col.title} <span className="bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full ml-1 text-xs">{displayedTasks.filter(t => t.status === col.id).length}</span>
            </div>
            
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
              {displayedTasks.filter(t => t.status === col.id).map(task => {
                const isOverdue = moment().isAfter(moment(task.deadline)) && task.status !== "done";
                
                return (
                  <div key={task.id} className={`bg-white p-4 rounded-xl border-l-4 shadow-sm hover:shadow-md transition-all relative group ${task.priority === 'Khẩn cấp' ? 'border-red-500' : 'border-blue-500'}`}>
                    {/* Badge Khẩn / Trễ */}
                    <div className="flex gap-1 mb-2">
                      {task.priority === 'Khẩn cấp' && <span className="bg-red-100 text-red-700 text-[9px] font-black px-2 py-0.5 rounded uppercase">Khẩn</span>}
                      {isOverdue && <span className="bg-orange-600 text-white text-[9px] font-black px-2 py-0.5 rounded uppercase animate-pulse">Trễ Hạn</span>}
                    </div>

                    <h4 className="font-bold text-sm text-gray-800 mb-1 leading-tight">{task.title}</h4>
                    {task.note && <p className="text-[11px] text-gray-500 italic mb-3 line-clamp-2">{task.note}</p>}
                    
                    <div className="flex flex-col gap-1.5 text-[11px] font-bold text-gray-600 bg-gray-50 p-2.5 rounded-xl border border-gray-200/60 mt-2 shadow-inner">
  <p className="flex items-center gap-1.5">
    <span className="opacity-70">👤 Giao cho:</span> 
    <span className="text-orange-800 font-black uppercase">{task.assignee}</span>
  </p>
  
  {/* Đường gạch ngang nét đứt chia tách nội dung */}
  <div className="border-t border-gray-200 border-dashed my-1"></div>
  
  {/* 🕒 NGÀY PHÂN CÔNG (Tự động lấy ngày + giờ phút hệ thống ghi nhận) */}
  <p className="text-gray-500 flex items-center gap-1">
    <span>🕒 Ngày phân:</span> 
    <span className="text-gray-700 font-extrabold">
      {task.createdAt ? moment(task.createdAt).format("DD/MM/YYYY [lúc] HH:mm") : "---"}
    </span>
  </p>
  
  {/* 🚨 NGÀY ĐẾN HẠN (Hạn chót hoàn thành, nếu trễ hạn sẽ đổi màu đỏ cảnh báo) */}
  <p className={`flex items-center gap-1 ${isOverdue ? "text-red-600 font-black animate-pulse" : "text-emerald-700"}`}>
    <span>📅 Đến hạn:</span> 
    <span>
      {task.deadline ? moment(task.deadline).format("DD/MM/YYYY") : "---"}
    </span>
  </p>
</div>

                    {/* Nút thao tác chuyển cột */}
                    <div className="mt-3 pt-3 border-t border-gray-100 flex gap-2">
                      {col.id !== "todo" && <button onClick={() => updateTaskStatus(task.id, "todo")} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-600 py-1.5 rounded text-[10px] font-bold uppercase transition-colors">Về Chưa làm</button>}
                      {col.id !== "doing" && <button onClick={() => updateTaskStatus(task.id, "doing")} className="flex-1 bg-blue-100 hover:bg-blue-200 text-blue-700 py-1.5 rounded text-[10px] font-bold uppercase transition-colors">Đang làm</button>}
                      {col.id !== "done" && <button onClick={() => updateTaskStatus(task.id, "done")} className="flex-1 bg-green-100 hover:bg-green-200 text-green-700 py-1.5 rounded text-[10px] font-bold uppercase transition-colors">Hoàn thành</button>}
                    </div>

                    {/* Nút Xóa hiện lên khi hover */}
                    {(isManager || task.createdBy === userEmail) && (
                      <button onClick={() => deleteTask(task.id)} className="absolute top-2 right-2 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                        🗑️
                      </button>
                    )}
                  </div>
                );
              })}
              
              {displayedTasks.filter(t => t.status === col.id).length === 0 && (
                <div className="text-center py-10 text-gray-400 font-bold text-xs italic">Trống</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
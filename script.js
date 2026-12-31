(() => {
  "use strict";

  const TZ = 7; // Vietnam UTC+7

  // =========================================================================
  // 1. Vietnamese Lunar Calendar Algorithm (Ho Ngoc Duc, UTC+7)
  // =========================================================================
  const INT = Math.floor;

  function jdFromDate(dd, mm, yy) {
    const a = INT((14 - mm) / 12);
    const y = yy + 4800 - a;
    const m = mm + 12 * a - 3;
    let jd =
      dd +
      INT((153 * m + 2) / 5) +
      365 * y +
      INT(y / 4) -
      INT(y / 100) +
      INT(y / 400) -
      32045;
    if (jd < 2299161) {
      jd =
        dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    }
    return jd;
  }

  function getNewMoonDay(k, timeZone) {
    const T = k / 1236.85;
    const T2 = T * T;
    const T3 = T2 * T;
    const dr = Math.PI / 180;
    let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 -= 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 += 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 -= 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 -= 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 += 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    let deltat;
    if (T < -11) {
      deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
    } else {
      deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
    }
    const JdNew = Jd1 + C1 - deltat;
    return INT(JdNew + 0.5 + timeZone / 24);
  }

  function getSunLongitudeRaw(jdn, timeZone) {
    const T = (jdn - 2451545.5 - timeZone / 24) / 36525;
    const T2 = T * T;
    const dr = Math.PI / 180;
    const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
    let L = (L0 + DL) * dr;
    L -= Math.PI * 2 * INT(L / (Math.PI * 2));
    return L;
  }

  function getSunLongitude(jdn, timeZone) {
    return INT((getSunLongitudeRaw(jdn, timeZone) / Math.PI) * 6);
  }

  function getLunarMonth11(yy, timeZone) {
    const off = jdFromDate(31, 12, yy) - 2415021;
    const k = INT(off / 29.530588853);
    let nm = getNewMoonDay(k, timeZone);
    const sunLong = getSunLongitude(nm, timeZone);
    if (sunLong >= 9) {
      nm = getNewMoonDay(k - 1, timeZone);
    }
    return nm;
  }

  function getLeapMonthOffset(a11, timeZone) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last = 0;
    let i = 1;
    let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
    do {
      last = arc;
      i++;
      arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
    } while (arc !== last && i < 14);
    return i - 1;
  }

  function convertSolar2Lunar(dd, mm, yy, timeZone = TZ) {
    const dayNumber = jdFromDate(dd, mm, yy);
    const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
    let monthStart = getNewMoonDay(k + 1, timeZone);
    if (monthStart > dayNumber) {
      monthStart = getNewMoonDay(k, timeZone);
    }
    let a11 = getLunarMonth11(yy, timeZone);
    let b11 = a11;
    let lunarYear;
    if (a11 >= monthStart) {
      lunarYear = yy;
      a11 = getLunarMonth11(yy - 1, timeZone);
    } else {
      lunarYear = yy + 1;
      b11 = getLunarMonth11(yy + 1, timeZone);
    }
    const lunarDay = dayNumber - monthStart + 1;
    const diff = INT((monthStart - a11) / 29);
    let lunarLeap = 0;
    let lunarMonth = diff + 11;
    if (b11 - a11 > 365) {
      const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
      if (diff >= leapMonthDiff) {
        lunarMonth = diff + 10;
        if (diff === leapMonthDiff) {
          lunarLeap = 1;
        }
      }
    }
    if (lunarMonth > 12) lunarMonth -= 12;
    if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
    return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap, jd: dayNumber };
  }

  const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];

  const SOLAR_TERMS_VI = [
    "Xuân Phân", "Thanh Minh", "Cốc Vũ", "Lập Hạ", "Tiểu Mãn", "Mang Chủng",
    "Hạ Chí", "Tiểu Thử", "Đại Thử", "Lập Thu", "Xử Thử", "Bạch Lộ",
    "Thu Phân", "Hàn Lộ", "Sương Giáng", "Lập Đông", "Tiểu Tuyết", "Đại Tuyết",
    "Đông Chí", "Tiểu Hàn", "Đại Hàn", "Lập Xuân", "Vũ Thủy", "Kinh Trập"
  ];

  const SOLAR_TERMS_EN = [
    "Spring Equinox", "Qingming", "Grain Rain", "Start of Summer", "Grain Full", "Grain in Ear",
    "Summer Solstice", "Minor Heat", "Major Heat", "Start of Autumn", "End of Heat", "White Dew",
    "Autumn Equinox", "Cold Dew", "Frost Descent", "Start of Winter", "Minor Snow", "Major Snow",
    "Winter Solstice", "Minor Cold", "Major Cold", "Start of Spring", "Rain Water", "Awakening of Insects"
  ];

  // Hour ranges for 12 earthly branches
  const HOUR_RANGES = [
    "23–01h", "01–03h", "03–05h", "05–07h", "07–09h", "09–11h",
    "11–13h", "13–15h", "15–17h", "17–19h", "19–21h", "21–23h"
  ];

  // Traditional Giờ Hoàng Đạo indices by day branch pair
  const AUSPICIOUS_MAP = [
    [0, 1, 3, 6, 8, 9],   // Tý, Ngọ
    [2, 3, 5, 8, 10, 11], // Sửu, Mùi
    [0, 1, 4, 5, 7, 10],  // Dần, Thân
    [0, 2, 3, 6, 7, 9],   // Mão, Dậu
    [2, 4, 5, 8, 9, 11],  // Thìn, Tuất
    [1, 4, 6, 7, 10, 11]  // Tỵ, Hợi
  ];

  function getCanChi(lunar) {
    const dayCan = (lunar.jd + 9) % 10;
    const dayChi = (lunar.jd + 1) % 12;
    const yearCan = (lunar.year + 6) % 10;
    const yearChi = (lunar.year + 8) % 12;
    const monthCan = (lunar.year * 12 + lunar.month + 3) % 10;
    const monthChi = (lunar.month + 1) % 12;
    return {
      day: `${CAN[dayCan]} ${CHI[dayChi]}`,
      month: `${CAN[monthCan]} ${CHI[monthChi]}`,
      year: `${CAN[yearCan]} ${CHI[yearChi]}`,
      dayChiIndex: dayChi
    };
  }

  function getSolarTermIndex(jd) {
    const deg = (getSunLongitudeRaw(jd + 1, TZ) * 180) / Math.PI;
    return INT(deg / 15) % 24;
  }

  function getMoonPhaseInfo(lunarDay, lang) {
    // Approximate synodic age (0..29.53)
    const phase = ((lunarDay - 1) % 29.53) / 29.53;
    const illum = Math.round(((1 - Math.cos(phase * 2 * Math.PI)) / 2) * 100);
    let viName = "Trăng tròn";
    let enName = "Full Moon";
    if (lunarDay === 1) { viName = "Trăng non (Sóc)"; enName = "New Moon"; }
    else if (lunarDay < 7) { viName = "Trăng lưỡi liềm đầu tháng"; enName = "Waxing Crescent"; }
    else if (lunarDay <= 9) { viName = "Trăng bán nguyệt đầu tháng"; enName = "First Quarter"; }
    else if (lunarDay < 15) { viName = "Trăng khuyết đầu tháng"; enName = "Waxing Gibbous"; }
    else if (lunarDay <= 16) { viName = "Trăng tròn (Vọng)"; enName = "Full Moon"; }
    else if (lunarDay < 22) { viName = "Trăng khuyết cuối tháng"; enName = "Waning Gibbous"; }
    else if (lunarDay <= 24) { viName = "Trăng bán nguyệt cuối tháng"; enName = "Last Quarter"; }
    else { viName = "Trăng lưỡi liềm cuối tháng"; enName = "Waning Crescent"; }
    return { phase, illum, name: lang === "vi" ? viName : enName };
  }

  function renderMoonSVG(phase) {
    const r = 20;
    const cx = 24;
    const cy = 24;
    const cos = Math.cos(phase * 2 * Math.PI);
    const rx = Math.abs(cos) * r;
    const waxing = phase <= 0.5;
    // Build illuminated path
    const sweepOuter = waxing ? 1 : 0;
    const sweepInner = waxing ? (cos > 0 ? 0 : 1) : (cos > 0 ? 1 : 0);
    const litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${sweepOuter} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`;
    return `<svg viewBox="0 0 48 48" width="48" height="48">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--primary)" opacity="0.22" />
      <path d="${litPath}" fill="var(--primary)" />
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--primary)" stroke-width="1.5" opacity="0.35" />
    </svg>`;
  }

  function getSpecialDayBadge(solarDay, solarMonth, lunar, lang) {
    const keyS = `${solarDay}/${solarMonth}`;
    const keyL = `${lunar.day}/${lunar.month}`;
    const holidaysSolar = {
      "1/1": ["Tết Dương Lịch", "New Year's Day"],
      "30/4": ["Ngày Thống Nhất", "Reunification Day"],
      "1/5": ["Quốc tế Lao động", "Labour Day"],
      "27/7": ["Thương binh, liệt sĩ", "Martyrs' Day"],
      "2/9": ["Quốc Khánh", "National Day"],
      "20/10": ["Phụ nữ Việt Nam", "Vietnamese Women's Day"],
      "20/11": ["Nhà giáo Việt Nam", "Teachers' Day"],
      "24/11": ["Văn hóa Việt Nam", "Vietnam Culture Day"]
    };
    const holidaysLunar = {
      "1/1": ["Mùng 1 Tết Nguyên Đán", "Lunar New Year"],
      "2/1": ["Mùng 2 Tết Nguyên Đán", "Tet Holiday (Day 2)"],
      "3/1": ["Mùng 3 Tết Nguyên Đán", "Tet Holiday (Day 3)"],
      "15/1": ["Rằm tháng Giêng", "Lantern Festival"],
      "10/3": ["Giỗ Tổ Hùng Vương", "Hung Kings' Day"],
      "5/5": ["Tết Đoan Ngọ", "Duanwu Festival"],
      "15/7": ["Lễ Vu Lan", "Vu Lan Festival"],
      "15/8": ["Tết Trung Thu", "Mid-Autumn Festival"],
      "23/12": ["Ông Công Ông Táo", "Kitchen Gods' Day"]
    };
    if (holidaysLunar[keyL]) return { text: holidaysLunar[keyL][lang === "vi" ? 0 : 1], special: true };
    if (holidaysSolar[keyS]) return { text: holidaysSolar[keyS][lang === "vi" ? 0 : 1], special: true };
    if (lunar.day === 1) return { text: lang === "vi" ? "Mùng 1 Âm lịch" : "1st Lunar Day", special: true };
    if (lunar.day === 15) return { text: lang === "vi" ? "Ngày Rằm" : "Full Moon Day", special: true };
    return { text: lang === "vi" ? "Ngày Bình Thường" : "Regular Day", special: false };
  }

  // =========================================================================
  // 2. Translations (Vietnamese default + English)
  // =========================================================================
  const I18N = {
    vi: {
      skipToContent: "Bỏ qua đến nội dung chính",
      brandTag: "Âm lịch",
      navDemo: "Hôm nay",
      navFeatures: "Tính năng",
      navScreenshots: "Hình ảnh",
      navChangelog: "Thay đổi",
      navSupport: "Ủng hộ",
      navDownload: "Tải ứng dụng",
      heroBadge: "Material 3 Expressive • Android 7.0+",
      heroTitle: 'Lịch Âm Dương Việt Nam<br /><span class="text-accent">rõ ràng, hiện đại</span> mỗi ngày',
      heroLead: "Tra cứu nhanh ngày Âm Dương theo múi giờ Việt Nam (UTC+7), theo dõi Can Chi, Tiết khí, pha trăng, Giờ Hoàng Đạo, quản lý ngày lễ truyền thống và đồng bộ Calendar hai chiều.",
      ctaPlayStore: "Tải trên Google Play",
      ctaTryWidget: "Xem lịch hôm nay",
      metaFree: "Miễn phí trên Google Play",
      metaLang: "Hỗ trợ Tiếng Việt & English",
      metaAdaptive: "Tối ưu điện thoại gập & máy tính bảng",
      widgetKicker: "Trải nghiệm nhanh",
      widgetTitle: "Tra cứu Âm Dương & Giờ Hoàng Đạo",
      widgetSub: "Tính toán trực tiếp ngay trên trình duyệt theo múi giờ Việt Nam (UTC+7), sử dụng thuật toán Âm lịch Hồ Ngọc Đức.",
      todayBtn: "Hôm nay",
      labelDay: "Ngày",
      labelMonth: "Tháng",
      labelYear: "Năm",
      labelTerm: "Tiết khí",
      auspiciousTitle: "Giờ Hoàng Đạo trong ngày",
      jumpLabel: "Chọn nhanh ngày Dương lịch:",
      featuresKicker: "Tính năng nổi bật",
      featuresTitle: "Mọi thông tin bạn cần trong một ứng dụng gọn nhẹ",
      featuresSub: "Thiết kế tối giản, tốc độ nhanh và giàu văn hóa Việt Nam.",
      feat1Title: "Lịch Âm Dương & Can Chi chi tiết",
      feat1Desc: "Chuyển đổi nhanh Dương – Âm theo múi giờ Việt Nam (UTC+7). Xem Can Chi ngày/tháng/năm, Tiết khí, pha trăng trực quan và Giờ Hoàng Đạo.",
      feat2Title: "Ngày lễ & văn hóa Việt Nam",
      feat2Desc: "Theo dõi hơn 40 ngày nghỉ lễ, lễ hội truyền thống, Mùng 1 và Ngày Rằm (Tết, Giỗ Tổ Hùng Vương, 30/04, 02/09, 24/11...) kèm minh họa riêng biệt.",
      feat3Title: "Tìm kiếm nhanh không cần dấu",
      feat3Desc: "Tìm theo ngày Dương hoặc Âm (ví dụ: 27/7, 15/8, 2/9), tên lễ, tiêu đề phụ hoặc mô tả mà không cần gõ dấu tiếng Việt.",
      feat4Title: "Nhắc nhở Âm lịch thông minh",
      feat4Desc: "Điểm tin buổi sáng, nhắc Mùng 1 & Ngày Rằm, lặp lại hằng tháng/hằng năm cho Ngày Giỗ, sinh nhật Âm lịch và tự động cảnh báo trùng lịch.",
      feat5Title: "Đồng bộ Calendar hai chiều",
      feat5Desc: "Xem, tạo mới, chỉnh sửa và xóa sự kiện trực tiếp trong ứng dụng, chọn lịch lưu mong muốn và đặt thời gian nhắc trước linh hoạt.",
      feat6Title: "Widget, lối tắt & thiết kế thích ứng",
      feat6Desc: "Widget Lịch Tháng & Hôm Nay, 4 lối tắt nhanh từ màn hình chính, Material You, Sáng/Tối/Hệ thống và bố cục hai cột cho điện thoại gập.",
      galleryKicker: "Hình ảnh ứng dụng",
      galleryTitle: "Giao diện rõ ràng trên mọi kích thước màn hình",
      gallerySub: "Chạm vào ảnh bất kỳ để xem phóng to.",
      tabPhone: "Điện thoại (4)",
      tabFold: "Màn hình gập & mở rộng (6)",
      changelogKicker: "Lịch sử thay đổi",
      changelogTitle: "Cập nhật mới nhất",
      changelogSub: "Cảm ơn bạn đã chọn Lịch Việt! Hãy bật tự động cập nhật trên Google Play để nhận tính năng mới và các bản vá.",
      latestBadge: "Mới nhất",
      changelogLoading: "Đang tải bản cập nhật mới nhất…",
      changelogError: "Không thể tải trực tiếp changelog.md. Hãy xem đầy đủ lịch sử thay đổi bên dưới.",
      changelogEmpty: "Chưa có mục thay đổi nào trong changelog.md.",
      viewRawChangelog: "Xem đầy đủ lịch sử thay đổi →",
      supportKicker: "Hỗ trợ & Ủng hộ",
      supportTitle: "Đồng hành cùng Lịch Việt",
      supportSub: "Mọi lượt tải, đánh giá và lời góp ý đều giúp ứng dụng ngày càng hoàn thiện hơn.",
      sup1Title: "Tải & chia sẻ ứng dụng",
      sup1Desc: "Cài đặt từ Google Play và giới thiệu Lịch Việt đến bạn bè, người thân.",
      sup1Btn: "Mở Google Play",
      sup2Title: "Mời tôi một ly cà phê",
      sup2Desc: "Nếu bạn yêu thích Lịch Việt và muốn ủng hộ tác giả phát triển thêm tính năng mới.",
      sup2Btn: "Ủng hộ qua PayPal",
      sup3Title: "Góp ý & liên hệ",
      sup3Desc: "Gửi báo lỗi, đề xuất tính năng hoặc câu hỏi trực tiếp qua email.",
      footerLicense: "Giấy phép",
      footerPrivacy: "Chính sách bảo mật",
      weekdays: ["T2", "T3", "T4", "T5", "T6", "T7", "CN"],
      dayNames: ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"],
      monthPrefix: "Tháng",
      lunarDayFmt: (d, m, leap) => `Ngày ${d} tháng ${m}${leap ? " nhuận" : ""}`,
      lunarMonthYearFmt: (m, leap, y) => `Tháng ${m}${leap ? " nhuận" : ""} • Năm ${y}`,
      moonMetaFmt: (illum, d) => `Độ sáng ${illum}% • Ngày ${d} Âm lịch`
    },
    en: {
      skipToContent: "Skip to main content",
      brandTag: "Lunar Calendar",
      navDemo: "Today",
      navFeatures: "Features",
      navScreenshots: "Screenshots",
      navChangelog: "Changelog",
      navSupport: "Support",
      navDownload: "Get App",
      heroBadge: "Material 3 Expressive • Android 7.0+",
      heroTitle: 'Vietnamese Lunar Calendar<br /><span class="text-accent">clear &amp; modern</span> every day',
      heroLead: "Convert Solar and Lunar dates in Vietnam time (UTC+7), check Can Chi, solar terms, moon phase, auspicious hours, traditional holidays, and sync two-way with Calendar.",
      ctaPlayStore: "Get it on Google Play",
      ctaTryWidget: "Try Today widget",
      metaFree: "Free on Google Play",
      metaLang: "Vietnamese & English",
      metaAdaptive: "Optimized for foldables & tablets",
      widgetKicker: "Live Preview",
      widgetTitle: "Lunar Date & Auspicious Hours",
      widgetSub: "Calculated directly in your browser for Vietnam time (UTC+7) using the Ho Ngoc Duc lunar algorithm.",
      todayBtn: "Today",
      labelDay: "Day",
      labelMonth: "Month",
      labelYear: "Year",
      labelTerm: "Solar Term",
      auspiciousTitle: "Auspicious Hours (Giờ Hoàng Đạo)",
      jumpLabel: "Jump to Solar date:",
      featuresKicker: "Highlights",
      featuresTitle: "Everything you need in one clean app",
      featuresSub: "Minimal, fast, and thoughtfully crafted for Vietnamese culture.",
      feat1Title: "Detailed Lunar Calendar & Can Chi",
      feat1Desc: "Fast Solar–Lunar conversion in UTC+7 with Day/Month/Year Can Chi, Solar Terms, visual moon phase, and auspicious hours.",
      feat2Title: "Vietnamese Holidays & Culture",
      feat2Desc: "Track 40+ national holidays, traditional festivals, 1st & 15th lunar days (Tet, Hung Kings' Day, 30/04, 02/09, 24/11...) with custom illustrations.",
      feat3Title: "Accent-insensitive Quick Search",
      feat3Desc: "Search by Solar or Lunar date (e.g. 27/7, 15/8, 2/9), holiday name, or description without typing Vietnamese diacritics.",
      feat4Title: "Smart Lunar Reminders",
      feat4Desc: "Morning briefings, 1st/15th day alerts, monthly/yearly recurring reminders for death anniversaries or lunar birthdays, with conflict warnings.",
      feat5Title: "Two-way Calendar Sync",
      feat5Desc: "View, create, edit, and delete events right inside the app, choose your target calendar, and customize reminder times.",
      feat6Title: "Widgets, Shortcuts & Adaptive UI",
      feat6Desc: "Month & Today home screen widgets, 4 quick app shortcuts, Material You, Light/Dark/System themes, and dual-pane foldable layout.",
      galleryKicker: "App Screenshots",
      galleryTitle: "Designed to shine on every screen size",
      gallerySub: "Tap any screenshot to zoom in.",
      tabPhone: "Phone (4)",
      tabFold: "Foldable & Large (6)",
      changelogKicker: "Changelog",
      changelogTitle: "Latest release",
      changelogSub: "Thank you for choosing Lịch Việt! Enable auto-updates on Google Play for the newest features and fixes.",
      latestBadge: "Latest",
      changelogLoading: "Loading latest release…",
      changelogError: "Could not load changelog.md directly. View the full changelog below.",
      changelogEmpty: "No release entries found in changelog.md.",
      viewRawChangelog: "View full changelog →",
      supportKicker: "Support",
      supportTitle: "Support Lịch Việt",
      supportSub: "Every download, rating, and suggestion helps make the app better.",
      sup1Title: "Download & Share",
      sup1Desc: "Install from Google Play and share Lịch Việt with friends and family.",
      sup1Btn: "Open Google Play",
      sup2Title: "Buy Me a Coffee",
      sup2Desc: "If you enjoy Lịch Việt and want to support ongoing development.",
      sup2Btn: "Support via PayPal",
      sup3Title: "Feedback & Contact",
      sup3Desc: "Send bug reports, feature requests, or questions directly by email.",
      footerLicense: "License",
      footerPrivacy: "Privacy Policy",
      weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      dayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      monthPrefix: "Month",
      lunarDayFmt: (d, m, leap) => `Day ${d}, Lunar Month ${m}${leap ? " (Leap)" : ""}`,
      lunarMonthYearFmt: (m, leap, y) => `Lunar Month ${m}${leap ? " (Leap)" : ""} • Year ${y}`,
      moonMetaFmt: (illum, d) => `${illum}% illuminated • Lunar Day ${d}`
    }
  };

  // =========================================================================
  // 3. State
  // =========================================================================
  function getTodayInVN() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const vn = new Date(utcMs + TZ * 3600000);
    return { y: vn.getFullYear(), m: vn.getMonth() + 1, d: vn.getDate() };
  }

  const today = getTodayInVN();
  let state = {
    lang: localStorage.getItem("lv_lang") || "vi",
    theme: localStorage.getItem("lv_theme") || "system",
    viewYear: today.y,
    viewMonth: today.m,
    selYear: today.y,
    selMonth: today.m,
    selDay: today.d,
    latestRelease: undefined,
    changelogError: false
  };

  // =========================================================================
  // 4. Theme Toggle (System -> Light -> Dark)
  // =========================================================================
  const themeIcons = {
    system: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
    light: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
    dark: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>`
  };

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("lv_theme", theme);
    const iconEl = document.getElementById("theme-icon");
    if (iconEl) iconEl.innerHTML = themeIcons[theme];
    const btn = document.getElementById("theme-toggle");
    if (btn) btn.title = theme === "system" ? "System" : theme === "light" ? "Light" : "Dark";
  }

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const order = ["system", "light", "dark"];
    const next = order[(order.indexOf(state.theme) + 1) % order.length];
    applyTheme(next);
  });

  // =========================================================================
  // 5. Language Switcher
  // =========================================================================
  function applyLang(lang) {
    state.lang = lang;
    localStorage.setItem("lv_lang", lang);
    document.documentElement.lang = lang;
    const t = I18N[lang];
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (typeof t[key] === "string") {
        el.innerHTML = t[key];
      }
    });
    const label = document.getElementById("lang-label");
    if (label) label.textContent = lang.toUpperCase();
    renderCalendar();
    renderDetails();
    renderLatestChangelog();
  }

  document.getElementById("lang-toggle")?.addEventListener("click", () => {
    applyLang(state.lang === "vi" ? "en" : "vi");
  });

  // =========================================================================
  // 6. Calendar & Details Rendering
  // =========================================================================
  const pad2 = (n) => String(n).padStart(2, "0");

  function renderCalendar() {
    const t = I18N[state.lang];
    const weekdaysEl = document.getElementById("cal-weekdays");
    const gridEl = document.getElementById("cal-grid");
    const titleEl = document.getElementById("cal-month-title");
    const subEl = document.getElementById("cal-lunar-sub");
    if (!weekdaysEl || !gridEl) return;

    weekdaysEl.innerHTML = t.weekdays
      .map((w, i) => `<span class="${i >= 5 ? "is-weekend" : ""}">${w}</span>`)
      .join("");

    const monthTitle =
      state.lang === "vi"
        ? `Tháng ${state.viewMonth} ${state.viewYear}`
        : new Date(state.viewYear, state.viewMonth - 1, 1).toLocaleString("en-US", {
            month: "long",
            year: "numeric"
          });
    titleEl.textContent = monthTitle;

    const midLunar = convertSolar2Lunar(15, state.viewMonth, state.viewYear);
    const midCC = getCanChi(midLunar);
    subEl.textContent = t.lunarMonthYearFmt(midLunar.month, midLunar.leap, midCC.year);

    const firstDay = new Date(state.viewYear, state.viewMonth - 1, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(state.viewYear, state.viewMonth, 0).getDate();
    const prevMonthDays = new Date(state.viewYear, state.viewMonth - 1, 0).getDate();

    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const cells = [];

    for (let i = 0; i < totalCells; i++) {
      let d, m = state.viewMonth, y = state.viewYear, outside = false;
      if (i < startOffset) {
        d = prevMonthDays - startOffset + i + 1;
        m -= 1;
        if (m < 1) { m = 12; y -= 1; }
        outside = true;
      } else if (i >= startOffset + daysInMonth) {
        d = i - (startOffset + daysInMonth) + 1;
        m += 1;
        if (m > 12) { m = 1; y += 1; }
        outside = true;
      } else {
        d = i - startOffset + 1;
      }

      const lunar = convertSolar2Lunar(d, m, y);
      const isToday = y === today.y && m === today.m && d === today.d;
      const isSelected = y === state.selYear && m === state.selMonth && d === state.selDay;
      const isSpecial = lunar.day === 1 || lunar.day === 15;
      const lunarLabel = lunar.day === 1 ? `1/${lunar.month}` : `${lunar.day}`;

      const classes = ["cal-day"];
      if (outside) classes.push("is-outside");
      if (isToday) classes.push("is-today");
      if (isSelected) classes.push("is-selected");
      if (isSpecial) classes.push("is-lunar-special");

      cells.push(
        `<button type="button" class="${classes.join(" ")}" data-y="${y}" data-m="${m}" data-d="${d}" aria-label="${pad2(d)}/${pad2(m)}/${y} — ${lunarLabel}">
          <span class="solar-num">${d}</span>
          <span class="lunar-num">${lunarLabel}</span>
        </button>`
      );
    }

    gridEl.innerHTML = cells.join("");
    gridEl.querySelectorAll(".cal-day").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selYear = Number(btn.dataset.y);
        state.selMonth = Number(btn.dataset.m);
        state.selDay = Number(btn.dataset.d);
        state.viewYear = state.selYear;
        state.viewMonth = state.selMonth;
        renderCalendar();
        renderDetails();
      });
    });
  }

  function renderDetails() {
    const t = I18N[state.lang];
    const lunar = convertSolar2Lunar(state.selDay, state.selMonth, state.selYear);
    const cc = getCanChi(lunar);
    const dObj = new Date(state.selYear, state.selMonth - 1, state.selDay);
    const dayName = t.dayNames[dObj.getDay()];

    document.getElementById("detail-solar").textContent =
      `${dayName}, ${pad2(state.selDay)}/${pad2(state.selMonth)}/${state.selYear}`;
    document.getElementById("detail-lunar").textContent =
      t.lunarDayFmt(lunar.day, lunar.month, lunar.leap);

    const badge = getSpecialDayBadge(state.selDay, state.selMonth, lunar, state.lang);
    const badgeEl = document.getElementById("detail-day-badge");
    badgeEl.textContent = badge.text;
    badgeEl.classList.toggle("is-special", badge.special);

    const moon = getMoonPhaseInfo(lunar.day, state.lang);
    document.getElementById("moon-graphic").innerHTML = renderMoonSVG(moon.phase);
    document.getElementById("moon-phase-name").textContent = moon.name;
    document.getElementById("moon-phase-meta").textContent = t.moonMetaFmt(moon.illum, lunar.day);

    document.getElementById("canchi-day").textContent = cc.day;
    document.getElementById("canchi-month").textContent = cc.month;
    document.getElementById("canchi-year").textContent = cc.year;

    const termIdx = getSolarTermIndex(lunar.jd);
    document.getElementById("solar-term").textContent =
      state.lang === "vi" ? SOLAR_TERMS_VI[termIdx] : SOLAR_TERMS_EN[termIdx];

    const hours = AUSPICIOUS_MAP[cc.dayChiIndex % 6];
    document.getElementById("auspicious-hours").innerHTML = hours
      .map((hIdx) => `<span class="hour-chip">${CHI[hIdx]} (${HOUR_RANGES[hIdx]})</span>`)
      .join("");

    const dateInput = document.getElementById("solar-date-input");
    if (dateInput) {
      dateInput.value = `${state.selYear}-${pad2(state.selMonth)}-${pad2(state.selDay)}`;
    }
  }

  document.getElementById("cal-prev-month")?.addEventListener("click", () => {
    state.viewMonth -= 1;
    if (state.viewMonth < 1) { state.viewMonth = 12; state.viewYear -= 1; }
    renderCalendar();
  });

  document.getElementById("cal-next-month")?.addEventListener("click", () => {
    state.viewMonth += 1;
    if (state.viewMonth > 12) { state.viewMonth = 1; state.viewYear += 1; }
    renderCalendar();
  });

  document.getElementById("cal-today-btn")?.addEventListener("click", () => {
    state.viewYear = state.selYear = today.y;
    state.viewMonth = state.selMonth = today.m;
    state.selDay = today.d;
    renderCalendar();
    renderDetails();
    renderLatestChangelog();
  });

  document.getElementById("solar-date-input")?.addEventListener("change", (e) => {
    if (!e.target.value) return;
    const [y, m, d] = e.target.value.split("-").map(Number);
    if (!y || !m || !d) return;
    state.selYear = state.viewYear = y;
    state.selMonth = state.viewMonth = m;
    state.selDay = d;
    renderCalendar();
    renderDetails();
    renderLatestChangelog();
  });

  // =========================================================================
  // 7. Mobile Nav Drawer
  // =========================================================================
  const menuToggle = document.getElementById("menu-toggle");
  const mobileDrawer = document.getElementById("mobile-drawer");
  menuToggle?.addEventListener("click", () => {
    const isOpen = !mobileDrawer.hidden;
    mobileDrawer.hidden = isOpen;
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
  });
  mobileDrawer?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mobileDrawer.hidden = true;
      menuToggle?.setAttribute("aria-expanded", "false");
    });
  });

  // =========================================================================
  // 8. Screenshot Tabs & Lightbox
  // =========================================================================
  const tabBtns = document.querySelectorAll("[data-gallery-tab]");
  const panels = {
    phone: document.getElementById("gallery-phone"),
    fold: document.getElementById("gallery-fold")
  };

  let activeGallery = "phone";
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeGallery = btn.dataset.galleryTab;
      tabBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      Object.entries(panels).forEach(([key, panel]) => {
        if (panel) panel.hidden = key !== activeGallery;
      });
    });
  });

  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lightbox-img");
  const lbCaption = document.getElementById("lightbox-caption");
  let lbItems = [];
  let lbIndex = 0;

  function openLightbox(items, idx) {
    lbItems = items;
    lbIndex = idx;
    updateLightbox();
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.hidden = true;
    document.body.style.overflow = "";
  }

  function updateLightbox() {
    const item = lbItems[lbIndex];
    if (!item) return;
    lbImg.src = item.dataset.src;
    lbImg.alt = item.dataset.caption || "";
    lbCaption.textContent = item.dataset.caption || "";
  }

  function stepLightbox(dir) {
    if (!lbItems.length) return;
    lbIndex = (lbIndex + dir + lbItems.length) % lbItems.length;
    updateLightbox();
  }

  document.querySelectorAll(".gallery-track").forEach((track) => {
    const shots = Array.from(track.querySelectorAll(".shot-card"));
    shots.forEach((shot, i) => {
      shot.addEventListener("click", () => openLightbox(shots, i));
    });
  });

  document.getElementById("lightbox-close")?.addEventListener("click", closeLightbox);
  document.getElementById("lightbox-prev")?.addEventListener("click", () => stepLightbox(-1));
  document.getElementById("lightbox-next")?.addEventListener("click", () => stepLightbox(1));
  lightbox?.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });

  // =========================================================================
  // 9. Latest Changelog Loader (from changelog.md)
  // =========================================================================
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInlineMarkdown(text) {
    let html = escapeHtml(text);
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+|[^)\s]+)\)/g,
      '<a class="text-link" href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
    return html;
  }

  function parseLatestRelease(md) {
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    let current = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.startsWith("## ")) {
        if (current) break;
        current = { version: line.slice(3).trim(), blocks: [] };
        continue;
      }

      if (!current) continue;

      if (/^[-*+]\s+/.test(line)) {
        const itemText = line.replace(/^[-*+]\s+/, "").trim();
        const lastBlock = current.blocks[current.blocks.length - 1];
        if (lastBlock && lastBlock.type === "list") {
          lastBlock.items.push(itemText);
        } else {
          current.blocks.push({ type: "list", items: [itemText] });
        }
      } else if (line.startsWith("### ")) {
        current.blocks.push({ type: "subheading", text: line.slice(4).trim() });
      } else {
        current.blocks.push({ type: "paragraph", text: line });
      }
    }

    return current;
  }

  function renderLatestChangelog() {
    const headerEl = document.getElementById("latest-changelog-header");
    const versionEl = document.getElementById("latest-version-badge");
    const statusEl = document.getElementById("latest-changelog-status");
    const bodyEl = document.getElementById("latest-changelog-body");
    if (!headerEl || !versionEl || !statusEl || !bodyEl) return;

    const t = I18N[state.lang];

    if (state.changelogError) {
      headerEl.hidden = true;
      bodyEl.hidden = true;
      statusEl.hidden = false;
      statusEl.textContent = t.changelogError;
      return;
    }

    if (state.latestRelease === undefined) {
      headerEl.hidden = true;
      bodyEl.hidden = true;
      statusEl.hidden = false;
      statusEl.textContent = t.changelogLoading;
      return;
    }

    if (!state.latestRelease) {
      headerEl.hidden = true;
      bodyEl.hidden = true;
      statusEl.hidden = false;
      statusEl.textContent = t.changelogEmpty;
      return;
    }

    const rel = state.latestRelease;
    versionEl.textContent = rel.version;
    bodyEl.innerHTML = rel.blocks
      .map((block) => {
        if (block.type === "list") {
          return `<ul class="changelog-list">${block.items
            .map((item) => `<li>${formatInlineMarkdown(item)}</li>`)
            .join("")}</ul>`;
        }
        if (block.type === "subheading") {
          return `<h3 class="cl-subheading">${formatInlineMarkdown(block.text)}</h3>`;
        }
        return `<p class="cl-paragraph">${formatInlineMarkdown(block.text)}</p>`;
      })
      .join("");

    statusEl.hidden = true;
    headerEl.hidden = false;
    bodyEl.hidden = false;
  }

  async function loadLatestChangelog() {
    try {
      const res = await fetch("changelog.md", { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const md = await res.text();
      state.latestRelease = parseLatestRelease(md);
      state.changelogError = false;
    } catch {
      state.changelogError = true;
    }
    renderLatestChangelog();
  }

  // =========================================================================
  // 10. Init
  // =========================================================================
  applyTheme(state.theme);
  applyLang(state.lang);
  loadLatestChangelog();
})();

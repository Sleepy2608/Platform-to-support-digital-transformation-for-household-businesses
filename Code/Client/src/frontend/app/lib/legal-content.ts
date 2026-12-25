/**
 * legal-content.ts
 * Nội dung Điều khoản sử dụng, Chính sách bảo mật và Thông báo về Thông tư 88/2021/TT-BTC.
 * Dùng chung cho màn hình Đăng ký (xác nhận điều khoản) và các màn hình liên quan.
 */

import type { Locale } from './i18n/types.ts';

//Phiên bản văn bản
export const TERMS_VERSION = '1.0';
export const PRIVACY_VERSION = '1.0';

//Kiểu dữ liệu
export type LegalDocKey = 'terms' | 'privacy' | 'circular88';

export interface LegalSubSection {
  heading: string;
  bullets: string[];
}

export interface LegalSection {
  heading: string;
  body?: string;
  bullets?: string[];
  subSections?: LegalSubSection[];
}

export interface LegalDoc {
  title: string;
  version?: string;
  intro?: string;
  sections: LegalSection[];
}

/** Trạng thái 6 mục xác nhận của người dùng. */
export interface ConsentState {
  termsAccepted: boolean;
  privacyAccepted: boolean;
  dataProcessingAccepted: boolean;
  circular88Accepted: boolean;
  infoAccurateConfirmed: boolean;
  inaccuracyUnderstood: boolean;
}

/** Danh sách key của 6 mục xác nhận, dùng cho mục "Đồng ý tất cả". */
export const ALL_CONSENT_KEYS: (keyof ConsentState)[] = [
  'termsAccepted',
  'privacyAccepted',
  'dataProcessingAccepted',
  'circular88Accepted',
  'infoAccurateConfirmed',
  'inaccuracyUnderstood',
];

export const EMPTY_CONSENT: ConsentState = {
  termsAccepted: false,
  privacyAccepted: false,
  dataProcessingAccepted: false,
  circular88Accepted: false,
  infoAccurateConfirmed: false,
  inaccuracyUnderstood: false,
};

export function isAllConsented(c: ConsentState): boolean {
  return ALL_CONSENT_KEYS.every((key) => c[key]);
}

export interface ConsentSegment {
  text: string;
  /** Nếu có, render thành link mở modal xem chi tiết. */
  link?: LegalDocKey;
}

export interface ConsentItem {
  key: keyof ConsentState;
  segments: ConsentSegment[];
}

export const CONSENT_ITEMS: ConsentItem[] = [
  {
    key: 'termsAccepted',
    segments: [
      { text: 'Tôi đã đọc và đồng ý với ' },
      { text: 'Điều khoản sử dụng', link: 'terms' },
      { text: '.' },
    ],
  },
  {
    key: 'privacyAccepted',
    segments: [
      { text: 'Tôi đã đọc và đồng ý với ' },
      { text: 'Chính sách bảo mật', link: 'privacy' },
      { text: '.' },
    ],
  },
  {
    key: 'dataProcessingAccepted',
    segments: [
      {
        text: 'Tôi đồng ý cho phép Nền tảng xử lý dữ liệu kinh doanh của mình nhằm phục vụ việc quản lý và vận hành hệ thống.',
      },
    ],
  },
  {
    key: 'circular88Accepted',
    segments: [
      { text: 'Tôi hiểu rằng dữ liệu kinh doanh có thể được sử dụng để hỗ trợ lập sổ kế toán theo ' },
      { text: 'Thông tư 88/2021/TT-BTC', link: 'circular88' },
      { text: ', bao gồm các sổ S1-HKD, S2-HKD và S4-HKD.' },
    ],
  },
  {
    key: 'infoAccurateConfirmed',
    segments: [{ text: 'Tôi xác nhận các thông tin đã cung cấp là chính xác và đầy đủ.' }],
  },
  {
    key: 'inaccuracyUnderstood',
    segments: [
      {
        text: 'Tôi hiểu rằng việc cung cấp thông tin không chính xác có thể dẫn đến các báo cáo hoặc sổ kế toán không đúng với thực tế.',
      },
    ],
  },
];

//Văn bản: ĐIỀU KHOẢN SỬ DỤNG
export const TERMS_OF_USE: LegalDoc = {
  title: 'ĐIỀU KHOẢN SỬ DỤNG',
  version: TERMS_VERSION,
  intro:
    'Vui lòng đọc kỹ Điều khoản sử dụng trước khi đăng ký tài khoản và sử dụng Nền tảng hỗ trợ chuyển đổi số cho hộ kinh doanh.',
  sections: [
    {
      heading: '1. Chấp nhận điều khoản',
      body:
        'Khi đăng ký tài khoản và sử dụng Nền tảng hỗ trợ chuyển đổi số cho hộ kinh doanh (sau đây gọi là Nền tảng), người dùng xác nhận đã đọc, hiểu và đồng ý tuân thủ các Điều khoản sử dụng này. Nếu không đồng ý với bất kỳ điều khoản nào, người dùng không được tiếp tục sử dụng hệ thống.',
    },
    {
      heading: '2. Mục đích của nền tảng',
      body:
        'Nền tảng được phát triển nhằm hỗ trợ các hộ kinh doanh trong quá trình chuyển đổi số, bao gồm nhưng không giới hạn ở các chức năng:',
      bullets: [
        'Quản lý thông tin hộ kinh doanh',
        'Quản lý sản phẩm',
        'Quản lý kho hàng',
        'Quản lý bán hàng',
        'Quản lý khách hàng',
        'Quản lý công nợ',
        'Báo cáo và thống kê',
        'Hỗ trợ AI',
        'Hỗ trợ ghi sổ kế toán',
      ],
    },
    {
      heading: '3. Trách nhiệm của người dùng',
      body: 'Chủ hộ kinh doanh có trách nhiệm:',
      bullets: [
        'Cung cấp đầy đủ và chính xác thông tin hộ kinh doanh.',
        'Cập nhật thông tin khi có thay đổi.',
        'Bảo mật tài khoản và mật khẩu.',
        'Quản lý nhân viên được cấp quyền sử dụng hệ thống.',
        'Đảm bảo tính chính xác của dữ liệu bán hàng, hàng hóa và các thông tin nhập vào.',
      ],
    },
    {
      heading: '4. Bảo mật tài khoản',
      body: 'Người dùng có trách nhiệm:',
      bullets: [
        'Không chia sẻ mật khẩu hoặc mã xác thực cho người khác.',
        'Bảo vệ thông tin đăng nhập.',
        'Đăng xuất khỏi hệ thống khi sử dụng trên thiết bị công cộng.',
        'Thông báo ngay cho quản trị viên khi phát hiện dấu hiệu truy cập trái phép.',
      ],
    },
    {
      heading: '5. Quy định sử dụng',
      body: 'Người dùng không được:',
      bullets: [
        'Truy cập trái phép vào hệ thống.',
        'Phát tán mã độc hoặc phần mềm gây hại.',
        'Cố ý thay đổi dữ liệu của hệ thống hoặc của người dùng khác.',
        'Thực hiện các hành vi tấn công mạng.',
        'Nhập dữ liệu giả mạo hoặc sai sự thật.',
        'Sử dụng nền tảng vào mục đích trái pháp luật.',
      ],
    },
    {
      heading: '6. Dữ liệu kinh doanh',
      body: 'Người dùng xác nhận rằng:',
      bullets: [
        'Thông tin hộ kinh doanh là chính xác.',
        'Mã số thuế được khai báo đúng.',
        'Dữ liệu doanh thu, hàng hóa và công nợ phản ánh đúng hoạt động kinh doanh.',
        'Các thông tin được nhập vào thuộc quyền quản lý của người dùng.',
      ],
    },
    {
      heading: '7. Gói dịch vụ',
      body:
        'Một số chức năng của nền tảng chỉ khả dụng khi người dùng đăng ký gói dịch vụ phù hợp. Các gói dịch vụ hiện tại bao gồm: Gói Thường và Gói VIP. Tính năng được sử dụng sẽ phụ thuộc vào gói dịch vụ mà người dùng lựa chọn.',
    },
    {
      heading: '8. Tính sẵn sàng của dịch vụ',
      body:
        'Nền tảng luôn nỗ lực đảm bảo hệ thống hoạt động ổn định. Tuy nhiên, hệ thống có thể tạm thời gián đoạn trong các trường hợp:',
      bullets: [
        'Bảo trì hệ thống.',
        'Nâng cấp phần mềm.',
        'Sự cố hạ tầng.',
        'Lỗi từ các dịch vụ của bên thứ ba.',
      ],
    },
    {
      heading: '9. Giới hạn trách nhiệm',
      body: 'Nền tảng không chịu trách nhiệm đối với:',
      bullets: [
        'Các quyết định kinh doanh của người dùng.',
        'Dữ liệu sai do người dùng nhập.',
        'Sự cố kết nối Internet.',
        'Lỗi từ dịch vụ bên thứ ba.',
        'Thiệt hại do người dùng không tuân thủ quy định bảo mật.',
      ],
    },
    {
      heading: '10. Chấm dứt sử dụng',
      body: 'Nền tảng có quyền khóa hoặc chấm dứt tài khoản nếu người dùng:',
      bullets: [
        'Vi phạm Điều khoản sử dụng.',
        'Có hành vi gian lận hoặc trái pháp luật.',
        'Gây ảnh hưởng đến an toàn và bảo mật của hệ thống.',
      ],
    },
    {
      heading: '11. Cập nhật điều khoản',
      body:
        'Điều khoản sử dụng có thể được cập nhật theo từng thời điểm. Người dùng cần đọc và chấp nhận phiên bản mới nhất trước khi tiếp tục sử dụng nền tảng.',
    },
  ],
};

// Văn bản: CHÍNH SÁCH BẢO MẬT
export const PRIVACY_POLICY: LegalDoc = {
  title: 'CHÍNH SÁCH BẢO MẬT',
  version: PRIVACY_VERSION,
  intro:
    'Chính sách bảo mật mô tả cách Nền tảng thu thập, lưu trữ, xử lý và bảo vệ thông tin của người dùng.',
  sections: [
    {
      heading: '1. Giới thiệu',
      body: 'Chính sách này mô tả cách Nền tảng thu thập, lưu trữ, xử lý và bảo vệ thông tin của người dùng.',
    },
    {
      heading: '2. Thông tin được thu thập',
      body: 'Nền tảng có thể thu thập các thông tin sau:',
      subSections: [
        {
          heading: 'Thông tin cá nhân',
          bullets: ['Họ và tên', 'Địa chỉ email', 'Số điện thoại'],
        },
        {
          heading: 'Thông tin hộ kinh doanh',
          bullets: ['Tên hộ kinh doanh', 'Mã số thuế', 'Địa chỉ kinh doanh', 'Người đại diện'],
        },
        {
          heading: 'Dữ liệu hoạt động kinh doanh',
          bullets: ['Danh mục sản phẩm', 'Hàng tồn kho', 'Doanh thu', 'Đơn hàng', 'Khách hàng', 'Công nợ'],
        },
        {
          heading: 'Thông tin kỹ thuật',
          bullets: ['Lịch sử đăng nhập', 'Địa chỉ IP', 'Trình duyệt', 'Thiết bị truy cập', 'Thông tin phiên đăng nhập (JWT)'],
        },
      ],
    },
    {
      heading: '3. Mục đích sử dụng dữ liệu',
      body: 'Thông tin được thu thập nhằm:',
      bullets: [
        'Xác thực người dùng.',
        'Quản lý tài khoản.',
        'Quản lý hoạt động kinh doanh.',
        'Quản lý kho.',
        'Quản lý bán hàng.',
        'Quản lý khách hàng.',
        'Thống kê và báo cáo.',
        'Hỗ trợ AI.',
        'Hỗ trợ ghi sổ kế toán.',
        'Bảo vệ an toàn hệ thống.',
        'Phát hiện và ngăn chặn hành vi gian lận.',
      ],
    },
    {
      heading: '4. Hỗ trợ theo Thông tư 88/2021/TT-BTC',
      body:
        'Thông tin kinh doanh của người dùng có thể được sử dụng để hỗ trợ việc lập sổ kế toán theo Thông tư số 88/2021/TT-BTC của Bộ Tài chính. Nền tảng có thể hỗ trợ tạo các sổ sau:',
      bullets: [
        'S1-HKD – Sổ doanh thu.',
        'S2-HKD – Sổ vật liệu, hàng hóa.',
        'S4-HKD – Sổ theo dõi nghĩa vụ thuế.',
      ],
    },
    {
      heading: '5. Bảo vệ dữ liệu',
      body: 'Nền tảng áp dụng các biện pháp bảo mật như:',
      bullets: [
        'Mã hóa mật khẩu.',
        'Xác thực bằng JWT.',
        'Phân quyền theo vai trò (RBAC).',
        'Giao tiếp an toàn qua HTTPS.',
        'Kiểm soát truy cập cơ sở dữ liệu.',
        'Ghi nhật ký hoạt động (Audit Log).',
        'Kiểm tra và xác thực dữ liệu đầu vào.',
      ],
    },
    {
      heading: '6. Chia sẻ thông tin',
      body:
        'Nền tảng không bán, trao đổi hoặc cung cấp thông tin cá nhân của người dùng cho bên thứ ba vì mục đích thương mại. Thông tin chỉ được chia sẻ trong các trường hợp:',
      bullets: [
        'Theo yêu cầu của cơ quan nhà nước có thẩm quyền.',
        'Theo quy định của pháp luật.',
        'Phục vụ cho việc vận hành hệ thống.',
      ],
    },
    {
      heading: '7. Lưu trữ dữ liệu',
      body:
        'Thông tin được lưu trữ trong suốt thời gian tài khoản còn hoạt động hoặc theo thời hạn mà pháp luật quy định. Các bản ghi về việc người dùng chấp thuận Điều khoản sử dụng và Chính sách bảo mật được lưu giữ để phục vụ mục đích đối chiếu và kiểm tra khi cần thiết.',
    },
    {
      heading: '8. Quyền của người dùng',
      body: 'Người dùng có quyền:',
      bullets: [
        'Xem thông tin tài khoản.',
        'Cập nhật thông tin hộ kinh doanh.',
        'Đổi mật khẩu.',
        'Xem lịch sử chấp thuận Điều khoản và Chính sách bảo mật.',
        'Yêu cầu xóa tài khoản theo quy định của hệ thống và pháp luật.',
      ],
    },
    {
      heading: '9. Sự đồng ý của người dùng',
      body:
        'Khi đồng ý với Chính sách bảo mật, người dùng xác nhận cho phép Nền tảng thu thập và xử lý dữ liệu theo các mục đích đã nêu.',
    },
  ],
};

// Văn bản: THÔNG BÁO VỀ THÔNG TƯ 88/2021/TT-BTC & CHÍNH SÁCH THUẾ 2026
export const CIRCULAR_88_NOTICE: LegalDoc = {
  title: 'QUY ĐỊNH KẾ TOÁN THÔNG TƯ 88/2021/TT-BTC & CHÍNH SÁCH THUẾ 2026',
  version: '88/2021/TT-BTC (Cập nhật 2026)',
  intro:
    'Thông tư số 88/2021/TT-BTC do Bộ Tài chính ban hành ngày 11/10/2021 (hiệu lực từ 01/01/2022) hướng dẫn chế độ kế toán cho các hộ kinh doanh, cá nhân kinh doanh. Nền tảng hỗ trợ tự động hóa số liệu và sổ kế toán cốt lõi (S1, S2, S4) từ hoạt động bán hàng và quản lý kho thực tế theo các quy định thuế mới nhất năm 2026.',
  sections: [
    {
      heading: '1. Phạm vi 03 loại sổ kế toán trọng tâm được tự động hóa',
      body:
        'Hệ thống tập trung số hóa và chuẩn hóa 03 loại sổ kế toán bắt buộc phục vụ hoạt động sản xuất kinh doanh của hộ kinh doanh:',
      bullets: [
        'S1-HKD: Sổ chi tiết doanh thu bán hàng hóa, dịch vụ theo từng nhóm ngành nghề kinh doanh và tỷ lệ thuế tương ứng. Tự động bóc tách từ đơn bán hàng hoàn thành hoặc đơn AI nháp sau khi được duyệt.',
        'S2-HKD: Sổ chi tiết vật liệu, dụng cụ, sản phẩm, hàng hóa (tự động hóa nhập - xuất - tồn, phương pháp tính giá xuất kho Bình quân gia quyền / FIFO).',
        'S4-HKD: Sổ theo dõi tình hình thực hiện nghĩa vụ thuế với Ngân sách Nhà nước (theo dõi phát sinh thuế GTGT, TNCN, số đã nộp, còn nợ hoặc nộp thừa theo kỳ).',
      ],
    },
    {
      heading: '2. Ngưỡng doanh thu và chính sách thuế áp dụng năm 2026',
      body:
        'Nền tảng hỗ trợ tính toán nghĩa vụ thuế theo các ngưỡng doanh thu quy định năm 2026:',
      bullets: [
        'Doanh thu từ 500 triệu đồng/năm trở xuống: Thuộc diện không chịu thuế GTGT và không phải nộp thuế TNCN.',
        'Doanh thu từ trên 500 triệu đến 3 tỷ đồng/năm: Thuế GTGT tính theo tỷ lệ % trên doanh thu. Thuế TNCN áp dụng phương pháp tỷ lệ trên phần doanh thu vượt 500 triệu đồng hoặc phương pháp thu nhập tính thuế (15%).',
        'Doanh thu từ trên 3 tỷ đồng/năm: Thuế TNCN áp dụng phương pháp thu nhập tính thuế (17% đối với doanh thu 3–50 tỷ, 20% đối với doanh thu trên 50 tỷ đồng).',
      ],
    },
    {
      heading: '3. Tỷ lệ thuế GTGT & TNCN theo 4 nhóm ngành nghề kinh doanh',
      body:
        'Hệ thống tự động căn cứ phân loại nhóm ngành nghề trên S1-HKD để trích xuất nghĩa vụ thuế ghi nhận vào S4-HKD:',
      bullets: [
        'Phân phối, cung cấp hàng hóa: Thuế GTGT 1.0%, TNCN 0.5% (Tổng trích nộp: 1.5%).',
        'Dịch vụ, xây dựng không bao thầu NVL: Thuế GTGT 5.0%, TNCN 2.0% (Tổng trích nộp: 7.0%).',
        'Sản xuất, vận tải, dịch vụ có gắn với hàng hóa, XD bao thầu NVL: Thuế GTGT 3.0%, TNCN 1.5% (Tổng trích nộp: 4.5%).',
        'Hoạt động kinh doanh khác: Thuế GTGT 2.0%, TNCN 1.0% (Tổng trích nộp: 3.0%).',
      ],
    },
    {
      heading: '4. Kiểm soát dữ liệu và nguyên tắc xác nhận (Human-in-the-loop)',
      body:
        'Nền tảng đóng vai trò công cụ hỗ trợ tự động hóa, không thay thế quyền kiểm tra và phê duyệt cuối cùng của Chủ hộ kinh doanh hoặc cơ quan thuế có thẩm quyền:',
      bullets: [
        'Mọi đơn hàng nháp do trợ lý AI đề xuất và báo cáo thuế cần được người dùng (Chủ hộ) kiểm tra, xác nhận trước khi hạch toán chính thức.',
        'Toàn bộ giao dịch, lịch sử điều chỉnh số liệu và phê duyệt báo cáo được ghi nhật ký hệ thống (Audit Logs) đảm bảo tính toàn vẹn và khả năng truy vết pháp lý.',
        'Chủ hộ kinh doanh chịu trách nhiệm trước pháp luật về tính hợp pháp, trung thực và chính xác của số liệu kế toán phát sinh.',
      ],
    },
    {
      heading: '5. Giới hạn phạm vi triển khai của nền tảng',
      body:
        'Hệ thống chuyên biệt hỗ trợ Hộ kinh doanh (HKD), không áp dụng thuế Thu nhập doanh nghiệp (TNDN/CIT dành cho doanh nghiệp). Hệ thống tập trung vào luồng S1, S2, S4 cốt lõi; các sổ kế toán mở rộng (S3-chi phí, S5-tiền lương/BHXH, S6-quỹ tiền mặt, S7-tiền gửi ngân hàng) không bắt buộc triển khai đồng bộ.',
    },
    {
      heading: '6. Tài liệu văn bản pháp lý đính kèm',
      body:
        'Người dùng có thể tải về hoặc xem trực tuyến văn bản gốc Thông tư 88/2021/TT-BTC định dạng PDF được tích hợp sẵn trên hệ thống tại đường dẫn /docs/88-btc.pdf.',
    },
  ],
};

/** Map các tài liệu pháp lý theo khóa. */
export const LEGAL_DOCS: Record<LegalDocKey, LegalDoc> = {
  terms: TERMS_OF_USE,
  privacy: PRIVACY_POLICY,
  circular88: CIRCULAR_88_NOTICE,
};

export const CONSENT_ITEMS_EN: ConsentItem[] = [
  {
    key: 'termsAccepted',
    segments: [
      { text: 'I have read and agree to the ' },
      { text: 'Terms of Use', link: 'terms' },
      { text: '.' },
    ],
  },
  {
    key: 'privacyAccepted',
    segments: [
      { text: 'I have read and agree to the ' },
      { text: 'Privacy Policy', link: 'privacy' },
      { text: '.' },
    ],
  },
  {
    key: 'dataProcessingAccepted',
    segments: [
      {
        text: 'I consent to the Platform processing my business data for system management and operations.',
      },
    ],
  },
  {
    key: 'circular88Accepted',
    segments: [
      { text: 'I understand that business data may be used to generate accounting ledgers under ' },
      { text: 'Circular 88/2021/TT-BTC', link: 'circular88' },
      { text: ', including S1-HKD, S2-HKD, and S4-HKD.' },
    ],
  },
  {
    key: 'infoAccurateConfirmed',
    segments: [{ text: 'I confirm that all information provided is accurate and complete.' }],
  },
  {
    key: 'inaccuracyUnderstood',
    segments: [
      {
        text: 'I understand that providing inaccurate information may result in reports or accounting ledgers that do not reflect actual operations.',
      },
    ],
  },
];

// English document: TERMS OF USE
export const TERMS_OF_USE_EN: LegalDoc = {
  title: 'TERMS OF USE',
  version: TERMS_VERSION,
  intro:
    'Please read these Terms of Use carefully before creating an account and using the Household Business Digital Transformation Platform.',
  sections: [
    {
      heading: '1. Acceptance of Terms',
      body:
        'By registering an account and using the Household Business Digital Transformation Platform (hereinafter referred to as the "Platform"), you confirm that you have read, understood, and agreed to comply with these Terms of Use. If you do not agree to any term, you must not continue using the system.',
    },
    {
      heading: '2. Purpose of the Platform',
      body:
        'The Platform is designed to support household businesses in digital transformation, including but not limited to:',
      bullets: [
        'Household business profile management',
        'Product management',
        'Inventory management',
        'Sales & POS management',
        'Customer management',
        'Debt & receivables management',
        'Reporting and analytics',
        'AI assistance',
        'Accounting ledger support',
      ],
    },
    {
      heading: '3. User Responsibilities',
      body: 'Household business owners are responsible for:',
      bullets: [
        'Providing complete and accurate household business information.',
        'Updating information whenever changes occur.',
        'Keeping account credentials and passwords confidential.',
        'Managing staff members granted access to the system.',
        'Ensuring the accuracy of sales, inventory, and all entered data.',
      ],
    },
    {
      heading: '4. Account Security',
      body: 'Users are responsible for:',
      bullets: [
        'Never sharing passwords or verification codes with others.',
        'Safeguarding login credentials.',
        'Signing out when using shared or public devices.',
        'Promptly notifying administrators upon detecting signs of unauthorized access.',
      ],
    },
    {
      heading: '5. Acceptable Use',
      body: 'Users must not:',
      bullets: [
        'Attempt unauthorized access to the system.',
        'Distribute malware or harmful software.',
        'Intentionally alter system data or another user’s data.',
        'Conduct cyberattacks or disruptive activities.',
        'Submit fabricated or false information.',
        'Use the Platform for unlawful purposes.',
      ],
    },
    {
      heading: '6. Business Data',
      body: 'Users confirm that:',
      bullets: [
        'Household business details are accurate.',
        'Tax identification numbers are declared truthfully.',
        'Revenue, inventory, and debt records reflect actual business operations.',
        'All entered data remains under the user’s control and ownership.',
      ],
    },
    {
      heading: '7. Service Plans',
      body:
        'Certain Platform features are available only under eligible subscription plans. Current tiers include Standard/Basic plans and the VIP Plan. Accessible features depend on the plan selected by the user.',
    },
    {
      heading: '8. Service Availability',
      body:
        'The Platform strives to maintain stable operation at all times. However, temporary interruptions may occur due to:',
      bullets: [
        'Scheduled system maintenance.',
        'Software upgrades.',
        'Infrastructure incidents.',
        'Third-party service outages.',
      ],
    },
    {
      heading: '9. Limitation of Liability',
      body: 'The Platform is not liable for:',
      bullets: [
        'Business decisions made by the user.',
        'Inaccurate data entered by the user.',
        'Internet connectivity issues.',
        'Errors caused by third-party services.',
        'Damages resulting from failure to follow security practices.',
      ],
    },
    {
      heading: '10. Termination of Use',
      body: 'The Platform reserves the right to suspend or terminate an account if the user:',
      bullets: [
        'Violates these Terms of Use.',
        'Engages in fraudulent or unlawful conduct.',
        'Compromises system security or integrity.',
      ],
    },
    {
      heading: '11. Updates to Terms',
      body:
        'These Terms of Use may be updated from time to time. Users must review and accept the latest version before continuing to use the Platform.',
    },
  ],
};

// English document: PRIVACY POLICY
export const PRIVACY_POLICY_EN: LegalDoc = {
  title: 'PRIVACY POLICY',
  version: PRIVACY_VERSION,
  intro:
    'This Privacy Policy describes how the Platform collects, stores, processes, and protects user information.',
  sections: [
    {
      heading: '1. Introduction',
      body: 'This policy explains how the Platform collects, stores, processes, and safeguards your information.',
    },
    {
      heading: '2. Information We Collect',
      body: 'The Platform may collect the following categories of information:',
      subSections: [
        {
          heading: 'Personal Information',
          bullets: ['Full name', 'Email address', 'Phone number'],
        },
        {
          heading: 'Household Business Information',
          bullets: ['Business name', 'Tax code', 'Business address', 'Legal representative'],
        },
        {
          heading: 'Business Operations Data',
          bullets: ['Product catalog', 'Inventory levels', 'Revenue', 'Orders', 'Customers', 'Receivables & debts'],
        },
        {
          heading: 'Technical Information',
          bullets: ['Login history', 'IP address', 'Browser type', 'Device details', 'Session information (JWT)'],
        },
      ],
    },
    {
      heading: '3. How We Use Data',
      body: 'Collected information is used to:',
      bullets: [
        'Authenticate users.',
        'Manage accounts.',
        'Manage daily business operations.',
        'Manage inventory.',
        'Manage sales and POS workflows.',
        'Manage customers.',
        'Generate reports and analytics.',
        'Provide AI-powered assistance.',
        'Support accounting ledger preparation.',
        'Protect system security.',
        'Detect and prevent fraudulent activity.',
      ],
    },
    {
      heading: '4. Circular 88/2021/TT-BTC Accounting Support',
      body:
        'Your business data may be used to assist in preparing accounting ledgers under Circular No. 88/2021/TT-BTC issued by the Ministry of Finance. The Platform supports generating:',
      bullets: [
        'S1-HKD – Detailed Revenue Ledger.',
        'S2-HKD – Materials & Inventory Ledger.',
        'S4-HKD – Tax Obligations Tracking Ledger.',
      ],
    },
    {
      heading: '5. Data Protection',
      body: 'The Platform implements security safeguards including:',
      bullets: [
        'Password hashing and encryption.',
        'JWT-based authentication.',
        'Role-Based Access Control (RBAC).',
        'Encrypted communication over HTTPS.',
        'Database access controls.',
        'Activity audit logging (Audit Logs).',
        'Input validation and sanitization.',
      ],
    },
    {
      heading: '6. Information Sharing',
      body:
        'The Platform does not sell, trade, or disclose personal information to third parties for commercial purposes. Information is shared only:',
      bullets: [
        'Upon lawful request by competent state authorities.',
        'As required by applicable laws.',
        'As necessary to operate core platform infrastructure.',
      ],
    },
    {
      heading: '7. Data Retention',
      body:
        'Information is retained for as long as the account remains active or as required by applicable law. Records of user acceptance of the Terms of Use and Privacy Policy are retained for verification and compliance audits when required.',
    },
    {
      heading: '8. User Rights',
      body: 'Users have the right to:',
      bullets: [
        'View account information.',
        'Update household business details.',
        'Change account passwords.',
        'Review Terms and Privacy Policy consent history.',
        'Request account deletion in accordance with system policies and applicable laws.',
      ],
    },
    {
      heading: '9. User Consent',
      body:
        'By agreeing to this Privacy Policy, you authorize the Platform to collect and process your data for the purposes described above.',
    },
  ],
};

// English document: CIRCULAR 88/2021/TT-BTC & 2026 TAX POLICY NOTICE
export const CIRCULAR_88_NOTICE_EN: LegalDoc = {
  title: 'CIRCULAR 88/2021/TT-BTC ACCOUNTING RULES & 2026 TAX POLICY',
  version: '88/2021/TT-BTC (2026 Update)',
  intro:
    'Circular No. 88/2021/TT-BTC issued by the Ministry of Finance on October 11, 2021 (effective January 1, 2022) governs the accounting regime for household and individual businesses. The Platform automates core accounting figures and ledgers (S1, S2, S4) from real-time sales and inventory operations in line with 2026 tax regulations.',
  sections: [
    {
      heading: '1. Scope of 3 Automated Core Accounting Ledgers',
      body:
        'The system digitizes and standardizes 3 mandatory accounting ledgers for household business operations:',
      bullets: [
        'S1-HKD: Detailed revenue ledger for goods and services by business category and applicable tax rate, automatically populated from completed orders or approved AI drafts.',
        'S2-HKD: Detailed materials, tools, products, and goods ledger (automated stock-in, stock-out, and balance tracking using Weighted Average or FIFO costing).',
        'S4-HKD: Ledger tracking tax obligations to the State Budget (VAT and PIT accruals, payments made, outstanding balances, or overpayments by period).',
      ],
    },
    {
      heading: '2. 2026 Revenue Thresholds & Tax Policy',
      body:
        'The Platform calculates estimated tax obligations based on 2026 statutory revenue thresholds:',
      bullets: [
        'Annual revenue up to 500 million VND: Exempt from VAT and PIT.',
        'Annual revenue over 500 million to 3 billion VND: VAT is calculated as a percentage of revenue. PIT applies percentage rates on revenue exceeding 500 million VND or the taxable income method (15%).',
        'Annual revenue over 3 billion VND: PIT applies the taxable income method (17% for 3B–50B VND; 20% above 50B VND).',
      ],
    },
    {
      heading: '3. VAT & PIT Rates Across 4 Business Categories',
      body:
        'The system uses category classifications from S1-HKD to derive tax obligations posted to S4-HKD:',
      bullets: [
        'Distribution & supply of goods: VAT 1.0%, PIT 0.5% (Total: 1.5%).',
        'Services & labor-only construction: VAT 5.0%, PIT 2.0% (Total: 7.0%).',
        'Manufacturing, transport, goods-related services & turnkey construction: VAT 3.0%, PIT 1.5% (Total: 4.5%).',
        'Other business activities: VAT 2.0%, PIT 1.0% (Total: 3.0%).',
      ],
    },
    {
      heading: '4. Data Controls & Human-in-the-Loop Verification',
      body:
        'The Platform acts as an automation support tool and does not replace final review and approval by the Business Owner or competent tax authorities:',
      bullets: [
        'All AI-suggested draft orders and tax reports must be reviewed and confirmed by the Business Owner prior to official posting.',
        'All transactions, adjustment histories, and report approvals are recorded in system Audit Logs to ensure integrity and legal traceability.',
        'The Business Owner remains legally responsible for the legality, accuracy, and completeness of accounting records.',
      ],
    },
    {
      heading: '5. Platform Implementation Scope',
      body:
        'The system is purpose-built for Household Businesses (HKD) and does not apply Corporate Income Tax (CIT). It focuses on core ledgers S1, S2, and S4; extended ledgers (S3 expenses, S5 payroll/social insurance, S6 cash fund, S7 bank deposits) are not required to be enabled concurrently.',
    },
    {
      heading: '6. Official Legal Document Attachment',
      body:
        'Users can download or view the original Circular 88/2021/TT-BTC PDF built into the platform at /docs/88-btc.pdf.',
    },
  ],
};

export const LEGAL_DOCS_EN: Record<LegalDocKey, LegalDoc> = {
  terms: TERMS_OF_USE_EN,
  privacy: PRIVACY_POLICY_EN,
  circular88: CIRCULAR_88_NOTICE_EN,
};

export function getConsentItems(locale: Locale = 'vi'): ConsentItem[] {
  return locale === 'en' ? CONSENT_ITEMS_EN : CONSENT_ITEMS;
}

export function getTermsDocument(locale: Locale = 'vi'): LegalDoc {
  return locale === 'en' ? TERMS_OF_USE_EN : TERMS_OF_USE;
}

export function getPrivacyDocument(locale: Locale = 'vi'): LegalDoc {
  return locale === 'en' ? PRIVACY_POLICY_EN : PRIVACY_POLICY;
}

export function getCircular88Document(locale: Locale = 'vi'): LegalDoc {
  return locale === 'en' ? CIRCULAR_88_NOTICE_EN : CIRCULAR_88_NOTICE;
}

export function getLegalDocs(locale: Locale = 'vi'): Record<LegalDocKey, LegalDoc> {
  return locale === 'en' ? LEGAL_DOCS_EN : LEGAL_DOCS;
}

export function getLegalDoc(key: LegalDocKey, locale: Locale = 'vi'): LegalDoc {
  return getLegalDocs(locale)[key];
}

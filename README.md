# Ôn luyện trắc nghiệm

Web ôn trắc nghiệm nhiều môn học — React + Vite + Tailwind + shadcn/ui, chủ đạo xanh mint.
Mỗi môn là một file `.ts` / `.js` / `.json`; dữ liệu và tiến độ lưu trong localStorage của trình duyệt.

## Chạy

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # xuất bản tĩnh vào dist/ (mở được ở bất kỳ host tĩnh nào)
npm run test:parser  # kiểm tra bộ đọc file
```

## Định dạng file

Tối thiểu cần `export const QUESTIONS = [{ q, opts, answer: "a" | "b" | ... , explanation }]`.
Xem chi tiết và tải file mẫu ở trang **Định dạng file** trong web (`/#/guide`).

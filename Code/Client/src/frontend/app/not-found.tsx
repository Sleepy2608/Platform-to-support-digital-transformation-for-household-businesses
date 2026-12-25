import NotFoundClient from './NotFoundClient';

export const metadata = {
  title: '404 - Không tìm thấy trang | HBDT.DIGITAL',
  description: 'Trang bạn đang tìm kiếm không tồn tại hoặc đã được di chuyển trên nền tảng HBDT.DIGITAL.',
};

export default function NotFound() {
  return <NotFoundClient />;
}

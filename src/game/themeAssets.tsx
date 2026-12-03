import React from 'react';
import { StyleVariant, TokenKey } from './types';

export interface TokenMeta {
  key: TokenKey;
  label: string;
  subtitle: string;
}

export const BIBLICAL_TOKENS: TokenMeta[] = [
  { key: 'shepherd', label: 'Người chăn chiên', subtitle: 'Mục đồng ngoài đồng cỏ' },
  { key: 'magi', label: 'Nhà thông thái', subtitle: 'Đạo sĩ phương Đông' },
  { key: 'angel', label: 'Thiên sứ Gáp-ri-ên', subtitle: 'Sứ giả Tin Mừng' },
  { key: 'travelers', label: 'Giô-sép & Ma-ri', subtitle: 'Đoàn lữ hành Na-xa-rét' },
  { key: 'simeon', label: 'Cụ Si-mê-ôn', subtitle: 'Người công chính chờ đợi' },
  { key: 'anna', label: 'Bà A-ne', subtitle: 'Nữ tiên tri trong đền thờ' },
];

interface PixelSvgProps {
  tokenKey: TokenKey;
  styleVariant?: StyleVariant;
  accentColor?: string;
  size?: number;
  className?: string;
}

/**
 * Render nhân vật Kinh Thánh dưới dạng SVG pixel 16x16 sắc nét (crispEdges).
 * Hỗ trợ đổi màu viền/nền nhẹ theo màu đội mà vẫn giữ rõ khuôn mặt & trang phục nhân vật.
 */
export const BiblicalCharacterSvg: React.FC<PixelSvgProps> = ({
  tokenKey,
  styleVariant = 'pixel',
  accentColor = '#E8B73A',
  size = 44,
  className = '',
}) => {
  const crisp = styleVariant === 'pixel' ? 'crispEdges' : 'auto';

  const renderCharacter = () => {
    switch (tokenKey) {
      case 'shepherd':
        return (
          <>
            {/* Khăn trùm đầu mục đồng */}
            <rect x="5" y="2" width="6" height="2" fill="#D9C3A3" />
            <rect x="4" y="3" width="2" height="5" fill="#C4A882" />
            <rect x="10" y="3" width="2" height="5" fill="#C4A882" />
            {/* Băng buộc đầu */}
            <rect x="5" y="3" width="6" height="1" fill="#7A4B2A" />
            {/* Mặt & mắt */}
            <rect x="6" y="4" width="4" height="4" fill="#F2C6A0" />
            <rect x="6" y="5" width="1" height="1" fill="#1E1B18" />
            <rect x="9" y="5" width="1" height="1" fill="#1E1B18" />
            {/* Áo choàng nâu & dây đai */}
            <rect x="5" y="8" width="6" height="5" fill="#8B5A2B" />
            <rect x="6" y="8" width="4" height="5" fill="#EDE4D3" />
            <rect x="5" y="10" width="6" height="1" fill="#5C3A1B" />
            {/* Gậy mục đồng cong */}
            <rect x="12" y="3" width="2" height="1" fill="#A67B5B" />
            <rect x="13" y="4" width="1" height="10" fill="#A67B5B" />
            <rect x="11" y="4" width="1" height="1" fill="#A67B5B" />
            {/* Chân */}
            <rect x="6" y="13" width="1" height="2" fill="#5C3A1B" />
            <rect x="9" y="13" width="1" height="2" fill="#5C3A1B" />
          </>
        );

      case 'magi':
        return (
          <>
            {/* Vương miện vàng đạo sĩ */}
            <rect x="5" y="1" width="1" height="2" fill="#FFD166" />
            <rect x="7" y="1" width="2" height="2" fill="#FFD166" />
            <rect x="10" y="1" width="1" height="2" fill="#FFD166" />
            <rect x="5" y="2" width="6" height="2" fill="#E8B73A" />
            {/* Mặt & râu */}
            <rect x="5" y="4" width="6" height="3" fill="#E5B28A" />
            <rect x="6" y="5" width="1" height="1" fill="#1E1B18" />
            <rect x="9" y="5" width="1" height="1" fill="#1E1B18" />
            <rect x="5" y="7" width="6" height="2" fill="#3D2B1F" />
            {/* Áo choàng hoàng gia tím + viền vàng */}
            <rect x="4" y="9" width="8" height="5" fill="#6D28D9" />
            <rect x="7" y="9" width="2" height="5" fill="#E8B73A" />
            {/* Hộp lễ vật vàng bên tay */}
            <rect x="1" y="9" width="3" height="3" fill="#E8B73A" />
            <rect x="1" y="10" width="3" height="1" fill="#B3202A" />
            {/* Chân */}
            <rect x="5" y="14" width="2" height="1" fill="#3D2B1F" />
            <rect x="9" y="14" width="2" height="1" fill="#3D2B1F" />
          </>
        );

      case 'angel':
        return (
          <>
            {/* Hào quang */}
            <rect x="5" y="1" width="6" height="1" fill="#FFE066" />
            {/* Cánh thiên sứ */}
            <rect x="1" y="6" width="3" height="5" fill="#E2E8F0" />
            <rect x="2" y="5" width="2" height="1" fill="#FFFFFF" />
            <rect x="12" y="6" width="3" height="5" fill="#E2E8F0" />
            <rect x="12" y="5" width="2" height="1" fill="#FFFFFF" />
            {/* Tóc vàng */}
            <rect x="5" y="3" width="6" height="2" fill="#F4C44E" />
            <rect x="5" y="5" width="1" height="2" fill="#F4C44E" />
            <rect x="10" y="5" width="1" height="2" fill="#F4C44E" />
            {/* Mặt */}
            <rect x="6" y="4" width="4" height="4" fill="#FDE2C4" />
            <rect x="6" y="5" width="1" height="1" fill="#1E293B" />
            <rect x="9" y="5" width="1" height="1" fill="#1E293B" />
            {/* Áo trắng & dải vàng */}
            <rect x="4" y="8" width="8" height="6" fill="#F8FAFC" />
            <rect x="7" y="8" width="2" height="6" fill="#E8B73A" />
            <rect x="5" y="14" width="6" height="1" fill="#CBD5E1" />
          </>
        );

      case 'travelers':
        return (
          <>
            {/* Giô-sép (trái) */}
            <rect x="2" y="3" width="4" height="2" fill="#6B4423" />
            <rect x="2" y="5" width="4" height="3" fill="#E8B892" />
            <rect x="3" y="6" width="1" height="1" fill="#1E1B18" />
            <rect x="5" y="6" width="1" height="1" fill="#1E1B18" />
            <rect x="2" y="8" width="4" height="6" fill="#7C4A2D" />
            <rect x="1" y="5" width="1" height="9" fill="#A67B5B" />
            {/* Đèn lồng nhỏ */}
            <rect x="0" y="8" width="2" height="2" fill="#FFE066" />
            {/* Ma-ri (phải) */}
            <rect x="9" y="4" width="5" height="2" fill="#1D4ED8" />
            <rect x="9" y="6" width="1" height="4" fill="#1D4ED8" />
            <rect x="13" y="6" width="1" height="4" fill="#1D4ED8" />
            <rect x="10" y="6" width="3" height="3" fill="#F5CBA7" />
            <rect x="10" y="7" width="1" height="1" fill="#1E1B18" />
            <rect x="12" y="7" width="1" height="1" fill="#1E1B18" />
            <rect x="9" y="9" width="5" height="5" fill="#2563EB" />
            <rect x="10" y="10" width="3" height="4" fill="#F8FAFC" />
          </>
        );

      case 'simeon':
        return (
          <>
            {/* Mũ tế lễ / khăn trắng */}
            <rect x="5" y="2" width="6" height="2" fill="#F8FAFC" />
            <rect x="5" y="3" width="6" height="1" fill="#E8B73A" />
            {/* Mặt & râu bạc dài */}
            <rect x="5" y="4" width="6" height="3" fill="#F2C6A0" />
            <rect x="6" y="5" width="1" height="1" fill="#1E1B18" />
            <rect x="9" y="5" width="1" height="1" fill="#1E1B18" />
            <rect x="5" y="7" width="6" height="3" fill="#E2E8F0" />
            <rect x="6" y="10" width="4" height="1" fill="#CBD5E1" />
            {/* Áo trắng & đai xanh lam */}
            <rect x="4" y="9" width="8" height="5" fill="#F1F5F9" />
            <rect x="4" y="11" width="8" height="1" fill="#0F766E" />
            <rect x="5" y="14" width="2" height="1" fill="#64748B" />
            <rect x="9" y="14" width="2" height="1" fill="#64748B" />
          </>
        );

      case 'anna':
        return (
          <>
            {/* Khăn trùm đầu đỏ tía */}
            <rect x="5" y="2" width="6" height="2" fill="#9F1239" />
            <rect x="4" y="4" width="2" height="5" fill="#9F1239" />
            <rect x="10" y="4" width="2" height="5" fill="#9F1239" />
            {/* Tóc bạc & khuôn mặt */}
            <rect x="6" y="4" width="4" height="1" fill="#E2E8F0" />
            <rect x="6" y="5" width="4" height="3" fill="#F5CBA7" />
            <rect x="6" y="6" width="1" height="1" fill="#1E1B18" />
            <rect x="9" y="6" width="1" height="1" fill="#1E1B18" />
            {/* Áo dài tím đậm & cuộn sách */}
            <rect x="4" y="8" width="8" height="6" fill="#881337" />
            <rect x="6" y="8" width="4" height="6" fill="#FDE68A" />
            <rect x="12" y="9" width="3" height="3" fill="#FEF3C7" />
            <rect x="12" y="10" width="3" height="1" fill="#B45309" />
            <rect x="5" y="14" width="6" height="1" fill="#4C0519" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering={crisp}
      className={className}
      aria-label={tokenKey}
    >
      {/* Nền huy hiệu pixel nhẹ theo màu đội */}
      <rect x="1" y="1" width="14" height="14" fill={accentColor} opacity="0.18" />
      <rect x="0" y="0" width="16" height="1" fill={accentColor} opacity="0.65" />
      <rect x="0" y="15" width="16" height="1" fill={accentColor} opacity="0.65" />
      <rect x="0" y="1" width="1" height="14" fill={accentColor} opacity="0.65" />
      <rect x="15" y="1" width="1" height="14" fill={accentColor} opacity="0.65" />
      {renderCharacter()}
    </svg>
  );
};

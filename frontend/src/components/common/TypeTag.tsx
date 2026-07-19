import { Tag } from 'antd';
import type { ReactNode } from 'react';

const TAG_STYLE: React.CSSProperties = {
  borderRadius: 4,
  paddingInline: 8,
  marginInlineEnd: 0,
  lineHeight: '20px',
  fontWeight: 500,
};

interface TypeTagProps {
  color?: string;
  children: ReactNode;
}

/** Shared type/kind chip for asset & liability tables — subtle radius, not a pill. */
export function TypeTag({ color, children }: TypeTagProps) {
  return (
    <Tag color={color} style={TAG_STYLE}>
      {children}
    </Tag>
  );
}

/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: ToBottomButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { ArrowDownToLine } from 'lucide-react';
import { HeaderIconButton } from 'renderer/components';
import type { MessageViewportHandle } from '../viewports/MessageViewport';

interface ToBottomButtonProps {
  viewportRef: React.RefObject<MessageViewportHandle | null>;
}

export default function ToBottomButton({ viewportRef }: ToBottomButtonProps) {
  return (
    <HeaderIconButton
      label='Go to bottom'
      Icon={ArrowDownToLine}
      onClick={() => viewportRef.current?.gotoBottom()}
    />
  );
}

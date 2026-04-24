
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { PlusCircle, Calculator, Folder, Type as TypeIcon, Building2, MessageSquare, Banknote, Coins } from 'lucide-react';
import { ItemType } from '../../types';

export const itemTypeOptions: { label: string; type: ItemType; icon: React.ComponentType<{ className?: string }>; color: string }[] = [
  { label: 'General Heading (H1)', type: 'GENERAL_HEADING', icon: Building2, color: 'text-slate-400 dark:text-slate-500' },
  { label: 'Major Heading (H2)', type: 'MAJOR_HEADING', icon: TypeIcon, color: 'text-slate-400 dark:text-slate-500' },
  { label: 'Sub Section (H3)', type: 'SUB_SECTION', icon: Folder, color: 'text-slate-400 dark:text-slate-500' },
  { label: 'Comment / Note', type: 'COMMENT', icon: MessageSquare, color: 'text-slate-400 dark:text-slate-500' },
  { label: 'Priced Item', type: 'PRICED', icon: Calculator, color: 'text-emerald-600 dark:text-emerald-400' },
  { label: 'Provisional Sum', type: 'PROVISIONAL_SUM', icon: Coins, color: 'text-amber-500 dark:text-amber-400' },
  { label: 'Prime Cost (PC) Sum', type: 'PC_SUM', icon: Banknote, color: 'text-purple-500 dark:text-purple-400' },
];

const triggerClass =
  'flex items-center gap-1.5 bg-primary-600 text-white px-2.5 py-1 rounded-app-sm text-[10px] font-medium hover:bg-primary-700 shadow-app transition-colors';

export const ItemTypeDropdown = ({ onSelect }: { onSelect: (type: ItemType) => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const menuId = 'item-type-menu';
  const estimatedMenuHeight = 320;

  useEffect(() => {
    if (!isOpen || !triggerRef.current) return;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const viewportPadding = 12;
      const menuWidth = 256;
      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
      const openUpward = spaceBelow < Math.min(estimatedMenuHeight, 280) && rect.top > spaceBelow;
      const top = openUpward
        ? Math.max(viewportPadding, rect.top - estimatedMenuHeight - 4)
        : Math.min(
            rect.bottom + 4,
            Math.max(viewportPadding, window.innerHeight - estimatedMenuHeight - viewportPadding)
          );
      const left = Math.min(
        Math.max(viewportPadding, rect.right - menuWidth),
        window.innerWidth - menuWidth - viewportPadding
      );

      setMenuPosition({ top, left });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const focusTimer = window.setTimeout(() => {
      const firstAction = menuRef.current?.querySelector<HTMLButtonElement>('button');
      firstAction?.focus();
    }, 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [isOpen]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={triggerClass}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
      >
        <PlusCircle className="w-3 h-3 shrink-0" /> Add item
      </button>
      {isOpen && typeof document !== 'undefined' && createPortal(
        <>
          <div
            className="fixed inset-0 z-[9998]"
            aria-hidden
            onClick={() => setIsOpen(false)}
          />
          <div
            id={menuId}
            ref={menuRef}
            role="menu"
            aria-label="Add item type"
            className="fixed w-64 bg-surface dark:bg-surface-800 rounded-app border border-slate-200 dark:border-slate-700 shadow-app-lg py-2 z-[9999] animate-in slide-in-from-top-1"
            style={{ top: menuPosition.top, left: menuPosition.left }}
          >
            {itemTypeOptions.map((opt) => (
              <button
                key={opt.type}
                type="button"
                role="menuitem"
                onClick={() => { onSelect(opt.type); setIsOpen(false); }}
                aria-label={`Add ${opt.label}`}
                className="w-full text-left px-3 py-2 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-3 rounded-app-sm transition-colors"
              >
                <opt.icon className={`w-4 h-4 shrink-0 ${opt.color}`} />
                <span className="font-medium text-xs text-slate-700 dark:text-slate-200">{opt.label}</span>
              </button>
            ))}
          </div>
        </>,
        document.body
      )}
    </div>
  );
};

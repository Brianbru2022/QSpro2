
import React, { useEffect, useRef, useState } from 'react';
import { Award, Plus, Tag, Users } from 'lucide-react';
import { TradePackage } from '../../types';

const triggerClass = "flex items-center gap-1.5 bg-surface-muted dark:bg-surface-800 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 px-2.5 py-1 rounded-app-sm text-[10px] font-medium hover:bg-surface-200 dark:hover:bg-surface-900 transition-colors";

type TradeAssignDropdownProps = {
  trades: TradePackage[];
  onSelect: (id: string) => void;
  label: string;
  selectionCount?: number;
  helperText?: string;
  onCreateTrade?: () => void;
  triggerClassName?: string;
};

export const TradeAssignDropdown: React.FC<TradeAssignDropdownProps> = ({
  trades,
  onSelect,
  label,
  selectionCount,
  helperText,
  onCreateTrade,
  triggerClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 320,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = `trade-assign-menu-${label.toLowerCase().replace(/\s+/g, '-')}`;
  const estimatedMenuHeight = trades.length === 0 ? 220 : Math.min(380, 110 + trades.length * 60);

  useEffect(() => {
    if (!isOpen || !triggerRef.current) return;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const viewportPadding = 12;
      const menuWidth = Math.min(320, window.innerWidth - viewportPadding * 2);
      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
      const openUpward = spaceBelow < Math.min(estimatedMenuHeight, 280) && rect.top > spaceBelow;
      const maxTop = Math.max(viewportPadding, window.innerHeight - viewportPadding - estimatedMenuHeight);
      const top = openUpward
        ? Math.max(viewportPadding, rect.top - estimatedMenuHeight - 8)
        : Math.min(maxTop, rect.bottom + 8);
      const left = Math.min(
        Math.max(viewportPadding, rect.right - menuWidth),
        window.innerWidth - menuWidth - viewportPadding,
      );

      setMenuStyle({ top, left, width: menuWidth });
    };

    updatePosition();
    const focusTimer = window.setTimeout(() => {
      const firstFocusable = menuRef.current?.querySelector<HTMLButtonElement>('button');
      firstFocusable?.focus();
    }, 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('keydown', handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [estimatedMenuHeight, isOpen]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={triggerClassName || triggerClass}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
      >
        <Tag className="w-3 h-3 shrink-0" />
        <span>{label}</span>
        {selectionCount !== undefined && selectionCount > 0 && (
          <span className="inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-primary-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
            {selectionCount}
          </span>
        )}
      </button>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-[100]" aria-hidden onClick={() => setIsOpen(false)} />
          <div
            id={menuId}
            ref={menuRef}
            role="menu"
            aria-label={`${label} trade assignment`}
            className="fixed bg-surface dark:bg-surface-800 rounded-app border border-slate-200 dark:border-slate-700 shadow-app-lg py-2 z-[110]"
            style={{ top: `${menuStyle.top}px`, left: `${menuStyle.left}px`, width: `${menuStyle.width}px` }}
          >
            <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-700">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Assign to trade package
              </div>
              <div className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                {helperText || 'Choose the trade package that should own these priced items.'}
              </div>
            </div>
            {trades.length === 0 ? (
              <div className="px-3 py-4">
                <div className="rounded-app-sm border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center dark:border-slate-700 dark:bg-slate-900/70">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    No trade packages yet
                  </div>
                  <div className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                    Create the first trade package to start allocating measured items.
                  </div>
                  {onCreateTrade && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsOpen(false);
                        onCreateTrade();
                      }}
                      className="mt-3 inline-flex items-center justify-center gap-2 rounded-app-sm bg-primary-600 px-3 py-2 text-xs font-medium text-white shadow-app transition-colors hover:bg-primary-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Create first trade
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto px-2 py-2">
                {trades.map((trade: TradePackage) => {
                  const hasWinner = Boolean(trade.winnerId);
                  const contractorCount = trade.contractors.length;

                  return (
                    <button
                      key={trade.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelect(trade.id);
                        setIsOpen(false);
                      }}
                      aria-label={`Assign ${label.toLowerCase()} to ${trade.name}`}
                      className="w-full rounded-app-sm border border-transparent px-3 py-2.5 text-left transition-colors hover:border-slate-200 hover:bg-surface-muted dark:hover:border-slate-700 dark:hover:bg-surface-900"
                    >
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {trade.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {contractorCount} contractor{contractorCount === 1 ? '' : 's'}
                        </span>
                        {hasWinner && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300">
                            <Award className="h-3 w-3" />
                            Winner selected
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
